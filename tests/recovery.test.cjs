const {spawn}=require('node:child_process');
const {readdirSync}=require('node:fs');
const {resolve}=require('node:path');
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'..');
const latest=readdirSync(resolve(root,'data')).filter(n=>n.startsWith('test-')).sort().at(-1);
assert(latest,'Run portal.test.cjs first');
const password=randomBytes(20).toString('hex');
const base='http://localhost:3117';
const server=spawn(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'start','--port','3117'],{cwd:root,env:{...process.env,EVENT_DATA_DIR:resolve(root,'data',latest),ADMIN_PASSWORD:password,EVENT_WHATSAPP_MODE:'simulation',RAZORPAY_KEY_ID:'rzp_test_localfixture',RAZORPAY_KEY_SECRET:'local-fixture-only'},stdio:['ignore','pipe','pipe'],windowsHide:true});
let browser,logs='';server.stdout.on('data',b=>logs+=b);server.stderr.on('data',b=>logs+=b);
(async()=>{try{
for(let i=0;i<30;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,500));}
const login=await fetch(base+'/api/portal',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({action:'login',password})});assert.equal(login.status,200);
const cookie=login.headers.get('set-cookie').split(';')[0];
const res=await fetch(base+'/api/portal?action=admin',{headers:{Cookie:cookie}});const data=await res.json();assert.equal(data.registrations.length,1);assert.equal(data.registrations[0].status,'Cancelled');assert.equal(data.registrations[0].payment_status,'Paid');console.log('PASS Registration and verified payment persist after restarting the application');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL||'msedge'});
const page=await browser.newPage({viewport:{width:820,height:1180}});await page.goto(base);await page.waitForLoadState('networkidle');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resolve(root,'docs/screenshots/home-tablet.png'),fullPage:true});
await page.goto(base+'/register');await page.waitForLoadState('networkidle');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resolve(root,'docs/screenshots/registration-tablet.png'),fullPage:true});console.log('PASS Tablet homepage and registration fit viewport');
await page.goto(base+'/admin');await page.getByLabel('Administrator password').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByText('Brahmaputra Craft Collective',{exact:true}).waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:resolve(root,'docs/screenshots/admin-tablet.png'),fullPage:true});console.log('PASS Tablet administration fits viewport');
}finally{if(browser)await browser.close();server.kill();}})().catch(e=>{console.error(e);console.error(logs);process.exitCode=1;});
