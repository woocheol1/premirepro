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


def card(name: str, extension: str, timeline: bool) -> str:
    timeline_button = ""
    if timeline:
        timeline_button = '''
          <button class="asset-timeline-add-button" type="button">
            <span class="timeline-add-label-full">타임라인 추가</span>
            <span class="timeline-add-label-short">추가</span>
          </button>'''
    return f'''
      <div class="asset-card" role="button" tabindex="0" data-kind="image" data-file-theme="vector">
        <span class="asset-thumb"><span class="asset-file-visual"><span class="asset-file-page"></span></span><span class="asset-kind">{extension}</span></span>
        <span class="asset-info">
          <strong>{name}</strong><em>{extension} 파일</em><small>D:\\Motion Bro\\1.프리미어\\@AI</small>
          <span class="asset-card-action-row">{timeline_button}<button class="asset-reveal-button" type="button">위치</button></span>
        </span>
      </div>'''


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    results: list[dict[str, object]] = []
    page_errors: list[str] = []
    request_failures: list[str] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=False)
            page = browser.new_page()
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("requestfailed", lambda request: request_failures.append(f"{request.url}: {request.failure}"))
            fixture = f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="{base}/client/styles.css"></head><body><main class="library-catalog-view" style="padding:12px"><div class="asset-grid">{card("IT_tid305t002837.ai", "AI", True)}{card("Guide.pdf", "PDF", False)}{card("Project.prproj", "PRPROJ", False)}</div></main></body></html>'''
            page.set_content(fixture, wait_until="networkidle")
            for width in (1280, 768, 375):
                page.set_viewport_size({"width": width, "height": 720})
                ai = page.locator(".asset-card").nth(0)
                ai.hover()
                page.wait_for_function("() => getComputedStyle(document.querySelectorAll('.asset-card')[0].querySelector('.asset-card-action-row')).opacity === '1'")
                ai_row = ai.locator(".asset-card-action-row")
                ai_metrics = page.evaluate(
                    """() => {
                      const card = document.querySelectorAll('.asset-card')[0];
                      const row = card.querySelector('.asset-card-action-row');
                      const timeline = row.querySelector('.asset-timeline-add-button');
                      const reveal = row.querySelector('.asset-reveal-button');
                      const rect = node => { const box = node.getBoundingClientRect(); return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,width:box.width,height:box.height}; };
                      return {viewport:innerWidth, documentWidth:document.documentElement.scrollWidth, card:rect(card), row:rect(row), timeline:rect(timeline), reveal:rect(reveal), opacity:getComputedStyle(row).opacity, pointerEvents:getComputedStyle(row).pointerEvents, fullLabel:getComputedStyle(timeline.querySelector('.timeline-add-label-full')).display, shortLabel:getComputedStyle(timeline.querySelector('.timeline-add-label-short')).display};
                    }"""
                )
                assert ai_metrics["documentWidth"] <= width, ai_metrics
                assert ai_metrics["opacity"] == "1" and ai_metrics["pointerEvents"] == "auto", ai_metrics
                assert ai_metrics["row"]["left"] >= ai_metrics["card"]["left"], ai_metrics
                assert ai_metrics["row"]["right"] <= ai_metrics["card"]["right"], ai_metrics
                if width <= 620:
                    assert ai_metrics["fullLabel"] == "none" and ai_metrics["shortLabel"] == "inline", ai_metrics
                else:
                    assert ai_metrics["fullLabel"] == "inline" and ai_metrics["shortLabel"] == "none", ai_metrics

                pdf = page.locator(".asset-card").nth(1)
                pdf.hover()
                page.wait_for_function("() => getComputedStyle(document.querySelectorAll('.asset-card')[1].querySelector('.asset-card-action-row')).opacity === '1'")
                pdf_row = pdf.locator(".asset-card-action-row")
                assert pdf.locator(".asset-timeline-add-button").count() == 0
                assert pdf.locator(".asset-reveal-button").count() == 1
                pdf_metrics = pdf_row.evaluate(
                    """row => {
                      const card = row.closest('.asset-card');
                      const reveal = row.querySelector('.asset-reveal-button');
                      const rect = node => { const box = node.getBoundingClientRect(); return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,width:box.width,height:box.height}; };
                      return {card:rect(card), row:rect(row), reveal:rect(reveal), opacity:getComputedStyle(row).opacity, pointerEvents:getComputedStyle(row).pointerEvents};
                    }"""
                )
                assert pdf_metrics["opacity"] == "1" and pdf_metrics["pointerEvents"] == "auto", pdf_metrics
                assert pdf_metrics["row"]["left"] >= pdf_metrics["card"]["left"], pdf_metrics
                assert pdf_metrics["row"]["right"] <= pdf_metrics["card"]["right"], pdf_metrics
                reveal = pdf.locator(".asset-reveal-button")
                reveal.focus()
                focus = reveal.evaluate("node => ({focused:document.activeElement===node, outline:getComputedStyle(node).outlineStyle})")
                assert focus["focused"] and focus["outline"] != "none", focus
                shot = OUT / f"pdf-location-only-{width}.png"
                page.screenshot(path=shot, full_page=False)
                results.append({"width": width, "ai": ai_metrics, "pdf": pdf_metrics, "focus": focus, "screenshot": shot.name})

            assert not page_errors, page_errors
            assert not request_failures, request_failures
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    report = {"results": results, "pageErrors": page_errors, "requestFailures": request_failures}
    (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
