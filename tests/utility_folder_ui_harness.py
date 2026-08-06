#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import json
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / ".omo" / "evidence" / "utility-folder-organizer-20260801"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def cep_script() -> str:
    preview = {
        "type": "previewUtilityFolderOrganization",
        "organizeMode": "numbered",
        "rootBinName": "Forder",
        "archiveExistingFolders": False,
        "plannedMoveCount": 3,
        "unchangedCount": 0,
        "unclassifiedCount": 0,
        "targetBins": [
            {"name": "1. 영상", "path": "Forder/1. 영상", "count": 2},
            {"name": "2. 기타", "path": "Forder/2. 기타", "count": 1},
        ],
        "plannedMoves": [
            {"name": "인터뷰.mp4", "extension": "mp4", "targetBin": "1. 영상", "targetBinPath": "Forder/1. 영상"},
            {"name": "B-roll.mp4", "extension": "mp4", "targetBin": "1. 영상", "targetBinPath": "Forder/1. 영상"},
            {"name": "조정 레이어", "extension": "", "targetBin": "2. 기타", "targetBinPath": "Forder/2. 기타"},
        ],
        "warnings": [],
        "projectSignature": "fixture-signature",
    }
    scan = {
        "type": "scanUtilityProjectLibrary",
        "hasProject": True,
        "projectName": "브랜드 필름.prproj",
        "projectPath": "C:/Fixture/브랜드 필름.prproj",
        "itemCount": 12,
        "binCount": 3,
        "offlineOrMissingCount": 1,
        "projectSignature": "fixture-signature",
    }
    return f"""(() => {{
      const preview={json.dumps(preview, ensure_ascii=False)};
      const scan={json.dumps(scan, ensure_ascii=False)};
      const state={{calls:[],previewPayload:null}};
      const ok=data=>JSON.stringify({{ok:true,data}});
      const payload=source=>{{try{{const raw=source.slice(source.indexOf("(")+1,-1);return JSON.parse(JSON.parse(raw));}}catch(_){{return {{}};}}}};
      window.__utilityFolderHarness=state;
      window.__adobe_cep__={{getSystemPath:()=>"",evalScript:(script,callback)=>{{
        const source=String(script||"");
        const match=source.match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/);
        const name=match?match[1]:"";
        state.calls.push(name);
        if(name==="previewUtilityFolderOrganization"){{state.previewPayload=payload(source);setTimeout(()=>callback(ok(preview)),80);return;}}
        if(name==="scanUtilityProjectLibrary"){{callback(ok(scan));return;}}
        if(name==="ping"){{callback(ok({{premiereHost:true,utilityOrganizationRootPolicy:"canonical-reuse-v2"}}));return;}}
        if(name==="listMulticamSequence"){{callback(ok({{sequenceName:"Fixture",videoTracks:{{count:0,tracks:[]}},audioTracks:{{count:0,tracks:[]}}}}));return;}}
        callback(ok({{}}));
      }}}};
    }})();"""


def assert_no_overflow(page: Page, width: int) -> dict[str, int]:
    metrics = page.evaluate("""() => ({
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      folderWidth: document.getElementById('utilityFolderPanel').scrollWidth,
      folderClientWidth: document.getElementById('utilityFolderPanel').clientWidth
    })""")
    assert metrics["viewport"] == width, metrics
    assert metrics["documentWidth"] <= width, metrics
    assert metrics["bodyWidth"] <= width, metrics
    assert metrics["folderWidth"] <= metrics["folderClientWidth"] + 1, metrics
    return metrics


def assert_responsive_layout(
    page: Page,
    width: int,
    expected_setting_columns: int,
    expected_action_columns: int,
    expected_option_columns: int,
) -> None:
    page.set_viewport_size({"width": width, "height": 820})
    assert_no_overflow(page, width)
    layout = page.evaluate("""() => {
      const columnCount = element => getComputedStyle(element).gridTemplateColumns.split(' ').filter(Boolean).length;
      const settings = document.getElementById('utilityFolderCriteriaPanel');
      const settingGrid = settings.querySelector('.utility-folder-setting-grid');
      const action = settings.querySelector('.utility-folder-action-card');
      const options = settings.querySelector('.utility-option-list');
      const cards = Array.from(settings.querySelectorAll('.utility-option-card'));
      return {
        settingsColumns: columnCount(settings),
        settingColumns: columnCount(settingGrid),
        actionColumns: columnCount(action),
        optionColumns: columnCount(options),
        settingsHeight: settings.getBoundingClientRect().height,
        settingsChildrenHeight: Array.from(settings.children).reduce((sum, item) => sum + item.getBoundingClientRect().height, 0),
        actionHeight: action.getBoundingClientRect().height,
        cardOverflows: cards.map(card => card.scrollWidth - card.clientWidth)
      };
    }""")
    assert layout["settingsColumns"] == 1, layout
    assert layout["settingColumns"] == expected_setting_columns, layout
    assert layout["actionColumns"] == expected_action_columns, layout
    assert layout["optionColumns"] == expected_option_columns, layout
    assert layout["actionHeight"] < 120, layout
    assert layout["settingsHeight"] <= layout["settingsChildrenHeight"] + 10, layout
    assert max(layout["cardOverflows"], default=0) <= 1, layout


def assert_compact_density(page: Page) -> None:
    metrics = page.evaluate("""() => {
      const number = value => Number.parseFloat(value || '0');
      const height = selector => document.querySelector(selector).getBoundingClientRect().height;
      const fontSize = selector => number(getComputedStyle(document.querySelector(selector)).fontSize);
      const optionHeights = Array.from(document.querySelectorAll('#utilityFolderCriteriaPanel .utility-option-card'), item => item.getBoundingClientRect().height);
      return {
        heroTitleFont: fontSize('.utility-folder-hero .utility-status-heading strong'),
        subtabHeight: height('.utility-subtab'),
        subtabFont: fontSize('.utility-subtab'),
        statusCardHeight: height('.utility-folder-panel .utility-status-card'),
        sectionTitleFont: fontSize('.utility-folder-settings-card .section-heading strong'),
        optionCardHeight: Math.max(...optionHeights),
        optionTitleFont: fontSize('.utility-option-card strong'),
        actionButtonHeight: height('#previewUtilityOrganizationButton')
      };
    }""")
    assert metrics["heroTitleFont"] <= 13, metrics
    assert metrics["subtabHeight"] <= 30, metrics
    assert metrics["subtabFont"] <= 11, metrics
    assert metrics["statusCardHeight"] <= 48, metrics
    assert metrics["sectionTitleFont"] <= 12, metrics
    assert metrics["optionCardHeight"] <= 48, metrics
    assert metrics["optionTitleFont"] <= 11, metrics
    assert metrics["actionButtonHeight"] <= 36, metrics


def run(page: Page) -> None:
    page.goto(page.context.pages[0].url, wait_until="networkidle")
    page.wait_for_selector("body.app-ready")
    page.locator("#utilityToolButton").click()
    expect(page.locator("#utilityDetail")).to_have_class("tool-detail utility-detail active")
    expect(page.locator(".utility-subtab-strip .utility-subtab")).to_have_count(2)
    assert page.locator(".utility-subtab-strip .utility-subtab").all_text_contents() == ["폴더 정리", "오디오"]
    assert page.locator("#utilityChapterTabButton").count() == 0
    assert page.locator("#utilitySubtitleRemovalTabButton").count() == 0
    expect(page.locator("#utilityFolderCriteriaPanel")).to_be_visible()
    expect(page.locator("#utilityFolderPreviewPanel")).to_be_hidden()
    assert page.locator("#utilityOrganizeModeInput").count() == 0
    assert page.locator("#utilityReuseBinsCheck").count() == 0
    expect(page.locator("#utilitySkipSequencesCheck")).not_to_be_checked()
    expect(page.locator("#utilityGroupPathlessByFolderCheck")).to_be_checked()
    expect(page.locator("#utilityArchiveExistingFoldersCheck")).not_to_be_checked()
    expect(page.locator("#utilityProjectStatus")).to_have_text("브랜드 필름.prproj")
    assert_compact_density(page)
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    for width, setting_columns, action_columns, option_columns in (
        (1280, 2, 2, 2),
        (980, 2, 2, 2),
        (768, 2, 2, 2),
        (620, 1, 1, 2),
        (375, 1, 1, 1),
    ):
        assert_responsive_layout(page, width, setting_columns, action_columns, option_columns)
        page.screenshot(path=EVIDENCE / f"criteria-{width}.png")
    page.set_viewport_size({"width": 1280, "height": 820})
    page.locator("#openUtilityOrganizationMethodButton").click()
    expect(page.locator("#utilityOrganizationMethodModal")).to_be_visible()
    expect(page.locator("#utilityOrganizationMethodModal")).to_contain_text("원본 파일 위치는 유지")
    page.screenshot(path=EVIDENCE / "method-modal-1280.png")
    page.keyboard.press("Escape")
    expect(page.locator("#utilityOrganizationMethodModal")).to_be_hidden()
    expect(page.locator("#openUtilityOrganizationMethodButton")).to_be_focused()
    page.locator("#previewUtilityOrganizationButton").click()
    expect(page.locator("#utilityFolderPreviewPanel")).to_be_visible()
    expect(page.locator("#utilityFolderCriteriaPanel")).to_be_hidden()
    expect(page.locator("#utilityFolderPreviewTabButton")).to_have_attribute("aria-selected", "true")
    expect(page.locator("#utilityPreviewTabCount")).to_have_text("3")
    expect(page.locator("#utilityCreatedFoldersPreviewPanel")).to_contain_text("Forder/1. 영상")
    expect(page.locator("#utilityCreatedFoldersPreviewPanel")).to_contain_text("Forder/2. 기타")
    expect(page.locator("#utilityCreatedFoldersPreviewPanel")).not_to_contain_text("Forder/3.")
    expect(page.locator("#utilityCreatedFoldersPreviewPanel")).not_to_contain_text("No Path")
    expect(page.locator("#utilityCreatedFoldersPreviewTabButton")).to_have_attribute("aria-selected", "true")
    expect(page.locator(".utility-preview-tab-strip")).to_be_visible()
    expect(page.locator("#utilityPlannedMovesPreviewPanel")).to_be_hidden()
    page.locator("#utilityPlannedMovesPreviewTabButton").click()
    expect(page.locator("#utilityPlannedMovesPreviewTabButton")).to_have_attribute("aria-selected", "true")
    expect(page.locator(".utility-preview-tab-strip")).to_be_visible()
    expect(page.locator("#utilityPlannedMovesPreviewPanel")).to_contain_text("B-roll.mp4")
    expect(page.locator("#utilityCreatedFoldersPreviewPanel")).to_be_hidden()
    expect(page.locator("#applyUtilityOrganizationButton")).to_be_enabled()
    payload = page.evaluate("() => window.__utilityFolderHarness.previewPayload")
    assert payload["organizeMode"] == "numbered", payload
    assert payload["reuseExistingBins"] is True, payload
    assert payload["createEmptyBins"] is False, payload
    assert payload["skipSequences"] is False, payload
    assert payload["groupPathlessByProjectFolder"] is True, payload
    assert payload["archiveExistingFolders"] is False, payload
    assert payload["includeOffline"] is False, payload
    page.screenshot(path=EVIDENCE / "preview-1280.png")
    page.locator("#applyUtilityOrganizationButton").click()
    expect(page.locator(".utility-confirm-overlay")).to_be_visible()
    expect(page.locator(".utility-confirm-dialog")).to_contain_text("기존 Project 폴더는 현재 위치에 그대로 유지")
    page.locator(".utility-confirm-actions button").first.click()
    expect(page.locator(".utility-confirm-overlay")).to_have_count(0)
    for width in (980, 768, 620, 375):
        page.set_viewport_size({"width": width, "height": 820})
        assert_no_overflow(page, width)
        page.locator("#utilityFolderPreviewPanel").scroll_into_view_if_needed()
        page.screenshot(path=EVIDENCE / f"preview-{width}.png")
    page.locator("#utilityFolderCriteriaTabButton").click()
    expect(page.locator("#utilityFolderCriteriaPanel")).to_be_visible()
    page.locator("#utilityFolderCriteriaTabButton").focus()
    expect(page.locator("#utilityFolderCriteriaTabButton")).to_be_focused()
    page.screenshot(path=EVIDENCE / "criteria-focus-375.png")
    page.locator("#openUtilityOrganizationMethodButton").click()
    expect(page.locator("#utilityOrganizationMethodModal")).to_be_visible()
    page.screenshot(path=EVIDENCE / "method-modal-375.png")
    assert_no_overflow(page, 375)
    page.locator("#closeUtilityOrganizationMethodButton").click()
    expect(page.locator("#utilityOrganizationMethodModal")).to_be_hidden()
    if "--folder-only" in sys.argv:
        return
    page.set_viewport_size({"width": 1280, "height": 820})
    page.locator("#utilityAudioTabButton").click()
    expect(page.locator("#utilityAudioPanel")).to_be_visible()
    expect(page.locator("#audioSpeedPanel")).to_be_visible()
    assert page.locator("#audioSelectionSummary").count() == 0
    assert page.locator("#audioApiStatus").count() == 0
    assert page.locator("#refreshAudioSelectionButton").count() == 0
    audio_layout = page.evaluate("""() => {
      const workspace = document.querySelector('.audio-workspace').getBoundingClientRect();
      const control = document.getElementById('audioSpeedPanel').getBoundingClientRect();
      return { workspaceTop: workspace.top, controlTop: control.top };
    }""")
    assert abs(audio_layout["controlTop"] - audio_layout["workspaceTop"]) <= 1, audio_layout
    page.screenshot(path=EVIDENCE / "audio-1280.png")


def main() -> None:
    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    page_errors: list[str] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless="--headed" not in sys.argv)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.add_init_script(cep_script())
            page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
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
    print(f"PASS utility folder UI; screenshots={EVIDENCE}")


if __name__ == "__main__":
    main()
