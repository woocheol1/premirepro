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
  page.wait_for_function("document.querySelector('#licenseSettingsRoot').dataset.state==='UNLINKED'")
  for code,message in [('LICENSE_NETWORK_ERROR','라이선스 서버에 연결하지 못했습니다.'),('PROTOCOL_ERROR','인증 서버 응답의 license.startsAt 항목을 확인하지 못했습니다. 연결 코드가 이미 사용되었을 수 있으니 웹에서 기기 연결 상태를 확인하세요.')]:
   page.evaluate("v=>{window.__qaStatus={state:'SERVICE_ERROR',allowed:false,errorCode:v.code,message:v.message};dispatchEvent(new CustomEvent('tf-agent:license-status',{detail:window.__qaStatus}))}",{'code':code,'message':message})
   assert page.locator('#licenseStateMessage').inner_text()==message
   assert page.locator('.tool-sidebar').is_hidden()
   assert page.locator('#licenseOpenAccountButton').is_visible()
   report['checks'][code]=True
  page.screenshot(path=OUT/'diagnostic-gate.png')
  report['passed']=not report['pageErrors']
 finally:
  browser.close()
  (OUT/'browser-qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False))
