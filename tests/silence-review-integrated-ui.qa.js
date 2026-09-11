"use strict";
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require(path.join(process.env.GSTACK_SKILLS_ROOT || path.join(require("node:os").homedir(), ".agents/skills"), "gstack/node_modules/playwright"));
const root = path.resolve(__dirname, "..");
const out = path.join(root, "artifacts/subtitle-silence-review-20260909");
const hook = `
window.__silenceQa={state,els,setToolDetail,setWorkspaceTab,renderSilenceRanges,renderSilenceTargets,updateSilenceStepFlow,updateSilenceActionAvailability,setSilenceReviewCollapsed,refreshCaptionContext(){return silenceCaptionSource.refresh();},setNode(value){node=value;}};
`;
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,"."+decodeURIComponent(req.url.split("?")[0]));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  let body=fs.readFileSync(file);
  if(file===path.join(root,"client/index.js")){
    let source=body.toString(),marker=source.lastIndexOf("})();");
    source=source.slice(0,marker)+hook+source.slice(marker);
    source=source.replace('function hostJsonCall(name, payload, timeoutMs) {','function hostJsonCall(name, payload, timeoutMs) { if (window.__hostFake) return window.__hostFake(name,payload);');
    source=source.replace('async function readCaptionSnapshotForSelection(selection) {','async function readCaptionSnapshotForSelection(selection) { if (window.__snapshotFake) return window.__snapshotFake(selection);');
    body=Buffer.from(source);
  }
  if(file.endsWith("license-bridge-client.js")) body=Buffer.from('window.TFAgentLicenseBridge={request:async()=>({ok:true,status:{allowed:true,state:"ACTIVE_ONLINE",enforcementEnabled:true}})};');
  res.setHeader("Content-Type",file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":file.endsWith(".html")?"text/html":"application/octet-stream");res.end(body);
});
async function seed(page){
  await page.evaluate(()=>{
    const h=window.__silenceQa,key="id:silence-review-sequence";
    const target={id:"target-a1",sequenceKey:key,sequenceID:"silence-review-sequence",clipName:"캡션 포함 영상.mp4",fileName:"캡션 포함 영상.mp4",mediaPath:"C:/Fixture/video.mp4",timelineStart:150,timelineEnd:430,duration:280,audioTrackIndex:0,audioTrackName:"A1",selected:true};
    const ranges=Array.from({length:40},(_,i)=>({id:"range-"+i,timelineStart:182+i*5,timelineEnd:183.2+i*5,targetIds:[target.id],checked:false}));
    const captions=Array.from({length:41},(_,i)=>({start:180+i*5,end:181.5+i*5,text:["이제 첫 번째 장면을 확인합니다","다음 설명으로 넘어가겠습니다","타임라인 자막을 바로 가져옵니다","무음 구간마다 다른 맥락이 보입니다"][i%4]+" "+(i+1)}));
    window.__hostCalls=[];
    window.__hostFake=async(name,payload)=>{window.__hostCalls.push({name,payload});if(name==="seekTimeline")return JSON.stringify({ok:true,data:{time:payload.time}});return JSON.stringify({ok:false,error:"QA blocks host mutation: "+name});};
    window.__snapshotFake=async()=>({data:{sequenceKey:key,sequenceID:target.sequenceID,tracks:[{index:0,name:"캡션 1",captions}]}});
    Object.assign(h.state,{hostPremiere:true,silenceWorkMode:"sequence",silenceSelectedSequenceKey:key,silenceSelectedSequenceID:target.sequenceID,silenceSelectedSequenceName:"무음 검토 시퀀스",silenceCurrentSequenceKey:key,silenceCurrentSequenceName:"무음 검토 시퀀스",silenceValidatedSequenceKey:key,silenceValidatedSequenceID:target.sequenceID,silenceTargetSequenceKey:key,silenceTargetSequenceName:"무음 검토 시퀀스",silenceProjectSequences:[{sequenceKey:key,sequenceID:target.sequenceID,sequenceName:"무음 검토 시퀀스",active:true}],silenceTargets:[target],silenceVisibleTargets:[target],silenceDefaultTargetIds:[target.id],activeSilenceTargetId:target.id,silenceBusy:false,silencePreview:{targets:[target],ranges,options:{},detectedRanges:ranges.length},subtitleTimelineCaptionData:{sequenceKey:key,sequenceID:target.sequenceID,captions},subtitleResult:null});
    h.setWorkspaceTab("tools");h.setToolDetail("silence");h.renderSilenceTargets([target],[target.id]);h.setSilenceReviewCollapsed(false);h.renderSilenceRanges(ranges);h.updateSilenceStepFlow("review");h.updateSilenceActionAvailability();
    window.__originalReview=h.els.silenceReviewBlock;window.__originalDock=h.els.silenceActions;
  });
  await page.waitForFunction(()=>document.querySelectorAll("[data-silence-range-row-id]").length===40);
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const browser=await chromium.launch({channel:"chrome",headless:true});
  const evidence={boundary:"Actual app controllers, renderer, CSS, and live controls; Premiere snapshot and seek mocked. No host media mutation executed.",viewports:[],scenarios:[]};
  try{
    for(const width of [375,768,1280]){
      const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html`);await page.waitForFunction(()=>window.__silenceQa);await seed(page);
      const contexts=await page.locator(".silence-row-context").allTextContents();
      assert.ok(contexts[0].includes("첫 번째 장면") && contexts[1].includes("다음 설명") && contexts[0]!==contexts[1]);
      assert.equal(await page.evaluate(()=>__silenceQa.state.subtitleResult),null);
      await page.locator("#openSilenceFullscreenButton").click();
      await page.locator("#silenceReviewFullscreen").waitFor({state:"visible"});
      await page.locator('[data-silence-range-id="range-0"]').check();
      const row=page.locator('[data-silence-range-row-id="range-0"]');await row.click();await page.keyboard.press("ArrowDown");
      await page.waitForFunction(()=>window.__hostCalls.filter(c=>c.name==="seekTimeline").length===2);
      assert.deepEqual(await page.evaluate(()=>({active:__silenceQa.state.activeSilenceRangeId,focus:document.activeElement.getAttribute("data-silence-range-row-id"),times:__hostCalls.filter(c=>c.name==="seekTimeline").map(c=>c.payload.time)})),{active:"range-1",focus:"range-1",times:[182,187]});
      assert.equal(await page.locator("#applySilenceButton").isEnabled(),true);
      const geometry=await page.evaluate(()=>{
        const list=document.getElementById("silenceRangeList"),r=list.getBoundingClientRect(),dock=document.getElementById("silenceActions").getBoundingClientRect();return{listScrolls:list.scrollHeight>list.clientHeight,listBottom:r.bottom,dockTop:dock.top,dockBottom:dock.bottom,scrollWidth:document.documentElement.scrollWidth,dialogWidth:document.getElementById("silenceReviewFullscreen").getBoundingClientRect().width,live:document.getElementById("silenceReviewBlock")===__originalReview&&document.getElementById("silenceActions")===__originalDock};
      });
      assert.ok(geometry.live&&geometry.listScrolls&&geometry.listBottom<=geometry.dockTop&&geometry.dockBottom<=900&&geometry.dialogWidth===width,JSON.stringify({width,geometry}));
      assert.equal(await page.locator("#silenceReviewFullscreen #applySilenceButton").count(),1);
      const screenshot=`fullscreen-${width}.png`;await page.screenshot({path:path.join(out,screenshot)});
      await page.evaluate(async()=>{
        window.__preservedInput=document.querySelector('[data-silence-range-id="range-0"]');
        window.__snapshotFake=async()=>({data:{sequenceKey:"id:silence-review-sequence",sequenceID:"silence-review-sequence",captions:[{start:83,end:85,text:"먼 과거의 자막"}]}});
        await __silenceQa.refreshCaptionContext();
      });
      assert.ok((await page.locator('[data-silence-range-row-id="range-0"] .silence-row-context').textContent()).includes("이 구간 근처에 자막이 없습니다"));
      assert.equal(await page.evaluate(()=>document.querySelector('[data-silence-range-id="range-0"]')===__preservedInput),true);
      assert.equal(await page.locator('[data-silence-range-id="range-0"]').isChecked(),true);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("#silenceReviewFullscreen").isHidden(),true);
      assert.equal(await page.locator('[data-silence-range-id="range-0"]').isChecked(),true);
      assert.equal(await page.evaluate(()=>__silenceQa.state.silencePreview.ranges[0].checked),true);
      assert.equal(await page.evaluate(()=>document.activeElement.id),"openSilenceFullscreenButton");
      await page.locator("#openSilenceFullscreenButton").click();await page.evaluate(()=>__silenceQa.setToolDetail("subtitle"));assert.equal(await page.locator("#silenceReviewFullscreen").isHidden(),true);
      assert.deepEqual(errors,[]);
      evidence.viewports.push({width,height:900,geometry,screenshot,pageErrors:errors});await page.close();
    }
    evidence.scenarios=["Real opener fills panel using same review/dock nodes","Manual keep survives Escape in DOM and state","Row click and ArrowDown seek 182s/187s and preserve active row focus","Enabled apply remains visible inside fullscreen; no mutation executed","Tab change closes overlay","375/768/1280 widths render bounded list and footer","No browser page errors","Timeline captions produce varied context with generated result null","Distant caption ending85s does not repeat for182s range","Caption refresh preserves original checked input node"];
    evidence.result="PASS";fs.writeFileSync(path.join(out,"fullscreen-report.json"),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
