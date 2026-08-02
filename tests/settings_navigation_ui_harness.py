#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import re
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / ".omo" / "evidence" / "settings-navigation-20260801"
PERSISTENCE_KEY = "test-only-restart-key-20260801"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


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


def assert_sidebar_layout(page: Page, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 820})
    page.wait_for_timeout(50)
    metrics = page.evaluate("""() => {
      const sidebar = document.querySelector('.tool-sidebar').getBoundingClientRect();
      const scroll = document.querySelector('.tool-sidebar-scroll').getBoundingClientRect();
      const settings = document.querySelector('#settingsButton').getBoundingClientRect();
      return {
        viewport: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        sidebarBottom: sidebar.bottom,
        scrollBottom: scroll.bottom,
        settingsTop: settings.top,
        settingsBottom: settings.bottom
      };
    }""")
    assert metrics["viewport"] == width, metrics
    assert metrics["documentWidth"] <= width, metrics
    assert metrics["bodyWidth"] <= width, metrics
    assert metrics["settingsTop"] >= metrics["scrollBottom"] + 4, metrics
    assert 4 <= metrics["sidebarBottom"] - metrics["settingsBottom"] <= 16, metrics


def run(page: Page) -> None:
    page.wait_for_selector("body.app-ready")
    settings = page.locator("#settingsButton")
    sidebar = page.locator(".tool-sidebar")

    expect(page.locator("header.topbar")).to_have_count(0)
    expect(page.locator("#effectPaletteButton")).to_have_count(0)
    expect(settings).to_be_visible()
    assert settings.evaluate("element => !!element.closest('.tool-sidebar')")

    EVIDENCE.mkdir(parents=True, exist_ok=True)
    for width in (1280, 768, 375):
        assert_sidebar_layout(page, width)
        page.screenshot(path=EVIDENCE / f"settings-navigation-{width}.png")

    page.set_viewport_size({"width": 768, "height": 820})
    settings.focus()
    expect(settings).to_be_focused()
    settings.click()
    expect(page.locator("#settingsPanel")).to_have_class(re.compile(r"\bopen\b"))
    expect(page.locator("#defaultSilenceDbInput")).to_have_count(0)
    expect(page.locator("#defaultMinSilenceInput")).to_have_count(0)
    expect(page.locator("#defaultSilencePaddingInput")).to_have_count(0)
    expect(page.locator("#saveFeatureDefaultsButton")).to_have_count(0)
    expect(page.locator("#resetFeatureDefaultsButton")).to_have_count(0)
    expect(page.locator("#pexelsApiKeyInput")).to_be_visible()
    expect(page.locator("#typecastApiKeyInput")).to_be_visible()
    page.locator("#pexelsApiKeyInput").fill(PERSISTENCE_KEY)
    page.locator("#saveMediaApiKeysButton").click()
    assert page.evaluate("""() => JSON.parse(localStorage.getItem('premiereAgent.mediaApiKeys')).pexels""") == PERSISTENCE_KEY
    expect(page.locator("#pexelsApiKeyMask")).to_have_class(re.compile(r"\bconfigured\b"))
    page.screenshot(path=EVIDENCE / "settings-panel-768.png")
    page.reload(wait_until="networkidle")
    page.wait_for_selector("body.app-ready")
    page.locator("#settingsButton").click()
    expect(page.locator("#settingsPanel")).to_have_class(re.compile(r"\bopen\b"))
    expect(page.locator("#defaultSilenceDbInput")).to_have_count(0)
    assert page.evaluate("""() => JSON.parse(localStorage.getItem('premiereAgent.mediaApiKeys')).pexels""") == PERSISTENCE_KEY
    expect(page.locator("#pexelsApiKeyInput")).to_have_value("")
    expect(page.locator("#pexelsApiKeyMask")).to_have_class(re.compile(r"\bconfigured\b"))
    page.locator("#closeSettingsButton").click()
    expect(page.locator("#settingsPanel")).not_to_have_class(re.compile(r"\bopen\b"))

    page.locator("#toggleToolSidebarButton").click()
    expect(settings).to_be_visible()
    expect(sidebar).to_be_visible()
    assert page.locator("#toolsView").evaluate("element => element.classList.contains('tools-sidebar-collapsed')")


def main() -> None:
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
            page.route("**/favicon.ico", lambda route: route.fulfill(status=204))
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("console", lambda message: page_errors.append(message.text) if message.type == "error" else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html", wait_until="networkidle")
            run(page)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert not page_errors, page_errors
    print(f"PASS settings navigation UI; screenshots={EVIDENCE}")


if __name__ == "__main__":
    main()
