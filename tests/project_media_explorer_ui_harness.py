#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

# --- How to run ---
# 1. Install uv (if not installed):
#      curl -LsSf https://astral.sh/uv/install.sh | sh
# 2. Run directly (no venv, no pip install needed):
#      uv run tests/project_media_explorer_ui_harness.py --scenario happy
# 3. Or make executable and run:
#      chmod +x tests/project_media_explorer_ui_harness.py && ./tests/project_media_explorer_ui_harness.py --scenario edge
# -----------------

from __future__ import annotations

import json, re, sys
from pathlib import Path
from typing import assert_never

from playwright.sync_api import Browser, Page, expect, sync_playwright

from project_media_browser_fixture import LIBRARY_PROJECT_MEDIA_EXTENSIONS, LONG_NAME, cep_script
from project_media_browser_page import host_count, refresh_done, row_ids, set_mode
from project_media_browser_report import Action, Scenario, artifact_dir, base_url, parse_scenario, png_size, record, save_actions, write_manifest


def happy(page: Page, out: Path) -> list[Action]:
    actions: list[Action] = []
    page.set_viewport_size({"width": 1280, "height": 820})
    page.goto(f"{base_url()}/client/index.html", wait_until="networkidle")
    expect(page.locator("#projectMediaToolButton")).to_be_visible()
    nav = page.locator(".tool-nav-button").evaluate_all("items => items.map(item => item.id)")
    assert nav.index("projectMediaToolButton") == nav.index("multicamToolButton") + 1 < nav.index("ttsToolButton"), nav
    page.locator("#projectMediaToolButton").click()
    refresh_done(page, 1)
    all_locations_label = page.locator("#projectMediaBinFilter option[value='all']").text_content()
    assert all_locations_label and all_locations_label.startswith("전체보기 · "), all_locations_label
    location_labels = page.locator("#projectMediaBinFilter option").all_text_contents()
    assert all(re.search(r" · \d+개$", label) for label in location_labels), location_labels
    record(actions, "all-locations-filter-label", value=all_locations_label)
    expect(page.locator("#projectMediaList .project-media-row")).to_have_count(11)
    assert page.locator("#projectMediaTotalCount").text_content() == "11"; assert page.locator("#projectMediaExtensionCount").text_content() == "7"; assert page.locator("#projectMediaOfflineCount").text_content() == "2"
    expect(page.locator("#projectMediaExtensionToggleButton")).to_have_attribute("aria-expanded", "false")
    expect(page.locator("#projectMediaExtensionFilters")).to_be_hidden()
    page.locator("#projectMediaExtensionToggleButton").click()
    expect(page.locator("#projectMediaExtensionFilters")).to_be_visible()
    expect(page.locator("#projectMediaExtensionFilters button")).to_have_count(7)
    assert {x for x in page.locator("#projectMediaExtensionFilters button").evaluate_all("items => items.map(x => x.dataset.projectMediaExtension)")} == {"mp4", "mov", "mxf", "psd", "jpg", "png", "ai"}
    for extension in ("psd", "jpg", "png", "ai"):
        page.locator(f'[data-project-media-extension="{extension}"]').click()
    assert set(row_ids(page)) == {"design-psd", "design-jpg", "design-png", "design-ai"}
    expect(page.locator("#projectMediaExtensionToggleLabel")).to_have_text("4개 선택")
    assert page.locator("#projectMediaVisibleCount").text_content() == "4 / 11"
    record(actions, "visual-extension-multi-filter", value="psd,jpg,png,ai", rows=row_ids(page))
    page.locator("#projectMediaResetButton").click()
    row_data = page.locator("#projectMediaList .project-media-row").evaluate_all("rows => rows.map(row => ({id:row.dataset.projectItemId, path:row.querySelector('.project-media-file strong')?.textContent || '', hasLocation:!!row.querySelector('.project-media-bin'), status:row.querySelector('.project-media-status')?.className || ''}))")
    assert sum(item["path"] == "C:\\Fixture\\shared" for item in row_data) == 2
    assert all("duplicate.mov" not in item["path"] for item in row_data)
    assert all(not item["hasLocation"] for item in row_data)
    assert page.locator(".project-media-list-head > span").all_text_contents() == ["이름", "형식", "파일 경로", "소스 범위", "상태", "위치", "사용위치"]
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-duration strong')).to_have_text("0:05")
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-duration span')).to_have_count(0)
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-name span')).to_have_count(0)
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-format span')).to_have_text("VIDEO")
    expect(page.locator('[data-project-item-id="design-psd"] .project-media-format')).to_have_attribute("data-file-theme", "psd")
    expect(page.locator('[data-project-item-id="design-jpg"] .project-media-format')).to_have_attribute("data-file-theme", "image")
    expect(page.locator('[data-project-item-id="design-ai"] .project-media-format')).to_have_attribute("data-file-theme", "vector")
    format_contrast = page.evaluate(r"""() => { const rgb = value => (value.match(/[\d.]+/g) || []).slice(0, 3).map(Number); const luminance = value => { const channels = rgb(value).map(channel => { const normalized = channel / 255; return normalized <= 0.03928 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4); }); return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]; }; return [...document.querySelectorAll('.project-media-format strong')].map(node => { const style = getComputedStyle(node); const light = Math.max(luminance(style.color), luminance(style.backgroundColor)); const dark = Math.min(luminance(style.color), luminance(style.backgroundColor)); return {text: node.textContent, color: style.color, background: style.backgroundColor, ratio: (light + 0.05) / (dark + 0.05)}; }); }""")
    assert format_contrast and min(item["ratio"] for item in format_contrast) >= 4.5, format_contrast
    statuses = {item["status"] for item in row_data}
    assert all(any(f"is-{status}" in value for value in statuses) for status in ("online", "offline", "unknown"))
    record(actions, "initial-load", count=host_count(page), rows=row_ids(page))
    image_preview_button = page.locator('[data-project-item-id="design-png"] .project-media-name-button')
    image_preview_button.click()
    expect(page.locator("#projectMediaPreviewModal")).to_be_visible()
    expect(page.locator("#projectMediaPreviewTitle")).to_have_text("로고.png")
    expect(page.locator("#projectMediaPreviewStage .project-media-preview-image")).to_be_visible()
    page.wait_for_function("() => document.querySelector('#projectMediaPreviewStage img')?.naturalWidth > 0")
    expect(page.locator("#closeProjectMediaPreviewButton")).to_be_focused()
    page.keyboard.press("Shift+Tab")
    expect(page.locator("#projectMediaPreviewRevealButton")).to_be_focused()
    image_preview_png = out / "project-media-image-preview-1280.png"; page.screenshot(path=image_preview_png, full_page=False); record(actions, "image-preview-modal", target="design-png", details=png_size(image_preview_png))
    page.keyboard.press("Escape")
    expect(page.locator("#projectMediaPreviewModal")).to_be_hidden()
    expect(image_preview_button).to_be_focused()
    video_row = page.locator('[data-project-item-id="int-mp4-short"]')
    expect(video_row.locator(".project-media-name-static")).to_have_text("인터뷰 오프닝.mp4")
    expect(video_row.locator("[data-project-media-preview]")).to_have_count(0)
    expect(page.locator("#projectMediaPreviewModal")).to_be_hidden()
    assert page.evaluate("() => window.__projectMediaHarness.state.selectProjectMediaCalls") == 0
    expect(page.locator("#projectMediaList .project-media-location-button")).to_have_count(11)
    expect(page.locator("#projectMediaList .project-media-usage-button")).to_have_count(11)
    usage_button = page.locator('[data-project-item-id="int-mp4-short"] .project-media-usage-button')
    expect(usage_button).to_have_text("사용위치 2")
    usage_button.click()
    usage_sequences = page.locator('[data-project-item-id="int-mp4-short"] .project-media-usage-sequence')
    expect(usage_sequences).to_have_count(2)
    expect(usage_sequences.nth(0)).to_contain_text("메인 편집 · V1 · 0:12.3")
    expect(usage_sequences.nth(1)).to_contain_text("숏폼 · 대사 · 0:03.5")
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-usage-sequence-button')).to_have_count(0)
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-usage-position-list')).to_have_count(0)
    usage_rows = page.locator('[data-project-item-id="int-mp4-short"] .project-media-usage-row')
    expect(usage_rows).to_have_count(2)
    usage_rows.nth(0).locator(".project-media-usage-open").click()
    expect(page.locator("#projectMediaStatus")).to_contain_text("메인 편집 · 0:12.3 위치로 이동했습니다")
    usage_state = page.evaluate("() => window.__projectMediaHarness.state")
    assert usage_state["openProjectSequenceCalls"] == 1 and usage_state["seekTimelineCalls"] == 1, usage_state
    assert usage_state["lastOpenedSequenceKey"] == "id:sequence-main" and usage_state["lastSeekTime"] == 12.25, usage_state
    usage_png = out / "project-media-usages-1280.png"; page.screenshot(path=usage_png, full_page=False); record(actions, "timeline-usage-open", target="int-mp4-short", value="메인 편집 V1 00:12", details=png_size(usage_png))
    location_button = page.locator('[data-project-item-id="int-mp4-short"] .project-media-location-button')
    location_button.click()
    expect(location_button).to_have_attribute("aria-expanded", "true")
    location_menu = page.locator('[data-project-item-id="int-mp4-short"] .project-media-location-menu')
    expect(location_menu).to_be_visible()
    expect(location_menu.locator("button")).to_have_count(2)
    expect(location_menu.locator('[data-project-media-location-explorer="int-mp4-short"]')).to_have_text("탐색기에서 보기")
    source_location_button = location_menu.locator('[data-project-media-location-source="int-mp4-short"]')
    expect(source_location_button).to_have_text("소스패널 보기")
    matching_style_properties = ["backgroundColor", "borderColor", "borderRadius", "color", "fontSize", "fontWeight", "padding"]
    location_button_styles = location_menu.locator("button").evaluate_all("""(buttons, properties) => buttons.map((button) => {
      const style = getComputedStyle(button);
      return Object.fromEntries(properties.map((property) => [property, style[property]]));
    })""", matching_style_properties)
    assert location_button_styles[0] == location_button_styles[1], location_button_styles
    location_menu_png = out / "project-media-location-menu-1280.png"; page.screenshot(path=location_menu_png, full_page=False); record(actions, "location-disclosure", target="int-mp4-short", details=png_size(location_menu_png))
    page.evaluate("""() => {
      window.process = { platform: "win32", env: {} };
      window.__adobe_cep__.getSystemPath = () => "C:/Fixture/TF-agent";
      window.require = (name) => {
        if (name === "fs") return { existsSync: () => true };
        if (name === "path") return { join: (...parts) => parts.join("/") };
        if (name === "buffer") return { Buffer: Uint8Array };
        if (name === "child_process") return { spawn: () => {
          const childHandlers = {}, stdoutHandlers = {};
          return {
            stdout: { on: (event, callback) => { stdoutHandlers[event] = callback; } },
            stderr: { on: () => {} },
            kill: () => {},
            on: (event, callback) => {
              childHandlers[event] = callback;
              if (event === "close") setTimeout(() => {
                if (stdoutHandlers.data) stdoutHandlers.data('{"ok":true,"revealed":true,"command":"프로젝트에 표시"}');
                callback(0);
              }, 0);
            }
          };
        } };
        return {};
      };
    }""")
    location_menu.locator('[data-project-media-location-source="int-mp4-short"]').click()
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-location-menu')).to_have_count(0)
    expect(page.locator("#projectMediaStatus")).to_contain_text("소스 패널에서 열었습니다")
    selection_state = page.evaluate("() => window.__projectMediaHarness.state")
    assert selection_state["selectProjectMediaCalls"] == 1 and selection_state["selectedProjectItemId"] == "int-mp4-short", selection_state
    record(actions, "source-location-opens-without-context-menu", target="int-mp4-short", count=selection_state["selectProjectMediaCalls"], ok=True)
    location_button = page.locator('[data-project-item-id="int-mp4-short"] .project-media-location-button')
    location_button.click()
    page.keyboard.press("Escape")
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-location-menu')).to_have_count(0)
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-location-button')).to_be_focused()
    location_button = page.locator('[data-project-item-id="int-mp4-short"] .project-media-location-button')
    location_button.click()
    page.locator('[data-project-item-id="int-mp4-short"] [data-project-media-location-explorer="int-mp4-short"]').click()
    expect(page.locator("#projectMediaStatus.error-text")).to_contain_text("CEP Node 연동을 사용할 수 없어 위치를 열 수 없습니다")
    assert page.evaluate("() => window.__projectMediaHarness.state.selectProjectMediaCalls") == 1
    record(actions, "explorer-location-remains-separate", target="int-mp4-short", count=1, ok=True)
    selection_png = out / "project-panel-selection-1280.png"; page.screenshot(path=selection_png, full_page=False); record(actions, "selection-screenshot", target="int-mp4-short", details=png_size(selection_png))
    page.locator("#projectMediaSearchInput").fill("인터뷰")
    page.locator('[data-project-media-extension="mp4"]').click()
    page.locator('[data-project-media-extension="mov"]').click()
    expect(page.locator('[data-project-media-extension="mp4"][aria-pressed="true"]')).to_have_count(1)
    expect(page.locator('[data-project-media-extension="mov"][aria-pressed="true"]')).to_have_count(1)
    duration_header = page.locator('[data-project-media-sort="duration"]')
    duration_header.click()
    duration_header.click()
    expect(duration_header).to_have_attribute("aria-pressed", "true")
    expect(duration_header).to_have_attribute("data-sort-direction", "desc")
    assert row_ids(page) == ["cjk-long", "int-mov-long", "int-mp4-short"], row_ids(page)
    assert page.locator("#projectMediaVisibleCount").text_content() == "3 / 11"
    record(actions, "search-multi-extension-duration-desc", value="인터뷰 + mp4,mov + duration desc", rows=row_ids(page))
    page.locator("#projectMediaBinFilter").select_option("한국어/인터뷰")
    page.locator("#projectMediaStatusFilter").select_option("offline")
    assert row_ids(page) == ["cjk-long", "int-mov-long"], row_ids(page)
    record(actions, "bin-status-combination", value="한국어/인터뷰 + offline", rows=row_ids(page))
    calls_before_reset = host_count(page)
    page.locator("#projectMediaResetButton").click()
    assert host_count(page) == calls_before_reset
    assert page.locator("#projectMediaSearchInput").input_value() == ""
    assert page.locator("#projectMediaBinFilter").input_value() == "all"
    assert page.locator("#projectMediaStatusFilter").input_value() == "all"
    expect(page.locator('[data-project-media-sort="name"]')).to_have_attribute("aria-pressed", "true")
    expect(page.locator('[data-project-media-sort="name"]')).to_have_attribute("data-sort-direction", "asc")
    expect(page.locator('[data-project-media-extension][aria-pressed="true"]')).to_have_count(0)
    assert page.locator("#projectMediaVisibleCount").text_content() == "11 / 11"
    record(actions, "reset-without-host-call", count=host_count(page), ok=True)
    set_mode(page, "mutated")
    page.locator("#projectMediaRefreshButton").click()
    refresh_done(page, calls_before_reset + 1)
    assert host_count(page) == calls_before_reset + 1
    assert page.locator("#projectMediaTotalCount").text_content() == "94"
    assert page.locator("#projectMediaExtensionCount").text_content() == "90"
    assert page.locator("#projectMediaVisibleCount").text_content() == "94 / 94"
    extension_ids = set(page.locator("#projectMediaExtensionFilters button").evaluate_all("items => items.map(x => x.dataset.projectMediaExtension)"))
    assert extension_ids == LIBRARY_PROJECT_MEDIA_EXTENSIONS, extension_ids
    expect(page.locator("#projectMediaExtensionFilters button")).to_have_count(90)
    expect(page.locator("#projectMediaList .project-media-format[data-file-theme]")).to_have_count(94)
    expect(page.locator('[data-project-item-id="mut-m4v"]')).to_have_count(1)
    expect(page.locator('[data-project-item-id="mut-exr"] .project-media-format span')).to_have_text("IMAGE")
    expect(page.locator('[data-project-item-id="mut-wav"] .project-media-format')).to_have_attribute("data-file-theme", "audio")
    expect(page.locator('[data-project-item-id="mut-pdf"] .project-media-format')).to_have_attribute("data-file-theme", "pdf")
    expect(page.locator('[data-project-item-id="mut-woff2"] .project-media-format')).to_have_attribute("data-file-theme", "font")
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-bin')).to_have_count(0)
    record(actions, "refresh-mutation", count=host_count(page), value="90 discovered Library media extensions", rows=row_ids(page))
    metrics = page.evaluate("""() => { const box = selector => { const node = document.querySelector(selector); const rect = node.getBoundingClientRect(); return {x: rect.x, y: rect.y, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom}; }; const panel = document.getElementById("projectMediaExtensionFilters"); const buttons = [...panel.querySelectorAll("button")]; return {viewport: {width: innerWidth, height: innerHeight}, documentScrollWidth: document.documentElement.scrollWidth, workspace: box(".project-media-workspace"), overview: box(".project-media-overview"), controls: box(".project-media-controls"), inventory: box(".project-media-inventory"), extensionPanel: {...box("#projectMediaExtensionFilters"), clientWidth: panel.clientWidth, scrollWidth: panel.scrollWidth, clientHeight: panel.clientHeight, scrollHeight: panel.scrollHeight, buttonCount: buttons.length, buttonTops: buttons.map(button => Math.round(button.getBoundingClientRect().top))}}; }""")
    panel = metrics["extensionPanel"]
    assert metrics["documentScrollWidth"] <= 1280, metrics
    assert metrics["inventory"]["height"] > metrics["overview"]["height"] + metrics["controls"]["height"], metrics
    assert panel["buttonCount"] == 90 and panel["scrollWidth"] <= panel["clientWidth"] + 1, metrics
    row_tops = sorted(set(panel["buttonTops"]))
    assert panel["clientHeight"] <= 124 and panel["scrollHeight"] > panel["clientHeight"] and len(row_tops) >= 4, metrics
    assert panel["bottom"] <= row_tops[3] + 1, metrics
    assert panel["width"] <= metrics["workspace"]["width"] + 1, metrics
    with (out / "layout-metrics.json").open("w", encoding="utf-8") as handle: json.dump(metrics, handle, ensure_ascii=False, indent=2)
    record(actions, "desktop-compact-layout", value="inventory keeps height; 90 chips wrap inside a capped vertical panel", details="layout-metrics.json")
    extension_shot = out / "extensions-open-1280.png"; page.screenshot(path=extension_shot, full_page=False); record(actions, "extension-panel-open", details=png_size(extension_shot))
    page.locator("#projectMediaExtensionToggleButton").click()
    expect(page.locator("#projectMediaExtensionFilters")).to_be_hidden()
    screenshot = out / "project-media-1280.png"
    page.screenshot(path=screenshot, full_page=False)
    record(actions, "screenshot", target=str(screenshot), details=png_size(screenshot))
    return actions


def edge(page: Page, out: Path) -> list[Action]:
    actions: list[Action] = []
    page.set_viewport_size({"width": 1280, "height": 820})
    page.goto(f"{base_url()}/client/index.html", wait_until="networkidle")
    if "error" in (page.locator("#bootFallback").get_attribute("class") or "").split():
        raise AssertionError(page.locator("#bootFallback").inner_text())
    set_mode(page, "loading", 350)
    page.locator("#projectMediaToolButton").click()
    expect(page.locator(".project-media-workspace")).to_have_attribute("aria-busy", "true")
    loading = out / "loading.png"; page.screenshot(path=loading, full_page=False); record(actions, "loading-before-delayed-callback", details=png_size(loading))
    refresh_done(page, 1)
    set_mode(page, "emptyProject")
    page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 2)
    assert page.evaluate("() => window.__projectMediaHarness.state.mode") == "emptyProject"
    expect(page.locator(".project-media-empty")).to_have_count(1)
    empty = out / "empty.png"; page.screenshot(path=empty, full_page=False); record(actions, "empty-project", details=png_size(empty))
    set_mode(page, "noMedia"); page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 3)
    assert page.evaluate("() => window.__projectMediaHarness.state.mode") == "noMedia"
    expect(page.locator(".project-media-empty")).to_have_count(1)
    no_media = out / "no-media.png"; page.screenshot(path=no_media, full_page=False); record(actions, "empty-project-with-no-media", details=png_size(no_media))
    set_mode(page, "error"); page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 4)
    expect(page.locator("#projectMediaStatus.error-text")).to_contain_text("Fixture host error: Premiere connection lost")
    error = out / "error.png"; page.screenshot(path=error, full_page=False); record(actions, "host-error", value="Fixture host error: Premiere connection lost", details=png_size(error))
    set_mode(page, "mutated"); page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 5)
    page.evaluate("() => window.__projectMediaHarness.setSelectError(true)")
    selection_calls_before = page.evaluate("() => window.__projectMediaHarness.state.selectProjectMediaCalls")
    page.locator('[data-project-item-id="int-mp4-short"] .project-media-row-action').click()
    selection_calls_after = page.evaluate("() => window.__projectMediaHarness.state.selectProjectMediaCalls")
    assert selection_calls_after == selection_calls_before, (selection_calls_before, selection_calls_after)
    expect(page.locator("#projectMediaStatus")).not_to_contain_text("Fixture selection error: Project panel unavailable")
    expect(page.locator("#projectMediaList .project-media-row")).to_have_count(94)
    inert_cells = out / "inert-metadata-cells.png"; page.screenshot(path=inert_cells, full_page=False); record(actions, "metadata-cells-stay-inert", target="int-mp4-short", count=selection_calls_after, details=png_size(inert_cells))
    page.evaluate("() => window.__projectMediaHarness.setSelectError(false)")
    for width in (823, 800, 768, 761):
        page.set_viewport_size({"width": width, "height": 720}); metrics = page.evaluate("""() => { const rect = selector => { const node = document.querySelector(selector); const box = node.getBoundingClientRect(); return {left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height}; }; const detailNodes = [...document.querySelector('.project-media-row-action').children]; const detailRects = detailNodes.map(node => { const box = node.getBoundingClientRect(); return {left:box.left,right:box.right,top:box.top,bottom:box.bottom}; }); const overlaps = detailRects.some((first, index) => detailRects.slice(index + 1).some(second => first.left < second.right - 1 && first.right > second.left + 1 && first.top < second.bottom - 1 && first.bottom > second.top + 1)); return {viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth, inventory: rect('.project-media-inventory'), list: rect('#projectMediaList'), extensionToggle: rect('#projectMediaExtensionToggleButton'), row: rect('.project-media-row'), details: rect('.project-media-row-action'), status: rect('.project-media-status'), detailRects, overlaps}; }""")
        assert metrics["document"] <= width and metrics["body"] <= width and metrics["inventory"]["right"] <= width + 1 and all(metrics[target]["left"] >= 0 and metrics[target]["right"] <= width + 1 for target in ("list", "extensionToggle", "row", "details", "status")) and not metrics["overlaps"] and metrics["details"]["width"] > metrics["detailRects"][0]["right"] - metrics["detailRects"][0]["left"], metrics
        if width == 768:
            location_toggle = page.locator("#projectMediaList .project-media-location-button").first
            location_toggle.click()
            location_menu = page.locator("#projectMediaList .project-media-location-menu")
            expect(location_menu).to_be_visible()
            expect(location_menu.locator("button")).to_have_text(["탐색기에서 보기", "소스패널 보기"])
            matching_style_properties = ["backgroundColor", "borderColor", "borderRadius", "color", "fontSize", "fontWeight", "padding"]
            location_button_styles = location_menu.locator("button").evaluate_all("""(buttons, properties) => buttons.map((button) => {
              const style = getComputedStyle(button);
              return Object.fromEntries(properties.map((property) => [property, style[property]]));
            })""", matching_style_properties)
            assert location_button_styles[0] == location_button_styles[1], location_button_styles
            location_mid = out / "project-media-location-menu-768.png"
            page.screenshot(path=location_mid, full_page=False)
            record(actions, "location-disclosure-responsive", value="768px", details=png_size(location_mid))
            page.keyboard.press("Escape")
        layout = out / f"layout-{width}.json"; layout.write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8"); shot = out / f"layout-{width}.png"; page.screenshot(path=shot, full_page=False); record(actions, "intermediate-layout", value=f"{width}px", details=f"{layout.name};{shot.name} {png_size(shot)}")
    page.set_viewport_size({"width": 375, "height": 720})
    expect(page.locator("#projectMediaList .project-media-row")).to_have_count(94)
    expect(page.locator("#projectMediaExtensionFilters button")).to_have_count(90)
    long_row = page.locator('[data-project-item-id="cjk-long"]')
    long_row.scroll_into_view_if_needed(); row_box = long_row.bounding_box(); row_main_box = long_row.locator(".project-media-row-main").bounding_box(); assert row_box is not None and row_main_box is not None and 0 <= row_box["y"] and row_box["y"] + row_box["height"] <= 720, row_box
    name = long_row.locator(".project-media-name strong").text_content() or ""
    assert len(name) >= 200 and long_row.locator(".project-media-name").get_attribute("title") == name
    expect(long_row.locator(".project-media-name span")).to_have_count(0)
    assert long_row.locator(".project-media-file strong").text_content() == "C:\\Fixture\\한국어\\인터뷰"
    assert LONG_NAME not in (long_row.locator(".project-media-file").get_attribute("title") or "")
    assert page.locator('[data-project-item-id="null-mxf"] .project-media-duration strong').text_content() == "—"
    expect(page.locator(".project-media-status.is-offline")).to_have_count(2); expect(page.locator(".project-media-status.is-unknown")).to_have_count(2)
    long_row.locator(".project-media-location-button").click(); expect(long_row.locator(".project-media-location-menu")).to_be_visible(); location_narrow = out / "project-media-location-menu-375.png"; long_row.screenshot(path=location_narrow); record(actions, "location-disclosure-responsive", value="375px", details=png_size(location_narrow)); page.keyboard.press("Escape")
    long_layout = page.evaluate("""() => { const row = document.querySelector('[data-project-item-id="cjk-long"]'); const style = node => { const css = getComputedStyle(node); return {scrollWidth: node.scrollWidth, clientWidth: node.clientWidth, scrollHeight: node.scrollHeight, clientHeight: node.clientHeight, display: css.display, whiteSpace: css.whiteSpace, overflow: css.overflow, textOverflow: css.textOverflow, overflowWrap: css.overflowWrap, lineClamp: css.webkitLineClamp}; }; return {name: style(row.querySelector(".project-media-name strong")), file: style(row.querySelector(".project-media-file strong")), document: document.documentElement.scrollWidth, body: document.body.scrollWidth}; }""")
    assert long_layout["name"]["whiteSpace"] == "normal" and long_layout["name"]["overflow"] == "hidden" and long_layout["name"]["overflowWrap"] == "anywhere" and long_layout["name"]["lineClamp"] == "2" and long_layout["file"]["whiteSpace"] == "nowrap" and long_layout["file"]["overflow"] == "hidden" and long_layout["file"]["lineClamp"] == "1", long_layout
    assert row_main_box["height"] <= 88 and row_box["height"] <= 124, (row_main_box, row_box)
    record(actions, "long-text-bounded", target="cjk-long", value=f"name-lines={long_layout['name']['lineClamp']};file-lines={long_layout['file']['lineClamp']};main-height={row_main_box['height']};row-height={row_box['height']}", details="no-document-overflow")
    row_png = out / "cjk-row-visible-375.png"; long_row.screenshot(path=row_png); record(actions, "cjk-row-visible", target="cjk-long", details=png_size(row_png))
    assert long_row.locator(".project-media-row-action").get_attribute("tabindex") is None
    preview_button = page.locator("[data-project-media-preview]").first; preview_button.focus(); expect(preview_button).to_be_focused()
    overflow = {**page.evaluate("() => ({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth})"), "longLayout": long_layout}
    assert overflow["document"] <= 375 and overflow["body"] <= 375 and long_layout["document"] <= 375 and long_layout["body"] <= 375, overflow
    (out / "overflow.json").write_text(json.dumps(overflow, ensure_ascii=False, indent=2), encoding="utf-8")
    cjk = out / "cjk-375.png"; page.screenshot(path=cjk, full_page=False); record(actions, "cjk-mobile-no-overflow", details=png_size(cjk))
    status_layout = page.locator("#projectMediaStatus").evaluate("node => { const css = getComputedStyle(node); return {whiteSpace: css.whiteSpace, wordBreak: css.wordBreak, overflowWrap: css.overflowWrap, clientHeight: node.clientHeight, scrollHeight: node.scrollHeight}; }")
    assert status_layout["whiteSpace"] == "normal" and status_layout["wordBreak"] == "keep-all" and status_layout["overflowWrap"] == "anywhere" and status_layout["scrollHeight"] <= status_layout["clientHeight"] + 1, status_layout
    record(actions, "narrow-error-copy-visible", value=str(status_layout), ok=True)
    toggle = page.locator("#projectMediaExtensionToggleButton"); toggle.scroll_into_view_if_needed(); toggle.focus(); page.keyboard.press("Enter"); expect(page.locator("#projectMediaExtensionFilters")).to_be_visible()
    chip = page.locator('[data-project-media-extension="wmv"]'); chip.focus(); expect(chip).to_be_focused()
    chip_scroll = page.evaluate("""() => { const panel = document.getElementById("projectMediaExtensionFilters"); const chip = document.querySelector('[data-project-media-extension="wmv"]'); const pr = panel.getBoundingClientRect(); const cr = chip.getBoundingClientRect(); const css = getComputedStyle(chip); const partialChipCount = [...panel.querySelectorAll("button")].filter(button => { const rect = button.getBoundingClientRect(); const intersects = rect.bottom > pr.top + 1 && rect.top < pr.bottom - 1; return intersects && (rect.top < pr.top - 1 || rect.bottom > pr.bottom + 1); }).length; return {focused: document.activeElement === chip, focusVisible: chip.matches(":focus-visible"), outline: css.outline, outlineStyle: css.outlineStyle, outlineWidth: css.outlineWidth, border: css.border, background: css.backgroundColor, scrollTop: panel.scrollTop, clientHeight: panel.clientHeight, scrollHeight: panel.scrollHeight, scrollWidth: panel.scrollWidth, clientWidth: panel.clientWidth, chipTop: cr.top, chipBottom: cr.bottom, panelTop: pr.top, panelBottom: pr.bottom, partialChipCount}; }""")
    assert chip_scroll["focused"] and chip_scroll["focusVisible"] and chip_scroll["outlineStyle"] == "solid" and chip_scroll["outlineWidth"] != "0px" and chip_scroll["border"] and chip_scroll["background"] and chip_scroll["scrollHeight"] > chip_scroll["clientHeight"] and chip_scroll["scrollTop"] > 0 and chip_scroll["scrollWidth"] <= chip_scroll["clientWidth"] + 1 and chip_scroll["chipTop"] >= chip_scroll["panelTop"] - 1 and chip_scroll["chipBottom"] <= chip_scroll["panelBottom"] + 1 and chip_scroll["partialChipCount"] == 0, chip_scroll
    chip_png = out / "extension-chip-focus-375.png"; page.locator("#projectMediaExtensionFilters").screenshot(path=chip_png); record(actions, "extension-chip-focus-scroll", target="wmv", value=f"scrollTop={chip_scroll['scrollTop']}/{chip_scroll['scrollHeight']};outline={chip_scroll['outline']}", details=f"{png_size(chip_png)};border={chip_scroll['border']};background={chip_scroll['background']}"); overflow["chipPanel"] = chip_scroll; (out / "overflow.json").write_text(json.dumps(overflow, ensure_ascii=False, indent=2), encoding="utf-8")
    open_panel = out / "extensions-open-375.png"; page.screenshot(path=open_panel, full_page=False); record(actions, "extension-panel-open-narrow", details=png_size(open_panel))
    page.keyboard.press("Escape"); expect(toggle).to_be_focused(); expect(page.locator("#projectMediaExtensionFilters")).to_be_hidden()
    selectors = ["#projectMediaSearchInput", "#projectMediaExtensionToggleButton", "#projectMediaBinFilter", '[data-project-media-sort="name"]', "#projectMediaResetButton", "#projectMediaRefreshButton"]
    for selector in selectors: page.locator(selector).focus(); page.keyboard.press("Tab"); active = page.evaluate("() => document.activeElement?.id || document.activeElement?.getAttribute('data-project-media-extension') || document.activeElement?.tagName || ''"); assert active, selector; record(actions, "keyboard-reachable", target=selector, value=active)
    return actions


def regression(page: Page, out: Path) -> list[Action]:
    actions: list[Action] = []
    page.set_viewport_size({"width": 980, "height": 820}); page.goto(f"{base_url()}/client/index.html", wait_until="networkidle")
    for button, detail in (("#multicamToolButton", "#multicamDetail"), ("#projectMediaToolButton", "#projectMediaDetail"), ("#ttsToolButton", "#ttsDetail")):
        page.locator(button).click()
        if button == "#projectMediaToolButton": refresh_done(page, 1)
        expect(page.locator(button)).to_have_attribute("aria-pressed", "true")
        expect(page.locator(detail)).to_have_class(re.compile(r"(?:^|\s)active(?:\s|$)"))
        assert page.locator(".tool-detail.active").count() == 1
        for other in ("#multicamToolButton", "#projectMediaToolButton", "#ttsToolButton"):
            if other != button: expect(page.locator(other)).to_have_attribute("aria-pressed", "false")
        record(actions, "adjacent-tab", target=button, ok=True)
    screenshot = out / "adjacent-tabs.png"; page.screenshot(path=screenshot, full_page=False); record(actions, "screenshot", target=str(screenshot), details=png_size(screenshot))
    return actions


def main() -> None:
    scenario = parse_scenario(sys.argv[1:]); out = artifact_dir(scenario); actions: list[Action] = []
    with sync_playwright() as playwright:
        browser: Browser = playwright.chromium.launch(channel="chrome", headless=True)
        page: Page = browser.new_page(viewport={"width": 1280, "height": 820})
        page.add_init_script(r"""window.require = name => {
          if (name === "fs") return { existsSync: () => false, mkdirSync: () => {}, readFileSync: () => "", writeFileSync: () => {}, readdirSync: () => [], statSync: () => ({ size: 0, mtime: new Date(0) }) };
          if (name === "path") return { sep: "/", join: (...parts) => parts.filter(Boolean).join("/"), resolve: (...parts) => parts.filter(Boolean).join("/").replace(/\\\\/g, "/"), isAbsolute: value => /^(?:[A-Za-z]:[\\\\/]|\/)/.test(String(value || "")), relative: (base, target) => String(target || "").replace(String(base || "").replace(/[\\\\/]$/, "") + "/", ""), dirname: value => String(value || "").replace(/[\\\\/][^\\\\/]*$/, ""), basename: value => String(value || "").split(/[\\\\/]/).pop() || "", extname: value => { const match = String(value || "").match(/(\\.[^.]*)$/); return match ? match[1] : ""; } };
          if (name === "os") return { tmpdir: () => "C:/Temp", homedir: () => "C:/Fixture" };
          if (name === "buffer") return { Buffer: Uint8Array };
          return {};
        };""" + cep_script())
        page_errors: list[str] = []; page.on("pageerror", lambda error: page_errors.append(str(error))); page.on("console", lambda message: page_errors.append(message.text) if message.type == "error" else None)
        try:
            match scenario:
                case "happy": actions = happy(page, out)
                case "edge": actions = edge(page, out)
                case "regression": actions = regression(page, out)
                case unreachable: assert_never(unreachable)
            related_errors = [error for error in page_errors if "project" in error.lower() or "media" in error.lower()]
            assert not related_errors, related_errors
            record(actions, "console-errors-related-to-project-media", details="none")
            (out / "host-state.json").write_text(json.dumps(page.evaluate("() => window.__projectMediaHarness.state"), ensure_ascii=False, indent=2), encoding="utf-8")
        finally:
            (out / "page-errors.json").write_text(json.dumps(page_errors, ensure_ascii=False, indent=2), encoding="utf-8")
            browser.close()
    save_actions(out / "actions.json", actions); write_manifest(scenario, actions, 0)


if __name__ == "__main__": main()
