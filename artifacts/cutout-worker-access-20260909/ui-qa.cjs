const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os');
const {chromium}=require(path.join(process.env.GSTACK_SKILLS_ROOT||path.join(os.homedir(),'.agents/skills'),'gstack/node_modules/playwright'));
const root=path.resolve(__dirname,'../..');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const html=fs.readFileSync(path.join(root,'client/index.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
 await page.setContent(html);
 await page.evaluate(()=>{document.body.innerHTML=document.getElementById('utilityCutoutPanel').outerHTML;document.getElementById('utilityCutoutPanel').hidden=false;document.getElementById('utilityCutoutPanel').style.display='block';window.require=()=>({Buffer:Uint8Array});window.TFAgentLicenseFeatureGuard={authorize:async()=>{}};});
 await page.addStyleTag({path:path.join(root,'client/cutout.css')});
 await page.addScriptTag({path:path.join(root,'client/cutout-model.js')});
 await page.addScriptTag({path:path.join(root,'client/cutout-controller.js')});
 const harness=fs.readFileSync(path.join(root,'tests/cutout_ui_harness.py'),'utf8');
 let fixture=harness.match(/def mount_fixture_controller[\s\S]*?page\.evaluate\("""([\s\S]*?)"""\)/)[1];
 // Python decodes these escapes before passing JavaScript to Playwright.
 fixture=fixture.replaceAll(String.fromCharCode(92).repeat(2),String.fromCharCode(92));
 fixture=fixture.replace('prepareWorker:(worker,job)=>job+"/worker/client/cutout-worker.py"','prepareWorker:(worker,job)=>{window.__stagedWorker=job+"/worker/client/cutout-worker.py";return window.__stagedWorker;}');
 fixture=fixture.replace('runCodexCli:async()=>{','runCodexCli:async(runner,prompt,options)=>{window.__codexCall={prompt,options:{cwd:options.cwd,sandbox:options.sandbox,additionalDirectories:options.additionalDirectories}};');
 await page.evaluate("("+fixture+")()");
 await page.evaluate(()=>window.__cutoutFixtureController.selectSource('C:/Fixture/input.png'));
 await page.locator('#runCutoutButton').click();
 await page.waitForFunction(()=>document.getElementById('cutoutStatus').textContent.includes('알파 검증이 완료'));
 const evidence=await page.evaluate(()=>({status:document.getElementById('cutoutStatus').textContent,worker:window.__stagedWorker,call:window.__codexCall,busy:document.getElementById('utilityCutoutPanel').getAttribute('aria-busy')}));
 assert.ok(evidence.call.prompt.includes(evidence.worker));assert.equal(evidence.call.options.sandbox,'workspace-write');assert.deepEqual(evidence.call.options.additionalDirectories,[]);assert.equal(evidence.busy,'false');assert.deepEqual(errors,[]);
 await page.screenshot({path:path.join(__dirname,'ui-success.png'),fullPage:true});fs.writeFileSync(path.join(__dirname,'ui-result.json'),JSON.stringify(evidence,null,2));console.log('PASS: real cutout button stages worker, submits sandboxed prompt, verifies result, and leaves busy state. Browser fixture uses simulated Codex result.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
