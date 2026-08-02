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

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def card(name: str, extension: str, timeline_label: str | None) -> str:
    timeline = ""
    if timeline_label:
        short = "렌더" if extension == "PDF" else "추가"
        timeline = f'''<button class="asset-timeline-add-button" type="button"><span class="timeline-add-label-full">{timeline_label}</span><span class="timeline-add-label-short">{short}</span></button>'''
    return f'''
      <div class="asset-card" role="button" tabindex="0" data-kind="image" data-file-theme="vector">
        <span class="asset-thumb"><span class="asset-file-visual"><span class="asset-file-page"></span></span><span class="asset-kind">{extension}</span></span>
        <span class="asset-info">
          <strong>{name}</strong><em>{extension} 파일</em><small>D:\\Motion Bro\\Library</small>
          <span class="asset-card-action-row">{timeline}<button class="asset-reveal-button" type="button">위치</button></span>
        </span>
      </div>'''


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    results: list[dict[str, object]] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page()
            page.goto(f"{base}/client/index.html", wait_until="domcontentloaded")
            fixture = f'''<main class="library-catalog-view" style="padding:12px"><div class="asset-grid">{card("IT_tid305t002837.ai", "AI", "타임라인 추가")}{card("Help.pdf", "PDF", "렌더본 추가")}{card("Project.prproj", "PRPROJ", None)}</div></main>'''
            page.evaluate("markup => { document.body.innerHTML = markup; }", fixture)
            for width in (1280, 768, 375):
                page.set_viewport_size({"width": width, "height": 720})
                ai = page.locator(".asset-card").nth(0)
                ai.hover()
                page.wait_for_timeout(180)
                row = ai.locator(".asset-card-action-row")
                timeline = row.locator(".asset-timeline-add-button")
                reveal = row.locator(".asset-reveal-button")
                metrics = page.evaluate(
                    """() => {
                      const card = document.querySelector('.asset-card');
                      const row = card.querySelector('.asset-card-action-row');
                      const timeline = row.querySelector('.asset-timeline-add-button');
                      const reveal = row.querySelector('.asset-reveal-button');
                      const rect = node => { const box = node.getBoundingClientRect(); return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,width:box.width,height:box.height}; };
                      return {viewport:innerWidth, documentWidth:document.documentElement.scrollWidth, card:rect(card), row:rect(row), timeline:rect(timeline), reveal:rect(reveal), opacity:getComputedStyle(row).opacity, pointerEvents:getComputedStyle(row).pointerEvents, fullLabel:getComputedStyle(timeline.querySelector('.timeline-add-label-full')).display, shortLabel:getComputedStyle(timeline.querySelector('.timeline-add-label-short')).display};
                    }"""
                )
                assert metrics["documentWidth"] <= width, metrics
                assert metrics["opacity"] == "1" and metrics["pointerEvents"] == "auto", metrics
                assert metrics["row"]["left"] >= metrics["card"]["left"] and metrics["row"]["right"] <= metrics["card"]["right"], metrics
                assert metrics["timeline"]["right"] <= metrics["reveal"]["left"], metrics
                if width <= 620:
                    assert metrics["fullLabel"] == "none" and metrics["shortLabel"] == "inline", metrics
                else:
                    assert metrics["fullLabel"] == "inline" and metrics["shortLabel"] == "none", metrics
                reveal.focus()
                focus = reveal.evaluate("node => ({focused:document.activeElement===node, outline:getComputedStyle(node).outlineStyle, color:getComputedStyle(node).color})")
                assert focus["focused"], focus
                shot = OUT / f"actions-{width}.png"
                page.screenshot(path=shot, full_page=False)
                results.append({"width": width, "metrics": metrics, "focus": focus, "screenshot": shot.name})
            page.set_viewport_size({"width": 768, "height": 720})
            pdf = page.locator(".asset-card").nth(1)
            pdf.hover()
            page.wait_for_timeout(180)
            assert pdf.locator(".asset-timeline-add-button").inner_text() == "렌더본 추가"
            pdf_shot = OUT / "pdf-render-action-768.png"
            page.screenshot(path=pdf_shot, full_page=False)
            unsupported = page.locator(".asset-card").nth(2)
            unsupported.hover()
            page.wait_for_timeout(180)
            assert unsupported.locator(".asset-timeline-add-button").count() == 0
            assert unsupported.locator(".asset-reveal-button").count() == 1
            unsupported_shot = OUT / "location-only-768.png"
            page.screenshot(path=unsupported_shot, full_page=False)
            results.append({"width": 768, "state": "pdf-render", "screenshot": pdf_shot.name})
            results.append({"width": 768, "state": "location-only", "screenshot": unsupported_shot.name})
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    (OUT / "report.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
