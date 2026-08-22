#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = [
#     "playwright>=1.40",
#     "typer>=0.12",
# ]
# ///

# ─── How to run ───
# 1. Install uv (if not installed):
#      curl -LsSf https://astral.sh/uv/install.sh | sh
# 2. Run directly (no venv, no pip install needed):
#      uv run tests/library_search_scope_ui_harness.py --url http://127.0.0.1:4173/index.html
# 3. Or make executable and run:
#      chmod +x tests/library_search_scope_ui_harness.py && ./tests/library_search_scope_ui_harness.py
# ──────────────────

from __future__ import annotations

import json
from pathlib import Path

import typer
from playwright.sync_api import ConsoleMessage, Page, Route, expect, sync_playwright

REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"


class HarnessInjectionError(RuntimeError):
    pass


def inject_harness(index_js: Path) -> str:
    source = index_js.read_text(encoding="utf-8")
    hook = """
  window.__TFAgentLibrarySearchScopeHarness = {
    state: state,
    renderLibraryAssets: renderLibraryAssets,
    renderLibraryExtensionFilter: renderLibraryExtensionFilter,
    renderLibrarySearchScope: renderLibrarySearchScope
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise HarnessInjectionError("Unable to inject the Library search-scope QA hook.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def seed_library(page: Page) -> None:
    page.evaluate(
        """() => {
          const h = window.__TFAgentLibrarySearchScopeHarness;
          const root = "C:\\LibraryFixture";
          const currentAsset = {
            path: root + "\\current-only.txt",
            name: "current-only.txt",
            ext: "txt",
            kind: "other",
            relativePath: "current-only.txt",
            folder: root,
            size: 128,
            modifiedAt: "2026-08-21T00:00:00.000Z"
          };
          const nestedAsset = {
            path: root + "\\nested\\nested-only.txt",
            name: "nested-only.txt",
            ext: "txt",
            kind: "other",
            relativePath: "nested/nested-only.txt",
            folder: root,
            size: 256,
            modifiedAt: "2026-08-21T00:00:00.000Z"
          };
          const pathOnlyAsset = {
            path: root + "\\자막\\meeting-notes.txt",
            name: "meeting-notes.txt",
            ext: "txt",
            kind: "other",
            relativePath: "자막/meeting-notes.txt",
            folder: root,
            size: 384,
            modifiedAt: "2026-08-21T00:00:00.000Z"
          };
          const titleMatchAsset = {
            path: root + "\\자료\\여행-자막-가이드.txt",
            name: "여행-자막-가이드.txt",
            ext: "txt",
            kind: "other",
            relativePath: "자료/여행-자막-가이드.txt",
            folder: root,
            size: 512,
            modifiedAt: "2026-08-21T00:00:00.000Z"
          };
          h.state.activeLibraryFolder = root;
          h.state.libraryCurrentPath = root;
          h.state.libraryAssets = [currentAsset];
          h.state.librarySearchAssets = [currentAsset, nestedAsset, pathOnlyAsset, titleMatchAsset];
          h.state.librarySearchPath = root;
          h.state.librarySearchQuery = "";
          h.state.librarySearchScope = "descendants";
          h.state.libraryFavoritesOnly = false;
          h.state.libraryBusy = false;
          h.state.libraryPage = 1;
          h.state.libraryTypeFilter = "all";
          h.state.libraryExtensionFilter = "all";
          document.querySelector("#librarySearchInput").value = "";
          h.renderLibrarySearchScope();
          h.renderLibraryExtensionFilter();
          h.renderLibraryAssets();
        }"""
    )


def capture_scope_menu(page: Page, evidence_dir: Path, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 760})
    page.locator("#librarySearchScopeButton").click()
    expect(page.locator("#librarySearchScopeMenu")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    _ = page.screenshot(path=evidence_dir / f"library-search-scope-menu-{width}.png", full_page=False)
    page.keyboard.press("Escape")
    expect(page.locator("#librarySearchScopeMenu")).to_be_hidden()


def main(
    url: str = "http://127.0.0.1:4173/index.html",
    evidence_dir: Path | None = None,
    headed: bool = False,
) -> None:
    resolved_evidence_dir = evidence_dir or Path(".omo/evidence/library-search-scope-20260821")
    resolved_evidence_dir.mkdir(parents=True, exist_ok=True)
    console_errors: list[str] = []
    page_errors: list[str] = []
    injected_source = inject_harness(INDEX_JS)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=not headed)
        page = browser.new_page(viewport={"width": 768, "height": 760})

        def record_console(message: ConsoleMessage) -> None:
            if message.type == "error":
                console_errors.append(message.text)

        def serve_index_js(route: Route) -> None:
            route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body=injected_source,
            )

        page.on("console", record_console)
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        _ = page.route(
            "**/sequence-vault-controller.js",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body="window.TFAgentSequenceVaultController = {};",
            ),
        )
        _ = page.route("**/index.js", serve_index_js)
        _ = page.goto(url, wait_until="networkidle")
        _ = page.wait_for_function(
            "document.body.classList.contains('app-ready') || document.getElementById('bootFallback').classList.contains('error')"
        )
        assert page.locator("body").evaluate("node => node.classList.contains('app-ready')"), {
            "title": page.locator("#bootFallbackTitle").inner_text(),
            "message": page.locator("#bootFallbackMessage").inner_text(),
        }
        _ = page.wait_for_function("window.__TFAgentLibrarySearchScopeHarness")
        expect(page.locator("#librarySearchScopeButton")).to_have_text("하위 폴더 전체")

        page.locator("#libraryToolButton").click()
        assert page.locator("#libraryDetail").evaluate("node => node.classList.contains('active')")
        seed_library(page)

        page.locator("#librarySearchInput").fill("nested")
        expect(page.locator("#libraryAssetGrid")).not_to_contain_text("nested-only.txt")
        page.locator("#librarySearchButton").click()
        expect(page.locator("#libraryAssetGrid")).to_contain_text("nested-only.txt")
        _ = page.screenshot(path=resolved_evidence_dir / "library-search-descendants-768.png", full_page=False)

        page.locator("#librarySearchInput").fill("자막")
        expect(page.locator("#libraryAssetGrid")).to_contain_text("nested-only.txt")
        expect(page.locator("#libraryAssetGrid")).not_to_contain_text("여행-자막-가이드.txt")
        page.locator("#librarySearchInput").press("Enter")
        expect(page.locator("#libraryAssetGrid")).to_contain_text("여행-자막-가이드.txt")
        expect(page.locator("#libraryAssetGrid")).not_to_contain_text("meeting-notes.txt")
        _ = page.screenshot(path=resolved_evidence_dir / "library-search-title-only-768.png", full_page=False)

        page.locator("#librarySearchScopeButton").click()
        expect(page.locator('[data-library-search-scope="descendants"]')).to_be_focused()
        page.locator('[data-library-search-scope="current"]').click()
        expect(page.locator("#librarySearchScopeButton")).to_have_text("현재 폴더")
        expect(page.locator("#libraryAssetGrid")).not_to_contain_text("nested-only.txt")
        assert page.evaluate(
            "JSON.parse(localStorage.getItem('premiereAgent.libraryView') || '{}').searchScope === 'current'"
        )
        _ = page.screenshot(path=resolved_evidence_dir / "library-search-current-768.png", full_page=False)

        page.locator("#librarySearchScopeButton").click()
        page.locator("#libraryTypeFilter").click()
        expect(page.locator("#librarySearchScopeMenu")).to_be_hidden()

        page.locator("#librarySearchScopeButton").click()
        page.locator('[data-library-search-scope="descendants"]').click()
        capture_scope_menu(page, resolved_evidence_dir, 1280)
        capture_scope_menu(page, resolved_evidence_dir, 768)
        capture_scope_menu(page, resolved_evidence_dir, 375)

        page.locator("#librarySearchScopeButton").click()
        page.locator('[data-library-search-scope="current"]').click()
        _ = page.reload(wait_until="networkidle")
        _ = page.wait_for_selector("body.app-ready")
        expect(page.locator("#librarySearchScopeButton")).to_have_text("현재 폴더")

        browser.close()

    summary = {
        "passed": not console_errors and not page_errors,
        "breakpoints": [375, 768, 1280],
        "scopes": ["descendants", "current"],
        "submitMethods": ["button", "enter"],
        "consoleErrors": console_errors,
        "pageErrors": page_errors,
    }
    _ = (resolved_evidence_dir / "browser-events.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    assert not console_errors, console_errors
    assert not page_errors, page_errors


if __name__ == "__main__":
    typer.run(main)
