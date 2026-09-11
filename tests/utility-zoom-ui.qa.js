const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const {chromium} = require(process.env.TF_PLAYWRIGHT_PACKAGE || path.join(process.env.GSTACK_SKILLS_ROOT || path.join(os.homedir(), '.agents', 'skills'), 'gstack', 'node_modules', 'playwright'));
const root = path.resolve(__dirname,'..');
const qhd = process.env.TF_ZOOM_QA_SOURCE_QHD === '1';
const evidence = path.join(root,'artifacts',process.env.TF_ZOOM_QA_EVIDENCE || (qhd ? 'utility-zoom-resolution-fix' : 'utility-zoom'));
const server = http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return;}
    res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'})[path.extname(file)] || 'text/plain');
    if(file.endsWith('license-bridge-client.js')) data=Buffer.from('window.TFAgentLicenseBridge = {request:async function(){return {ok:true,allowed:true,status:{state:"ACTIVE_ONLINE",allowed:true,enforcementEnabled:true}};}};');
    res.end(data);
  });
});
async function main(){
  fs.mkdirSync(evidence,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const report=[];
  try{
    for(const width of [375,768,1280]){
      const page=await browser.newPage({viewport:{width,height:1000}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(fs.readFileSync(path.join(__dirname,'fixtures','dev-preview-cep-mock.js'),'utf8'));
      await page.addInitScript(()=>{
        window.__uzCalls=[]; window.__uzFail=false;
        window.__uzTarget={sequenceID:'uz-seq',clipNodeId:'clip-1',trackIndex:0,clipIndex:0,clipName:'Interview_01.mp4',clipStart:10,clipEnd:14,
          frameWidth:1920,frameHeight:1080,frameRate:25,scale:100,positionX:.5,positionY:.5,coverageWidth:1,coverageHeight:1,playheadTime:10,projectPath:'qa.prproj'};
        const previous=window.__adobe_cep__.evalScript;
        window.__adobe_cep__.evalScript=(script,callback)=>{
          const match=script.match(/PremiereAgent\.([\w]+)\((.*)\)/); const name=match&&match[1];
          if(!['listProjectSequences','openProjectSequence','inspectUtilityZoomTarget','seekUtilityZoomTarget','applyUtilityZoomTransform'].includes(name))return previous(script,callback);
          let payload={};try{payload=JSON.parse(JSON.parse(match[2]));}catch(e){}
          window.__uzCalls.push({name,payload});let data;
          if(name==='listProjectSequences') data={sequences:[{sequenceID:'uz-seq',sequenceKey:'uz-seq',sequenceName:'인터뷰 편집'}],activeSequence:{sequenceID:'uz-seq'}};
          else if(name==='openProjectSequence')data={sequenceID:'uz-seq'};
          else if(name==='seekUtilityZoomTarget')data={offsetSeconds:Math.min(3.96,Math.max(0,payload.offsetSeconds))};
          else if(name==='applyUtilityZoomTransform'){Object.assign(window.__uzTarget,{scale:payload.scale,positionX:payload.positionX,positionY:payload.positionY});data=window.__uzTarget;}
          else data=window.__uzTarget;
          setTimeout(()=>callback(JSON.stringify(window.__uzFail?{ok:false,error:'선택 클립이 변경되었습니다.'}:{ok:true,data})),25);
        };
      });
      if(qhd) await page.addInitScript(()=>Object.assign(window.__uzTarget,{sourceWidth:2560,sourceHeight:1440,coverageWidth:4/3,coverageHeight:4/3}));
      await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html?zoomQa=1`);
      await page.waitForSelector('body.app-ready');
      await page.waitForFunction(()=>document.body.dataset.licenseAccess==='allowed');
      await page.screenshot({path:path.join(evidence,'boot.png')});
      await page.locator('#utilityToolButton').click();
      await page.locator('#utilityZoomTabButton').click();
      assert.equal(await page.locator('#uzApply').isDisabled(),true);
      await page.screenshot({path:path.join(evidence,`empty-${width}.png`)});
      await page.locator('#uzRefreshSequences').click();
      await page.locator('#uzUseSequence').click();
      await page.waitForFunction(()=>!document.querySelector('#uzApply').disabled);
      const refreshBox=await page.locator('#uzRefreshSequences').boundingBox();
      assert.ok(refreshBox.height<45 && refreshBox.width>70, 'sequence refresh must remain a readable horizontal command');
      await page.screenshot({path:path.join(evidence,`ready-${width}.png`)});
      assert.equal(await page.locator('[data-uz-scale]').count(),16);
      await page.locator('[data-uz-scale="50"]').click();
      assert.equal(await page.locator('#uzScale').inputValue(),qhd?'75':'100');
      assert.ok(await page.evaluate(()=>document.querySelector('#uzApply').compareDocumentPosition(document.querySelector('#uzStage')) & Node.DOCUMENT_POSITION_FOLLOWING));
      await page.locator('#uzStage').scrollIntoViewIfNeeded();
      const protectedBox=await page.locator('#uzRectangle').boundingBox();
      await page.mouse.move(protectedBox.x+protectedBox.width/2,protectedBox.y+protectedBox.height/2);await page.mouse.down();
      await page.mouse.move(protectedBox.x+protectedBox.width/2+8,protectedBox.y+protectedBox.height/2-6,{steps:4});await page.mouse.up();
      assert.ok(Number(await page.locator('#uzX').inputValue())>960);
      assert.ok(Number(await page.locator('#uzY').inputValue())<540);
      assert.ok(Number(await page.locator('#uzScale').inputValue())>(qhd?75:100));
      await page.locator('#uzCenter').click();
      await page.locator('[data-uz-scale="50"]').click();
      const stableFrame=await page.locator('#uzFrame').boundingBox();
      await page.locator('#uzX').fill('1536');await page.locator('#uzX').dispatchEvent('change');
      await page.locator('#uzY').fill('216');await page.locator('#uzY').dispatchEvent('change');
      assert.equal(await page.locator('#uzX').inputValue(),'1536');
      assert.equal(await page.locator('#uzY').inputValue(),'216');
      assert.ok(Math.abs(Number(await page.locator('#uzScale').inputValue())-(qhd?120:160))<1);
      const afterPan=await page.locator('#uzFrame').boundingBox();
      assert.ok(Math.abs(stableFrame.width-afterPan.width)<.1 && Math.abs(stableFrame.height-afterPan.height)<.1);
      await page.locator('#uzCenter').click();
      await page.locator('#uzProtect').uncheck();
      await page.locator('[data-uz-scale="50"]').click();
      assert.equal(await page.locator('#uzScale').inputValue(),'50');
      await page.locator('#uzProtect').check();
      await page.locator('[data-uz-scale="150"]').click();
      await page.locator('#uzRectangle').focus();
      await page.keyboard.press('Shift+ArrowRight');
      assert.equal(await page.locator('#uzX').inputValue(),'970');
      await page.locator('#uzCenter').click();
      await page.locator('#uzStage').scrollIntoViewIfNeeded();
      const box=await page.locator('#uzRectangle').boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
      await page.mouse.move(box.x+box.width/2+8,box.y+box.height/2+6,{steps:4});await page.mouse.up();
      assert.ok(Number(await page.locator('#uzX').inputValue())>960);
      await page.locator('#uzCenter').click();
      await page.locator('[data-handle="se"]').scrollIntoViewIfNeeded();
      const handle=await page.locator('[data-handle="se"]').boundingBox();
      await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await page.mouse.down();
      await page.mouse.move(handle.x+handle.width/2+6,handle.y+handle.height/2+4,{steps:4});await page.mouse.up();
      assert.equal(await page.locator('#uzX').inputValue(),'960');
      assert.equal(await page.locator('#uzY').inputValue(),'540');
      await page.screenshot({path:path.join(evidence,`resize-${width}.png`)});
      assert.ok(Number(await page.locator('#uzScale').inputValue())>150);
      await page.locator('#uzSeek').fill('3.96');
      await page.locator('#uzSeek').dispatchEvent('change');
      await page.waitForFunction(()=>!document.querySelector('#uzCapture').disabled);
      await page.waitForFunction(()=>window.__uzCalls.some(c=>c.name==='seekUtilityZoomTarget'&&c.payload.offsetSeconds===3.96));
      assert.ok((await page.locator('#uzSeekValue').textContent()).includes('3.96'));
      await page.locator('#uzApply').click();
      await page.waitForFunction(()=>document.querySelector('#uzStatus').textContent.includes('적용했습니다'));
      await page.waitForFunction(()=>!document.querySelector('#uzApply').disabled);
      const applied=await page.evaluate(()=>window.__uzCalls.filter(c=>c.name==='applyUtilityZoomTransform'));
      assert.equal(applied.length,1);assert.equal(applied[0].payload.target.clipStart,10);
      await page.locator('#uzStatus').scrollIntoViewIfNeeded();
      await page.screenshot({path:path.join(evidence,`applied-${width}.png`)});
      await page.evaluate(()=>{window.__uzTarget.frameWidth=1080;window.__uzTarget.frameHeight=1920;if(window.__uzTarget.sourceWidth){window.__uzTarget.coverageWidth=window.__uzTarget.sourceWidth/1080;window.__uzTarget.coverageHeight=window.__uzTarget.sourceHeight/1920;}});
      await page.locator('#uzRefreshClip').click();
      await page.waitForFunction(()=>document.querySelector('#uzFormat').textContent==='1080 × 1920'&&!document.querySelector('#uzApply').disabled);
      await page.locator('#uzStage').scrollIntoViewIfNeeded();
      const frame=await page.locator('#uzFrame').boundingBox();assert.ok(Math.abs(frame.width/frame.height-1080/1920)<.02);
      await page.screenshot({path:path.join(evidence,`portrait-${width}.png`)});
      if(qhd){const footprint=await page.locator('#uzRectangle').boundingBox();assert.ok(Math.abs(footprint.width/footprint.height-2560/1440)<.05);}
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
      assert.equal(overflow,false);
      await page.evaluate(()=>window.__uzFail=true);
      await page.locator('#uzApply').click();
      await page.waitForFunction(()=>document.querySelector('#uzStatus').textContent.includes('변경되었습니다'));
      assert.equal(await page.locator('#uzApply').isDisabled(),true);
      await page.locator('#utilityZoomTabButton').focus();await page.keyboard.press('Home');
      assert.equal(await page.locator('#utilityFolderTabButton').getAttribute('aria-selected'),'true');
      report.push({width,errors,overflow,applyCount:applied.length,portraitRatio:frame.width/frame.height});
      assert.deepEqual(errors,[]);
      await page.close();
    }
    fs.writeFileSync(path.join(evidence,'browser-qa.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  }finally{await browser.close();server.close();}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
