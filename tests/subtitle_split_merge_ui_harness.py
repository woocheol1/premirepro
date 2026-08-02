#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = ["playwright>=1.40"]
# ///
# ─── How to run ───
# 1. Install uv (if not installed):
#      curl -LsSf https://astral.sh/uv/install.sh | sh
# 2. Start the panel server: python -m http.server 8765 --directory client
# 3. Run directly: BASE_URL=http://127.0.0.1:8765 uv run tests/subtitle_split_merge_ui_harness.py
# ──────────────────

from __future__ import annotations

import json
import os
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright
from subtitle_split_merge_fixture import seed_subtitles


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"
ARTIFACT_DIR = (
    REPO_ROOT
    / "harnesses"
    / "premiere-agent-runtime-qa"
    / "runs"
    / "subtitle-split-merge-ui-latest"
)


class SubtitleSplitMergeHarnessInjectionError(RuntimeError):
    pass


def inject_harness(index_js: Path) -> str:
    source = index_js.read_text(encoding="utf-8")
    hook = """
  window.__TFAgentSubtitleSplitMergeHarness = {
    state: state,
    setWorkspaceTab: setWorkspaceTab,
    setToolDetail: setToolDetail,
    setSubtitleStagePanel: setSubtitleStagePanel,
    renderSubtitlePreviewForSelectedVariant: renderSubtitlePreviewForSelectedVariant,
    refreshSubtitleActionAvailability: refreshSubtitleActionAvailability,
    restoreSubtitleHistoryRecord: restoreSubtitleHistoryRecord,
    subtitleProjectKeyFromContext: subtitleProjectKeyFromContext
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise SubtitleSplitMergeHarnessInjectionError(
            "Unable to inject the subtitle split and merge harness hook."
        )
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def cep_mock_script() -> str:
    return """
(() => {
  function ok(data) { return JSON.stringify({ ok: true, data }); }
  window.__subtitleSplitMergeHostCalls = [];
  window.__adobe_cep__ = {
    getSystemPath: () => "",
    evalScript: (script, callback) => {
      const match = String(script || "").match(/^PremiereAgent\\.([^(]+)\\((.*)\\)$/);
      let payload = {};
      if (match) {
        try { payload = JSON.parse(JSON.parse(match[2])); } catch (_) {}
        window.__subtitleSplitMergeHostCalls.push({ name: match[1], payload });
      }
      callback(ok(match && match[1] === "seekTimeline" ? { time: payload.time } : {}));
    }
  };
})();
"""


def verify_split_uses_word_timing(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    mode_switch = page.locator("#subtitlePreviewModeSwitch")
    mode_switch.locator('[data-subtitle-preview-mode="split-merge"]').click()
    expect(preview.locator('[data-subtitle-preview-text="0"]')).to_have_count(0)
    expect(mode_switch.locator('[data-subtitle-preview-mode="split-merge"]')).to_have_attribute("aria-pressed", "true")
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(2)
    expect(preview.locator('[data-subtitle-preview-index="0"][data-subtitle-preview-action="split-word"]')).to_have_count(2)
    split = preview.locator('[data-subtitle-preview-index="0"][data-subtitle-preview-action="split-word"]').first
    expect(split).to_have_attribute("data-subtitle-preview-boundary-time", "0.525")
    expect(split).to_have_attribute("title", "first 뒤 · 00:00:00,525에서 자막 분할")
    split.click()
    expect(preview.locator("[data-subtitle-preview-row]")).to_have_count(3)
    expect(preview.locator('[data-subtitle-preview-index="1"][data-subtitle-preview-action="split-word"]')).to_be_focused()
    page.wait_for_function(
        "window.__subtitleSplitMergeHostCalls.some((call) => call.name === 'seekTimeline')"
    )
    seek_call = page.evaluate(
        "window.__subtitleSplitMergeHostCalls.filter((call) => call.name === 'seekTimeline').at(-1)"
    )
    assert seek_call["payload"]["time"] == 0.525, seek_call
    snapshot = page.evaluate(
        "() => JSON.stringify(window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult)"
    )
    result = json.loads(str(snapshot))
    assert result["processedEntries"][0]["text"] == "first"
    assert result["processedEntries"][1]["text"] == "caption line"
    assert result["processedEntries"][0]["end"] == 0.525
    assert result["processedEntries"][1]["start"] == 0.525
    assert len(result["processedEntries"][0]["words"]) == 1
    assert len(result["processedEntries"][1]["words"]) == 2


def verify_normal_mode_keeps_all_rows_read_only(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    mode_switch = page.locator("#subtitlePreviewModeSwitch")
    normal = mode_switch.locator('[data-subtitle-preview-mode="normal"]')
    normal.focus()
    expect(normal).to_be_focused()
    expect(normal).to_have_attribute("aria-pressed", "true")
    expect(preview.locator('[data-subtitle-preview-text]')).to_have_count(0)
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(0)
    expect(preview.locator("[data-subtitle-preview-action]")).to_have_count(0)


def verify_merge_and_restore(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    mode_switch = page.locator("#subtitlePreviewModeSwitch")
    mode_switch.locator('[data-subtitle-preview-mode="split-merge"]').click()
    merge = preview.locator('[data-subtitle-preview-index="0"][data-subtitle-preview-action="merge-next"]')
    merge_style = merge.evaluate(
        "(element) => ({ width: getComputedStyle(element).borderLeftWidth, style: getComputedStyle(element).borderLeftStyle })"
    )
    assert merge_style == {"width": "1px", "style": "dashed"}
    expect(preview.locator('[data-subtitle-preview-index="1"][data-subtitle-preview-action="merge-next"]')).to_be_disabled()
    preview.locator('[data-subtitle-preview-index="0"][data-subtitle-preview-action="merge-next"]').click()
    expect(preview.locator("[data-subtitle-preview-row]")).to_have_count(1)
    expect(preview.locator('[data-subtitle-preview-index="0"][data-subtitle-preview-action="split-word"]').first).to_be_focused()
    page.wait_for_function(
        "window.__subtitleSplitMergeHostCalls.some((call) => call.name === 'seekTimeline')"
    )
    seek_call = page.evaluate(
        "window.__subtitleSplitMergeHostCalls.filter((call) => call.name === 'seekTimeline').at(-1)"
    )
    assert seek_call["payload"]["time"] == 2.05, seek_call
    snapshot = page.evaluate(
        """() => {
          const h = window.__TFAgentSubtitleSplitMergeHarness;
          const record = JSON.parse(JSON.stringify(h.state.subtitleResult));
          record.id = "restored-split-merge-record";
          record.resultId = record.id;
          record.projectKey = h.subtitleProjectKeyFromContext(h.state.subtitleProjectContext);
          record.sequenceID = "sequence-split-merge";
          record.sequenceKey = "id:sequence-split-merge";
          record.sequenceOwnerKey = "id:sequence-split-merge";
          record.activeSequence = h.state.subtitleProjectContext.activeSequence;
          record.srtPath = "memory://restored.srt";
          h.restoreSubtitleHistoryRecord(record);
          return JSON.stringify(h.state.subtitleResult);
        }"""
    )
    result = json.loads(str(snapshot))
    entry = result["processedEntries"][0]
    assert entry["text"] == "first caption line second caption", entry
    assert entry["start"] == 0
    assert entry["end"] == 4
    assert len(entry["words"]) == 5
    expect(preview.locator("[data-subtitle-preview-row]")).to_have_count(1)
    expect(mode_switch.locator('[data-subtitle-preview-mode="normal"]')).to_have_attribute("aria-pressed", "true")
    expect(preview.locator("[data-subtitle-preview-text]")).to_have_count(0)
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(0)


def verify_text_edit_updates_export_source(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    mode_switch = page.locator("#subtitlePreviewModeSwitch")
    mode_switch.locator('[data-subtitle-preview-mode="text"]').click()
    editor = preview.locator('[data-subtitle-preview-text="0"]')
    expect(editor).to_have_attribute("contenteditable", "true")
    expect(preview.locator('[data-subtitle-preview-text]')).to_have_count(2)
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(0)
    expect(preview.locator("[data-subtitle-preview-action]")).to_have_count(0)
    editor.fill("first revised caption")
    editor.press("Tab")
    serialized = page.evaluate(
        "() => JSON.stringify(window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult)"
    )
    result = json.loads(str(serialized))
    assert result["processedEntries"][0]["text"] == "first revised caption"
    assert "first revised caption" in result["processedSrt"]
    assert "words" not in result["processedEntries"][0]


def verify_text_edit_keeps_focus_and_moves_between_rows(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    page.locator('#subtitlePreviewModeSwitch [data-subtitle-preview-mode="text"]').click()
    editor = preview.locator('[data-subtitle-preview-text="0"]')
    editor.click()
    expect(editor).to_be_focused()
    editor.press("ArrowDown")
    expect(preview.locator('[data-subtitle-preview-text="1"]')).to_be_focused()
    mode = page.evaluate("() => window.__TFAgentSubtitleSplitMergeHarness.state.subtitlePreviewMode")
    assert mode == "text"


def verify_caption_apply_is_invalidated_by_preview_edit(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    page.evaluate("() => { window.__TFAgentSubtitleSplitMergeHarness.state.subtitleCaptionApplied = true; }")
    page.locator('#subtitlePreviewModeSwitch [data-subtitle-preview-mode="text"]').click()
    preview.locator('[data-subtitle-preview-text="0"]').fill("first revised caption")
    applied = page.evaluate("() => window.__TFAgentSubtitleSplitMergeHarness.state.subtitleCaptionApplied")
    assert applied is False


def verify_global_mode_switch_applies_to_all_rows(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    mode_switch = page.locator("#subtitlePreviewModeSwitch")
    expect(mode_switch.locator('[data-subtitle-preview-mode="normal"]')).to_have_attribute("aria-pressed", "true")
    expect(preview.locator('[data-subtitle-preview-text]')).to_have_count(0)
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(0)
    mode_switch.locator('[data-subtitle-preview-mode="text"]').click()
    expect(mode_switch.locator('[data-subtitle-preview-mode="text"]')).to_have_attribute("aria-pressed", "true")
    expect(preview.locator('[data-subtitle-preview-text]')).to_have_count(2)
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(0)
    mode_switch.locator('[data-subtitle-preview-mode="split-merge"]').click()
    expect(mode_switch.locator('[data-subtitle-preview-mode="split-merge"]')).to_have_attribute("aria-pressed", "true")
    expect(preview.locator('[data-subtitle-preview-text]')).to_have_count(0)
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(2)
    mode_switch.locator('[data-subtitle-preview-mode="normal"]').click()
    expect(mode_switch.locator('[data-subtitle-preview-mode="normal"]')).to_have_attribute("aria-pressed", "true")
    expect(preview.locator('[data-subtitle-preview-text]')).to_have_count(0)
    expect(preview.locator(".subtitle-preview-boundaries")).to_have_count(0)


def verify_empty_text_is_not_committed(page: Page) -> None:
    seed_subtitles(page)
    preview = page.locator("#subtitlePreview")
    page.locator('#subtitlePreviewModeSwitch [data-subtitle-preview-mode="text"]').click()
    editor = preview.locator('[data-subtitle-preview-text="0"]')
    editor.fill("")
    editor.press("Tab")
    serialized = page.evaluate(
        "() => JSON.stringify(window.__TFAgentSubtitleSplitMergeHarness.state.subtitleResult)"
    )
    result = json.loads(str(serialized))
    assert result["processedEntries"][0]["text"] == "first caption line"
    expect(editor).to_have_text("first caption line")


def verify_mobile_korean_caption_wrap(page: Page) -> None:
    seed_subtitles(page)
    page.set_viewport_size({"width": 375, "height": 820})
    page.evaluate(
        "() => { const h = window.__TFAgentSubtitleSplitMergeHarness; h.state.subtitleResult.processedEntries[0].text = '긴 문장이 자연스러운 단어 경계에서 줄바꿈되는지 확인합니다'; h.renderSubtitlePreviewForSelectedVariant(); }"
    )
    caption = page.locator("#subtitlePreview .subtitle-preview-text").first
    expect(caption).to_have_text("긴 문장이 자연스러운 단어 경계에서 줄바꿈되는지 확인합니다")
    caption_metrics = caption.evaluate(
        "(element) => { const styles = getComputedStyle(element); return { clientHeight: element.clientHeight, clientWidth: element.clientWidth, lineHeight: parseFloat(styles.lineHeight), overflowWrap: styles.overflowWrap, scrollWidth: element.scrollWidth, whiteSpace: styles.whiteSpace, wordBreak: styles.wordBreak }; }"
    )
    assert caption_metrics["whiteSpace"] == "normal", caption_metrics
    assert caption_metrics["overflowWrap"] == "normal", caption_metrics
    assert caption_metrics["wordBreak"] == "keep-all", caption_metrics
    assert caption_metrics["scrollWidth"] <= caption_metrics["clientWidth"] + 1, caption_metrics
    assert caption_metrics["clientHeight"] >= caption_metrics["lineHeight"] * 2, caption_metrics


def capture_breakpoints(page: Page) -> None:
    preview = page.locator("#subtitlePreview")
    panel = page.locator("#subtitlePreviewPanel")
    mode_switch = page.locator("#subtitlePreviewModeSwitch")
    hint = page.locator("#subtitlePreviewHint")
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    for width, height, label in ((375, 820, "mobile"), (768, 820, "tablet"), (1280, 900, "desktop")):
        seed_subtitles(page)
        page.set_viewport_size({"width": width, "height": height})
        normal = mode_switch.locator('[data-subtitle-preview-mode="normal"]')
        normal.focus()
        expect(normal).to_be_focused()
        panel.scroll_into_view_if_needed()
        if label == "mobile":
            hint_metrics = hint.evaluate(
                "(element) => { const styles = getComputedStyle(element); return { clientHeight: element.clientHeight, clientWidth: element.clientWidth, lineHeight: parseFloat(styles.lineHeight), overflow: styles.overflow, overflowWrap: styles.overflowWrap, textOverflow: styles.textOverflow, whiteSpace: styles.whiteSpace, wordBreak: styles.wordBreak }; }"
            )
            assert hint_metrics["whiteSpace"] == "normal", hint_metrics
            assert hint_metrics["textOverflow"] == "clip", hint_metrics
            assert hint_metrics["overflow"] == "visible", hint_metrics
            assert hint_metrics["overflowWrap"] == "normal", hint_metrics
            assert hint_metrics["wordBreak"] == "keep-all", hint_metrics
            assert hint_metrics["clientHeight"] >= hint_metrics["lineHeight"] * 2, hint_metrics
            assert hint_metrics["clientWidth"] > 0, hint_metrics
        panel.screenshot(path=ARTIFACT_DIR / f"{label}-normal.png")
        seed_subtitles(page)
        mode_switch.locator('[data-subtitle-preview-mode="text"]').click()
        expect(preview.locator('[data-subtitle-preview-text]')).to_have_count(2)
        panel.scroll_into_view_if_needed()
        panel.screenshot(path=ARTIFACT_DIR / f"{label}-text-edit.png")
        seed_subtitles(page)
        mode_switch.locator('[data-subtitle-preview-mode="split-merge"]').click()
        panel.scroll_into_view_if_needed()
        expect(preview.locator(".subtitle-preview-boundaries").first).to_be_visible()
        assert preview.evaluate("(element) => element.scrollWidth - element.clientWidth") <= 1
        panel.screenshot(path=ARTIFACT_DIR / f"{label}-split-merge.png")


def main() -> None:
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:8765")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 980, "height": 820})
        page.add_init_script(cep_mock_script())
        page.route(
            "**/index.js",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body=inject_harness(INDEX_JS),
            ),
        )
        page.goto(f"{base_url}/index.html")
        page.wait_for_load_state("networkidle")
        page.wait_for_function(
            "window.__TFAgentSubtitleSplitMergeHarness && window.__TFAgentSubtitleSplitMergeHarness.state"
        )
        verify_split_uses_word_timing(page)
        verify_normal_mode_keeps_all_rows_read_only(page)
        verify_merge_and_restore(page)
        verify_text_edit_updates_export_source(page)
        verify_text_edit_keeps_focus_and_moves_between_rows(page)
        verify_caption_apply_is_invalidated_by_preview_edit(page)
        verify_global_mode_switch_applies_to_all_rows(page)
        verify_empty_text_is_not_committed(page)
        verify_mobile_korean_caption_wrap(page)
        capture_breakpoints(page)
        browser.close()


if __name__ == "__main__":
    main()
