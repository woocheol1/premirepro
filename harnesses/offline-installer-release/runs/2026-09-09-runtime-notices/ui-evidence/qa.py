import json, mimetypes
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path.cwd(); OUT=Path(__file__).parent
mock=(ROOT/'tests/fixtures/dev-preview-tts-qa-node-mock.js').read_text(encoding='utf-8')
mock=mock.replace('if (moduleName === "buffer")', 'if (moduleName === "zlib") return {}; if (moduleName === "buffer")')
mock=mock.replace('return !!recordFor(normalized)', 'if (/nvidia-smi/i.test(normalized)) return false; return !!recordFor(normalized)')
mock=mock.replace('if (String(command).toLowerCase().indexOf("where") !== -1) {','if (args && args[0] === "nvidia-smi") throw new Error("synthetic QA: nvidia-smi not found"); if (String(command).toLowerCase().indexOf("where") !== -1) {')
mock += '(function(){var original=window.require;window.require=function(name){var result=original(name);if(name==="path")result.win32=result;return result;};})();'
(OUT/'synthetic-node-mock.js').write_text(mock,encoding='utf-8')
report={'scope':'Real Chrome + real frontend handlers, synthetic CEP/Node no-NVIDIA fixture. Not host GPU or Premiere execution.', 'states':[], 'pageErrors':[]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True)
 page=browser.new_page(viewport={'width':1280,'height':900})
 page.on('pageerror',lambda e:report['pageErrors'].append(e.stack))
 def route(r):
  from urllib.parse import urlparse,unquote
  path=unquote(urlparse(r.request.url).path)
  if path=='/mock-node.js':return r.fulfill(body=mock,content_type='text/javascript')
  if path=='/mock-cep.js':return r.fulfill(body=(ROOT/'tests/fixtures/dev-preview-cep-mock.js').read_text(encoding='utf-8'),content_type='text/javascript')
  file=ROOT/'client'/path.lstrip('/')
  if path=='/':file=ROOT/'client/index.html'
  if not file.is_file():return r.fulfill(status=204,body='')
  if file.name=='index.html':
   html=file.read_text(encoding='utf-8').replace('<script src="./lib/CSInterface.js"></script>','<script src="/mock-node.js"></script><script src="/mock-cep.js"></script><script src="./lib/CSInterface.js"></script>')
   return r.fulfill(body=html,content_type='text/html; charset=utf-8')
  return r.fulfill(body=file.read_bytes(),content_type=mimetypes.guess_type(str(file))[0] or 'application/octet-stream')
 page.route('**/*',route)
 page.goto('http://127.0.0.1:49387/index.html?ttsQa=1',wait_until='networkidle')
 page.wait_for_selector('body.app-ready')
 page.evaluate("document.getElementById('tfAgentDevPreviewBadge').style.cssText += ';top:0;bottom:auto;pointer-events:none'")
 report['previewBadgeAdjustment']='QA-only badge placed at top so original diagnostic is not covered; production styles untouched.'
 page.locator('#ttsToolButton').click()
 page.locator('[data-tts-subtab=generate]').click()
 page.locator('#ttsScriptInput').fill('안녕하세요. GPU 오류 안내 확인입니다.')
 page.locator('#generateTtsButton').click()
 page.wait_for_function("document.querySelector('#ttsStatus').getAttribute('role') === 'alert'")
 report['generationFailure']=page.locator('#ttsStatus').inner_text()
 report['generationDisabledAfterFailure']=page.locator('#generateTtsButton').is_disabled()
 assert 'NVIDIA' in report['generationFailure'], report['generationFailure']
 for width in [375,768,1280]:
  page.set_viewport_size({'width':width,'height':900})
  for locale in ['ko','en','ja']:
   page.evaluate('(locale)=>TFAgentI18n.setLocale(locale)',locale)
   page.locator('#ttsStatus').scroll_into_view_if_needed()
   state=page.locator('#ttsStatus').evaluate('(el)=>({text:el.textContent,role:el.role,live:el.getAttribute("aria-live"),width:el.clientWidth,scrollWidth:el.scrollWidth,height:el.clientHeight,scrollHeight:el.scrollHeight,original:el.__tfAgentRuntimeError})')
   state.update(viewportWidth=width,locale=locale)
   report['states'].append(state)
   page.screenshot(path=str(OUT/f'tts-no-gpu-{locale}-{width}.png'))
   assert state['original'] in state['text']
   assert state['scrollWidth']<=state['width']+1,state
 page.evaluate('window.qaMutations=0; window.qaObserver=new MutationObserver(ms=>window.qaMutations+=ms.length); qaObserver.observe(document.querySelector("#ttsStatus"),{subtree:true,childList:true,characterData:true})')
 page.wait_for_timeout(700)
 report['idleStatusMutations']=page.evaluate('qaMutations')
 assert report['idleStatusMutations']==0
 report['issueSamples']=page.evaluate('''()=>Object.fromEntries(['NVIDIA GPU was not detected. Check nvidia-smi and the NVIDIA driver.','CUDA out of memory','LoadLibrary failed: cudnn64_9.dll','ModuleNotFoundError: No module named supertonic','Unable to open model.bin','PyTorch CUDA runtime is not available'].map(s=>[s,{issue:TFAgentI18n.runtimeIssue(s),ko:TFAgentI18n.formatRuntimeError(s,'ko'),en:TFAgentI18n.formatRuntimeError(s,'en'),ja:TFAgentI18n.formatRuntimeError(s,'ja')}]))''')
 page.locator('#subtitleToolButton').click()
 page.wait_for_timeout(600)
 page.evaluate("document.querySelector('#subtitleDetail').classList.remove('sequence-workflow-pending')")
 page.evaluate("TFAgentI18n.setRuntimeError(document.querySelector('#subtitleStatus'), 'WhisperX failed: LoadLibrary failed: cudnn64_9.dll')")
 report['subtitleScope']='Direct real i18n status renderer call, synthetic DLL error; sequence gate CSS removed for render capture; not actual subtitle generate handler.'
 report['subtitleStates']=[]
 for width in [375,768,1280]:
  page.set_viewport_size({'width':width,'height':900})
  for locale in ['ko','en','ja']:
   page.evaluate('(locale)=>TFAgentI18n.setLocale(locale)',locale)
   page.locator('#subtitleStatus').scroll_into_view_if_needed(timeout=2000)
   state=page.locator('#subtitleStatus').evaluate('(el)=>({text:el.textContent,width:el.clientWidth,scrollWidth:el.scrollWidth,original:el.__tfAgentRuntimeError})')
   state.update(viewportWidth=width,locale=locale)
   assert state['original'] in state['text']
   assert state['scrollWidth']<=state['width']+1
   report['subtitleStates'].append(state)
   page.screenshot(path=str(OUT/f'subtitle-dll-{locale}-{width}.png'))
 page.locator('#utilityToolButton').click()
 page.locator('#utilityCutoutTabButton').click()
 page.evaluate("TFAgentI18n.setRuntimeError(document.querySelector('#cutoutStatus'), 'GPU fallback: CUDAExecutionProvider failed to initialize')")
 report['cutoutScope']='Injected successful CPU fallback diagnostic rendered by real i18n API; not actual image inference.'
 report['cutoutStates']=[]
 for locale in ['ko','en','ja']:
  page.evaluate('(locale)=>TFAgentI18n.setLocale(locale)',locale)
  page.locator('#cutoutStatus').scroll_into_view_if_needed()
  state=page.locator('#cutoutStatus').evaluate('(el)=>({text:el.textContent,width:el.clientWidth,scrollWidth:el.scrollWidth,original:el.__tfAgentRuntimeError})')
  state.update(locale=locale)
  report['cutoutStates'].append(state)
  page.screenshot(path=str(OUT/f'cutout-fallback-{locale}.png'))
 report['sourceSha256']={str(f):__import__('hashlib').sha256((ROOT/f).read_bytes()).hexdigest() for f in ['client/index.js','client/i18n.js','client/styles.css','client/cutout-controller.js']}
 browser.close()
report['passed']=not report['pageErrors'] and not report['generationDisabledAfterFailure']
(OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False))
