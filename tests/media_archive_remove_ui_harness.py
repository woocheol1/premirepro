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


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / ".omo" / "evidence" / "media-archive-remove-20260802"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def init_script() -> str:
    thumbnail = (
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' "
        "height='360' viewBox='0 0 640 360'%3E%3Crect width='640' height='360' "
        "fill='%23242829'/%3E%3Cpath d='M0 300L170 150l110 95 85-70 275 185H0z' "
        "fill='%2356c7d8'/%3E%3C/svg%3E"
    )
    items = [
        {
            "id": "qa-photo-1",
            "provider": "pexels",
            "mediaType": "photo",
            "title": "Archive removal QA 1",
            "author": "TF Agent QA",
            "width": 640,
            "height": 360,
            "thumbnailUrl": thumbnail,
            "previewUrl": thumbnail,
            "downloadUrl": "https://example.invalid/photo-1.jpg",
            "sourceUrl": "https://example.invalid/photo/1",
            "archivedAt": "2026-08-02T00:00:00.000Z",
        },
        {
            "id": "qa-photo-2",
            "provider": "pexels",
            "mediaType": "photo",
            "title": "Archive removal QA 2",
            "author": "TF Agent QA",
            "width": 640,
            "height": 360,
            "thumbnailUrl": thumbnail,
            "previewUrl": thumbnail,
            "downloadUrl": "https://example.invalid/photo-2.jpg",
            "sourceUrl": "https://example.invalid/photo/2",
            "archivedAt": "2026-08-02T00:01:00.000Z",
        },
        {
            "id": "qa-video-1",
            "provider": "pexels",
            "mediaType": "video",
            "title": "Unrelated archive video",
            "author": "TF Agent QA",
            "width": 640,
            "height": 360,
            "thumbnailUrl": thumbnail,
            "previewUrl": "",
            "downloadUrl": "https://example.invalid/video-1.mp4",
            "sourceUrl": "https://example.invalid/video/1",
            "archivedAt": "2026-08-02T00:02:00.000Z",
        },
    ]
    payload = json.dumps({"version": 1, "items": items}, ensure_ascii=False)
    return """(() => {
      if (!localStorage.getItem('premiereAgent.mediaArchive')) {
        localStorage.setItem('premiereAgent.mediaArchive', %s);
      }
      const ok = data => JSON.stringify({ok:true,data});
      window.__adobe_cep__ = {
        getSystemPath: () => '',
        evalScript: (source, callback) => callback(ok({}))
      };
    })();""" % json.dumps(payload, ensure_ascii=False)


def main() -> None:
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    errors: list[str] = []
    observations: list[dict[str, object]] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.set_default_timeout(5000)
            page.add_init_script(init_script())
            page.route("**/favicon.ico", lambda route: route.fulfill(status=204))
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            url = f"http://127.0.0.1:{server.server_port}/client/index.html"
            page.goto(url, wait_until="networkidle")
            page.wait_for_selector("body.app-ready")
            page.locator("#mediaToolButton").click()
            page.locator("#mediaArchiveViewButton").click()
            page.wait_for_selector("#mediaResultGrid .media-card")

            for width in (1280, 768, 375):
                page.set_viewport_size({"width": width, "height": 820})
                cards = page.locator("#mediaResultGrid .media-card")
                remove_buttons = page.locator("[data-media-archive-remove-index]")
                assert cards.count() == 2
                assert remove_buttons.count() == cards.count()
                assert all(text == "보관함 제거" for text in remove_buttons.all_inner_texts())
                layout = page.evaluate(
                    "() => ({viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth})"
                )
                assert layout["documentWidth"] <= layout["viewport"], layout
                assert layout["bodyWidth"] <= layout["viewport"], layout
                remove_buttons.first.hover()
                page.wait_for_timeout(180)
                observations.append({"width": width, "cards": cards.count(), "layout": layout})
                page.screenshot(path=EVIDENCE / f"archive-remove-{width}.png", full_page=True)

            page.locator("[data-media-archive-remove-index='0']").click()
            assert page.locator("#mediaResultGrid .media-card").count() == 1
            assert "보관함에서 제거했습니다" in page.locator("#mediaSearchStatus").inner_text()
            assert page.locator("#mediaArchiveSummary").inner_text() == "보관함 1 / 전체 2"
            stored = page.evaluate("() => JSON.parse(localStorage.getItem('premiereAgent.mediaArchive')).items")
            assert len(stored) == 2
            assert all(item["id"] != "qa-photo-1" for item in stored)
            assert any(item["id"] == "qa-video-1" for item in stored)
            page.screenshot(path=EVIDENCE / "archive-after-remove.png", full_page=True)

            page.reload(wait_until="networkidle")
            page.wait_for_selector("body.app-ready")
            page.locator("#mediaToolButton").click()
            page.locator("#mediaArchiveViewButton").click()
            assert page.locator("#mediaResultGrid .media-card").count() == 1
            assert page.locator("#mediaArchiveSummary").inner_text() == "보관함 1 / 전체 2"
            assert page.locator("#mediaResultGrid .media-card strong").inner_text() == "Archive removal QA 2"
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)

    assert not errors, errors
    report = {"status": "PASS", "observations": observations, "persistedAfterReload": True}
    (EVIDENCE / "report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()
