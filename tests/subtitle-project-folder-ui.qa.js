"use strict";
// Real Chrome DOM QA with an explicitly mocked Premiere snapshot boundary and in-memory Node filesystem.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require(path.join(process.env.GSTACK_SKILLS_ROOT || path.join(require("node:os").homedir(), ".agents/skills"), "gstack/node_modules/playwright"));
const root = path.resolve(__dirname, "..");
const out = path.join(root, "artifacts/caption-project-folder-20260909");
const hook = `
window.__captionQa = {state, els, setToolDetail, setWorkspaceTab, setSubtitleStagePanel,
 refreshSubtitleActionAvailability, activateSubtitleReviewSource, captionResultFromSequence,
 prepareTimelineCaptionResult, handleSubtitleSequenceSelectionChange, verifyTimelineCaptionSourceUnchanged,
 setNode(value) { node = value; }};
`;
const server = http.createServer((req, res) => {
  const file = path.resolve(root, "." + decodeURIComponent(req.url.split("?")[0]));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(file);
  if (file === path.join(root, "client/index.js")) {
    let source = body.toString();
    const marker = source.lastIndexOf("})();");
    source = source.slice(0, marker) + hook + source.slice(marker);
    source = source.replace("async function readTimelineCaptionSnapshot() {", "async function readTimelineCaptionSnapshot() { return window.__snapshotFake();");
    body = Buffer.from(source);
  }
  if (file.endsWith("license-bridge-client.js")) body = Buffer.from('window.TFAgentLicenseBridge={request:async()=>({ok:true,status:{allowed:true,state:"ACTIVE_ONLINE",enforcementEnabled:true}})};');
  res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : file.endsWith(".html") ? "text/html" : "application/octet-stream");
  res.end(body);
});

async function seed(page) {
  await page.evaluate(() => {
    const h = window.__captionQa, files = {};
    const clean = value => String(value || "").split(String.fromCharCode(92)).join("/");
    const p = { join: (...parts) => parts.map(clean).join("/"), dirname: value => clean(value).split("/").slice(0,-1).join("/"), basename: value => clean(value).split("/").pop(), extname: () => ".srt" };
    h.setNode({available:true, path:p, os:{homedir:()=>"C:/Fixture"}, fs:{ mkdirSync(){}, writeFileSync(key,value){files[key]=value;}, readFileSync:key=>files[key]||"", existsSync:key=>key in files }});
    window.__fixture = {text:"첫 번째 타임라인 캡션", mode:"ok", calls:0, delay:false};
    const context = {projectPath:"C:/Fixture/captions.prproj", activeSequence:{sequenceID:"caption-sequence",sequenceKey:"id:caption-sequence",name:"캡션 검수 시퀀스"}};
    window.__snapshotFake = async () => {
      const f = window.__fixture; f.calls++;
      const text=f.text, mode=f.mode;
      if(f.delay) await new Promise(resolve=>{f.release=resolve;});
      if(mode==="error") return window.TFAgentSubtitleTimelineImport.load({getContext:async()=>({...context,projectPath:""}),path:{isAbsolute:()=>false}}, {sequenceKey:"id:caption-sequence",sequenceID:"caption-sequence"});
      const tracks = mode==="empty" ? [] : [{index:0,name:"한국어",captionCount:1,captions:[{start:1,end:3,text}]}];
      if(mode==="multi") tracks.push({index:1,name:"English",captionCount:1,captions:[{start:1,end:3,text:"Second caption track"}]});
      tracks.forEach(track=>{track.fingerprint=JSON.stringify(track.captions.map(caption=>[caption.start,caption.end,caption.text]));});
      return {context,runDir:"C:/Fixture/run-"+f.calls,data:{kind:"project-snapshot",sequenceKey:"id:caption-sequence",sequenceID:"caption-sequence",sequenceName:"캡션 검수 시퀀스",tracks}};
    };
    Object.assign(h.state,{hostPremiere:true, subtitleSelectedSequenceKey:"id:caption-sequence", subtitleSelectedSequenceID:"caption-sequence", subtitleSelectedSequenceName:"캡션 검수 시퀀스",subtitleCurrentSequenceKey:"id:caption-sequence",subtitleCurrentSequenceName:"캡션 검수 시퀀스",subtitleValidatedSequenceKey:"id:caption-sequence",subtitleValidatedSequenceID:"caption-sequence",subtitleTargetSequenceKey:"id:caption-sequence",subtitleProjectContext:context, subtitleTargets:[{id:"caption-target",sequenceKey:"id:caption-sequence",sequenceID:"caption-sequence",timelineStart:0,timelineEnd:10,duration:10}]});
    const data={sequenceKey:"id:caption-sequence",sequenceID:"caption-sequence",captions:[{start:0,end:2,text:"보존할 분석 생성 자막"}]};
    const generated=h.prepareTimelineCaptionResult(h.captionResultFromSequence(data,context,"C:/Fixture/generated"),data,{index:0,name:"Generated",captions:data.captions});
    delete generated.timelineCaptionSource; generated.options.source="whisper";
    h.state.subtitleReviewStore=window.TFAgentSubtitleSourceModel.createStore(); h.state.subtitleReviewStore.generated=generated; h.state.subtitleTimelineCaptionData=null; h.state.subtitleTimelineTracks=[]; h.state.subtitleTimelineTrackIndex=-1;
    h.setWorkspaceTab("tools"); h.setToolDetail("subtitle"); h.setSubtitleStagePanel("review");
    h.activateSubtitleReviewSource("generated"); h.refreshSubtitleActionAvailability();
    document.getElementById("subtitleDetail").classList.remove("sequence-workflow-pending");
  });
}

(async () => {
 fs.mkdirSync(out,{recursive:true});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const evidence={boundary:"Mocked Premiere snapshot; real Chrome UI, source model and SRT preparation",scenarios:[],screenshots:[]};
 try {
  const page=await browser.newPage({viewport:{width:1280,height:950}});
  await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html`);
  await page.waitForFunction(()=>window.__captionQa);
  await seed(page);
  const timeline=page.locator('[data-subtitle-review-source="timeline"]');
  const generated=page.locator('[data-subtitle-review-source="generated"]');
  const refresh=timeline;
  assert.equal(await page.locator("#refreshTimelineCaptionsButton").count(),0);
  assert.equal(await page.locator("#subtitleTimelineSourceTools").isVisible(),false);
  const idle=()=>page.waitForFunction(()=>!window.__captionQa.state.subtitleTimelineBusy);
  const resultText=()=>page.evaluate(()=>window.__captionQa.state.subtitleResult?.rawSrtText||"");
  await timeline.click(); await idle();
  assert.match(await resultText(),/첫 번째/);
  assert.match(await page.locator("#subtitlePreview").innerText(),/첫 번째/);
  assert.equal(await page.locator("#subtitleTimelineSrtModal").isVisible(),false);
  assert.equal(await page.evaluate(()=>window.__fixture.calls),1);
  assert.equal(await page.locator("#subtitleTimelineTrackSelect").isVisible(),false);
  evidence.scenarios.push("source card imports immediately; no managed SRT modal; single track chooser hidden");
  await page.evaluate(()=>window.__fixture.text="새로 변경된 타임라인 캡션");
  await refresh.click(); await idle(); assert.match(await resultText(),/새로 변경된/);
  await generated.click(); assert.match(await resultText(),/보존할 분석/);
  assert.equal(await page.locator("#subtitleTimelineSourceTools").isVisible(),false);
  await timeline.click(); assert.match(await resultText(),/새로 변경된/);
  evidence.scenarios.push("refresh updates content; generated and timeline results survive source switches");
  const verified=await page.evaluate(async()=>{
    const h=window.__captionQa, before=window.__fixture.calls;
    const track=await h.verifyTimelineCaptionSourceUnchanged(h.state.subtitleResult);
    return {index:track.index,calls:window.__fixture.calls-before};
  });
  assert.deepEqual(verified,{index:0,calls:1});
  const changedError=await page.evaluate(async()=>{
    const h=window.__captionQa, original=window.__fixture.text;
    window.__fixture.text="Changed outside the panel";
    try {await h.verifyTimelineCaptionSourceUnchanged(h.state.subtitleResult);return "";}
    catch(error){return error.message;}
    finally {window.__fixture.text=original;}
  });
  assert.match(changedError,/타임라인 캡션이 변경되었습니다/);
  evidence.scenarios.push("source verification rereads snapshot; unchanged fingerprint accepted and changed text rejected without apply");
  await page.evaluate(()=>window.__fixture.mode="error");
  await refresh.click(); await idle(); assert.match(await resultText(),/새로 변경된/);
  assert.match(await page.locator("#subtitleReviewSourceStatus").innerText(),/실패/);
  evidence.scenarios.push("failed refresh retains prior captions and shows error");
  await page.evaluate(()=>window.__fixture.mode="multi");
  await refresh.click(); await idle();
  await page.selectOption("#subtitleTimelineTrackSelect","1");
  assert.match(await resultText(),/Second caption track/);
  evidence.scenarios.push("multiple tracks selectable");
  for(const width of [375,768,1280]) {
    await page.setViewportSize({width,height:950});
    await page.locator("#subtitleReviewSourceSwitch").scrollIntoViewIfNeeded();
    const metrics=await page.locator("#subtitleReviewSourceSwitch").evaluate(el=>({scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}));
    assert.ok(metrics.scrollWidth<=metrics.clientWidth+1,JSON.stringify(metrics));
    assert.ok(metrics.left>=0 && metrics.right<=width+1,JSON.stringify(metrics));
    await page.screenshot({path:path.join(out,`browser-${width}.png`)});
    evidence.screenshots.push({width,...metrics});
    await generated.click();
    assert.equal(await page.locator("#subtitleTimelineSourceTools").isVisible(),false);
    assert.equal(await page.locator("#refreshTimelineCaptionsButton").count(),0);
    await page.screenshot({path:path.join(out,`generated-${width}.png`)});
    await timeline.click();
  }
  await page.evaluate(()=>{window.__fixture.delay=true; window.__fixture.text="늦게 도착한 결과";});
  await refresh.click(); await page.waitForFunction(()=>window.__fixture.release);
  assert.equal(await refresh.isDisabled(),true);
  assert.equal(await page.locator("#subtitleTimelineTrackSelect").isDisabled(),true);
  await generated.click();
  await page.evaluate(()=>{window.__fixture.delay=false;window.__fixture.release();delete window.__fixture.release;});
  await idle(); assert.match(await resultText(),/보존할 분석/);
  evidence.scenarios.push("loading disables refresh and track control; source switch discards stale completion");
  await timeline.click();
  await page.evaluate(()=>{window.__fixture.delay=true;});
  await refresh.click(); await page.waitForFunction(()=>window.__fixture.release);
  await page.evaluate(()=>{
    const select=document.getElementById("subtitleSequenceSelect");
    select.add(new Option("Other sequence","id:other-sequence"));
    select.value="id:other-sequence"; select.dispatchEvent(new Event("change",{bubbles:true}));
    window.__fixture.delay=false;window.__fixture.release();delete window.__fixture.release;
  });
  await idle(); assert.doesNotMatch(await resultText(),/늦게 도착한/);
  evidence.scenarios.push("sequence selection change discards stale completion");
  await seed(page);
  await page.evaluate(()=>{window.__fixture.delay=true;window.__fixture.text="재진입 후 새 캡션";});
  await timeline.click(); await page.waitForFunction(()=>window.__fixture.release);
  await generated.click(); await timeline.click();
  await page.evaluate(()=>{window.__fixture.delay=false;window.__fixture.release();delete window.__fixture.release;});
  await page.waitForFunction(()=>window.__fixture.calls===2 && !window.__captionQa.state.subtitleTimelineBusy);
  assert.match(await resultText(),/재진입 후/);
  evidence.scenarios.push("rapid timeline-generated-timeline reentry starts a fresh import after stale request settles");
  await seed(page); await page.evaluate(()=>{window.__fixture.mode="empty";});
  await timeline.click(); await idle();
  assert.equal(await resultText(),"");
  assert.match(await page.locator("#subtitleReviewSourceStatus").innerText(),/캡션이 없습니다/);
  evidence.scenarios.push("empty timeline reports no captions");
  await seed(page);
  await timeline.click(); await idle();
  await page.evaluate(()=>{window.__captionQa.state.subtitleReviewStore.generated=null;});
  await generated.click();
  assert.match(await page.locator("#subtitleReviewSourceStatus").innerText(),/1번.*자막 만들기/);
  assert.equal(await page.locator("#subtitleGeneratedEmptyActions").isVisible(),true);
  await page.locator("#goToSubtitleCreateButton").click();
  assert.equal(await page.locator('[data-subtitle-stage-panel="create"]').isVisible(),true);
  await page.evaluate(()=>window.__captionQa.setSubtitleStagePanel("review"));
  await timeline.click();
  assert.equal(await page.locator("#subtitleGeneratedEmptyActions").isVisible(),false);
  await generated.click();
  for(const width of [375,768,1280]) {
    await page.setViewportSize({width,height:950});
    await page.locator("#goToSubtitleCreateButton").scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(out,`empty-generated-${width}.png`)});
  }
  evidence.scenarios.push("empty generated source explains step1 and navigation works; timeline source hides generation prompt");
  fs.writeFileSync(path.join(out,"browser-evidence.json"),JSON.stringify(evidence,null,2));
  fs.writeFileSync(path.join(out,"browser-failure.txt"),"PASS: previous failure resolved; see browser-evidence.json");
  console.log(JSON.stringify(evidence,null,2));
 } catch(error) {fs.writeFileSync(path.join(out,"browser-failure.txt"),String(error.stack)); throw error;}
 finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
