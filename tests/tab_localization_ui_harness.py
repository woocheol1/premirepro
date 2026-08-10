#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40", "typing-extensions>=4.12"]
# ///
# How to run: uv run tests/tab_localization_ui_harness.py

from __future__ import annotations

import json
import re
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Final, TypeAlias, TypedDict, cast

from playwright.sync_api import Page, expect, sync_playwright
from typing_extensions import override

LogArgument: TypeAlias = str | int | float | bool | None
ROOT: Final = Path(__file__).resolve().parents[1]
EVIDENCE: Final = ROOT / ".omo" / "evidence" / "ui-language-20260804" / "tabs"
HANGUL: Final = re.compile(r"[가-힣]")
TABS: Final[tuple[tuple[str, str], ...]] = (
    ("frame-ai", "frameAiToolButton"),
    ("auto-edit", "autoEditToolButton"),
    ("silence", "silenceToolButton"),
    ("subtitles", "subtitleToolButton"),
    ("multicam", "multicamToolButton"),
    ("project-media", "projectMediaToolButton"),
    ("tts", "ttsToolButton"),
    ("utilities", "utilityToolButton"),
    ("library", "libraryToolButton"),
    ("photos-media", "mediaToolButton"),
)
ACTIONS: Final[dict[str, str]] = {
    "frame-ai": "captureFrameAiSourceButton",
    "auto-edit": "refreshAutoEditSequencesButton",
    "silence": "refreshSilenceSequencesButton",
    "subtitles": "refreshSubtitleSequencesButton",
    "multicam": "refreshMulticamSequencesButton",
    "project-media": "projectMediaRefreshButton",
    "tts": "refreshTtsEngineButton",
    "utilities": "scanUtilityProjectButton",
    "library": "refreshLibraryButton",
    "photos-media": "searchMediaButton",
}


class QuietHandler(SimpleHTTPRequestHandler):
    @override
    def log_message(self, format: str, *args: LogArgument) -> None:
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


class TextSample(TypedDict):
    element: str
    source: str
    text: str


class ClipSample(TypedDict):
    element: str
    text: str
    clientWidth: int
    scrollWidth: int
    clientHeight: int
    scrollHeight: int


class SurfaceResult(TypedDict):
    locale: str
    surface: str
    samples: list[TextSample]
    hangul: list[TextSample]
    latinLeakage: list[TextSample]
    clipped: list[ClipSample]
    documentWidth: int
    viewportWidth: int


def select_locale(page: Page, locale: str) -> None:
    page.locator("#settingsButton").click()
    expect(page.locator("#settingsPanel")).to_have_class(re.compile(r"\bopen\b"))
    page.locator("#settingsGeneralTab").click()
    expect(page.locator("#uiLanguageSelect")).to_be_visible()
    _ = page.locator("#uiLanguageSelect").select_option(locale)
    expect(page.locator("html")).to_have_attribute("lang", locale)
    page.locator("#closeSettingsButton").click()
    expect(page.locator("#settingsPanel")).not_to_have_class(re.compile(r"\bopen\b"))


def inspect_surface(page: Page, locale: str, name: str, visible_only: bool = True) -> SurfaceResult:
    result = cast(
        SurfaceResult,
        page.evaluate(
            r"""([locale, surface, visibleOnly]) => {
              const samples = [];
              const visible = element => {
                const style = getComputedStyle(element);
                const rect = element.getBoundingClientRect();
                return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
              };
              const push = (element, source, text) => {
                const value = String(text || '').replace(/\s+/g, ' ').trim();
                if (value) samples.push({ element: element.id || element.tagName.toLowerCase(), source, text: value });
              };
              document.querySelectorAll('body *').forEach(element => {
                if (visibleOnly && !visible(element)) return;
                element.childNodes.forEach(node => { if (node.nodeType === Node.TEXT_NODE) push(element, 'text', node.textContent); });
                ['aria-label', 'title', 'placeholder'].forEach(attribute => push(element, attribute, element.getAttribute(attribute)));
              });
              const criticalSelectors = [
                '.tool-nav-button',
                '.tool-nav-copy strong',
                '.tool-detail .section-heading strong',
                '.tool-detail .section-heading p',
                '.tool-detail .field > span:first-child',
                '.tool-detail .panel-status',
                '.utility-section-nav-heading small',
                '.utility-subtab-copy strong',
                '.utility-subtab-copy small',
                '.utility-subtab',
                '#ttsSelectedVoiceName',
                '.tts-provider-card small',
                '#libraryFoldersTabButton span',
                '.project-media-result-bar > span'
              ];
              const clipped = criticalSelectors.flatMap(selector =>
                Array.from(document.querySelectorAll(selector))
                  .filter(visible)
                  .filter(element => element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1)
                  .map(element => ({
                    element: element.id || selector,
                    text: String(element.textContent || '').trim(),
                    clientWidth: element.clientWidth,
                    scrollWidth: element.scrollWidth,
                    clientHeight: element.clientHeight,
                    scrollHeight: element.scrollHeight
                  }))
              );
              const statusSelect = document.querySelector('#projectMediaStatusFilter');
              if (statusSelect && visible(statusSelect)) {
                const style = getComputedStyle(statusSelect);
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                context.font = style.font;
                const label = statusSelect.selectedOptions[0]?.textContent || '';
                const width = Math.ceil(context.measureText(label).width);
                if (width > statusSelect.clientWidth - 30) {
                  clipped.push({
                    element: statusSelect.id,
                    text: label,
                    clientWidth: statusSelect.clientWidth,
                    scrollWidth: width + 30,
                    clientHeight: statusSelect.clientHeight,
                    scrollHeight: statusSelect.scrollHeight
                  });
                }
              }
              const latinSentence = /(?:[A-Za-z][A-Za-z0-9-]*\s+){3,}[A-Za-z][A-Za-z0-9-]*/;
              return {
                locale,
                surface,
                samples,
                hangul: samples.filter(sample => /[가-힣]/.test(sample.text)),
                latinLeakage: ['ko', 'ja'].includes(locale)
                  ? samples.filter(sample => /status|error|progress/i.test(sample.element) && latinSentence.test(sample.text))
                  : [],
                clipped,
                documentWidth: document.documentElement.scrollWidth,
                viewportWidth: innerWidth
              };
            }""",
            [locale, name, visible_only],
        ),
    )
    assert result["documentWidth"] <= result["viewportWidth"], result
    return result


def run(page: Page) -> None:
    results: list[SurfaceResult] = []
    clipping_only = "--clipping-only" in sys.argv
    viewports = [
        (1280, 820, "1280"),
        (768, 820, "768"),
        (375, 820, "375"),
    ]
    if clipping_only:
        viewports.extend([
            (768, 600, "768x600"),
            (375, 600, "375x600"),
        ])
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    _ = page.wait_for_selector("body.app-ready")
    for locale in ("ko", "en", "ja"):
        locale_dir = EVIDENCE / locale
        locale_dir.mkdir(parents=True, exist_ok=True)
        select_locale(page, locale)
        for name, button_id in TABS:
            button = page.locator(f"#{button_id}")
            button.click()
            expect(button).to_have_attribute("aria-pressed", "true")
            page.wait_for_timeout(80)
            for width, height, viewport_label in viewports:
                page.set_viewport_size({"width": width, "height": height})
                results.append(inspect_surface(page, locale, f"{name}-{viewport_label}"))
                _ = page.screenshot(path=locale_dir / f"{name}-{viewport_label}.png")
            page.set_viewport_size({"width": 1280, "height": 820})
            action = page.locator(f"#{ACTIONS[name]}")
            if action.is_enabled():
                action.click()
                page.wait_for_timeout(180)
                results.append(inspect_surface(page, locale, f"{name}-action"))
                _ = page.screenshot(path=locale_dir / f"{name}-action-1280.png")
        results.append(inspect_surface(page, locale, "all-dom", False))
    if clipping_only:
        failures = [result for result in results if result["clipped"]]
    else:
        failures = [
            result
            for result in results
            if (result["locale"] != "ko" and result["hangul"])
            or result["latinLeakage"]
            or result["clipped"]
        ]
    _ = (EVIDENCE / "actions.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    _ = (EVIDENCE / "untranslated.json").write_text(json.dumps(failures, ensure_ascii=False, indent=2), encoding="utf-8")
    assert not failures, {
        f"{result['locale']}/{result['surface']}": {
            "hangul": len(result["hangul"]),
            "latin": len(result["latinLeakage"]),
            "clipped": len(result["clipped"]),
        }
        for result in failures
    }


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
            _ = page.add_init_script(cep_script())
            _ = page.route("**/favicon.ico", lambda route: route.fulfill(status=204))
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            _ = page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html", wait_until="networkidle")
            run(page)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert not page_errors, page_errors
    print(f"PASS tab localization UI; screenshots={EVIDENCE}")


if __name__ == "__main__":
    main()
