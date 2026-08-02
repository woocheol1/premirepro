# /// script
# requires-python = ">=3.13"
# dependencies = ["playwright"]
# ///
# ── How to run ────────────────────────────────────────────────────────────────
# BASE_URL=http://127.0.0.1:8765 python tests/subtitle_sequence_history_ui_harness.py

import os
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"
ARTIFACT_DIR = (
    REPO_ROOT
    / "harnesses"
    / "premiere-agent-runtime-qa"
    / "runs"
    / "subtitle-sequence-history-ui-latest"
)


def inject_harness(index_js: Path) -> str:
    source = index_js.read_text(encoding="utf-8")
    hook = """
  window.__TFAgentSubtitleSequenceHistoryHarness = {
    state: state,
    setWorkspaceTab: setWorkspaceTab,
    setToolDetail: setToolDetail,
    setSubtitleStagePanel: setSubtitleStagePanel,
    renderSubtitleHistoryRecords: renderSubtitleHistoryRecords,
    renderSubtitlePreviewForSelectedVariant: renderSubtitlePreviewForSelectedVariant,
    refreshSubtitleActionAvailability: refreshSubtitleActionAvailability
  };
"""
    marker = "\n})();"
    if marker not in source:
        msg = "Unable to inject the subtitle sequence history harness hook."
        raise RuntimeError(msg)
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def cep_mock_script() -> str:
    return """
(() => {
  function ok(data) {
    return JSON.stringify({ ok: true, data });
  }
  function commandName(script) {
    const match = String(script || "").match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/);
    return match ? match[1] : "";
  }
  window.__adobe_cep__ = {
    getSystemPath: () => "",
    evalScript: (script, callback) => {
      const name = commandName(script);
      if (name === "ping") {
        callback(ok({ premiereHost: true }));
        return;
      }
      if (name === "getContext") {
        callback(ok({
          projectPath: "C:\\\\Fixture\\\\sequence-history.prproj",
          projectName: "sequence-history.prproj",
          activeSequence: {
            sequenceID: "sequence-a",
            sequenceKey: "id:sequence-a",
            name: "인터뷰 A",
            timebase: "254016000000",
            zeroPoint: 0,
            end: 36
          }
        }));
        return;
      }
      callback(ok({}));
    }
  };
})();
"""


def seed_sequence_history(page: Page) -> None:
    page.evaluate(
        """() => {
          const h = window.__TFAgentSubtitleSequenceHistoryHarness;
          const sequences = [
            { sequenceID: "sequence-a", sequenceKey: "id:sequence-a", sequenceName: "인터뷰 A", active: true },
            { sequenceID: "sequence-b", sequenceKey: "id:sequence-b", sequenceName: "제품 데모 B", active: false },
            { sequenceID: "sequence-c", sequenceKey: "id:sequence-c", sequenceName: "아웃트로 C", active: false }
          ];
          const record = (sequence, id, count, updatedAt) => ({
            id,
            resultId: id,
            projectKey: "project-harness",
            sequenceID: sequence.sequenceID,
            sequenceKey: sequence.sequenceKey,
            sequenceOwnerKey: `id:${sequence.sequenceID}`,
            sequenceName: sequence.sequenceName,
            displayTitle: `${sequence.sequenceName} 전체 시퀀스`,
            createdAt: updatedAt,
            updatedAt,
            captionCount: count,
            model: "large-v3-turbo",
            language: "ko",
            runDir: `C:/Fixture/${id}`,
            historyRunDir: `C:/Fixture/${id}`,
            srtPath: `C:/Fixture/${id}/processed.srt`,
            target: {
              sequenceID: sequence.sequenceID,
              sequenceKey: sequence.sequenceKey,
              sequenceName: sequence.sequenceName,
              timelineStart: 0,
              timelineEnd: 36,
              duration: 36,
              title: `${sequence.sequenceName} 전체 시퀀스`
            },
            processedEntries: Array.from({ length: count }, (_, index) => ({
              index: index + 1,
              start: index * 2,
              end: index * 2 + 1.5,
              text: `자막 ${index + 1}`
            }))
          });
          h.state.hostPremiere = true;
          h.state.subtitleProjectKey = "project-harness";
          h.state.subtitleProjectSequences = sequences;
          h.state.subtitleHistoryRecords = [
            record(sequences[0], "record-a", 12, "2026-07-11T10:00:00Z"),
            record(sequences[2], "record-c", 4, "2026-07-11T11:00:00Z")
          ];
          h.state.subtitleSelectedSequenceID = "sequence-a";
          h.state.subtitleSelectedSequenceKey = "id:sequence-a";
          h.state.subtitleSelectedSequenceName = "인터뷰 A";
          h.state.activeSubtitleHistoryId = "";
          h.state.subtitleResult = h.state.subtitleHistoryRecords[0];
          h.state.subtitlePreviewVariant = "processed";
          h.setWorkspaceTab("tools");
          h.setToolDetail("subtitle");
          h.setSubtitleStagePanel("review");
          h.renderSubtitlePreviewForSelectedVariant();
          h.refreshSubtitleActionAvailability();
          h.renderSubtitleHistoryRecords();
        }"""
    )


def verify_sequence_history(page: Page) -> None:
    workflow_steps = page.locator("[data-subtitle-workflow-step]")
    expect(workflow_steps).to_have_count(3)
    expect(workflow_steps.nth(0)).to_have_attribute("data-subtitle-workflow-step", "create")
    expect(workflow_steps.nth(1)).to_have_attribute("data-subtitle-workflow-step", "review")
    expect(workflow_steps.nth(2)).to_have_attribute("data-subtitle-workflow-step", "deliver")
    expect(page.locator("#subtitlePreviewPanel")).to_be_visible()
    expect(page.locator("#subtitleActionsPanel")).to_be_visible()
    expect(page.locator('[data-subtitle-stage-panel="deliver"]')).to_be_hidden()
    expect(page.locator("#subtitleHistoryPanel")).to_be_hidden()
    preferred_terms = page.get_by_label("유사어 기준 단어")
    expect(preferred_terms).to_be_visible()
    expect(preferred_terms).to_be_enabled()
    preferred_terms.fill("이고진, Premiere Pro, 이고진")
    expect(preferred_terms).to_have_value("이고진, Premiere Pro, 이고진")
    stored_settings = page.evaluate(
        "() => JSON.parse(localStorage.getItem('premiereAgent.subtitleSettings') || '{}')"
    )
    assert stored_settings["preferredTerms"] == "이고진, Premiere Pro, 이고진"
    page.get_by_role("tab", name="시퀀스별 자막").click()
    expect(page.locator("#subtitlePreviewPanel")).to_be_hidden()
    expect(page.locator("#subtitleActionsPanel")).to_be_hidden()
    summary = page.locator("#subtitleHistorySummary")
    items = page.locator("#subtitleHistoryList .subtitle-history-item")
    load_buttons = page.locator('[data-subtitle-history-action="load"]')
    expect(summary).to_contain_text("3개 시퀀스 · 저장된 자막 2개")
    expect(items).to_have_count(3)
    expect(page.locator("#subtitleHistoryList .has-subtitle")).to_have_count(2)
    expect(page.locator("#subtitleHistoryList .is-empty-sequence")).to_have_count(1)
    expect(page.locator("#subtitleHistoryList .is-selected-sequence")).to_have_count(1)
    expect(load_buttons).to_have_count(2)
    expect(load_buttons.first).to_be_visible()
    expect(page.locator('[data-subtitle-history-action="remove"]')).to_have_count(0)


def capture_breakpoints(page: Page) -> None:
    workflow_stepper = page.locator(".subtitle-workflow-stepper")
    workspace = page.locator(".subtitle-current-result")
    history_block = page.locator(".subtitle-history-block")
    action_panel = page.locator(".subtitle-next-actions")
    review_panel = page.locator('[data-subtitle-stage-panel="review"]')
    delivery_panel = page.locator('[data-subtitle-stage-panel="deliver"]')
    viewports = ((375, 820, "mobile"), (768, 820, "tablet"), (1280, 900, "desktop"))
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    for width, height, label in viewports:
        page.set_viewport_size({"width": width, "height": height})
        workflow_stepper.scroll_into_view_if_needed()
        expect(workflow_stepper).to_be_visible()
        assert workflow_stepper.evaluate(
            "(element) => element.scrollWidth - element.clientWidth"
        ) <= 1
        step_overflows = workflow_stepper.locator("button").evaluate_all(
            "(elements) => elements.map((element) => element.scrollWidth - element.clientWidth)"
        )
        assert max(step_overflows, default=0) <= 1, (label, step_overflows)
        workflow_stepper.screenshot(path=ARTIFACT_DIR / f"{label}-workflow-steps.png")
        page.get_by_role("tab", name="시퀀스별 자막").click()
        workspace.scroll_into_view_if_needed()
        expect(history_block).to_be_visible()
        expect(action_panel).to_be_hidden()
        assert workspace.evaluate("(element) => element.scrollWidth - element.clientWidth") <= 1
        workspace.screenshot(path=ARTIFACT_DIR / f"{label}-history.png")
        page.get_by_role("tab", name="생성 자막").click()
        expect(page.locator("#subtitlePreviewPanel")).to_be_visible()
        expect(action_panel).to_be_visible()
        expect(history_block).to_be_hidden()
        assert workspace.evaluate("(element) => element.scrollWidth - element.clientWidth") <= 1
        assert action_panel.evaluate("(element) => element.scrollWidth - element.clientWidth") <= 1
        panel_layout = page.evaluate(
            """() => {
              const workspace = document.querySelector(".subtitle-current-result");
              const preview = document.getElementById("subtitlePreviewPanel");
              const actions = document.getElementById("subtitleActionsPanel");
              const workspaceRect = workspace.getBoundingClientRect();
              const previewRect = preview.getBoundingClientRect();
              const actionRect = actions.getBoundingClientRect();
              return {
                workspaceTop: workspaceRect.top,
                workspaceBottom: workspaceRect.bottom,
                previewTop: previewRect.top,
                previewBottom: previewRect.bottom,
                actionTop: actionRect.top,
                actionBottom: actionRect.bottom,
                actionHeight: actionRect.height
              };
            }"""
        )
        assert panel_layout["actionHeight"] > 0, (label, panel_layout)
        assert panel_layout["actionTop"] >= panel_layout["workspaceTop"] - 1, (
            label,
            panel_layout,
        )
        assert panel_layout["actionBottom"] <= panel_layout["workspaceBottom"] + 1, (
            label,
            panel_layout,
        )
        if width <= 1180:
            assert panel_layout["actionTop"] >= panel_layout["previewBottom"] - 1, (
                label,
                panel_layout,
            )
        else:
            assert abs(panel_layout["actionTop"] - panel_layout["previewTop"]) <= 1, (
                label,
                panel_layout,
            )
        control_overflows = action_panel.locator("button, select").evaluate_all(
            "(elements) => elements.map((element) => ({ id: element.id, text: element.textContent.trim(), overflow: element.scrollWidth - element.clientWidth }))"
        )
        assert max((item["overflow"] for item in control_overflows), default=0) <= 1, (
            label,
            control_overflows,
        )
        control_bounds = page.evaluate(
            "() => { const panel = document.getElementById('subtitleActionsPanel').getBoundingClientRect(); return Array.from(document.querySelectorAll('#subtitleActionsPanel button, #subtitleActionsPanel select, #subtitleActionsPanel input')).filter((element) => element.getClientRects().length).map((element) => { const rect = element.getBoundingClientRect(); return { id: element.id, left: rect.left, right: rect.right, panelLeft: panel.left, panelRight: panel.right }; }); }"
        )
        assert all(item["left"] >= item["panelLeft"] - 1 for item in control_bounds), (
            label,
            control_bounds,
        )
        assert all(item["right"] <= item["panelRight"] + 1 for item in control_bounds), (
            label,
            control_bounds,
        )
        preferred_input_bounds = page.evaluate(
            """() => {
              const panel = document.getElementById("subtitleActionsPanel").getBoundingClientRect();
              const input = document.getElementById("subtitlePreferredTermsInput").getBoundingClientRect();
              return { panelLeft: panel.left, panelRight: panel.right, inputLeft: input.left, inputRight: input.right };
            }"""
        )
        assert preferred_input_bounds["inputLeft"] >= preferred_input_bounds["panelLeft"] - 1, (
            label,
            preferred_input_bounds,
        )
        assert preferred_input_bounds["inputRight"] <= preferred_input_bounds["panelRight"] + 1, (
            label,
            preferred_input_bounds,
        )
        action_panel.screenshot(path=ARTIFACT_DIR / f"{label}-correction-actions.png")
        workspace.screenshot(path=ARTIFACT_DIR / f"{label}-preview-actions.png")
        page.locator('[data-subtitle-workflow-step="deliver"]').click()
        expect(review_panel).to_be_hidden()
        expect(delivery_panel).to_be_visible()
        expect(page.locator("#importSubtitleButton")).to_be_visible()
        expect(page.locator("#exportSubtitleSrtButton")).to_be_visible()
        expect(page.locator("#exportSubtitleBackupButton")).to_be_visible()
        expect(page.locator("#importSubtitleBackupButton")).to_be_visible()
        expect(page.locator("#correctSubtitleButton")).to_be_hidden()
        expect(page.locator("#translateSubtitleButton")).to_be_hidden()
        delivery_panel.scroll_into_view_if_needed()
        assert delivery_panel.evaluate(
            "(element) => element.scrollWidth - element.clientWidth"
        ) <= 1
        delivery_overflows = delivery_panel.locator("button, select").evaluate_all(
            "(elements) => elements.map((element) => element.scrollWidth - element.clientWidth)"
        )
        assert max(delivery_overflows, default=0) <= 1, (label, delivery_overflows)
        delivery_panel.screenshot(path=ARTIFACT_DIR / f"{label}-delivery.png")
        page.locator('[data-subtitle-workflow-step="review"]').click()
        expect(review_panel).to_be_visible()
        expect(delivery_panel).to_be_hidden()


def main() -> None:
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:8765")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 980, "height": 820})
        page.add_init_script(cep_mock_script())
        page.route(
            "**/client/index.js",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body=inject_harness(INDEX_JS),
            ),
        )
        page.goto(f"{base_url}/client/index.html")
        page.wait_for_load_state("networkidle")
        page.wait_for_function(
            "window.__TFAgentSubtitleSequenceHistoryHarness && window.__TFAgentSubtitleSequenceHistoryHarness.state"
        )
        seed_sequence_history(page)
        verify_sequence_history(page)
        first_load = page.locator('[data-subtitle-history-action="load"]').first
        first_load.hover()
        first_load.focus()
        capture_breakpoints(page)
        browser.close()


if __name__ == "__main__":
    main()
