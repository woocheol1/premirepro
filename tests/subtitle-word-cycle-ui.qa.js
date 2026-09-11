"use strict";
// Real Chrome DOM QA with an explicitly mocked Premiere snapshot boundary and in-memory Node filesystem.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require(path.join(process.env.GSTACK_SKILLS_ROOT || path.join(require("node:os").homedir(), ".agents/skills"), "gstack/node_modules/playwright"));
const root = path.resolve(__dirname, "..");
const out = path.join(root, "artifacts/subtitle-silence-review-20260909");
const hook = `
window.__captionQa = {state, els, setToolDetail, setWorkspaceTab, setSubtitleStagePanel,
 refreshSubtitleActionAvailability, activateSubtitleReviewSource, captionResultFromSequence,
 prepareTimelineCaptionResult, handleSubtitleSequenceSelectionChange, verifyTimelineCaptionSourceUnchanged,
 renderSubtitleWordList,
 setHostCall(value) { hostJsonCall = value; },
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
      if(mode==="error") throw Error("Fixture export failure");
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


(async()=>{
 fs.mkdirSync(out,{recursive:true});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try {
  const page=await browser.newPage({viewport:{width:768,height:950}});
  await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html`);
  await page.waitForFunction(()=>window.__captionQa);
  await seed(page);
  await page.evaluate(()=>{
    const h=window.__captionQa;
    const entries=[{start:0,end:2,text:"로그인 버튼"},{start:5,end:7,text:"로그인 화면"},{start:10,end:12,text:"로그인 완료"}];
    const data={sequenceKey:"id:caption-sequence",sequenceID:"caption-sequence",captions:entries};
    const result=h.prepareTimelineCaptionResult(h.captionResultFromSequence(data,h.state.subtitleProjectContext,"C:/Fixture/cycle"),data,{index:0,name:"Generated",captions:entries});
    delete result.timelineCaptionSource;result.options.source="whisper";result.target.timelineStart=100;result.target.mode="selected";
    h.state.subtitleReviewStore.generated=result;h.activateSubtitleReviewSource("generated");
    window.__wordSeeks=[];window.__wordFail=false;
    h.setHostCall(async(name,payload)=>{if(name!=="seekTimeline")throw Error(name);if(window.__wordFail)return JSON.stringify({ok:false,error:"Fixture seek failure"});window.__wordSeeks.push(payload.time);return JSON.stringify({ok:true,data:{time:payload.time}});});
  });
  await page.locator("#subtitleWordsTab").click();
  const chip=page.locator('[data-subtitle-word="로그인"]');
  for(let i=0;i<4;i++){await chip.click();await page.waitForFunction(n=>window.__wordSeeks.length===n,i+1);}
  assert.deepEqual(await page.evaluate(()=>window.__wordSeeks),[100,105,110,100]);
  assert.ok((await page.locator("#subtitleStatus").innerText()).includes("1/3"));
  await page.locator("#subtitleWordSearchInput").fill("로그인");
  await chip.click();await page.waitForFunction(()=>window.__wordSeeks.length===5);
  assert.equal(await page.evaluate(()=>window.__wordSeeks[4]),105);
  await page.evaluate(()=>window.__wordFail=true);await chip.click();
  await page.waitForFunction(()=>document.getElementById("subtitleStatus").textContent.includes("Fixture seek failure"));
  await page.evaluate(()=>window.__wordFail=false);await chip.click();await page.waitForFunction(()=>window.__wordSeeks.length===6);
  assert.equal(await page.evaluate(()=>window.__wordSeeks[5]),110);
  await page.evaluate(()=>{const chip=document.querySelector('[data-subtitle-word="로그인"]');chip.click();chip.click();chip.click();});
  await page.waitForFunction(()=>window.__wordSeeks.length===9);
  assert.deepEqual(await page.evaluate(()=>window.__wordSeeks.slice(6)),[100,105,110]);
  await page.evaluate(()=>{
    const h=window.__captionQa;
    h.state.subtitleResult=Object.assign({},h.state.subtitleResult,{target:Object.assign({},h.state.subtitleResult.target,{mode:"sequenceCaptions",timelineStart:200})});
    h.renderSubtitleWordList();
  });
  await chip.click();await page.waitForFunction(()=>window.__wordSeeks.length===10);
  assert.equal(await page.evaluate(()=>window.__wordSeeks[9]),200);
  for(const width of [375,768,1280]){await page.setViewportSize({width,height:950});await page.screenshot({path:path.join(out,`noun-cycle-${width}.png`)});}
  fs.writeFileSync(path.join(out,"noun-cycle-report.json"),JSON.stringify({seeks:await page.evaluate(()=>window.__wordSeeks),wrap:true,searchPreservesCursor:true,failedSeekRetries:true,rapidClicksSerialized:true,sourceChangeResets:true,timelineCaptionOffset:true,host:"Mocked seekTimeline; real app source/model/DOM"},null,2));
  console.log("PASS noun cycle, target offset, query continuity, failure retry");
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
