const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const crypto = require('node:crypto');
function load(path, imports, env = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,
    {module,exports:module.exports,require:n=>{if(n in imports)return imports[n];throw Error(n)},process:{env},Buffer,URL,Date,Uint8Array,console});
  return module.exports;
}
const links = load('lib/notification-links.ts', {'./auth': {hmac:(k,t)=>crypto.createHmac('sha256',k).update(t).digest('hex'),equal:(a,b)=>a===b}}, {NOTIFICATION_LINK_SECRET:'a'.repeat(64), SITE_URL:'https://example.test'});
test('notification credentials bind registration, scope and expiry',()=>{
 const now=Date.now(), id='MZ27-123456789ABC';
 const token=links.linkToken(id,'registration',now);
 assert.equal(links.validLinkToken(id,'registration',token,now),true);
 assert.equal(links.validLinkToken('MZ27-ABCDEF123456','registration',token,now),false);
 assert.equal(links.validLinkToken(id,'receipt',token,now),false);
 assert.equal(links.validLinkToken(id,'registration',token+'0',now),false);
 assert.equal(links.validLinkToken(id,'registration',token,now+91*86400000),false);
 assert.ok(links.notificationLinks(id).visit.startsWith('https://example.test/status#'));
});
test('receipt requires payment and produces readable PDF',async()=>{
 const pdfLib=require('pdf-lib');
 const {paymentReceipt}=load('lib/receipt.ts', {'pdf-lib':pdfLib,'./event-config':{event:{host:'Mazel',name:'Expo'}}});
 await assert.rejects(paymentReceipt({payment_status:'Unpaid'}));
 const data=await paymentReceipt({id:'MZ27-123456789ABC',business:'Test business',name:'Sample',payment_status:'Paid',payment_id:'pay_example',amount:100,paid_at:'2027-01-01T00:00:00Z'});
 const doc=await pdfLib.PDFDocument.load(data);
 assert.equal(doc.getPageCount(),1);
});
