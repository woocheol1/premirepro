#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///
# How to run: uv run tests/cutout_responsive_ui_harness.py

from __future__ import annotations

import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import Page, sync_playwright

from cutout_ui_harness import EVIDENCE, ROOT, cep_script


def assert_cutout_layout(page: Page, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 823})
    metrics = page.evaluate("""() => {
      const card=document.querySelector('.cutout-input-card').getBoundingClientRect();
      const controls=Array.from(document.querySelectorAll('.cutout-editor-toolbar > *, .cutout-editor-toolbar button, .cutout-editor-toolbar input, .cutout-editor-toolbar output'));
      return {
        body:document.body.scrollWidth,
        viewport:document.documentElement.clientWidth,
        panel:document.getElementById('utilityCutoutPanel').scrollWidth,
        panelClient:document.getElementById('utilityCutoutPanel').clientWidth,
        card:{left:card.left,right:card.right},
        controls:controls.map(node=>{const rect=node.getBoundingClientRect();return {id:node.id,left:rect.left,right:rect.right,width:rect.width};})
      };
    }""")
    assert metrics["body"] <= width, metrics
    assert metrics["panel"] <= metrics["panelClient"] + 1, metrics
    assert all(
        control["width"] > 0
        and control["left"] >= metrics["card"]["left"] - 1
        and control["right"] <= metrics["card"]["right"] + 1
        for control in metrics["controls"]
    ), metrics


def assert_expanded_editor_layout(page: Page, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 823})
    button = page.locator("#cutoutExpandEditorButton")
    canvas = page.locator("#cutoutMaskCanvas")
    stage_view = page.locator(".cutout-input-card .cutout-stage-view")
    before_canvas = canvas.bounding_box()
    before_view = stage_view.bounding_box()
    assert before_canvas is not None
    assert before_view is not None

    button.click()
    after_canvas = canvas.bounding_box()
    after_view = stage_view.bounding_box()
    assert after_canvas is not None
    assert after_view is not None
    assert after_view["height"] > before_view["height"], (before_view, after_view)
    if width > 760:
        assert after_canvas["width"] > before_canvas["width"], (before_canvas, after_canvas)
        assert after_canvas["height"] > before_canvas["height"], (before_canvas, after_canvas)
    assert button.get_attribute("aria-pressed") == "true"
    assert button.text_content() == "원래 크기"
    assert page.locator(".cutout-result-card").is_hidden()
    assert page.evaluate("document.body.scrollWidth <= document.documentElement.clientWidth")
    page.screenshot(path=EVIDENCE / f"cutout-expanded-{width}.png", full_page=True)

    page.keyboard.press("Escape")
    assert button.get_attribute("aria-pressed") == "false"
    assert button.text_content() == "크게 보기"
    assert button.evaluate("node => node === document.activeElement")


def assert_cutout_button_hierarchy(page: Page, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 823})
    metrics = page.evaluate("""() => {
      const values=id=>{const css=getComputedStyle(document.getElementById(id));return {
        height:parseFloat(css.height),
        background:css.backgroundColor,
        border:css.borderColor,
        color:css.color,
        opacity:parseFloat(css.opacity)
      };};
      return {
        brush:values('cutoutBrushButton'),
        eraser:values('cutoutEraserButton'),
        choose:values('chooseCutoutFileButton'),
        capture:values('captureCutoutFrameButton'),
        run:values('runCutoutButton'),
        timeline:values('addCutoutToTimelineButton')
      };
    }""")
    assert 28 <= metrics["brush"]["height"] <= 30, metrics
    assert metrics["brush"]["background"] != metrics["eraser"]["background"], metrics
    assert metrics["choose"]["border"] != metrics["capture"]["border"], metrics
    assert all(28 <= metrics[action]["height"] <= 30 for action in ("choose", "capture", "run", "timeline")), metrics
    assert metrics["run"]["opacity"] < 1, metrics
    assert metrics["timeline"]["opacity"] < 1, metrics
    page.locator("#captureCutoutFrameButton").hover()
    page.wait_for_timeout(180)
    capture_hover = page.locator("#captureCutoutFrameButton").evaluate(
        "node=>getComputedStyle(node).backgroundColor"
    )
    assert capture_hover != metrics["capture"]["background"], (metrics, capture_hover)
    page.locator("#runCutoutButton").hover(force=True)
    page.wait_for_timeout(180)
    run_hover = page.locator("#runCutoutButton").evaluate(
        "node=>getComputedStyle(node).backgroundColor"
    )
    assert run_hover == metrics["run"]["background"], (metrics, run_hover)
    page.locator("#cutoutExpandEditorButton").focus()
    focus = page.locator("#cutoutExpandEditorButton").evaluate(
        "node=>{const css=getComputedStyle(node);return {style:css.outlineStyle,width:parseFloat(css.outlineWidth)}}"
    )
    assert focus["style"] != "none" and focus["width"] >= 1, focus


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    errors: list[str] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 823})
            page.add_init_script(cep_script())
            page.route("**/client/cutout-controller.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body="window.TFAgentCutoutController={};"))
            page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html")
            page.locator("#utilityToolButton").click()
            page.locator("#utilityCutoutTabButton").click()
            page.evaluate("""async () => {
              const editor=window.TFAgentCutoutMaskEditor.create(document);
              await editor.loadSource('/.omo/evidence/cutout-utility-20260821/fox-original.png');
            }""")
            EVIDENCE.mkdir(parents=True, exist_ok=True)
            for width in (1280, 876, 768, 375):
                assert_cutout_layout(page, width)
                page.screenshot(path=EVIDENCE / f"cutout-layout-{width}.png", full_page=True)
            for width in (1280, 768, 375):
                assert_expanded_editor_layout(page, width)
                assert_cutout_button_hierarchy(page, width)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert not errors, errors
    print(json.dumps({"ok": True, "widths": [1280, 876, 768, 375]}))


if __name__ == "__main__":
    main()
