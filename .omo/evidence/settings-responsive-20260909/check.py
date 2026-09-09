import json
import sys
import threading
from itertools import product
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / 'tests'))
from cutout_ui_harness import cep_script
OUT = ROOT / '.omo/evidence/settings-responsive-20260909'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
results = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1000, 'height': 819})
    page.add_init_script(cep_script())
    page.route('**/license-bridge-client.js', lambda route: route.fulfill(content_type='application/javascript', body="window.TFAgentLicenseBridge={request:async()=>({status:{state:'ACTIVE_ONLINE',allowed:true,enforcementEnabled:true,expiresAt:'2099-12-31T00:00:00Z'}})};"))
    page.on('pageerror', lambda e: print(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/client/index.html')
    page.wait_for_function("document.body.dataset.licenseAccess === 'allowed'")
    page.locator('#settingsButton').click(timeout=3000)
    for width, height, language in product([360, 375, 417, 620, 621, 768, 1280], [520, 819], ['ko', 'en', 'ja']):
        page.set_viewport_size({'width': width, 'height': height})
        page.locator('#settingsGeneralTab').click()
        page.locator('#uiLanguageSelect').select_option(language)
        for tab in ['Setup', 'General', 'Account', 'Api']:
            page.locator(f'#settings{tab}Tab').click()
            metrics = page.locator('#settingsPanel').evaluate('''panel => {
              const visible = n => n.getBoundingClientRect().width > 0 && n.getBoundingClientRect().height > 0;
              const nodes = [...panel.querySelectorAll('button, input, select')].filter(visible);
              const overlaps = [];
              for (let i=0;i<nodes.length;i++) for(let j=i+1;j<nodes.length;j++) {
                // Scrolled content is clipped by its scroll owner, not painted over the header.
                if(nodes[i].closest('.settings-tab-content') !== nodes[j].closest('.settings-tab-content')) continue;
                const a=nodes[i].getBoundingClientRect(), b=nodes[j].getBoundingClientRect();
                if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
                  overlaps.push([nodes[i].id || nodes[i].textContent, nodes[j].id || nodes[j].textContent]);
              }
              const content=panel.querySelector('.settings-tab-content');
              const clipped=nodes.filter(n=>n.scrollWidth>n.clientWidth+2 && n.tagName==='BUTTON').map(n=>n.id||n.textContent);
              return {overlaps, clipped, overflow:content.scrollWidth-content.clientWidth};
            }''')
            results.append({'width':width, 'height':height, 'language':language, 'tab':tab, **metrics})
            last = page.locator('.settings-tab-panel:not([hidden]) button:visible, .settings-tab-panel:not([hidden]) select:visible').last
            last.scroll_into_view_if_needed()
            assert last.evaluate('n => {const r=n.getBoundingClientRect(); const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return n===hit || n.contains(hit)}'), (width,height,language,tab)
            if width in [375, 1280] and language == 'ko':
                page.locator('#settingsPanel').screenshot(path=str(OUT / f'{sys.argv[1]}-{tab}-{width}-{height}.png'))
    failures = [r for r in results if r['overlaps'] or r['clipped'] or r['overflow'] > 1]
    print(json.dumps({'cases':len(results), 'failures':failures}, ensure_ascii=False, indent=2))
    (OUT / f'{sys.argv[1]}.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
    browser.close()
server.shutdown()
assert not failures, failures
