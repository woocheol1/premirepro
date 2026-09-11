import sys, threading, http.server
from pathlib import Path
sys.path.insert(0,str(Path.cwd()/'tests'))
import subtitle_split_merge_ui_harness as h
from subtitle_split_merge_fixture import seed_subtitles
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory='client',**kw)
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True)
 page=b.new_page(viewport={'width':980,'height':1100}); page.set_default_timeout(5000)
 page.add_init_script(h.cep_mock_script())
 source=h.inject_harness(h.INDEX_JS).replace('state: state,\n    setWorkspaceTab','node: node,\n    captionActionsForImport: captionActionsForImport,\n    state: state,\n    setWorkspaceTab')
 page.route('**/index.js',lambda r:r.fulfill(content_type='application/javascript',body=source))
 page.goto('http://127.0.0.1:'+str(server.server_port)+'/index.html')
 page.wait_for_function('window.__TFAgentSubtitleSplitMergeHarness')
 seed_subtitles(page)
 page.evaluate(r'''() => {const h=window.__TFAgentSubtitleSplitMergeHarness;h.state.subtitleResult.srtPath='fixture.srt'; h.state.subtitleResult.rawSrtText=window.TFAgentSubtitleNgModel.formatSrtEntries(h.state.subtitleResult.processedEntries); h.node.fs={writeFileSync:()=>{},readFileSync:()=>''}; h.refreshSubtitleActionAvailability(); window.TFAgentLicenseAccessScreen.render({state:'ACTIVE_ONLINE',allowed:true});}''')
 page.evaluate(r'''() => {
  const h=window.__TFAgentSubtitleSplitMergeHarness;
  window.TFAgentLicenseFeatureGuard={authorize:async()=>({allowed:true}),host:(name,operation)=>operation()};
  window.__adobe_cep__.evalScript=(script,callback)=>{
   const match=String(script).match(/PremiereAgent\.([^(]+)\((.*)\)/);
   const payload=match ? JSON.parse(JSON.parse(match[2])) : {};
   window.__subtitleSplitMergeHostCalls.push({name:match&&match[1],payload});
   callback(JSON.stringify({ok:true,data:match&&match[1]==='getContext' ? h.state.subtitleProjectContext : {applied:1}}));
  };
 }''')
 page.locator('[data-subtitle-preview-mode="split-merge"]').click()
 page.locator('[data-subtitle-preview-action="split-word"]').first.click()
 print('AFTER SPLIT',page.evaluate('JSON.stringify(window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult.processedEntries)'))
 page.evaluate('window.__TFAgentSubtitleSplitMergeHarness.setToolDetail("silence");window.__TFAgentSubtitleSplitMergeHarness.setToolDetail("subtitle")')
 page.evaluate('window.__TFAgentSubtitleSplitMergeHarness.setSubtitleStagePanel("deliver")')
 page.locator('#subtitleReviewFillGapsCheck').check()
 assert page.evaluate('window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult.processedEntries.length') == 3
 page.evaluate('window.__TFAgentSubtitleSplitMergeHarness.setToolDetail("silence");window.__TFAgentSubtitleSplitMergeHarness.setToolDetail("subtitle");window.__TFAgentSubtitleSplitMergeHarness.setSubtitleStagePanel("review")')
 assert page.locator('[data-subtitle-preview-row]').count() == 3
 page.locator('#subtitlePreview').screenshot(path=Path(__file__).parent/'edited-after-tab.png')
 page.evaluate('window.__TFAgentSubtitleSplitMergeHarness.setSubtitleStagePanel("deliver")')
 page.locator('#applySubtitleCaptionButton').click()
 page.wait_for_function('window.__subtitleSplitMergeHostCalls.some(c=>c.name==="applyActions")')
 captions=page.evaluate('window.__subtitleSplitMergeHostCalls.find(c=>c.name==="applyActions").payload.actions[0].captions')
 assert len(captions)==3 and captions[0]['text']=='first' and captions[1]['text']=='caption line',captions
 page.locator('#subtitleReviewFillGapsCheck').uncheck()
 assert page.evaluate('window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult.processedEntries[1].end') == 2
 print('HOST APPLY VERIFIED',captions)
 print('AFTER GAP OPTION',page.evaluate('JSON.stringify(window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult.processedEntries)'))
 print('AFTER TAB',page.evaluate('JSON.stringify(window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult.processedEntries)'))
 print('APPLY',page.evaluate('JSON.stringify(window.__TFAgentSubtitleSplitMergeHarness.captionActionsForImport(window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult))'))
 b.close()
server.shutdown()
