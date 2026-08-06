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
      <div class="asset-card video-previewing" role="button" tabindex="0" data-kind="video" data-file-theme="video">
        <span class="asset-thumb" style="background:linear-gradient(135deg,#111,#075fa8)">
          <span style="color:#f2f0ea;font-size:11px;font-weight:800">재생 미리보기</span>
          <span class="asset-kind">{extension}</span>
        </span>
        <span class="asset-info">
          <strong>{name}</strong><em>{extension} 파일 / 37.2 KB</em><small>D:/Library</small>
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
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page()
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("requestfailed", lambda request: request_failures.append(f"{request.url}: {request.failure}"))
            fixture = f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="{base}/client/styles.css"></head><body><main class="library-catalog-view" style="padding:12px"><div class="asset-grid">{card("골드 발광 텍스트.mogrt", "MOGRT", True)}{card("만능 자막.mogrt", "MOGRT", True)}</div></main></body></html>'''
            page.set_content(fixture, wait_until="networkidle")
            for width in (1280, 768, 375):
                page.set_viewport_size({"width": width, "height": 720})
                page.mouse.move(width - 1, 719)
                page.wait_for_timeout(180)
                card_node = page.locator(".asset-card").first
                resting = card_node.evaluate(
                    """card => ({
                      actionOpacity: getComputedStyle(card.querySelector('.asset-card-action-row')).opacity
                    })"""
                )
                assert resting == {"actionOpacity": "0"}, resting
                card_node.hover()
                page.wait_for_function("() => getComputedStyle(document.querySelector('.asset-card-action-row')).opacity === '1'")
                metrics = card_node.evaluate(
                    """card => {
                      const thumb = card.querySelector('.asset-thumb');
                      const info = card.querySelector('.asset-info');
                      const row = card.querySelector('.asset-card-action-row');
                      const rect = node => { const box = node.getBoundingClientRect(); return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,width:box.width,height:box.height}; };
                      return {
                        viewport: innerWidth,
                        documentWidth: document.documentElement.scrollWidth,
                        thumb: rect(thumb),
                        info: rect(info),
                        row: rect(row),
                        actionOpacity: getComputedStyle(row).opacity,
                        rowBackground: getComputedStyle(row).backgroundColor,
                        pointerEvents: getComputedStyle(row).pointerEvents
                      };
                    }"""
                )
                assert metrics["documentWidth"] <= width, metrics
                assert metrics["actionOpacity"] == "1" and metrics["pointerEvents"] == "auto", metrics
                assert metrics["rowBackground"] == "rgb(38, 38, 38)", metrics
                assert metrics["row"]["top"] >= metrics["thumb"]["bottom"] - 0.5, metrics
                assert metrics["row"]["top"] >= metrics["info"]["top"] - 0.5, metrics
                assert metrics["row"]["bottom"] <= metrics["info"]["bottom"] + 0.5, metrics
                assert metrics["row"]["left"] >= metrics["info"]["left"] - 0.5, metrics
                assert metrics["row"]["right"] <= metrics["info"]["right"] + 0.5, metrics
                shot = OUT / f"library-actions-info-{width}.png"
                page.screenshot(path=shot, full_page=False)
                results.append({"width": width, "metrics": metrics, "screenshot": shot.name})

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
