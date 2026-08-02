#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / ".omo" / "evidence" / "subtitle-noun-word-list-20260801"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def inject_harness(source: str) -> str:
    hook = """
  window.__subtitleWordListHarness = {
    state: state,
    setToolDetail: setToolDetail,
    setSubtitleStagePanel: setSubtitleStagePanel,
    renderSubtitlePreviewForSelectedVariant: renderSubtitlePreviewForSelectedVariant
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise RuntimeError("Unable to inject subtitle word-list test hook.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def cep_script() -> str:
    return """(() => {
      const ok = data => JSON.stringify({ ok: true, data });
      window.__adobe_cep__ = {
        getSystemPath: () => "",
        evalScript: (script, callback) => {
          const name = (String(script).match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/) || [])[1];
          if (name === "ping") { callback(ok({ premiereHost: true })); return; }
          callback(ok({}));
        }
      };
    })();"""


def assert_no_overflow(page: Page, width: int) -> None:
    metrics = page.evaluate("""() => ({
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      panelWidth: document.getElementById('subtitleWordsPanel').scrollWidth,
      panelClientWidth: document.getElementById('subtitleWordsPanel').clientWidth
    })""")
    assert metrics["viewport"] == width, metrics
    assert metrics["documentWidth"] <= width, metrics
    assert metrics["bodyWidth"] <= width, metrics
    assert metrics["panelWidth"] <= metrics["panelClientWidth"] + 1, metrics


def seed_word_list(page: Page) -> None:
    page.evaluate("""() => {
      const h = window.__subtitleWordListHarness;
      const entries = [
        { index: 1, start: 0, end: 4, text: '현재 결과 미리보기와 결과 작업을 함께 보여 줍니다. 필요한 정보는 탭으로 전환합니다.' },
        { index: 2, start: 5, end: 9, text: '고유 명사 목록을 확인하고 빠르게 관리해서 새로운 설정을 적용합니다.' }
      ];
      h.state.subtitleBusy = false;
      h.state.subtitlePreviewVariant = 'processed';
      h.state.subtitleResult = {
        target: { id: 'subtitle-word-list-target', timelineStart: 0 },
        processedEntries: entries,
        subtitleVariants: {
          processed: { kind: 'processed', label: '원본', entries, srt: '', path: '' }
        }
      };
      h.setToolDetail('subtitle');
      h.setSubtitleStagePanel('review');
      h.renderSubtitlePreviewForSelectedVariant();
    }""")


def run(page: Page) -> None:
    page.goto(page.context.pages[0].url, wait_until="networkidle")
    page.wait_for_selector("body.app-ready")
    seed_word_list(page)
    page.locator("#subtitleWordsTab").click()
    expect(page.locator("#subtitleWordsPanel")).to_be_visible()
    expect(page.locator("#subtitleWordsTab")).to_have_attribute("aria-selected", "true")

    chips = page.locator("#subtitleWordList .subtitle-word-chip")
    observed = set(chips.all_text_contents())
    assert observed == {
        "결과(2)", "관리(1)", "명사(1)", "목록(1)", "미리보기(1)", "설정(1)",
        "작업(1)", "적용(1)", "전환(1)", "정보(1)", "탭(1)", "확인(1)"
    }, observed
    assert not (observed & {"현재(1)", "고유(1)", "보여(1)", "줍니다(1)", "필요한(1)", "전환합니다(1)", "확인하고(1)", "빠르게(1)", "관리해서(1)", "새로운(1)", "적용합니다(1)"}), observed
    expect(page.locator("#subtitleWordSummary")).to_contain_text("총 13개 명사 · 고유 명사 12개")

    page.locator("#subtitleWordSearchInput").fill("결과")
    expect(chips).to_have_count(1)
    expect(chips).to_have_text(["결과(2)"])
    page.locator("#subtitleWordSearchInput").fill("")
    page.locator("#subtitleWordCountFilterInput").select_option("2")
    expect(chips).to_have_count(1)
    expect(chips).to_have_text(["결과(2)"])
    page.locator("#subtitleWordCountFilterInput").select_option("1")

    EVIDENCE.mkdir(parents=True, exist_ok=True)
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        assert_no_overflow(page, width)
        page.locator("#subtitleWordList").scroll_into_view_if_needed()
        page.screenshot(path=EVIDENCE / f"word-list-{width}.png")


def main() -> None:
    source = (ROOT / "client" / "index.js").read_text(encoding="utf-8")
    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    page_errors: list[str] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.add_init_script(cep_script())
            page.route(
                "**/client/index.js",
                lambda route: route.fulfill(
                    status=200,
                    content_type="application/javascript; charset=utf-8",
                    body=inject_harness(source),
                ),
            )
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("console", lambda message: page_errors.append(message.text) if message.type == "error" else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html")
            run(page)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert not page_errors, page_errors
    print(f"PASS subtitle noun word-list UI; screenshots={EVIDENCE}")


if __name__ == "__main__":
    main()
