from pathlib import Path
import http.server
import json
import os
import sys
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path.cwd()
CLIENT = Path(os.environ.get('PANEL_CLIENT_DIR', str(ROOT / 'client')))
OUT = Path(os.environ.get('PANEL_QA_OUT', str(Path(__file__).parent)))
OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(ROOT / 'tests'))
import subtitle_split_merge_ui_harness as existing
from subtitle_split_merge_fixture import seed_subtitles

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(CLIENT), **kwargs)
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width':533, 'height':820})
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda error: errors.append(error.stack))
        page.add_init_script(existing.cep_mock_script())
        page.route('**/license-bridge-client.js', lambda route: route.fulfill(content_type='application/javascript', body='window.TFAgentLicenseBridge={request:async()=>({ok:true,status:{state:"ACTIVE_ONLINE",allowed:true}})};'))
        source = existing.inject_harness(CLIENT / 'index.js').replace('state: state,\n    setWorkspaceTab', 'captureHistory: function () { persistCurrentSubtitleHistoryRecord = function () { window.__savedSubtitle = JSON.parse(JSON.stringify(state.subtitleResult)); }; }, node: node,\n    state: state,\n    setWorkspaceTab')
        page.route('**/index.js', lambda route: route.fulfill(content_type='application/javascript', body=source))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
        page.wait_for_function('window.__TFAgentSubtitleSplitMergeHarness')
        seed_subtitles(page)
        page.evaluate(r'''() => {
            const h=window.__TFAgentSubtitleSplitMergeHarness;
            const entries=Array.from({length:38},(_,i)=>({index:i+1,start:i*4,end:i*4+3,text:'무료 영상과 이미지를 다운받는 방법을 확인합니다 '+(i+1)}));
            h.state.subtitleResult.processedEntries=entries;
            h.state.subtitleResult.processedSrt=window.TFAgentSubtitleNgModel.formatSrtEntries(entries);
            h.state.subtitleResult.subtitleVariants.processed={kind:'processed',entries,srt:h.state.subtitleResult.processedSrt,path:'fixture.srt'};
            h.state.subtitleResult.srtPath='fixture.srt';
            h.node.fs={writeFileSync:()=>{},readFileSync:()=>''};
            h.captureHistory();
            h.renderSubtitlePreviewForSelectedVariant();
            h.refreshSubtitleActionAvailability();
            window.TFAgentLicenseAccessScreen.render({state:'ACTIVE_ONLINE',allowed:true});
        }''')
        tabs=page.locator('.subtitle-subtabs [role="tab"]')
        assert tabs.all_text_contents()==['자막 미리보기','단어 목록','검수·보정','제목/설명']
        expect(page.locator('#subtitleActionsPanel')).to_be_hidden()
        page.locator('#subtitleActionsTab').click()
        expect(page.locator('#subtitleActionsPanel')).to_be_visible()
        expect(page.locator('#subtitlePreviewPanel')).to_be_hidden()
        page.locator('#subtitleActionsTab').press('ArrowRight')
        expect(page.locator('#subtitleInsightsTab')).to_be_focused()
        expect(page.locator('#subtitleActionsPanel')).to_be_hidden()
        page.locator('#subtitlePreviewTab').click()
        button=page.locator('#toggleSubtitleFullviewButton')
        dialog=page.locator('#subtitlePreviewFullscreen')
        preview=page.locator('#subtitlePreview')
        heights=[]
        for width,height in [(533,820),(375,640),(980,820),(1280,900)]:
            page.set_viewport_size({'width':width,'height':height})
            page.locator('#subtitlePreviewPanel').scroll_into_view_if_needed()
            standard=preview.bounding_box()['height']
            page.screenshot(path=OUT/f'normal-{width}.png')
            button.click()
            expect(dialog).to_be_visible()
            expanded=preview.bounding_box()['height']
            assert expanded>standard, (width,standard,expanded)
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
            assert dialog.evaluate('(e)=>e.scrollWidth<=e.clientWidth')
            for mode in ['normal','text','split-merge']:
                page.locator(f'[data-subtitle-preview-mode="{mode}"]').click()
                page.screenshot(path=OUT/f'full-{width}-{mode}.png')
                assert preview.bounding_box()['height']>200, (width,mode,preview.bounding_box(),page.locator('#subtitlePreviewPanel').bounding_box())
            page.keyboard.press('Escape')
            expect(dialog).to_be_hidden()
            expect(button).to_be_focused()
            heights.append({'width':width,'height':height,'standard':standard,'expanded':expanded})
        page.set_viewport_size({'width':533,'height':820})
        button.click()
        page.locator('[data-subtitle-preview-mode="text"]').click()
        first=page.locator('[data-subtitle-preview-text="0"]')
        first.fill('수정한 자막 내용입니다')
        page.keyboard.press('Escape')
        expect(first).to_have_text('수정한 자막 내용입니다')
        assert page.evaluate('window.__savedSubtitle.processedEntries[0].text') == '수정한 자막 내용입니다'
        button.click()
        expect(first).to_have_text('수정한 자막 내용입니다')
        page.locator('[data-subtitle-preview-mode="split-merge"]').click()
        page.locator('[data-subtitle-preview-action="split-word"]').first.click()
        assert page.locator('[data-subtitle-preview-row]').count()==39
        page.keyboard.press('Escape')
        assert page.locator('[data-subtitle-preview-row]').count()==39
        button.click()
        page.locator('[data-subtitle-preview-action="merge-next"]').first.click()
        assert page.locator('[data-subtitle-preview-row]').count()==38
        page.evaluate("document.activeElement.blur()")
        page.keyboard.press("Tab")
        expect(button).to_be_focused()
        button.focus()
        page.keyboard.press('Shift+Tab')
        assert page.evaluate('document.getElementById("subtitlePreviewFullscreen").contains(document.activeElement)')
        page.keyboard.press('Tab')
        expect(button).to_be_focused()
        button.click()
        expect(dialog).to_be_hidden()
        assert page.evaluate('document.querySelectorAll("[inert]").length')==0
        assert page.evaluate('document.querySelectorAll("#subtitlePreview").length')==1
        button.click()
        page.evaluate('window.__TFAgentSubtitleSplitMergeHarness.setToolDetail("silence")')
        expect(dialog).to_be_hidden()
        assert page.evaluate('document.querySelectorAll("[inert]").length') == 0
        assert not errors, errors
        (OUT/'result.json').write_text(json.dumps({'heights':heights,'editSplitMergePreserved':True,'tabIsolation':True,'focusEscape':True,'errors':errors},ensure_ascii=False,indent=2),encoding='utf8')
        print(json.dumps(heights)); print('PASS: four widths, three modes, edit/split/merge, tabs, focus and Escape')
        browser.close()
finally:
    server.shutdown()
    server.server_close()
