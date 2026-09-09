from pathlib import Path
import json, mimetypes, hashlib
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).resolve().parent
MOCK='''window.__qaCalls=[]; window.__qaStatus={state:'UNLINKED',allowed:false,enforcementEnabled:true,backendConfigured:true,hasSession:false,accountUrl:'https://example.invalid/account',deviceManagementUrl:'https://example.invalid/devices'};
window.TFAgentLicenseBridge={request:async function(path,options){window.__qaCalls.push({path,options}); if(path.endsWith('/pair')) window.__qaStatus={...window.__qaStatus,state:'ACTIVE_ONLINE',allowed:true,hasSession:true,expiresAt:'2026-12-31T00:00:00Z',lastVerifiedAt:'2026-09-09T01:00:00Z',offlineGraceEndsAt:'2026-09-12T01:00:00Z'}; if(path.endsWith('/disconnect')) window.__qaStatus={...window.__qaStatus,state:'UNLINKED',allowed:false,hasSession:false}; return {ok:true,status:window.__qaStatus};}};'''
report={'backend':'SIMULATED license bridge transport; actual client HTML/CSS/JS and existing CEP preview fixture','checks':{},'pageErrors':[],'consoleErrors':[]}
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',headless=True)
 page=browser.new_page(viewport={'width':420,'height':760})
 page.add_init_script((ROOT/'tests/fixtures/dev-preview-cep-mock.js').read_text(encoding='utf-8'))
 def route(r):
  path=unquote(urlparse(r.request.url).path).lstrip('/')
  if path.endswith('license-bridge-client.js'): return r.fulfill(content_type='text/javascript; charset=utf-8',body=MOCK)
  if path=='favicon.ico': return r.fulfill(status=204,body='')
  file=(ROOT/path).resolve()
  if file.is_relative_to(ROOT) and file.is_file(): return r.fulfill(content_type=(mimetypes.guess_type(str(file))[0] or 'application/octet-stream')+'; charset=utf-8',body=file.read_bytes())
  return r.fulfill(status=404,body='QA file not found')
 page.route('**/*',route)
 page.on('pageerror',lambda e:report['pageErrors'].append(str(e)))
 page.on('console',lambda m:report['consoleErrors'].append(m.text) if m.type=='error' else None)
 try:
  page.goto('http://127.0.0.1:18899/client/index.html',wait_until='networkidle')
  page.wait_for_selector('body.app-ready')
  page.wait_for_function("document.querySelector('#licenseSettingsRoot').dataset.state==='UNLINKED'")
  report['checks']['firstRunAccountAutoOpened']=page.locator('#settingsPanel').evaluate("e=>e.classList.contains('open')") and page.locator('#settingsAccountTab').get_attribute('aria-selected')=='true'
  page.wait_for_timeout(350)
  page.screenshot(path=OUT/'01-unlinked-420.png')
  page.locator('#licensePairingCodeInput').fill('SIMULATED-QA-CODE')
  page.locator('#licenseDeviceNameInput').fill('테스트 편집실 PC')
  page.locator('#licensePairButton').click()
  page.wait_for_function("document.querySelector('#licenseSettingsRoot').dataset.state==='ACTIVE_ONLINE'")
  report['checks']['pairConnected']=page.locator('#licenseStateBadge').inner_text()
  report['checks']['pairCodeCleared']=page.locator('#licensePairingCodeInput').input_value()==''
  report['checks']['connectedMetadataVisible']=page.locator('#licenseMetadata').is_visible()
  page.wait_for_timeout(350)
  page.screenshot(path=OUT/'02-online-420.png')
  report['checks']['allowedOperation']=page.evaluate("async()=>{let ran=false;await TFAgentLicenseFeatureGuard.run(()=>{ran=true});return ran}")
  page.evaluate("window.__qaStatus={...window.__qaStatus,state:'ACTIVE_OFFLINE',allowed:true};dispatchEvent(new CustomEvent('tf-agent:license-status',{detail:window.__qaStatus}))")
  report['checks']['offlineBadge']=page.locator('#licenseStateBadge').inner_text()
  page.wait_for_timeout(350)
  page.screenshot(path=OUT/'03-offline-420.png')
  page.evaluate("window.__qaStatus={...window.__qaStatus,state:'EXPIRED',allowed:false};document.querySelector('#settingsPanel').classList.remove('open')")
  report['checks']['deniedOperation']=page.evaluate("async()=>{let ran=false,error='';try{await TFAgentLicenseFeatureGuard.run(()=>{ran=true})}catch(e){error=e.code} return {ran,error,accountOpen:document.querySelector('#settingsPanel').classList.contains('open'),accountSelected:document.querySelector('#settingsAccountTab').getAttribute('aria-selected')}}")
  report['checks']['expiredBadge']=page.locator('#licenseStateBadge').inner_text()
  page.wait_for_timeout(350)
  page.screenshot(path=OUT/'04-expired-420.png')
  page.set_viewport_size({'width':320,'height':640})
  page.wait_for_timeout(350)
  page.screenshot(path=OUT/'05-expired-320.png')
  report['checks']['narrowOverflow']=page.evaluate("({viewport:innerWidth,document:document.documentElement.scrollWidth,panel:document.querySelector('#settingsPanel').getBoundingClientRect().toJSON(),account:document.querySelector('#settingsAccountPanel').getBoundingClientRect().toJSON()})")
  count=page.evaluate("__qaCalls.filter(c=>c.path.endsWith('/verify')).length")
  page.evaluate("dispatchEvent(new Event('online'))")
  page.wait_for_function("n=>__qaCalls.filter(c=>c.path.endsWith('/verify')).length>n",arg=count)
  report['checks']['onlineRechecks']=True
  report['requests']=page.evaluate('__qaCalls')
 except Exception as e: report['failure']=str(e)
 finally:
  page.wait_for_timeout(350)
  page.screenshot(path=OUT/'last-state.png')
  browser.close()
report['sourceSha256']={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in ['client/index.html','client/index.js','client/license-settings.js','client/license-feature-guard.js']}
c=report['checks']
report['passed']=not report.get('failure') and not report['pageErrors'] and not report['consoleErrors'] and c.get('firstRunAccountAutoOpened') and c.get('pairCodeCleared') and c.get('connectedMetadataVisible') and c.get('allowedOperation') and c.get('onlineRechecks') and c.get('deniedOperation',{}).get('ran') is False and c.get('deniedOperation',{}).get('error')=='LICENSE_REQUIRED'
(OUT/'browser-qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False,indent=2))

raise SystemExit(0 if report['passed'] else 1)
