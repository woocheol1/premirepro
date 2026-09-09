const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const {chromium} = require(path.join(process.env.GSTACK_SKILLS_ROOT || path.join(require('node:os').homedir(), '.agents/skills'), 'gstack/node_modules/playwright'));
const root = process.cwd();
const out = path.join(root, 'artifacts/frame-ai-aspect-20260909');
fs.mkdirSync(out, {recursive:true});
const server = http.createServer((req,res) => {
  const file=path.join(root,decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404);res.end();return;}
  let body=fs.readFileSync(file);
  if (file.endsWith(path.join('client','index.js'))) {
    body=Buffer.from(body.toString().replace(/\n\}\)\(\);\s*$/, '\nwindow.__frameQa = {state, els, setToolDetail, renderFrameAiPanel, setFrameAiGenerating};\n})();'));
  }
  if(file.endsWith('license-bridge-client.js')) body=Buffer.from('window.TFAgentLicenseBridge={request:async()=>({ok:true,status:{allowed:true,state:"ACTIVE_ONLINE",enforcementEnabled:true}})};');
  res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream');res.end(body);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  const page=await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html`);
  await page.waitForFunction(()=>window.__frameQa);
  await page.evaluate(()=>{window.__frameQa.setToolDetail('frameAi');});
  await page.locator('#frameAiAspectRatioSelect').waitFor({state:'visible'});
  const evidence=[];
  for(const width of [375,768,1280]) {
   await page.setViewportSize({width,height:1000});
   for(const ratio of ['16:9','9:16']) {
    await page.selectOption('#frameAiAspectRatioSelect',ratio);
    await page.evaluate(()=>{
     for(const id of ['frameAiSourcePreview','frameAiGeneratedPreview']) {
      const img=document.getElementById(id);
      img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600"><rect width="900" height="1600" fill="#314557"/><rect x="15" y="15" width="870" height="1570" fill="none" stroke="#ffb03a" stroke-width="30"/><text x="450" y="140" text-anchor="middle" font-size="90" fill="white">TOP</text><text x="450" y="1490" text-anchor="middle" font-size="90" fill="white">BOTTOM</text></svg>');
      img.hidden=false;img.parentElement.classList.remove('is-empty');img.parentElement.classList.add('has-image');
     }
    });
    await page.locator('#frameAiSourcePreview').evaluate(img=>img.decode());
    const boxes=await page.evaluate(()=>['frameAiSourcePreview','frameAiGeneratedPreview'].map(id=>{
     const img=document.getElementById(id),shell=img.parentElement,b=shell.getBoundingClientRect(),i=img.getBoundingClientRect();
     return {id,width:b.width,height:b.height,imageWidth:i.width,imageHeight:i.height,fit:getComputedStyle(img).objectFit,ratio:getComputedStyle(shell).aspectRatio};
    }));
    for(const b of boxes){const [w,h]=ratio.split(':').map(Number);assert.ok(Math.abs(b.width/b.height-w/h)<0.02,JSON.stringify(b));assert.equal(b.fit,'contain');assert.ok(b.imageHeight<=b.height+1);assert.ok(b.height<=582,'preview must fit within 58vh');}
    for (const id of ['frameAiSourcePreview','frameAiGeneratedPreview']) {
     await page.locator('#'+id).scrollIntoViewIfNeeded();
     const visible = await page.locator('#'+id).boundingBox();
     assert.ok(visible.y >= 0 && visible.y + visible.height <= 1001, 'entire image reachable by panel scrolling');
    }
    evidence.push({width,ratio,boxes});
    await page.locator('#frameAiImagePanel').screenshot({path:path.join(out,`${width}-${ratio.replace(':','x')}.png`)});
   }
  }
  await page.locator('#frameAiConcurrentCheck').check();
  assert.equal(await page.locator('#frameAiGenerationCountInput').isEnabled(),true);
  await page.locator('#frameAiGenerationCountInput').fill('3');
  await page.evaluate(()=>window.__frameQa.setFrameAiGenerating(true));
  assert.equal(await page.locator('#frameAiAspectRatioSelect').isDisabled(),true);
  assert.equal(await page.locator('#frameAiConcurrentCheck').isDisabled(),true);
  await page.evaluate(()=>window.__frameQa.setFrameAiGenerating(false));
  assert.equal(await page.locator('#frameAiAspectRatioSelect').isEnabled(),true);
  fs.writeFileSync(path.join(out,'browser-evidence.json'),JSON.stringify(evidence,null,2));
  console.log('PASS: 6 viewport/ratio cases; whole portrait source/result; concurrent count and busy controls.');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
