#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import argparse
import base64
import json
import struct
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Dialog, Page, Route, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
MOCK_SCRIPT = r"""
(() => {
  const ok = data => JSON.stringify({ok:true,data});
  const source = {
    type: 'inspectMaskToMotionTarget', clipName: 'moving-square.mp4', trackIndex: 0, clipIndex: 0,
    nodeId: 'master-fixture', clipStartTicks: 254016000000, clipEndTicks: 1270080000000,
    playheadTicks: 508032000000, projectPath: 'C:/Fixture/mask-motion.prproj',
    sequenceName: 'Mask Motion Sequence', sequenceID: 'sequence-fixture', frameWidth: 640, frameHeight: 360,
    positionSpace: 'pixels',
    motion: {available:true,positionSpace:'pixels',positionAtStart:[320,180],positionAtPlayhead:[320,180],scaleAtStart:100,scaleAtPlayhead:100,rotationAtStart:0,rotationAtPlayhead:0},
    transform: {available:false,positionSpace:'pixels',positionAtStart:[320,180],positionAtPlayhead:[320,180],scaleAtStart:100,scaleAtPlayhead:100,rotationAtStart:0,rotationAtPlayhead:0},
    cornerPin: {available:true,positionSpace:'pixels',cornersAtStart:[[0,0],[640,0],[640,360],[0,360]]}
  };
  const target = {
    type: 'inspectMaskToMotionTarget', clipName: 'target-graphic', trackIndex: 1, clipIndex: 0,
    nodeId: 'target-fixture', clipStartTicks: 254016000000, clipEndTicks: 1270080000000,
    playheadTicks: 508032000000, projectPath: 'C:/Fixture/mask-motion.prproj',
    sequenceName: 'Mask Motion Sequence', sequenceID: 'sequence-fixture', frameWidth: 640, frameHeight: 360,
    positionSpace: 'pixels',
    motion: {available:true,positionSpace:'pixels',positionAtStart:[320,180],positionAtPlayhead:[320,180],scaleAtStart:100,scaleAtPlayhead:100,rotationAtStart:0,rotationAtPlayhead:0},
    transform: {available:false,positionSpace:'pixels',positionAtStart:[320,180],positionAtPlayhead:[320,180],scaleAtStart:100,scaleAtPlayhead:100,rotationAtStart:0,rotationAtPlayhead:0},
    cornerPin: {available:true,positionSpace:'pixels',cornersAtStart:[[0,0],[640,0],[640,360],[0,360]]}
  };
  const sequence = {
    sequenceKey: 'id:sequence-fixture', sequenceID: 'sequence-fixture',
    sequenceName: 'Mask Motion Sequence', active: true, index: 0
  };
  window.__maskMotionQa = {xml:'', mode:'source', delayMs:0, applied:[], inspections:[], saves:0, cornerAvailable:true};
  window.__adobe_cep__ = {
    getSystemPath: () => "",
    evalScript: (script, callback) => {
      const match = String(script || "").match(/PremiereAgent\.([A-Za-z0-9_]+)\(/);
      const name = match ? match[1] : "";
      const argument = String(script).slice(String(script).indexOf('(') + 1, -1);
      let payload = {};
      try { payload = JSON.parse(JSON.parse(argument)); } catch (_) {}
      let response = ok({});
      if (name === 'ping') response = ok({premiereHost:true});
      else if (name === 'getContext') response = ok({projectPath:'C:/Fixture/mask-motion.prproj',activeSequence:null});
      else if (name === 'listProjectSequences') response = ok({sequences:[sequence],activeSequence:sequence});
      else if (name === 'openProjectSequence') response = ok({activeSequence:sequence});
      else if (name === 'saveMaskToMotionProject') {
        window.__maskMotionQa.saves += 1;
        response = ok({type:'saveMaskToMotionProject',projectPath:'C:/Fixture/mask-motion.prproj'});
      }
      else if (name === 'inspectMaskToMotionTarget') {
        window.__maskMotionQa.inspections.push(payload);
        if (window.__maskMotionQa.mode === 'inspect-error') response = JSON.stringify({ok:false,error:'선택한 클립을 확인하지 못했습니다.'});
        else {
          let snapshot = payload && payload.nodeId === source.nodeId ? source : (window.__maskMotionQa.mode === 'target' ? target : source);
          if (payload && payload.ensureTransform) {
            snapshot = {...snapshot, transform:{
              available:true, added:true, positionSpace:'normalized',
              positionAtStart:[0.5,0.5], positionAtPlayhead:[0.5,0.5],
              scaleAtStart:100, scaleAtPlayhead:100, rotationAtStart:0, rotationAtPlayhead:0
            }};
          }
          if (snapshot.cornerPin) snapshot.cornerPin.available = window.__maskMotionQa.cornerAvailable;
          response = ok(snapshot);
        }
      } else if (name === 'listMaskToMotionLayerTargets') {
        response = ok({type:'listMaskToMotionLayerTargets',sequenceID:'sequence-fixture',targets:[
          {...target, trackName:'V2', selected:true},
          {...target, clipName:'lower-third', trackIndex:2, nodeId:'lower-third-fixture', trackName:'V3', selected:false}
        ]});
      } else if (name === 'applyMaskToMotion') {
        window.__maskMotionQa.applied.push(payload);
        response = ok({message:'마스크 모션 키프레임을 적용했습니다.',keyframeCount:3,writtenKeyframeCount:3});
      } else if (name === 'setMaskToMotionTargetSelection') {
        response = ok({type:'setMaskToMotionTargetSelection',selected:payload.selected !== false});
      }
      setTimeout(() => callback(response), Number(window.__maskMotionQa.delayMs || 0));
    }
  };
})();
"""


def ensure(condition: bool, message: str) -> None:
    if not condition:
        raise RuntimeError(message)


def encode_mask_path(points: list[tuple[float, float]]) -> str:
    payload = bytearray(25 + len(points) * 24 + (len(points) - 1) * 4 + 1)
    struct.pack_into("<III", payload, 0, 2, 1, 31062)
    struct.pack_into("<II", payload, 13, 2, len(points))
    offset = 25
    for index, point in enumerate(points):
        for _ in range(3):
            struct.pack_into("<ff", payload, offset, point[0], point[1])
            offset += 8
        if index < len(points) - 1:
            offset += 4
    payload[offset] = 1
    return base64.b64encode(payload).decode("ascii")


def project_variants() -> tuple[str, str, str, str, str]:
    fixture = (ROOT / "tests" / "fixtures" / "mask-to-motion" / "premiere-26-rectangle.xml").read_text(encoding="utf-8")
    rectangle = "AgAAAAEAAABWeQAAAAIAAAAEAAAAAAAAANytXT4AAMM+3K1dPgAAwz7crV0+AADDPgAAAAAiHMI+AADDPiIcwj4AAMM+IhzCPgAAwz4AAAAAIhzCPgAALz8iHMI+AAAvPyIcwj4AAC8/AAAAANytXT4AAC8/3K1dPgAALz/crV0+AAAvPwE="
    middle = encode_mask_path([(0.2, 0.3), (0.8, 0.25), (0.7, 0.8), (0.1, 0.7)])
    end = encode_mask_path([(0.18, 0.35), (0.82, 0.2), (0.68, 0.85), (0.12, 0.72)])
    perspective = fixture.replace(f"8467200000,{rectangle}", f"8467200000,{middle}").replace(
        f"16934400000,{rectangle}", f"16934400000,{end}"
    )
    untracked = fixture.replace(
        "<Keyframes>16934400000,AQ==;0,AQ==;8467200000,AQ==;</Keyframes>",
        "<Keyframes>0,AQ==;</Keyframes>",
    )
    static = fixture.replace("0.225:0.51", "0.2:0.5").replace("0.25:0.52", "0.2:0.5")
    static = static.replace("120.,", "100.,").replace("140.,", "100.,").replace("110.,", "100.,")
    static = static.replace("15.,", "0.,").replace("30.,", "0.,")
    object_only = fixture.replace("-91445760000000000,2,0,0,0,0,0,0", "-91445760000000000,4,0,0,0,0,0,0")
    return fixture, perspective, untracked, static, object_only


def install_runtime_node(page: Page, xml: str) -> None:
    page.evaluate(
        r"""xml => {
          window.__maskMotionQa.xml = xml;
          window.__tfMaskToMotionQaSetNode({
            available: true,
            fs: {
              statSync: () => ({size: 3, mtimeMs: 1}),
              readFileSync: () => new Uint8Array([0x1f, 0x8b, 0x08])
            },
            zlib: {gunzipSync: () => window.__maskMotionQa.xml}
          });
        }""",
        xml,
    )


def set_qa(page: Page, **values: object) -> None:
    page.evaluate("values => Object.assign(window.__maskMotionQa, values)", values)


def layout_metrics(page: Page) -> dict[str, object]:
    return page.evaluate(
        r"""() => {
          const root = document.getElementById('maskToMotionDetail');
          const visible = node => {
            const style = getComputedStyle(node), rect = node.getBoundingClientRect();
            return !node.hidden && style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
          };
          const controls = Array.from(root.querySelectorAll('button, select, input')).filter(visible);
          const overflowNodes = Array.from(root.querySelectorAll('*')).filter(node => node.scrollWidth > node.clientWidth + 1).map(node => ({
            node: node.id ? '#' + node.id : '.' + String(node.className || node.tagName).trim().replace(/\s+/g, '.'),
            clientWidth: node.clientWidth,
            scrollWidth: node.scrollWidth,
            minWidth: getComputedStyle(node).minWidth,
            whiteSpace: getComputedStyle(node).whiteSpace
          })).slice(0, 20);
          const clipped = controls.filter(node => {
            const rect = node.getBoundingClientRect();
            return rect.left < -1 || rect.right > innerWidth + 1;
          }).map(node => '#' + node.id);
          const korean = /[\uAC00-\uD7A3]/u, words = /\S+/gu, splits = [];
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const node = walker.currentNode, parent = node.parentElement;
            if (!parent || !visible(parent) || !node.nodeValue.trim()) continue;
            for (const match of node.nodeValue.matchAll(words)) {
              if (!korean.test(match[0])) continue;
              const tops = new Set();
              for (let index = match.index; index < match.index + match[0].length; index += 1) {
                const range = document.createRange();
                range.setStart(node, index); range.setEnd(node, index + 1);
                for (const rect of range.getClientRects()) tops.add(Math.round(rect.top));
              }
              if (tops.size > 1) splits.push(match[0]);
            }
          }
          return {
            viewportWidth: innerWidth,
            documentWidth: document.documentElement.scrollWidth,
            rootClientWidth: root.clientWidth,
            rootScrollWidth: root.scrollWidth,
            rootScrollHeight: root.scrollHeight,
            rootClientHeight: root.clientHeight,
            clippedControls: clipped,
            overflowNodes,
            koreanWordSplits: [...new Set(splits)],
            enabledPrimary: !document.getElementById('applyMaskToMotionButton').disabled,
            panelState: root.dataset.maskMotionState,
            perspective: root.dataset.perspective,
            versionVisible: visible(root.querySelector('.mask-to-motion-version')),
            versionText: root.querySelector('.mask-to-motion-version').textContent.trim(),
            badgeState: document.getElementById('maskToMotionReadyBadge').dataset.state,
            badgeText: document.getElementById('maskToMotionReadyBadge').textContent.trim(),
            statusState: document.getElementById('maskToMotionStatus').dataset.state,
            statusText: document.getElementById('maskToMotionStatus').textContent.trim(),
            workflowStep: document.getElementById('maskToMotionConvertStage').hidden ? 'import' : 'convert',
            targetMode: document.getElementById('maskToMotionLayersTargetPanel').hidden ? 'single' : 'layers',
            checked: Object.fromEntries(['Position','Scale','Rotation','CurrentTime','Reverse','Transform','CornerPin'].map(name => {
              const input = document.getElementById('maskToMotion' + name + 'Check');
              return [name, {checked:input.checked, disabled:input.disabled}];
            }))
          };
        }"""
    )


def capture(
    page: Page,
    evidence: Path,
    name: str,
    width: int,
    height: int,
    expected_primary: bool,
    bottom: bool = False,
) -> dict[str, object]:
    page.set_viewport_size({"width": width, "height": height})
    if bottom:
        page.locator("#maskToMotionStatus").scroll_into_view_if_needed()
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    metrics = layout_metrics(page)
    ensure(int(metrics["documentWidth"]) <= width + 1, f"document overflow in {name}: {metrics}")
    ensure(int(metrics["rootScrollWidth"]) <= int(metrics["rootClientWidth"]) + 1, f"panel overflow in {name}: {metrics}")
    ensure(not metrics["clippedControls"], f"clipped controls in {name}: {metrics}")
    ensure(not metrics["koreanWordSplits"], f"Korean word split in {name}: {metrics}")
    ensure(bool(metrics["versionVisible"]), f"version requirement hidden in {name}: {metrics}")
    ensure(metrics["versionText"] == "Premiere Pro 26 이상", f"version requirement mismatch in {name}: {metrics}")
    ensure(bool(metrics["enabledPrimary"]) is expected_primary, f"primary action state mismatch in {name}: {metrics}")
    path = evidence / name
    page.screenshot(path=path, full_page=False)
    metrics["path"] = str(path)
    metrics["bytes"] = path.stat().st_size
    return metrics


def instrument_index(route: Route) -> None:
    response = route.fetch()
    source = response.body().decode("utf-8")
    marker = "  var node = loadNode();"
    ensure(marker in source, "Mask To Motion QA injection point moved")
    source = source.replace(
        marker,
        marker + "\n  window.__tfMaskToMotionQaSetNode = function (overrides) { Object.keys(overrides || {}).forEach(function (key) { node[key] = overrides[key]; }); };",
        1,
    )
    route.fulfill(response=response, body=source)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence-dir", type=Path, required=True)
    args = parser.parse_args()
    evidence = args.evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    console_errors: list[str] = []
    page_errors: list[str] = []
    http_errors: list[str] = []
    dialog_messages: list[str] = []
    dialog_action = ["dismiss"]
    records: list[dict[str, object]] = []
    similarity_xml, perspective_xml, untracked_xml, static_xml, object_only_xml = project_variants()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 900, "height": 760})
            page.add_init_script(MOCK_SCRIPT)
            page.route("**/client/index.js", instrument_index)
            page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
            page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("response", lambda response: http_errors.append(f"{response.status} {response.url}") if response.status >= 400 else None)
            def handle_dialog(dialog: Dialog) -> None:
                dialog_messages.append(dialog.message)
                if dialog_action[0] == "accept":
                    dialog.accept()
                else:
                    dialog.dismiss()

            page.on("dialog", handle_dialog)
            page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html", wait_until="networkidle")
            page.wait_for_selector("body.app-ready")
            page.locator("#maskToMotionToolButton").click()
            install_runtime_node(page, similarity_xml)

            records.append(capture(page, evidence, "idle-360x760.png", 360, 760, False))
            page.wait_for_function("document.querySelectorAll('#maskToMotionSequenceSelect option').length === 1")
            page.locator("#connectMaskToMotionSequenceButton").click()
            page.wait_for_function("document.getElementById('connectMaskToMotionSequenceButton').textContent === '연결됨'")
            ensure(page.locator("#loadMaskToMotionButton").is_enabled(), "sequence connection did not enable mask import")

            page.set_viewport_size({"width": 420, "height": 760})
            page.locator("#loadMaskToMotionButton").click()
            ensure("저장하고 계속할까요" in dialog_messages[-1], f"unexpected save confirmation: {dialog_messages}")
            ensure(page.locator("#maskToMotionStatus").inner_text() == "마스크 불러오기를 취소했습니다.", "declined save did not cancel import")
            ensure(page.evaluate("window.__maskMotionQa.saves") == 0, "declined save reached the host save boundary")
            ensure(page.locator("#maskToMotionStatus").evaluate(
                "node => { const rect = node.getBoundingClientRect(); return rect.top >= 0 && rect.bottom <= innerHeight; }"
            ), "declined save status was left below the visible viewport")
            records.append(capture(page, evidence, "cancelled-save-420x760.png", 420, 760, False))

            dialog_action[0] = "accept"
            set_qa(page, mode="source", delayMs=700)
            page.locator("#loadMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionDetail').dataset.maskMotionState === 'busy'")
            records.append(capture(page, evidence, "busy-420x760.png", 420, 760, False))
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'ready'", timeout=3000)
            ensure(page.evaluate("window.__maskMotionQa.saves") == 1, "accepted save did not reach the host save boundary exactly once")
            set_qa(page, delayMs=0)

            ensure(page.locator("#maskToMotionPositionCheck").is_checked(), "Position should be the only post-import default")
            ensure(not page.locator("#maskToMotionScaleCheck").is_checked(), "Scale should start unchecked")
            ensure(not page.locator("#maskToMotionRotationCheck").is_checked(), "Rotation should start unchecked")
            ensure(page.locator("#maskToMotionMaskSelect option").all_text_contents() == [
                "Rectangle Mask 02 (3키)"
            ], "Object Mask leaked into the supported mask selector")
            ensure(page.locator("#maskToMotionObjectMaskCount").inner_text() == "Object Mask 1개 제외됨", "mixed source did not report the excluded Object Mask")
            records.append(capture(page, evidence, "ready-900x760.png", 900, 760, True))
            records.append(capture(page, evidence, "ready-700x760.png", 700, 760, True))
            records.append(capture(page, evidence, "ready-top-360x760.png", 360, 760, True))
            records.append(capture(page, evidence, "ready-bottom-360x760.png", 360, 760, True, bottom=True))

            page.locator("#maskToMotionStabilizeModeButton").click()
            records.append(capture(page, evidence, "reverse-420x760.png", 420, 760, True, bottom=True))
            reverse_controls = layout_metrics(page)["checked"]
            for name in ("Position", "Scale", "Rotation"):
                ensure(reverse_controls[name]["checked"] and reverse_controls[name]["disabled"], f"Reverse must force and lock {name}")
            set_qa(page, mode="target")
            page.locator("#applyMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'success'")
            stabilize_payload = page.evaluate("window.__maskMotionQa.applied.at(-1)")
            stabilize_inspection = page.evaluate("window.__maskMotionQa.inspections.at(-1)")
            ensure(stabilize_payload["nodeId"] == "master-fixture", f"stabilization did not write the imported source: {stabilize_payload}")
            ensure(stabilize_inspection["nodeId"] == "master-fixture", f"stabilization did not inspect the imported source: {stabilize_inspection}")

            page.locator("#maskToMotionFollowModeButton").click()
            page.locator("#maskToMotionTransformCheck").check()
            records.append(capture(page, evidence, "transform-900x760.png", 900, 760, True, bottom=True))
            set_qa(page, mode="target")
            page.locator("#applyMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'success'")
            records.append(capture(page, evidence, "success-transform-420x760.png", 420, 760, True, bottom=True))
            transform_payload = page.evaluate("window.__maskMotionQa.applied.at(-1)")
            transform_inspection = page.evaluate("window.__maskMotionQa.inspections.at(-1)")
            ensure(transform_inspection["ensureTransform"] is True, f"Transform was not created before inspection: {transform_inspection}")
            ensure(transform_payload["outputMode"] == "transform", f"unexpected Transform payload: {transform_payload}")
            ensure(set(transform_payload["tracks"]) == {"position", "scale", "rotation"}, f"missing Transform tracks: {transform_payload}")
            ensure(all(0 <= coordinate <= 1 for key in transform_payload["tracks"]["position"] for coordinate in key["value"]), f"Transform Position was not normalized: {transform_payload}")

            page.locator("#maskToMotionLayersTabButton").click()
            page.wait_for_function("document.querySelectorAll('#maskToMotionLayerList .mask-to-motion-layer-row').length === 2")
            ensure(page.locator("#applyMaskToMotionLayersButton").is_enabled(), "selected timeline layer did not enable multi-layer apply")
            records.append(capture(page, evidence, "layers-700x760.png", 700, 760, True, bottom=True))
            page.locator("#applyMaskToMotionLayersButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'success'")
            layer_payload = page.evaluate("window.__maskMotionQa.applied.at(-1)")
            ensure(layer_payload["nodeId"] == "target-fixture", f"unexpected layer attachment target: {layer_payload}")
            page.locator("#maskToMotionSingleTabButton").click()

            install_runtime_node(page, static_xml)
            set_qa(page, mode="source")
            page.locator("#loadMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'ready'")
            set_qa(page, mode="target")
            page.locator("#applyMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'error'")
            records.append(capture(page, evidence, "error-static-track-420x760.png", 420, 760, True, bottom=True))
            ensure("추적값이 변하지 않습니다" in page.locator("#maskToMotionStatus").inner_text(), "static track false-success was not rejected")

            install_runtime_node(page, untracked_xml)
            set_qa(page, mode="source")
            page.locator("#loadMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'error'")
            records.append(capture(page, evidence, "error-untracked-420x760.png", 420, 760, False, bottom=True))
            ensure("지원되는 일반 마스크" in page.locator("#maskToMotionStatus").inner_text(), "untracked mask was not rejected")

            install_runtime_node(page, perspective_xml)
            set_qa(page, mode="source", cornerAvailable=True)
            page.locator("#loadMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'ready'")
            records.append(capture(page, evidence, "perspective-420x760.png", 420, 760, True, bottom=True))
            ensure(page.locator("#maskToMotionCornerPinCheck").is_checked(), "Perspective import did not force Corner Pin")
            ensure(page.locator("#maskToMotionPositionCheck").is_disabled(), "Perspective import did not disable Position")

            set_qa(page, mode="target", cornerAvailable=False)
            page.locator("#applyMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'error'")
            records.append(capture(page, evidence, "error-corner-pin-420x760.png", 420, 760, True, bottom=True))
            ensure("Corner Pin" in page.locator("#maskToMotionStatus").inner_text(), "missing Corner Pin error was not shown")

            set_qa(page, cornerAvailable=True)
            page.locator("#applyMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'success'")
            corner_payload = page.evaluate("window.__maskMotionQa.applied.at(-1)")
            ensure(corner_payload["outputMode"] == "cornerPin", f"unexpected Corner Pin payload: {corner_payload}")
            ensure(set(corner_payload["tracks"]) == {"cornerPin"}, f"missing Corner Pin track: {corner_payload}")

            install_runtime_node(page, object_only_xml)
            set_qa(page, mode="source")
            page.locator("#loadMaskToMotionButton").click()
            page.wait_for_function("document.getElementById('maskToMotionReadyBadge').dataset.state === 'error'")
            object_mask_options = page.locator("#maskToMotionMaskSelect option").all_text_contents()
            ensure(object_mask_options == [
                "마스크를 먼저 불러오세요"
            ], f"Object Mask-only source leaked into the mask list: {object_mask_options}")
            ensure(page.locator("#maskToMotionMaskSelect").is_disabled(), "Object Mask-only selector must stay disabled")
            ensure(page.locator("#applyMaskToMotionButton").is_disabled(), "Object Mask-only source must not enable conversion")
            ensure(page.locator("#maskToMotionObjectMaskNotice").is_visible(), "Object Mask capability notice was hidden")
            ensure("Object Mask는 지원하지 않습니다" in page.locator("#maskToMotionStatus").inner_text(), "Object Mask-only status was ambiguous")
            records.append(capture(page, evidence, "object-mask-rejected-420x760.png", 420, 760, False, bottom=True))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    ensure(not page_errors, f"page errors: {page_errors}")
    ensure(not console_errors, f"console errors: {console_errors}")
    ensure(not http_errors, f"HTTP errors: {http_errors}")
    (evidence / "layout-metrics.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
    (evidence / "console-errors.json").write_text(json.dumps(console_errors, ensure_ascii=False, indent=2), encoding="utf-8")
    (evidence / "http-errors.json").write_text(json.dumps(http_errors, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"PASS mask-to-motion UI screenshots={len(records)} evidence={evidence}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
