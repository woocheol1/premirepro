#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "playwright>=1.40",
# ]
# ///

# ─── How to run ───
# uv run tests/zoom_in_ui_harness.py --url <preview-url> --evidence-dir <directory> --headless

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import TypeAlias

from playwright.sync_api import sync_playwright


JsonValue: TypeAlias = str | int | float | bool | None | list["JsonValue"] | dict[str, "JsonValue"]


class ZoomUiHarnessError(RuntimeError):
    pass


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--evidence-dir", type=Path, required=True)
    parser.add_argument("--headless", action="store_true")
    parser.add_argument("--width", type=int, default=420)
    parser.add_argument("--height", type=int, default=900)
    args = parser.parse_args()

    evidence = args.evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    console_errors: list[str] = []
    page_errors: list[str] = []
    state: dict[str, JsonValue] = {}
    failure = ""

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=args.headless)
            try:
                page = browser.new_page(viewport={"width": args.width, "height": args.height})
                page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
                page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
                page.on("pageerror", lambda error: page_errors.append(str(error)))
                page.goto(args.url, wait_until="networkidle")
                page.evaluate("localStorage.removeItem('tf-agent.zoom-templates.v1')")
                page.reload(wait_until="networkidle")
                page.wait_for_selector("body.app-ready")
                page.locator("#zoomInToolButton").click()
                auto_preview_loaded = not page.locator("#zoomInPreviewImage").is_hidden()
                auto_apply_enabled = page.locator("#applyZoomInButton").is_enabled()
                page.locator("#refreshZoomInTargetButton").click()
                page.wait_for_function(
                    "() => !document.getElementById('applyZoomInButton').disabled && !document.getElementById('zoomInPreviewImage').hidden"
                )
                page.screenshot(path=evidence / "zoom-in-ready.png", full_page=True)

                stage = page.locator("#zoomInPreviewStage")
                box = stage.bounding_box()
                if not box:
                    raise ZoomUiHarnessError("Zoom/In preview stage has no bounding box")
                page.mouse.move(box["x"] + box["width"] * 0.12, box["y"] + box["height"] * 0.15)
                page.mouse.down()
                page.mouse.move(box["x"] + box["width"] * 0.44, box["y"] + box["height"] * 0.47, steps=8)
                page.mouse.up()
                drawn_readout = page.locator("#zoomInReadout").inner_text()
                page.locator("#undoZoomInButton").click()
                undo_readout = page.locator("#zoomInReadout").inner_text()

                page.locator('[data-zoom-preset="upperRight"]').click()
                preset_readout = page.locator("#zoomInReadout").inner_text()
                page.locator('[data-zoom-mode="out"]').click()
                default_interpolation = page.locator("#zoomOutInterpolationSelect").input_value()
                page.locator("#zoomInDurationInput").fill("0.8")
                page.locator("#zoomInHoldDurationInput").fill("1.2")
                page.locator("#zoomOutDurationInput").fill("0.6")
                page.locator("#zoomInShutterInput").fill("225")
                page.locator("#zoomInKeyframeEngineSelect").select_option("native")
                native_policy_disabled = page.locator("#zoomInExistingKeyframesSelect").is_disabled()
                page.locator("#zoomInKeyframeEngineSelect").select_option("keyframes")
                page.locator("#zoomInExistingKeyframesSelect").select_option("replace-range")
                page.locator("#applyZoomInButton").click()
                page.wait_for_function(
                    "() => document.getElementById('zoomInStatus').textContent.includes('키프레임을 적용했습니다')"
                )
                recent_count = page.locator("#zoomInRecentList [data-zoom-recent]").count()
                page.screenshot(path=evidence / "zoom-in-applied.png", full_page=True)

                page.locator("#zoomTemplateModeButton").click()
                drawer_open = page.locator("#zoomTemplateModeButton").get_attribute("aria-expanded") == "true"
                preview_visible_with_drawer = page.locator(".zoom-in-preview-card").is_visible()
                fresh_category_count = page.locator("#zoomTemplateCategoryList [data-zoom-template-category]").count()
                fresh_template_count = page.locator("#zoomTemplateList [data-zoom-template-id]").count()
                page.locator("#zoomTemplateCategoryNameInput").fill("테스트")
                page.locator("#addZoomTemplateCategoryButton").click()
                page.locator("#zoomTemplateNameInput").fill("QA 템플릿")
                page.locator("#saveZoomTemplateButton").click()
                page.locator('[data-zoom-template-action="edit"]').click()
                page.locator("#zoomTemplateNameInput").fill("QA 템플릿 수정")
                page.locator("#saveZoomTemplateButton").click()
                page.locator("#zoomTemplateNameInput").fill("삭제 확인용")
                page.locator("#saveZoomTemplateButton").click()
                catalog_right_of_categories = page.evaluate(
                    "() => { const categories = document.querySelector('.zoom-template-category-rail').getBoundingClientRect(); "
                    "const catalog = document.querySelector('.zoom-template-catalog').getBoundingClientRect(); "
                    "return catalog.left >= categories.right - 2 && catalog.width > 0; }"
                )
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#deleteSelectedZoomTemplateButton").click()
                template_card_text = page.locator("#zoomTemplateList [data-zoom-template-id]").inner_text()
                page.screenshot(path=evidence / "zoom-template-mode.png", full_page=True)

                page.locator('[data-zoom-template-action="load"]').click()
                loaded_status = page.locator("#zoomInStatus").inner_text()
                page.locator("#zoomTemplateModeButton").click()
                page.locator('[data-zoom-template-action="apply"]').click()
                page.wait_for_function(
                    "() => document.getElementById('zoomInStatus').textContent.includes('키프레임을 적용했습니다')"
                )
                applied_from_template_status = page.locator("#zoomInStatus").inner_text()

                state = page.evaluate(
                    """() => ({
                      appReady: document.body.classList.contains('app-ready'),
                      active: document.getElementById('zoomInDetail').classList.contains('active'),
                      pressed: document.getElementById('zoomInToolButton').getAttribute('aria-pressed'),
                      commandLabels: Array.from(document.querySelectorAll('.zoom-in-command-bar button')).map(button => button.textContent.trim()),
                      targetCardRemoved: !document.querySelector('.zoom-in-target-card'),
                      duration: document.getElementById('zoomInDurationInput').value,
                      holdDuration: document.getElementById('zoomInHoldDurationInput').value,
                      outDuration: document.getElementById('zoomOutDurationInput').value,
                      outTimingVisible: !document.getElementById('zoomOutTimingControls').hidden && !document.getElementById('zoomOutDurationControl').hidden,
                      interpolationControlVisible: !document.getElementById('zoomOutInterpolationControl').hidden,
                      interpolationMode: document.getElementById('zoomOutInterpolationSelect').value,
                      interpolationOptions: Array.from(document.getElementById('zoomOutInterpolationSelect').options).map(option => option.value),
                      keyframeEngine: document.getElementById('zoomInKeyframeEngineSelect').value,
                      existingKeyframes: document.getElementById('zoomInExistingKeyframesSelect').value,
                      existingKeyframesEnabled: !document.getElementById('zoomInExistingKeyframesSelect').disabled,
                      maxScale: document.getElementById('zoomInMaxScaleInput').value,
                      shutter: document.getElementById('zoomInShutterInput').value,
                      status: document.getElementById('zoomInStatus').textContent.trim(),
                      previewLoaded: !document.getElementById('zoomInPreviewImage').hidden,
                      zoomOutEnabled: !document.getElementById('zoomOutTo100Button').disabled,
                      selectionStyle: document.getElementById('zoomInSelection').getAttribute('style') || ''
                    })"""
                )
                state["drawnReadout"] = drawn_readout
                state["undoReadout"] = undo_readout
                state["presetReadout"] = preset_readout
                state["recentCount"] = recent_count
                state["defaultInterpolation"] = default_interpolation
                state["nativePolicyDisabled"] = native_policy_disabled
                state["autoPreviewLoaded"] = auto_preview_loaded
                state["autoApplyEnabled"] = auto_apply_enabled
                state["freshCategoryCount"] = fresh_category_count
                state["freshTemplateCount"] = fresh_template_count
                state["drawerOpen"] = drawer_open
                state["previewVisibleWithDrawer"] = preview_visible_with_drawer
                state["catalogRightOfCategories"] = catalog_right_of_categories
                state["templateCardText"] = template_card_text
                state["loadedStatus"] = loaded_status
                state["appliedFromTemplateStatus"] = applied_from_template_status

                page.reload(wait_until="networkidle")
                page.wait_for_selector("body.app-ready")
                page.locator("#zoomInToolButton").click()
                page.locator("#zoomTemplateModeButton").click()
                state["persistedCategoryCount"] = page.locator(
                    "#zoomTemplateCategoryList [data-zoom-template-category]"
                ).count()
                state["persistedTemplateCount"] = page.locator(
                    "#zoomTemplateList [data-zoom-template-id]"
                ).count()
                state["persistedTemplateText"] = page.locator(
                    "#zoomTemplateList [data-zoom-template-id]"
                ).inner_text()
                state["documentOverflow"] = page.evaluate(
                    "document.documentElement.scrollWidth > document.documentElement.clientWidth"
                )
                state["templateListOverflow"] = page.evaluate(
                    "document.getElementById('zoomTemplateList').scrollWidth > document.getElementById('zoomTemplateList').clientWidth"
                )
                page.evaluate("localStorage.removeItem('tf-agent.zoom-templates.v1')")
            finally:
                browser.close()
    except Exception as error:  # noqa: BROAD_EXCEPT_OK
        failure = str(error)

    passed = bool(
        not failure
        and state.get("appReady")
        and state.get("active")
        and state.get("pressed") == "true"
        and state.get("commandLabels") == ["↶ 뒤로가기", "100% 복귀", "템플릿", "↻ 현재 화면 적용"]
        and state.get("targetCardRemoved")
        and state.get("duration") == "0.8"
        and state.get("holdDuration") == "1.2"
        and state.get("outDuration") == "0.6"
        and state.get("outTimingVisible")
        and state.get("interpolationControlVisible")
        and state.get("defaultInterpolation") == "ease"
        and state.get("interpolationMode") == "ease"
        and state.get("interpolationOptions") == ["ease", "bezier", "linear"]
        and state.get("keyframeEngine") == "keyframes"
        and state.get("existingKeyframes") == "replace-range"
        and state.get("existingKeyframesEnabled")
        and state.get("nativePolicyDisabled")
        and state.get("maxScale") == "150"
        and state.get("shutter") == "225"
        and state.get("previewLoaded")
        and state.get("zoomOutEnabled")
        and state.get("drawnReadout") != "150% · X 50 · Y 50"
        and state.get("undoReadout") == "150% · X 50 · Y 50"
        and state.get("presetReadout") == "150% · X 74 · Y 26"
        and state.get("recentCount") == 1
        and not state.get("autoPreviewLoaded")
        and not state.get("autoApplyEnabled")
        and state.get("freshCategoryCount") == 0
        and state.get("freshTemplateCount") == 0
        and state.get("drawerOpen")
        and state.get("previewVisibleWithDrawer")
        and state.get("catalogRightOfCategories")
        and "QA 템플릿 수정" in str(state.get("templateCardText", ""))
        and "삭제 확인용" not in str(state.get("templateCardText", ""))
        and "불러왔습니다" in str(state.get("loadedStatus", ""))
        and "키프레임을 적용했습니다" in str(state.get("appliedFromTemplateStatus", ""))
        and state.get("persistedCategoryCount") == 1
        and state.get("persistedTemplateCount") == 1
        and "QA 템플릿 수정" in str(state.get("persistedTemplateText", ""))
        and not state.get("documentOverflow")
        and not state.get("templateListOverflow")
        and "키프레임을 적용했습니다" in str(state.get("status", ""))
        and "left:" in str(state.get("selectionStyle", ""))
        and not console_errors
        and not page_errors
    )
    summary = {
        "passed": passed,
        "failure": failure,
        "state": state,
        "consoleErrors": console_errors,
        "pageErrors": page_errors,
    }
    (evidence / "zoom-in-browser-events.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(summary, ensure_ascii=True))
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
