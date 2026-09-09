const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.argv[2]);
const ROOT = path.resolve(__dirname, '../..');
const report = { backend: 'Simulated license transport; full real panel HTML, CSS, JS, Chrome and CEP preview fixture', checks: [], errors: [] };
const mock = `window.__qaStatus={state:'UNLINKED',allowed:false,enforcementEnabled:true,backendConfigured:true};window.__qaHold=new Promise(r=>window.__qaRelease=r);window.__qaFail=false;window.__qaUrls=[];window.cep=window.cep||{};window.cep.util=window.cep.util||{};window.cep.util.openURLInDefaultBrowser=u=>window.__qaUrls.push(u);window.TFAgentLicenseBridge={request:async function(p){await window.__qaHold;if(window.__qaFail)throw new Error('로컬 라이선스 서비스 파일이 없습니다. 개발 설치를 다시 실행하세요.');if(p.endsWith('/pair'))window.__qaStatus={state:'ACTIVE_ONLINE',allowed:true,enforcementEnabled:true,expiresAt:'2026-12-31T00:00:00Z'};if(p.endsWith('/disconnect'))window.__qaStatus={state:'UNLINKED',allowed:false};return{ok:true,status:window.__qaStatus}}};`;
(async () => {
 const browser = await chromium.launch({channel:'chrome',headless:true});
 const page = await browser.newPage({viewport:{width:1049,height:1302}});
 await page.addInitScript({path:path.join(ROOT,'tests/fixtures/dev-preview-cep-mock.js')});
 await page.route('**/*', async route => {
  const pathname = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//,'');
  if(pathname.endsWith('license-bridge-client.js'))return route.fulfill({contentType:'text/javascript',body:mock});
  const file=path.resolve(ROOT,pathname);
  if(file.startsWith(ROOT+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
  return route.fulfill({status:204,body:''});
 });
 page.on('pageerror', e=>report.errors.push(e.message));
 const check=async(name,condition)=>{assert.ok(await condition,name);report.checks.push(name)};
 const locked=async()=>{
  await check('account-only visible',page.locator('#licenseAccessScreen').isVisible());
  await check('tool sidebar hidden',page.locator('.tool-sidebar').isHidden());
  await check('normal settings tabs hidden',page.locator('#settingsTabList').isHidden());
 };
 try {
  await page.goto('http://127.0.0.1:18899/client/index.html');
  await page.waitForFunction('!!window.__qaRelease');
  await locked();
  await page.screenshot({path:path.join(__dirname,'01-boot-1049.png')});
  await page.evaluate('__qaRelease()');
  await page.waitForFunction("document.querySelector('#licenseSettingsRoot').dataset.state==='UNLINKED'");
  await locked();
  await page.locator('#licenseOpenAccountButton').click();
  await check('fixed site URL opens',page.evaluate("__qaUrls[0]==='https://second.moducalc.com/account?tab=devices'"));
  for(const width of [320,375,768,1280]){
   await page.setViewportSize({width,height:760});
   await check('no overflow '+width,page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#licenseAccessScreen").scrollWidth<=innerWidth'));
   await page.screenshot({path:path.join(__dirname,`02-unlinked-${width}.png`)});
  }
  await page.locator('#licensePairingCodeInput').focus();
  for(let i=0;i<12;i++){
   await page.keyboard.press('Tab');
   await check('keyboard remains in gate '+i,page.evaluate("!!document.activeElement.closest('#licenseAccessScreen') || document.activeElement===document.body"));
  }
  await page.locator('#licensePairingCodeInput').fill('QA-SIMULATED');
  await page.locator('#licensePairButton').click();
  await page.waitForFunction("document.body.dataset.licenseAccess==='allowed'");
  await check('valid license reveals tools',page.locator('.tool-sidebar').isVisible());
  await check('single reused account form',page.locator('#licensePairingForm').count().then(n=>n===1));
  await page.locator('#settingsButton').click();
  await page.locator('#settingsAccountTab').click();
  await check('authenticated account settings usable',page.locator('#licenseDisconnectButton').isVisible());
  await page.screenshot({path:path.join(__dirname,'03-authenticated.png')});
  page.once('dialog',d=>d.accept());
  await page.locator('#licenseDisconnectButton').click();
  await page.waitForFunction("document.body.dataset.licenseAccess==='locked'");
  await locked();
  await page.evaluate('__qaFail=true');
  await page.locator('#licenseRefreshButton').click();
  await page.waitForFunction("document.querySelector('#licenseSettingsRoot').dataset.state==='SERVICE_ERROR'");
  await check('actionable service error visible',page.locator('#licenseStateMessage').innerText().then(t=>t.includes('개발 설치')));
  await check('website recovery visible on failure',page.locator('#licenseOpenAccountButton').isVisible());
  await page.setViewportSize({width:1049,height:1302});
  await page.screenshot({path:path.join(__dirname,'04-service-error-1049.png')});
  await page.evaluate("dispatchEvent(new CustomEvent('tf-agent:license-status',{detail:{state:'ACTIVE_ONLINE',allowed:true}}));dispatchEvent(new CustomEvent('tf-agent:license-status',{detail:{state:'REVOKED',allowed:false}}))");
  await locked();
  report.passed=report.errors.length===0;
 } catch(e){report.failure=e.stack;report.passed=false;}
 await browser.close();
 fs.writeFileSync(path.join(__dirname,'browser-qa.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 process.exitCode=report.passed?0:1;
})();
