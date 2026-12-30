const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { randomBytes, createHmac } = require("node:crypto");
const { mkdirSync, readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const root = resolve(__dirname, "..");
const port = 3117,
  base = `http://localhost:${port}`;
const dataDir = resolve(root, "data", "test-" + Date.now());
const password = randomBytes(20).toString("hex"),
  webhookSecret = randomBytes(20).toString("hex");
mkdirSync(resolve(root, "docs/screenshots"), { recursive: true });
const server = spawn(
  process.execPath,
  [
    resolve(root, "node_modules/next/dist/bin/next"),
    "dev",
    "--port",
    String(port),
  ],
  {
    cwd: root,
    env: {
      ...process.env,
      ADMIN_PASSWORD: password,
      EVENT_DATA_DIR: dataDir,
      EVENT_WHATSAPP_MODE: "simulation",
      RAZORPAY_KEY_ID: "rzp_test_localfixture",
      RAZORPAY_KEY_SECRET: "local-fixture-only",
      RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  },
);
let logs = "";
server.stdout.on("data", (b) => (logs += b));
server.stderr.on("data", (b) => (logs += b));
const results = [];
const pass = (s) => {
  results.push(s);
  console.log("PASS " + s);
};
async function post(body, token, cookie) {
  return fetch(base + "/api/portal", {
    method: "POST",
    headers: {
      Origin: base,
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}
let browser, db;
(async () => {
  try {
    for (let n = 0; n < 90; n++) {
      try {
        const r = await fetch(base);
        if (r.ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
      if (n === 89) throw Error("Server did not start");
    }
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
    browser = await chromium.launch({
      headless: true,
      channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    await page.waitForLoadState("networkidle");
    assert.match(await page.locator("h1").innerText(), /Eight states/);
    await page.screenshot({
      path: resolve(root, "docs/screenshots/home-desktop.png"),
      fullPage: true,
    });
    pass("Desktop homepage renders event content");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: resolve(root, "docs/screenshots/home-mobile.png"),
      fullPage: true,
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    pass("Mobile homepage has no horizontal overflow");
    await page.goto(base + "/register");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    assert.equal(
      await page.locator(".panel-heading h2").innerText(),
      "Let’s start with you.",
    );
    pass("Empty form cannot advance");
    await page.getByLabel("Full name", { exact: true }).fill("Demo Vendor");
    await page
      .getByLabel("Email address", { exact: true })
      .fill("vendor@example.com");
    await page.getByLabel("Mobile number", { exact: true }).fill("9876543210");
    await page
      .getByRole("button", { name: "Use my mobile number for WhatsApp" })
      .click();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    assert.equal(await page.locator("select[name=state] option").count(), 9);
    await page
      .getByLabel("Business / organisation name")
      .fill("Brahmaputra Craft Collective");
    await page
      .getByLabel("Vendor category")
      .selectOption("Handicrafts & Artifacts");
    await page.getByLabel("State", { exact: true }).selectOption("Assam");
    await page
      .getByLabel("District", { exact: true })
      .fill("Kamrup Metropolitan");
    await page
      .getByLabel("Complete business address")
      .fill("Demo business address, Guwahati, Assam 781001");
    await page
      .getByLabel("Product / business description")
      .fill("Handmade bamboo homeware and woven textiles from Assam.");
    await page.getByLabel("Number of representatives").fill("2");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    assert.match(await page.locator("p[role=alert]").innerText(), /document/);
    pass("Uploads required before review");
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=",
      "base64",
    );
    await page.getByLabel("Business document", { exact: true }).setInputFiles({
      name: "business.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\nDemo assessment document\n%%EOF"),
    });
    await page
      .getByLabel("Product images", { exact: true })
      .setInputFiles([
        { name: "product.png", mimeType: "image/png", buffer: png },
      ]);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.screenshot({
      path: resolve(root, "docs/screenshots/registration-mobile.png"),
      fullPage: true,
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page
      .getByRole("button", { name: "Save & continue to payment" })
      .click();
    await page.waitForURL("**/status**");
    await page
      .getByRole("heading", { name: "Awaiting payment", exact: true })
      .waitFor();
    const access = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("mazel-access")),
    );
    assert(access.id && access.token);
    pass("Complete mobile registration saves and displays reference");
    let r = await fetch(base + "/api/portal?id=" + access.id);
    assert.equal(r.status, 401);
    r = await fetch(base + "/api/portal?action=admin");
    assert.equal(r.status, 401);
    r = await fetch(base + "/api/portal?action=export");
    assert.equal(r.status, 401);
    pass("Private registration, admin and export reject unauthorised access");
    r = await fetch(base + "/api/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login", password }),
    });
    assert.equal(r.status, 403);
    pass("Mutation rejects missing origin");
    r = await post({ action: "login", password: "wrong" });
    assert.equal(r.status, 401);
    r = await post({ action: "login", password });
    assert.equal(r.status, 200);
    const cookie = r.headers.get("set-cookie").split(";")[0];
    assert.match(r.headers.get("set-cookie"), /HttpOnly/);
    pass("Admin authentication and protected session cookie");
    db = new DatabaseSync(resolve(dataDir, "portal.sqlite"));
    const saved = db
      .prepare("SELECT * FROM registrations WHERE id=?")
      .get(access.id);
    assert(!JSON.stringify(saved).includes(access.token));
    const submission = saved.submission_key;
    function form(key = submission) {
      const f = new FormData();
      f.set("token", access.token);
      f.set("submission", key);
      return f;
    }
    r = await fetch(base + "/api/portal", {
      method: "POST",
      headers: { Origin: base },
      body: form(),
    });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).id, access.id);
    assert.equal(
      db.prepare("SELECT count(*) AS n FROM registrations").get().n,
      1,
    );
    pass("Duplicate submission returns same registration");
    r = await fetch(base + "/api/portal", {
      method: "POST",
      headers: { Origin: base },
      body: form(crypto.randomUUID()),
    });
    assert.equal(r.status, 400);
    pass("Server rejects invalid application fields");
    for (const [name, bytes] of [
      ["forged.png", Buffer.from("not an image")],
      ["oversized.png", Buffer.alloc(5 * 1024 * 1024 + 1)],
    ]) {
      const f = form(crypto.randomUUID());
      for (const [k, v] of Object.entries(JSON.parse(saved.details)))
        f.set(k, String(v));
      f.set("consent", "yes");
      f.set(
        "document",
        new Blob([Buffer.from("%PDF-1.4 demo")], { type: "application/pdf" }),
        "business.pdf",
      );
      f.set("images", new Blob([bytes], { type: "image/png" }), name);
      const rejected = await fetch(base + "/api/portal", {
        method: "POST",
        headers: { Origin: base },
        body: f,
      });
      assert.equal(rejected.status, 400);
    }
    pass("Server rejects forged and oversized uploads");

    const upload = db.prepare("SELECT id FROM uploads LIMIT 1").get();
    r = await fetch(base + "/api/files/" + upload.id);
    assert.equal(r.status, 401);
    r = await fetch(base + "/api/files/" + upload.id, {
      headers: { Cookie: cookie },
    });
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-disposition"), /attachment/);
    pass("Uploads require admin access and download safely");
    r = await post(
      {
        action: "status",
        id: access.id,
        status: "Confirmed",
        reason: "Testing unpaid restriction",
      },
      null,
      cookie,
    );
    assert.equal(r.status, 400);
    pass("Admin cannot confirm unpaid registration");
    // Locally signed webhook fixtures verify handlers; they are not a real gateway payment.
    db.prepare("UPDATE registrations SET order_id=? WHERE id=?").run(
      "order_fixture",
      access.id,
    );
    async function hook(status, amount = 100, valid = true) {
      const payload = JSON.stringify({
        event: "payment." + status,
        payload: {
          payment: {
            entity: {
              id: "pay_fixture",
              order_id: "order_fixture",
              status,
              amount,
              currency: "INR",
            },
          },
        },
      });
      return fetch(base + "/api/razorpay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-razorpay-signature": valid
            ? createHmac("sha256", webhookSecret).update(payload).digest("hex")
            : "invalid",
        },
        body: payload,
      });
    }
    r = await hook("captured", 100, false);
    assert.equal(r.status, 401);
    r = await hook("captured", 200);
    assert.equal(r.status, 409);
    pass("Webhook rejects invalid signature and mismatched amount");
    r = await hook("failed");
    assert.equal(r.status, 200);
    assert.equal(
      db.prepare("SELECT payment_status FROM registrations").get()
        .payment_status,
      "Failed",
    );
    r = await hook("authorized");
    assert.equal(r.status, 200);
    assert.equal(
      db.prepare("SELECT payment_status FROM registrations").get()
        .payment_status,
      "Pending",
    );
    pass("Failed and pending gateway updates recorded");
    await page.close();
    r = await hook("captured");
    assert.equal(r.status, 200);
    r = await hook("captured");
    assert.equal(r.status, 200);
    assert.equal(
      db.prepare("SELECT status FROM registrations").get().status,
      "Confirmed",
    );
    assert.equal(
      db
        .prepare("SELECT count(*) AS n FROM notifications WHERE kind='paid'")
        .get().n,
      1,
    );
    pass("Browser-independent capture confirms once despite repeated webhook");
    r = await hook("failed");
    assert.equal(r.status, 200);
    assert.equal(
      db.prepare("SELECT payment_status FROM registrations").get()
        .payment_status,
      "Paid",
    );
    pass("Late failure cannot downgrade paid registration");
    const adminPage = await context.newPage();
    await adminPage.setViewportSize({ width: 1440, height: 1000 });
    await adminPage.goto(base + "/admin");
    await adminPage.getByLabel("Administrator password").fill(password);
    await adminPage
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await adminPage
      .getByText("Brahmaputra Craft Collective", { exact: true })
      .waitFor();
    await adminPage.screenshot({
      path: resolve(root, "docs/screenshots/admin-desktop.png"),
      fullPage: true,
    });
    await adminPage.getByLabel("Search registrations").fill("no match");
    await adminPage
      .getByRole("heading", { name: "No registrations to display." })
      .waitFor();
    await adminPage.getByRole("button", { name: "Clear filters" }).click();
    await adminPage.getByRole("button", { name: "View", exact: true }).click();
    await adminPage.getByRole("dialog").waitFor();
    await adminPage
      .getByLabel("Status", { exact: true })
      .selectOption("Cancelled");
    await adminPage
      .getByLabel("Reason for change")
      .fill("Vendor requested cancellation for demonstration.");
    await adminPage
      .getByRole("button", { name: "Save status", exact: true })
      .click();
    await adminPage
      .getByText("Confirmed → Cancelled", { exact: true })
      .waitFor();
    pass("Admin search, detail, status change and audit history work");
    await adminPage.keyboard.press("Escape");
    await adminPage.getByRole("dialog").waitFor({ state: "detached" });
    await adminPage.setViewportSize({ width: 390, height: 844 });
    await adminPage.screenshot({
      path: resolve(root, "docs/screenshots/admin-mobile.png"),
      fullPage: true,
    });
    assert(
      await adminPage.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    pass("Admin mobile view fits viewport and dialog supports Escape");
    r = await fetch(base + "/api/portal?action=export&state=Assam", {
      headers: { Cookie: cookie },
    });
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Brahmaputra Craft Collective/);
    pass("Filtered CSV export contains registration");
    r = await fetch(base + "/api/portal?action=admin&state=Sikkim", {
      headers: { Cookie: cookie },
    });
    assert.equal((await r.json()).registrations.length, 0);
    r = await post({ action: "logout" }, null, cookie);
    assert.equal(r.status, 200);
    r = await fetch(base + "/api/portal?action=admin", {
      headers: { Cookie: cookie },
    });
    assert.equal(r.status, 401);
    pass("State filter and logout session invalidation work");

    await new Promise((r) => setTimeout(r, 5500));
    assert(
      db.prepare("SELECT id FROM notifications WHERE status='Simulated'").get(),
    );
    pass("WhatsApp simulation processes persisted notifications");
    const statusPage = await context.newPage();
    await statusPage.goto(`${base}/status#${access.id}.${access.token}`);
    await statusPage
      .getByRole("heading", { name: "Cancelled", exact: true })
      .waitFor();
    await statusPage.screenshot({
      path: resolve(root, "docs/screenshots/status-desktop.png"),
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    pass("Vendor flow has no JavaScript runtime errors");
    console.log(
      JSON.stringify({
        checks: results.length,
        database: dataDir,
        limitations:
          "Webhook fixtures are local simulation. Real Razorpay sandbox checkout still requires a manual gateway demonstration.",
      }),
    );
  } finally {
    if (db) db.close();
    if (browser) await browser.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  console.error(logs.slice(-8000));
  process.exitCode = 1;
});
