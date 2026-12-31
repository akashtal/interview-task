const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const crypto = require('node:crypto');

function load(path, imports, env) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, {
    exports: module.exports, module, require: name => {
      if (!(name in imports)) throw new Error(`Unexpected import ${name}`);
      return imports[name];
    }, process: { env }, Request, Response, URL, console: { error() {} },
  });
  return module.exports;
}
const env = { WA_VERIFY_TOKEN: 'test-verify', WA_APP_SECRET: 'test-secret', WA_PHONE_ID: 'phone', WA_BUSINESS_ACCOUNT_ID: 'account' };
const hmac = (key, value) => crypto.createHmac('sha256', key).update(value).digest('hex');

test('verification challenge and signed POST validation', async () => {
  let calls = 0;
  const route = load('app/api/whatsapp/route.ts', {
    '@/lib/auth': { equal: (a,b) => a === b, hmac },
    '@/lib/whatsapp-webhook': { receiveWhatsAppStatuses: async () => { calls++; } },
  }, env);
  const valid = await route.GET(new Request('https://example.test/api/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=123'));
  assert.equal(valid.status, 200);
  assert.equal(await valid.text(), '123');
  assert.equal((await route.GET(new Request('https://example.test/api/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123'))).status, 403);
  const post = (raw, signature) => route.POST(new Request('https://example.test/api/whatsapp', { method: 'POST', body: raw, headers: { 'x-hub-signature-256': signature } }));
  assert.equal((await post('{}', 'bad')).status, 401);
  assert.equal(calls, 0);
  assert.equal((await post('{}', 'sha256='+hmac(env.WA_APP_SECRET, '{}'))).status, 200);
  assert.equal(calls, 1);
  assert.equal((await post('{', 'sha256='+hmac(env.WA_APP_SECRET, '{'))).status, 400);
  const failing = load('app/api/whatsapp/route.ts', {
    '@/lib/auth': { equal: (a,b) => a === b, hmac },
    '@/lib/whatsapp-webhook': { receiveWhatsAppStatuses: async () => { throw Error('database unavailable'); } },
  }, env);
  assert.equal((await failing.POST(new Request('https://example.test/api/whatsapp', { method: 'POST', body: '{}', headers: { 'x-hub-signature-256': 'sha256='+hmac(env.WA_APP_SECRET, '{}') } }))).status, 500);
});

test('delivery updates are correlated, retry-safe and monotonic', async () => {
  const row = { event_key: 'registration:paid', kind: 'paid', attempts: 2, status: 'Sending' };
  const db = { from() { return { update(values) {
    const checks = [];
    const query = {
      eq(key, value) { checks.push(() => row[key] === value); return query; },
      in(key, values) { checks.push(() => values.includes(row[key])); return query; },
      then(resolve) { if (checks.every(check => check())) Object.assign(row, values); resolve({ error: null }); },
    };
    return query;
  } }; } };
  const { receiveWhatsAppStatuses } = load('lib/whatsapp-webhook.ts', { './db': {
    supabase: () => db, must: result => { if (result.error) throw result.error; },
  } }, env);
  const receive = (status, attempt = 2, account = 'account', phone = 'phone', callback) => receiveWhatsAppStatuses({
    object: 'whatsapp_business_account', entry: [{ id: account, changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: phone }, statuses: [{ status, biz_opaque_callback_data: callback ?? JSON.stringify({ key: row.event_key, attempt }) }],
    } }] }],
  });
  await receive('read', 1); assert.equal(row.status, 'Sending');
  await receive('read', 2, 'other'); assert.equal(row.status, 'Sending');
  await receive('read', 2, 'account', 'other'); assert.equal(row.status, 'Sending');
  await receive('read', 2, 'account', 'phone', '{}'); assert.equal(row.status, 'Sending');
  await receive('delivered'); assert.equal(row.status, 'Delivered');
  await receive('sent'); assert.equal(row.status, 'Delivered');
  await receive('failed'); assert.equal(row.status, 'Delivered');
  await receive('read'); assert.equal(row.status, 'Read');
  await receive('delivered'); assert.equal(row.status, 'Read');
  await receive('read'); assert.equal(row.status, 'Read');
  row.status = 'Sent'; await receive('failed'); assert.equal(row.status, 'Failed');
  await receive('sent'); assert.equal(row.status, 'Failed');
});
