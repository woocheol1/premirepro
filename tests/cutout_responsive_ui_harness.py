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
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert not errors, errors
    print(json.dumps({"ok": True, "widths": [1280, 876, 768, 375]}))


if __name__ == "__main__":
    main()
