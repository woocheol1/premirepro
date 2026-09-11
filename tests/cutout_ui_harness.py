#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / ".omo" / "evidence" / "cutout-brush-refinement-20260822"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def cep_script() -> str:
    return r"""(() => {
      const ok=data=>JSON.stringify({ok:true,data});
      window.__TF_AGENT_DEV_PREVIEW__=true;
      window.process={platform:'win32',env:{LOCALAPPDATA:'C:\\Fixture',TEMP:'C:\\Temp',TMP:'C:\\Temp'}};
      window.require=name=>{
        if(name==='fs')return {existsSync:()=>false,mkdirSync:()=>{},readFileSync:()=>'',writeFileSync:()=>{},readdirSync:()=>[],statSync:()=>({size:0,mtime:new Date(0)})};
        if(name==='path')return {sep:'\\',join:(...parts)=>parts.filter(Boolean).join('\\'),resolve:(...parts)=>parts.filter(Boolean).join('\\'),isAbsolute:value=>/^[A-Za-z]:[\\/]/.test(String(value||'')),relative:(base,target)=>String(target||'').replace(String(base||'')+'\\',''),dirname:value=>String(value||'').replace(/[\\/][^\\/]*$/,''),basename:value=>String(value||'').split(/[\\/]/).pop()||'',extname:value=>{const match=String(value||'').match(/(\.[^.]*)$/);return match?match[1]:'';}};
        if(name==='os')return {tmpdir:()=> 'C:\\Temp',homedir:()=> 'C:\\Fixture'};
        if(name==='process')return window.process;
        if(name==='buffer')return {Buffer:Uint8Array};
        return {};
      };
      window.__adobe_cep__={getSystemPath:()=>"",evalScript:(script,callback)=>{
        const name=(String(script||"").match(/PremiereAgent\.([A-Za-z0-9_]+)\(/)||[])[1]||"";
        if(name==="ping"){callback(ok({premiereHost:true}));return;}
        if(name==="listProjectSequences"){callback(ok({sequences:[]}));return;}
        if(name==="listMulticamSequence"){callback(ok({videoTracks:{count:0,tracks:[]},audioTracks:{count:0,tracks:[]}}));return;}
        callback(ok({}));
      }};
    })();"""


def no_overflow(page: Page, width: int) -> None:
    metrics = page.evaluate("""() => ({
      body: document.body.scrollWidth,
      viewport: document.documentElement.clientWidth,
      panel: document.getElementById('utilityCutoutPanel').scrollWidth,
      panelClient: document.getElementById('utilityCutoutPanel').clientWidth,
      card: document.querySelector('.cutout-input-card').getBoundingClientRect().toJSON(),
      toolbarControls: Array.from(document.querySelectorAll('.cutout-editor-toolbar button, .cutout-editor-toolbar input, .cutout-editor-toolbar output')).map(node=>node.getBoundingClientRect().toJSON())
    })""")
    assert metrics["body"] <= width, metrics
    assert metrics["panel"] <= metrics["panelClient"] + 1, metrics
    assert all(rect["left"] >= metrics["card"]["left"] - 1 and rect["right"] <= metrics["card"]["right"] + 1 for rect in metrics["toolbarControls"]), metrics


def mount_fixture_controller(page: Page) -> None:
    page.evaluate("""() => {
      const outputPath='C:/TFAgent/cutouts/fixture/fox-cutout.png';
      const capturedPath='C:/TFAgent/cutouts/captures/playhead-fixture.png';
      const report={ok:true,outputPath,format:'PNG',mode:'RGBA',width:1254,height:1254,alphaMin:0,alphaMax:255,transparentPixels:1524304,opaquePixels:48212,selectedComponents:1,qualityMode:'precision',selectionMode:'brush',model:'birefnet-general-lite',decontaminate:true};
      const pathApi={
        join:(...parts)=>parts.join('\\\\').replace(/\\\\+/g,'\\\\'),
        extname:value=>{const base=String(value).split(/[\\\\/]/).pop();const at=base.lastIndexOf('.');return at<0?'':base.slice(at);},
        basename:value=>String(value).split(/[\\\\/]/).pop(),
        dirname:value=>String(value).replace(/[\\\\/][^\\\\/]*$/,''),
        resolve:()=>"fixture-path"
      };
      pathApi.win32=pathApi;
      const previousRequire=window.require;
      window.require=name=>name==='path'?pathApi:previousRequire(name);
      let progressState=null;
      const fsApi={existsSync:()=>true,mkdirSync:()=>{},copyFileSync:()=>{},readFileSync:path=>String(path).includes('cutout-progress.json')&&progressState?JSON.stringify(progressState):JSON.stringify(report),writeFileSync:()=>{},renameSync:()=>{},unlinkSync:()=>{}};
      let maskChangeHandler=()=>{};
      let fixtureHasSelection=true;
      const maskEditor={
        setChangeHandler:handler=>{maskChangeHandler=handler;},setDisabled:()=>{},setSelectionEnabled:()=>{},hasSelection:()=>fixtureHasSelection,
        loadSource:async()=>{const stage=document.getElementById('cutoutEditorStage');stage.style.width='100%';stage.style.height='100%';document.getElementById('cutoutEditorViewport').hidden=false;document.getElementById('cutoutOriginalPreview').hidden=false;maskChangeHandler(fixtureHasSelection);},exportMaskBase64:()=>"AA==",saveMask:()=>{}
      };
      const edgeRefiner={setDisabled:()=>{},clear:()=>{},value:()=>0,save:()=>outputPath,loadResult:async()=>{document.getElementById('cutoutResultCanvas').hidden=true;document.getElementById('cutoutResultPreview').hidden=false;}};
      const runtime={
        prepareWorker:(worker,job)=>job+"/worker/client/cutout-worker.py",
        resolveLocalRoot:()=>"C:/TFAgent",
        paths:()=>({localRoot:"C:/TFAgent",python:"C:/TFAgent/python.exe",model:"C:/TFAgent/u2net.onnx",models:{u2net:"C:/TFAgent/u2net.onnx",samEncoder:"C:/TFAgent/sam-encoder.onnx",samDecoder:"C:/TFAgent/sam-decoder.onnx",birefnetGeneralLite:"C:/TFAgent/birefnet.onnx"},worker:"F:/TF-agent/client/cutout-worker.py",modelHome:"C:/TFAgent/models"})
      };
      let resolveHeldRun=null;
      window.__holdCutoutRun=false;
      window.__cutoutRunShouldFail=false;
      const adapter={
        findCodexRunner:()=>({command:'codex'}),
        checkCodexConnection:async()=>({status:'connected'}),
        runCodexCli:async()=>{if(window.__holdCutoutRun)await new Promise(resolve=>{resolveHeldRun=resolve;});if(window.__cutoutRunShouldFail)throw new Error('fixture worker failed');return {stdout:JSON.stringify(report),stderr:'',code:0};},
        cancelRun:()=>{if(resolveHeldRun){resolveHeldRun();resolveHeldRun=null;}return true;}
      };
      window.__setCutoutFixtureSelection=value=>{fixtureHasSelection=!!value;maskChangeHandler(fixtureHasSelection);};
      window.__setCutoutProgress=value=>{progressState=value;};
      window.__cutoutTimelinePayload=null;
      window.__cutoutCapturePayload=null;
      window.__cutoutCaptureShouldFail=false;
      const controller=window.TFAgentCutoutController.create({
        document,fs:fsApi,path:pathApi,childProcess:{execFile:()=>{}},process:{platform:'win32'},runtime,maskEditor,edgeRefiner,
        localRoot:'C:\\TFAgent',extensionRoot:'F:\\TF-agent',codexAdapter:adapter,codexDeps:{},
        model:window.TFAgentCutoutModel,
        hostJsonCall:async(name,payload)=>{
          if(name==='captureCurrentFrameImage'){
            window.__cutoutCapturePayload={name,payload};
            return window.__cutoutCaptureShouldFail
              ? JSON.stringify({ok:false,error:'활성 시퀀스가 없습니다.'})
              : JSON.stringify({ok:true,data:{sourceFramePath:capturedPath,playheadTime:7.5}});
          }
          window.__cutoutTimelinePayload={name,payload};
          return JSON.stringify({ok:true,data:{trackName:'V2'}});
        },
        parseHostResult:raw=>JSON.parse(raw)
      }).init();
      window.__cutoutFixtureController=controller;
    }""")


def run(page: Page) -> None:
    boot = page.locator("#bootFallback")
    if boot.is_visible():
        raise AssertionError(page.evaluate("() => ({title: document.getElementById('bootFallbackTitle').textContent, message: document.getElementById('bootFallbackMessage').textContent})"))
    page.locator("#utilityToolButton").click()
    page.locator("#utilityCutoutTabButton").click()
    expect(page.locator("#utilityCutoutPanel")).to_be_visible()
    expect(page.locator("#cutoutAutoAddCheck")).to_have_count(0)
    expect(page.locator("#cutoutQualityPrecisionButton")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#cutoutQualityFastButton")).to_have_attribute("aria-pressed", "false")
    expect(page.locator("#cutoutUseBrushCheck")).to_be_checked()
    expect(page.locator("#cutoutProgressBar")).to_have_attribute("aria-valuenow", "0")
    expect(page.locator("#installCutoutRuntimeButton")).to_have_count(0)
    expect(page.locator("#utilityAudioPanel")).to_be_hidden()
    runtime_paths = page.evaluate("""() => window.TFAgentCutoutRuntime.create({
      fs:window.require('fs'),path:window.require('path'),os:window.require('os'),process:window.process,
      localRoot:'C:\\Fixture',extensionRoot:'F:\\TF-agent',model:{inferModelHome:()=> 'C:\\Models'}
    }).paths()""")
    assert runtime_paths["worker"].endswith("cutout-worker.py"), runtime_paths
    page.screenshot(path=EVIDENCE / "cutout-empty-1280.png", full_page=True)

    page.evaluate("""async () => {
      const editor=window.TFAgentCutoutMaskEditor.create(document);
      editor.setChangeHandler(selected=>{document.getElementById('runCutoutButton').disabled=!selected;});
      await editor.loadSource('/.omo/evidence/cutout-utility-20260821/fox-original.png');
      window.__maskEditor=editor;
    }""")
    mask_canvas = page.locator("#cutoutMaskCanvas")
    expect(page.locator("#cutoutBrushButton")).to_have_class("cutout-tool-button active")
    expect(page.locator("#cutoutEraserButton")).to_have_class("cutout-tool-button")
    mask_box = mask_canvas.bounding_box()
    assert mask_box, "mask canvas has no bounding box"
    brush_x = mask_box["x"] + mask_box["width"] * 0.42
    brush_y = mask_box["y"] + mask_box["height"] * 0.42
    page.mouse.move(brush_x, brush_y)
    cursor_metrics = page.evaluate("""() => {
      const canvas=document.getElementById('cutoutMaskCanvas');
      const cursor=document.getElementById('cutoutBrushCursor');
      const canvasRect=canvas.getBoundingClientRect();
      const cursorRect=cursor.getBoundingClientRect();
      return {
        hidden:cursor.hidden,
        opacity:getComputedStyle(canvas).opacity,
        expectedDiameter:40*canvasRect.width/canvas.width,
        diameter:parseFloat(cursor.style.width),
        centerX:cursorRect.left+cursorRect.width/2,
        centerY:cursorRect.top+cursorRect.height/2
      };
    }""")
    assert not cursor_metrics["hidden"], cursor_metrics
    assert cursor_metrics["opacity"] == "0.5", cursor_metrics
    assert abs(cursor_metrics["diameter"] - cursor_metrics["expectedDiameter"]) < 0.2, cursor_metrics
    assert abs(cursor_metrics["centerX"] - brush_x) < 1.5, cursor_metrics
    assert abs(cursor_metrics["centerY"] - brush_y) < 1.5, cursor_metrics
    page.mouse.down()
    page.mouse.move(mask_box["x"] + mask_box["width"] * 0.58, mask_box["y"] + mask_box["height"] * 0.58, steps=8)
    page.mouse.up()
    expect(page.locator("#runCutoutButton")).to_be_enabled()
    painted_mask = page.evaluate("""() => {
      const canvas=document.getElementById('cutoutMaskCanvas');
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      let count=0,max=0;for(let index=3;index<pixels.length;index+=4){if(pixels[index]>0)count+=1;if(pixels[index]>max)max=pixels[index];}return {count,max};
    }""")
    painted_alpha = painted_mask["count"]
    assert painted_mask["max"] == 255, painted_mask
    page.locator("#cutoutEraserButton").click()
    expect(page.locator("#cutoutEraserButton")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#cutoutEraserButton")).to_have_class("cutout-tool-button active")
    expect(page.locator("#cutoutBrushButton")).to_have_class("cutout-tool-button")
    mask_box = mask_canvas.bounding_box()
    assert mask_box, "mask canvas moved out of view after selecting eraser"
    page.mouse.move(mask_box["x"] + mask_box["width"] * 0.49, mask_box["y"] + mask_box["height"] * 0.49)
    expect(page.locator("#cutoutBrushCursor")).to_have_class("cutout-brush-cursor eraser")
    page.mouse.down()
    page.mouse.move(mask_box["x"] + mask_box["width"] * 0.52, mask_box["y"] + mask_box["height"] * 0.52, steps=4)
    page.mouse.up()
    erased_alpha = page.evaluate("""() => {
      const canvas=document.getElementById('cutoutMaskCanvas');
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      let count=0;for(let index=3;index<pixels.length;index+=4)if(pixels[index]>0)count+=1;return count;
    }""")
    assert 0 < erased_alpha < painted_alpha, (painted_alpha, erased_alpha)
    page.locator("#cutoutBrushButton").click()
    expect(page.locator("#cutoutBrushButton")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#cutoutBrushButton")).to_have_class("cutout-tool-button active")
    expect(page.locator("#cutoutEraserButton")).to_have_class("cutout-tool-button")
    page.locator("#cutoutZoomInButton").click()
    page.locator("#cutoutZoomInButton").click()
    expect(page.locator("#cutoutZoomValue")).to_have_text("150%")
    page.evaluate("window.__maskBeforeExpand=window.__maskEditor.exportMaskBase64()")
    page.evaluate("window.__maskEditor.setSelectionEnabled(false)")
    expect(page.locator("#cutoutMaskCanvas")).to_have_class("selection-disabled")
    assert page.evaluate("window.__maskEditor.exportMaskBase64() === window.__maskBeforeExpand")
    page.evaluate("window.__maskEditor.setSelectionEnabled(true)")
    assert page.evaluate("window.__maskEditor.exportMaskBase64() === window.__maskBeforeExpand")
    before_expand_box = mask_canvas.bounding_box()
    assert before_expand_box, "mask canvas has no bounding box before focus mode"
    page.locator("#cutoutExpandEditorButton").click()
    expect(page.locator("#cutoutExpandEditorButton")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#cutoutExpandEditorButton")).to_have_text("원래 크기")
    expect(page.locator(".cutout-result-card")).to_be_hidden()
    expect(page.locator("#cutoutZoomValue")).to_have_text("150%")
    assert page.evaluate("window.__maskEditor.exportMaskBase64() === window.__maskBeforeExpand")
    expanded_box = mask_canvas.bounding_box()
    assert expanded_box, "mask canvas has no bounding box in focus mode"
    assert expanded_box["width"] > before_expand_box["width"], (before_expand_box, expanded_box)
    assert expanded_box["height"] > before_expand_box["height"], (before_expand_box, expanded_box)
    editor_alignment = page.evaluate("""() => {
      const image=document.getElementById('cutoutOriginalPreview').getBoundingClientRect();
      const canvas=document.getElementById('cutoutMaskCanvas').getBoundingClientRect();
      return {image:{width:image.width,height:image.height},canvas:{width:canvas.width,height:canvas.height}};
    }""")
    assert abs(editor_alignment["image"]["width"] - editor_alignment["canvas"]["width"]) < 1, editor_alignment
    assert abs(editor_alignment["image"]["height"] - editor_alignment["canvas"]["height"]) < 1, editor_alignment
    page.screenshot(path=EVIDENCE / "cutout-editor-expanded-1280.png", full_page=True)
    page.keyboard.press("Escape")
    expect(page.locator("#cutoutExpandEditorButton")).to_be_focused()
    expect(page.locator("#cutoutExpandEditorButton")).to_have_attribute("aria-pressed", "false")
    expect(page.locator("#cutoutExpandEditorButton")).to_have_text("크게 보기")
    expect(page.locator("#cutoutZoomValue")).to_have_text("150%")
    assert page.evaluate("window.__maskEditor.exportMaskBase64() === window.__maskBeforeExpand")
    mask_box = mask_canvas.bounding_box()
    assert mask_box, "mask canvas has no bounding box after zoom"
    cursor_x = mask_box["x"] + mask_box["width"] * 0.68
    cursor_y = mask_box["y"] + mask_box["height"] * 0.48
    page.mouse.move(cursor_x, cursor_y)
    expect(page.locator("#cutoutBrushCursor")).to_be_visible()
    page.evaluate("""() => {
      document.getElementById('cutoutMaskCanvas').style.opacity='0.62';
      document.getElementById('cutoutBrushCursor').hidden=true;
    }""")
    page.screenshot(path=EVIDENCE / "cutout-brush-before-reference.png", full_page=True)
    page.evaluate("document.getElementById('cutoutMaskCanvas').style.removeProperty('opacity')")
    page.mouse.move(cursor_x + 1, cursor_y)
    expect(page.locator("#cutoutBrushCursor")).to_be_visible()
    page.screenshot(path=EVIDENCE / "cutout-brush-zoom-1280.png", full_page=True)

    page.evaluate("""async () => {
      const response=await fetch('/.omo/evidence/cutout-utility-20260821/fox-cutout-direct.png');
      const blob=await response.blob();
      const dataUrl=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
      const refiner=window.TFAgentCutoutEdgeRefiner.create(document);
      await refiner.loadResult(dataUrl);
      window.__edgeRefiner=refiner;
    }""")
    alpha_areas: list[int] = []
    for amount in (0, 8, 20):
        page.locator("#cutoutEdgeInput").evaluate(
            "(input,value)=>{input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));}", amount
        )
        page.wait_for_timeout(50)
        alpha_areas.append(page.evaluate("""() => {
          const canvas=document.getElementById('cutoutResultCanvas');
          const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
          let count=0;for(let index=3;index<pixels.length;index+=4)if(pixels[index]>0)count+=1;return count;
        }"""))
    assert alpha_areas[0] > alpha_areas[1] > alpha_areas[2] > 0, alpha_areas
    expect(page.locator("#cutoutEdgeValue")).to_have_text("20px")
    expect(page.locator("#cutoutEdgeWarning")).to_be_visible()
    page.screenshot(path=EVIDENCE / "cutout-edge-20px-1280.png", full_page=True)

    page.evaluate("window.__edgeRefiner.clear()")
    mount_fixture_controller(page)
    page.locator("#cutoutQualityFastButton").click()
    expect(page.locator("#cutoutQualityPrecisionButton")).to_have_attribute("aria-pressed", "false")
    expect(page.locator("#cutoutQualityFastButton")).to_have_attribute("aria-pressed", "true")
    page.locator("#cutoutQualityPrecisionButton").click()
    expect(page.locator("#cutoutQualityPrecisionButton")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#cutoutQualityFastButton")).to_have_attribute("aria-pressed", "false")
    page.evaluate("window.__setCutoutFixtureSelection(false)")
    page.evaluate("window.__cutoutFixtureController.selectSource('C:/TFAgent/cutouts/captures/playhead-fixture.png')")
    expect(page.locator("#runCutoutButton")).to_be_disabled()
    page.locator("#cutoutUseBrushCheck").uncheck()
    expect(page.locator("#runCutoutButton")).to_be_enabled()
    page.evaluate("window.__holdCutoutRun=true")
    page.locator("#runCutoutButton").click()
    expect(page.locator("#runCutoutButton")).to_have_text("취소")
    page.evaluate("window.__setCutoutProgress({version:1,stage:'objectSegmentation',percent:40,currentRegion:1,totalRegions:2,selectionMode:'automatic',qualityMode:'precision',message:'객체 분리 중'})")
    page.wait_for_timeout(320)
    expect(page.locator("#cutoutProgressBar")).to_have_attribute("aria-valuenow", "40")
    page.evaluate("window.__setCutoutProgress({version:1,stage:'edgeRefinement',percent:20,currentRegion:1,totalRegions:2,selectionMode:'automatic',qualityMode:'precision',message:'경계 정밀화 중'})")
    page.wait_for_timeout(320)
    expect(page.locator("#cutoutProgressBar")).to_have_attribute("aria-valuenow", "40")
    page.locator("#runCutoutButton").click()
    expect(page.locator("#cutoutStatus")).to_contain_text("취소")
    page.wait_for_function("() => document.getElementById('runCutoutButton').textContent === '누끼 만들기'")
    expect(page.locator('[data-cutout-stage="process"]')).to_have_class("cutout-stage pending")
    expect(page.locator("#cutoutProgressMessage")).to_contain_text("취소")
    page.evaluate("window.__holdCutoutRun=false")
    page.locator("#captureCutoutFrameButton").click()
    expect(page.locator('[data-cutout-stage="file"]')).to_have_class("cutout-stage complete")
    capture_payload = page.evaluate("window.__cutoutCapturePayload")
    assert capture_payload["name"] == "captureCurrentFrameImage", capture_payload
    assert "cutouts\\captures\\playhead-" in capture_payload["payload"]["outputPath"], capture_payload
    expect(page.locator("#cutoutOriginalName")).to_have_text("playhead-fixture.png")
    page.locator("#cutoutOriginalPreview").evaluate("(img)=>img.src='/.omo/evidence/cutout-utility-20260821/fox-original.png'")
    page.locator("#runCutoutButton").click()
    page.wait_for_function("() => /complete|error/.test(document.querySelector('[data-cutout-stage=\"process\"]').className)")
    if "error" in page.locator('[data-cutout-stage="process"]').get_attribute("class"):
        raise AssertionError(page.locator("#cutoutStatus").text_content())
    expect(page.locator('[data-cutout-stage="alpha"]')).to_have_class("cutout-stage complete")
    expect(page.locator('[data-cutout-stage="timeline"]')).to_have_class("cutout-stage pending")
    page.locator("#addCutoutToTimelineButton").click()
    if "error" in page.locator('[data-cutout-stage="timeline"]').get_attribute("class"):
        raise AssertionError(page.locator("#cutoutStatus").text_content())
    expect(page.locator('[data-cutout-stage="timeline"]')).to_have_class("cutout-stage complete")
    page.locator("#cutoutResultPreview").evaluate("(img)=>img.src='/.omo/evidence/cutout-utility-20260821/fox-cutout-direct.png'")
    payload = page.evaluate("window.__cutoutTimelinePayload")
    assert payload["name"] == "addLibraryAssetToTimeline", payload
    assert payload["payload"]["durationSeconds"] == 5, payload
    assert payload["payload"]["targetBinPath"] == ["TFagent", "PNG"], payload
    assert payload["payload"]["source"] == "utility-cutout", payload

    page.evaluate("""() => {
      window.__cutoutRunShouldFail=true;
      window.__setCutoutProgress({version:1,stage:'error',percent:62,selectionMode:'automatic',qualityMode:'precision',message:'누끼 처리 중 오류가 발생했습니다.',errorStep:'edgeRefinement',errorDetail:'SAM과 BiRefNet 결과가 겹치지 않습니다.'});
    }""")
    page.locator("#runCutoutButton").click()
    page.wait_for_function("() => document.getElementById('runCutoutButton').textContent === '누끼 만들기'")
    expect(page.locator("#cutoutStatus")).to_contain_text("SAM과 BiRefNet 결과가 겹치지 않습니다.")
    expect(page.locator("#cutoutProgressMessage")).to_contain_text("SAM과 BiRefNet 결과가 겹치지 않습니다.")
    expect(page.locator('[data-cutout-stage="process"] small')).to_contain_text("SAM과 BiRefNet 결과가 겹치지 않습니다.")
    page.evaluate("window.__cutoutRunShouldFail=false")

    for width in (1280, 876, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        no_overflow(page, width)
        page.screenshot(path=EVIDENCE / f"cutout-complete-{width}.png", full_page=True)
        if width == 375:
            page.locator("#runCutoutButton").scroll_into_view_if_needed()
            expect(page.locator("#runCutoutButton")).to_be_visible()
            expect(page.locator("#addCutoutToTimelineButton")).to_be_visible()
            page.screenshot(path=EVIDENCE / "cutout-complete-375-actions.png", full_page=True)

    page.set_viewport_size({"width": 768, "height": 820})
    page.evaluate("window.__cutoutCaptureShouldFail=true")
    page.locator("#captureCutoutFrameButton").click()
    expect(page.locator("#cutoutStatus")).to_contain_text("현재 프레임 가져오기 실패")
    page.screenshot(path=EVIDENCE / "cutout-capture-error-768.png", full_page=True)
    page.evaluate("window.__cutoutCaptureShouldFail=false")
    page.locator('[data-cutout-stage="process"]').evaluate("node=>node.className='cutout-stage error'")
    page.locator("#cutoutStatus").evaluate("node=>{node.className='cutout-panel-status error';node.textContent='누끼 처리 실패: 테스트 오류 상태';}")
    page.screenshot(path=EVIDENCE / "cutout-error-768.png", full_page=True)

    page.locator("#utilityAudioTabButton").click()
    page.locator("#utilityAudioTabButton").focus()
    page.keyboard.press("ArrowDown")
    expect(page.locator("#utilityCutoutTabButton")).to_be_focused()
    expect(page.locator("#utilityCutoutPanel")).to_be_visible()
    page.keyboard.press("ArrowDown")
    expect(page.locator("#utilityFolderTabButton")).to_be_focused()


def main() -> None:
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    errors: list[str] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.add_init_script(cep_script())
            page.route("**/client/cutout-controller.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body="window.TFAgentCutoutController={};"))
            page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" and "Not allowed to load local resource" not in message.text else None)
            page.on("response", lambda response: errors.append(f"HTTP {response.status} {response.url}") if response.status >= 400 else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html")
            page.add_script_tag(path=ROOT / "client" / "cutout-controller.js")
            run(page)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert not errors, errors
    print(json.dumps({"ok": True, "evidence": str(EVIDENCE)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
