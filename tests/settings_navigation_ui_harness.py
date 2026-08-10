#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40", "typing-extensions>=4.12"]
# ///
# How to run: uv run tests/settings_navigation_ui_harness.py

from __future__ import annotations

import json
import re
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Final, TypeAlias, TypedDict, cast

from playwright.sync_api import Page, expect, sync_playwright
from typing_extensions import override

LogArgument: TypeAlias = str | int | float | bool | None


class LocaleCopy(TypedDict):
    settings: str
    silence: str
    description: str


class LocaleSnapshot(TypedDict):
    htmlLang: str
    storedLocale: str
    documentWidth: int
    bodyWidth: int
    viewportWidth: int
    visibleTextHasReplacementGlyph: bool


class LocaleAction(LocaleSnapshot):
    locale: str
    width: int


ROOT: Final = Path(__file__).resolve().parents[1]
EVIDENCE: Final = ROOT / ".omo" / "evidence" / "ui-language-20260804"
PERSISTENCE_KEY: Final = "test-only-restart-key-20260801"
LANGUAGE_STORAGE_KEY: Final = "premiereAgent.uiLanguage"

LOCALE_EXPECTATIONS: Final[dict[str, LocaleCopy]] = {
    "ko": {
        "settings": "설정",
        "silence": "무음 제거",
        "description": "TF agent의 연결, 음성, 미디어 설정을 엽니다.",
    },
    "en": {
        "settings": "Settings",
        "silence": "Silence removal",
        "description": "Open TF agent connection, voice, and media settings.",
    },
    "ja": {
        "settings": "設定",
        "silence": "無音削除",
        "description": "TF agentの接続、音声、メディア設定を開きます。",
    },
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


def assert_sidebar_layout(page: Page, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 820})
    page.wait_for_timeout(50)
    metrics = cast(dict[str, float], page.evaluate("""() => {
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
    }"""))
    assert metrics["viewport"] == width, metrics
    assert metrics["documentWidth"] <= width, metrics
    assert metrics["bodyWidth"] <= width, metrics
    assert metrics["settingsTop"] >= metrics["scrollBottom"] + 4, metrics
    assert 4 <= metrics["sidebarBottom"] - metrics["settingsBottom"] <= 16, metrics


def wait_for_settings_panel(page: Page) -> None:
    expect(page.locator("#settingsPanel")).to_have_class(re.compile(r"\bopen\b"))
    _ = page.wait_for_function("""() => {
      const rect = document.querySelector('#settingsPanel').getBoundingClientRect();
      return Math.abs(rect.right - innerWidth) < 1 && rect.width >= Math.min(410, innerWidth) - 1;
    }""")


def wait_for_settings_panel_closed(page: Page) -> None:
    expect(page.locator("#settingsPanel")).not_to_have_class(re.compile(r"\bopen\b"))
    _ = page.wait_for_function("""() => {
      const rect = document.querySelector('#settingsPanel').getBoundingClientRect();
      return rect.left >= innerWidth - 1;
    }""")


def assert_locale(page: Page, locale: str) -> LocaleSnapshot:
    expected = LOCALE_EXPECTATIONS[locale]
    language = page.locator("#uiLanguageSelect")
    expect(language).to_have_value(locale)
    expect(page.locator("#settingsPanelTitle")).to_have_text(expected["settings"])
    expect(page.locator("#silenceToolButton .tool-nav-copy strong")).to_have_text(expected["silence"])
    expect(page.locator("#settingsButton")).to_have_attribute("aria-label", expected["settings"])
    expect(page.locator("#settingsButton")).to_have_attribute("data-tool-description", expected["description"])
    snapshot = cast(LocaleSnapshot, page.evaluate("""storageKey => ({
      htmlLang: document.documentElement.lang,
      storedLocale: localStorage.getItem(storageKey),
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      viewportWidth: innerWidth,
      visibleTextHasReplacementGlyph: document.body.innerText.includes('\uFFFD')
    })""", LANGUAGE_STORAGE_KEY))
    assert snapshot["htmlLang"] == locale, snapshot
    assert snapshot["storedLocale"] == locale, snapshot
    assert snapshot["documentWidth"] <= snapshot["viewportWidth"], snapshot
    assert snapshot["bodyWidth"] <= snapshot["viewportWidth"], snapshot
    assert not snapshot["visibleTextHasReplacementGlyph"], snapshot
    return snapshot


def capture_locale(page: Page, locale: str, actions: list[LocaleAction]) -> None:
    locale_dir = EVIDENCE / locale
    locale_dir.mkdir(parents=True, exist_ok=True)
    page.locator("#closeSettingsButton").click()
    wait_for_settings_panel_closed(page)
    for width in (1280, 768, 375):
        assert_sidebar_layout(page, width)
        _ = page.screenshot(path=locale_dir / f"navigation-{width}.png")
        page.locator("#settingsButton").click()
        wait_for_settings_panel(page)
        page.locator("#settingsGeneralTab").click()
        snapshot = assert_locale(page, locale)
        _ = page.screenshot(path=locale_dir / f"settings-{width}.png")
        actions.append({"locale": locale, "width": width, **snapshot})
        page.locator("#closeSettingsButton").click()
        wait_for_settings_panel_closed(page)
    page.set_viewport_size({"width": 768, "height": 820})
    page.locator("#settingsButton").click()
    wait_for_settings_panel(page)
    page.locator("#settingsGeneralTab").click()


def run(page: Page) -> None:
    _ = page.wait_for_selector("body.app-ready")
    settings = page.locator("#settingsButton")
    sidebar = page.locator(".tool-sidebar")
    language = page.locator("#uiLanguageSelect")
    actions: list[LocaleAction] = []

    expect(page.locator("header.topbar")).to_have_count(0)
    expect(page.locator("#effectPaletteButton")).to_have_count(0)
    expect(settings).to_be_visible()
    assert settings.evaluate("element => !!element.closest('.tool-sidebar')")

    EVIDENCE.mkdir(parents=True, exist_ok=True)
    (EVIDENCE / "regression").mkdir(parents=True, exist_ok=True)
    page.set_viewport_size({"width": 768, "height": 820})
    settings.focus()
    expect(settings).to_be_focused()
    settings.click()
    wait_for_settings_panel(page)
    expect(page.locator("#runtimeSetupComponentList [data-runtime-component]")).to_have_count(7)
    expect(page.locator("#repairRuntimeSetupButton")).to_be_visible()
    expect(page.locator("#runtimeSetupStatus")).to_have_text("확인 실패")
    expect(page.locator("#runtimeSetupDetail")).to_contain_text("CEP Node 연동")
    expect(page.locator("#settingsSetupTab")).to_have_attribute("aria-selected", "true")
    expect(page.locator("#settingsGeneralPanel")).to_be_hidden()
    _ = page.screenshot(path=EVIDENCE / "regression" / "runtime-health-error-768.png")
    page.locator("#settingsSetupTab").focus()
    page.keyboard.press("ArrowRight")
    expect(page.locator("#settingsGeneralTab")).to_have_attribute("aria-selected", "true")
    expect(page.locator("#settingsSetupPanel")).to_be_hidden()
    expect(language).to_be_visible()
    _ = assert_locale(page, "ko")
    capture_locale(page, "ko", actions)

    expect(page.locator("#defaultSilenceDbInput")).to_have_count(0)
    expect(page.locator("#defaultMinSilenceInput")).to_have_count(0)
    expect(page.locator("#defaultSilencePaddingInput")).to_have_count(0)
    expect(page.locator("#saveFeatureDefaultsButton")).to_have_count(0)
    expect(page.locator("#resetFeatureDefaultsButton")).to_have_count(0)
    page.locator("#settingsApiTab").click()
    expect(page.locator("#pexelsApiKeyInput")).to_be_visible()
    expect(page.locator("#typecastApiKeyInput")).to_be_visible()

    page.locator("#settingsGeneralTab").click()
    language.focus()
    _ = language.select_option("en")
    expect(language).to_be_focused()
    expect(page.locator("#uiLanguageStatus")).to_have_text("Language applied.")
    _ = assert_locale(page, "en")
    capture_locale(page, "en", actions)

    page.locator("#settingsApiTab").click()
    page.locator("#pexelsApiKeyInput").fill(PERSISTENCE_KEY)
    page.locator("#saveMediaApiKeysButton").click()
    assert page.evaluate("""() => JSON.parse(localStorage.getItem('premiereAgent.mediaApiKeys')).pexels""") == PERSISTENCE_KEY
    expect(page.locator("#mediaSettingsStatus")).to_have_text("Photo/media API key settings saved.")
    _ = page.screenshot(path=EVIDENCE / "regression" / "media-save-en-768.png")
    expect(page.locator("#pexelsApiKeyMask")).to_have_class(re.compile(r"\bconfigured\b"))

    page.locator("#settingsGeneralTab").click()
    _ = language.select_option("ja")
    _ = assert_locale(page, "ja")
    _ = page.reload(wait_until="networkidle")
    _ = page.wait_for_selector("body.app-ready")
    page.locator("#settingsButton").click()
    wait_for_settings_panel(page)
    _ = assert_locale(page, "ja")
    capture_locale(page, "ja", actions)
    page.locator("#settingsApiTab").click()
    page.locator("#testTtsApiKeysButton").click()
    expect(page.locator("#ttsApiSettingsStatus")).to_have_text("テストするAPIキーがありません。先にキーを入力してください。")
    _ = page.screenshot(path=EVIDENCE / "regression" / "tts-error-ja-768.png")
    _ = cast(None, page.evaluate("""() => {
      document.body.classList.remove('app-ready');
      window.onerror('Boom', '', 7);
      document.body.classList.add('app-ready');
    }"""))
    expect(page.locator("#bootFallbackTitle")).to_have_text("パネルスクリプトエラー")

    expect(page.locator("#defaultSilenceDbInput")).to_have_count(0)
    assert page.evaluate("""() => JSON.parse(localStorage.getItem('premiereAgent.mediaApiKeys')).pexels""") == PERSISTENCE_KEY
    expect(page.locator("#pexelsApiKeyInput")).to_have_value("")
    expect(page.locator("#pexelsApiKeyMask")).to_have_class(re.compile(r"\bconfigured\b"))
    _ = page.screenshot(path=EVIDENCE / "regression" / "api-key-ja-768.png")

    assert page.evaluate("""() => window.TFAgentI18n.translate(
      'errors.panelScript', 'en', { detail: 'Boom' }
    )""") == "Panel script error: Boom"
    assert page.evaluate("""() => window.TFAgentI18n.translate(
      'errors.panelScript', 'ja', { detail: 'Boom' }
    )""") == "パネルスクリプトエラー: Boom"
    assert page.evaluate("""() => window.TFAgentI18n.translate(
      'fallback.probe', 'ja'
    )""") == "기본 언어 대체"

    page.evaluate("storageKey => localStorage.setItem(storageKey, 'xx')", LANGUAGE_STORAGE_KEY)
    _ = page.reload(wait_until="networkidle")
    _ = page.wait_for_selector("body.app-ready")
    page.locator("#settingsButton").click()
    wait_for_settings_panel(page)
    page.locator("#settingsGeneralTab").click()
    fallback_snapshot = assert_locale(page, "ko")
    _ = page.screenshot(path=EVIDENCE / "fallback-ko-768.png")
    actions.append({"locale": "fallback-ko", "width": 768, **fallback_snapshot})

    page.locator("#closeSettingsButton").click()
    wait_for_settings_panel_closed(page)

    page.locator("#toggleToolSidebarButton").click()
    expect(settings).to_be_visible()
    expect(sidebar).to_be_visible()
    assert page.locator("#toolsView").evaluate("element => element.classList.contains('tools-sidebar-collapsed')")
    _ = (EVIDENCE / "actions.json").write_text(
        json.dumps(actions, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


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
            page.on("console", lambda message: page_errors.append(message.text) if message.type == "error" else None)
            _ = page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html", wait_until="networkidle")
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
