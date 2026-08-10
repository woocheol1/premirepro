import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"
LONG_SEQUENCE_NAME = "제품 데모 B · 2026 여름 캠페인 전체 편집본과 최종 납품 시퀀스"


def inject_harness(index_js: Path) -> str:
    source = index_js.read_text(encoding="utf-8")
    hook = """
  ensureSubtitleEngineReadyForGeneration = async function () {
    window.__sequenceWorkflowHarness.subtitleGenerationStarts += 1;
    throw new Error("__HARNESS_STOP_AFTER_GENERATION_START__");
  };
  window.__sequenceWorkflowHarness = {
    state: state,
    subtitleGenerationStarts: 0,
    subtitleProcessKills: 0,
    cancellableSubtitleProcess: null,
    configureCancellableSubtitleGeneration: function () {
      ensureFreshSubtitleTargetsForAction = async function () {
        return {
          target: state.subtitleTargets[0],
          context: {
            projectPath: "C:\\\\Fixture\\\\project.prproj",
            activeSequenceID: state.subtitleSelectedSequenceID,
            activeSequenceKey: state.subtitleSelectedSequenceKey,
            activeSequenceName: state.subtitleSelectedSequenceName
          }
        };
      };
      ensureSubtitleEngineReadyForGeneration = async function () {
        state.subtitleEngine = {
          whisperxRunner: { kind: "managed" },
          acceleration: { label: "CUDA / float16" }
        };
      };
      requireAudioAnalyzer = function () {};
      resolveSubtitleTarget = async function (target) { return target; };
      ensureSubtitleTargetMatchesActiveSequence = async function () {
        return {
          projectPath: "C:\\\\Fixture\\\\project.prproj",
          activeSequenceID: state.subtitleSelectedSequenceID,
          activeSequenceKey: state.subtitleSelectedSequenceKey,
          activeSequenceName: state.subtitleSelectedSequenceName
        };
      };
      uniqueSubtitleHistoryRunDir = function () {
        return "C:\\\\Fixture\\\\subtitle-run";
      };
      extractSubtitleRangeAudio = async function () {
        return "C:\\\\Fixture\\\\subtitle-run\\\\source.wav";
      };
      runWhisperx = function () {
        return new Promise(function (_, reject) {
          var child = {
            pid: 0,
            kill: function () {
              window.__sequenceWorkflowHarness.subtitleProcessKills += 1;
              reject(subtitleGenerationCancelError());
              return true;
            }
          };
          window.__sequenceWorkflowHarness.cancellableSubtitleProcess = child;
          state.subtitleProcess = child;
        });
      };
    },
    setToolDetail: setToolDetail,
    setSubtitleStagePanel: setSubtitleStagePanel,
    renderSubtitleSources: renderSubtitleSources,
    renderSubtitleRefreshGate: renderSubtitleRefreshGate,
    handleSubtitleHostFocus: handleSubtitleHostFocus,
    renderSubtitlePreviewForSelectedVariant: renderSubtitlePreviewForSelectedVariant,
    refreshSubtitleActionAvailability: refreshSubtitleActionAvailability,
    setSubtitleEngineStatus: setSubtitleEngineStatus,
    renderSilenceRefreshGate: renderSilenceRefreshGate,
    renderSilenceAnalysisRanges: renderSilenceAnalysisRanges,
    syncSilenceTargetsOnTabOpen: syncSilenceTargetsOnTabOpen
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise RuntimeError("Unable to inject sequence workflow harness.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def cep_mock_script() -> str:
    return r"""
(() => {
  const sequences = {
    a: {
      sequenceID: "sequence-a",
      sequenceKey: "id:sequence-a",
      sequenceName: "인터뷰 A",
      name: "인터뷰 A",
      sequenceTimebase: "254016000000",
      sequenceZeroPoint: 0,
      sequenceEnd: 36,
      active: true
    },
    b: {
      sequenceID: "sequence-b",
      sequenceKey: "id:sequence-b",
      sequenceName: "제품 데모 B · 2026 여름 캠페인 전체 편집본과 최종 납품 시퀀스",
      name: "제품 데모 B · 2026 여름 캠페인 전체 편집본과 최종 납품 시퀀스",
      sequenceTimebase: "254016000000",
      sequenceZeroPoint: 0,
      sequenceEnd: 42,
      active: false
    }
  };
  let activeKey = sequences.a.sequenceKey;
  function activeSequence() {
    const source = activeKey === sequences.b.sequenceKey ? sequences.b : sequences.a;
    return { ...source, active: true };
  }
  function targetFor(sequence) {
    return {
      id: `target-${sequence.sequenceID}`,
      mode: "sequence",
      title: "전체 시퀀스",
      selected: true,
      timelineStart: 0,
      timelineEnd: sequence.sequenceEnd,
      duration: sequence.sequenceEnd,
      segmentCount: 1,
      sequenceKey: sequence.sequenceKey,
      sequenceID: sequence.sequenceID,
      sequenceName: sequence.sequenceName,
      sequenceTimebase: sequence.sequenceTimebase,
      sequenceZeroPoint: sequence.sequenceZeroPoint,
      sequenceEnd: sequence.sequenceEnd
    };
  }
  function selectedTargetFor(sequence, count) {
    const selectedClips = [
      {
        id: "selected-video-1",
        clipName: "인터뷰 클립 1",
        fileName: "인터뷰 클립 1",
        timelineStart: 6,
        timelineEnd: 15,
        duration: 9
      },
      {
        id: "selected-video-2",
        clipName: "인터뷰 클립 2",
        fileName: "인터뷰 클립 2",
        timelineStart: 18,
        timelineEnd: 28,
        duration: 10
      }
    ].slice(0, count);
    const timelineEnd = count > 1 ? 28 : 15;
    return {
      id: `selected-${sequence.sequenceID}-s6000-e${timelineEnd * 1000}`,
      mode: "selected",
      title: `현재 선택 클립 ${count}개`,
      selected: true,
      selectedItemCount: count,
      selectedClipName: "인터뷰 클립 1",
      selectedClipNames: selectedClips.map(clip => clip.clipName),
      selectedClips,
      timelineStart: 6,
      timelineEnd,
      duration: timelineEnd - 6,
      segmentCount: count,
      sequenceKey: sequence.sequenceKey,
      sequenceID: sequence.sequenceID,
      sequenceName: sequence.sequenceName,
      sequenceTimebase: sequence.sequenceTimebase,
      sequenceZeroPoint: sequence.sequenceZeroPoint,
      sequenceEnd: sequence.sequenceEnd
    };
  }
  function ok(data) {
    return JSON.stringify({ ok: true, data });
  }
  function commandName(script) {
    const match = String(script || "").match(/PremiereAgent\.([A-Za-z0-9_]+)\(/);
    return match ? match[1] : "";
  }
  function payload(script) {
    const match = String(script || "").match(/PremiereAgent\.[A-Za-z0-9_]+\((.*)\)$/);
    if (!match) return {};
    try {
      return JSON.parse(JSON.parse(match[1]));
    } catch (_) {
      return {};
    }
  }
  window.__sequenceHost = {
    calls: [],
    sequenceListDelay: 0,
    silenceListDelay: 0,
    selectedClipCount: 0,
    activeKey(value) {
      if (value) activeKey = value;
      return activeKey;
    },
    sequences
  };
  window.__adobe_cep__ = {
    getSystemPath: () => "",
    evalScript: (script, callback) => {
      const name = commandName(script);
      const data = payload(script);
      window.__sequenceHost.calls.push({ name, data, at: performance.now() });
      const respond = value => {
        const delay = name === "listProjectSequences"
          ? window.__sequenceHost.sequenceListDelay
          : name === "listSilenceTargets"
            ? window.__sequenceHost.silenceListDelay
            : 0;
        if (delay > 0) {
          setTimeout(() => callback(value), delay);
        } else {
          callback(value);
        }
      };
      if (name === "ping") {
        respond(ok({ premiereHost: true }));
        return;
      }
      if (name === "getContext") {
        respond(ok({
          projectPath: "C:\\Fixture\\sequence-workflow.prproj",
          projectName: "sequence-workflow.prproj",
          activeSequence: activeSequence()
        }));
        return;
      }
      if (name === "inspectTimelineSelection") {
        const active = activeSequence();
        respond(ok({
          sequenceKey: active.sequenceKey,
          selectionKey: `${active.sequenceKey}|selection-${window.__sequenceHost.selectedClipCount}`
        }));
        return;
      }
      if (name === "listProjectSequences") {
        const active = activeSequence();
        respond(ok({
          sequences: [
            { ...sequences.a, active: active.sequenceKey === sequences.a.sequenceKey },
            { ...sequences.b, active: active.sequenceKey === sequences.b.sequenceKey }
          ],
          activeSequence: active
        }));
        return;
      }
      if (name === "openProjectSequence") {
        activeKey = data.sequenceKey || (
          data.sequenceID === sequences.b.sequenceID
            ? sequences.b.sequenceKey
            : sequences.a.sequenceKey
        );
        const active = activeSequence();
        respond(ok({ ...active, activeSequence: active, opened: true }));
        return;
      }
      if (name === "listSubtitleRanges") {
        const active = activeSequence();
        const target = targetFor(active);
        const count = Number(window.__sequenceHost.selectedClipCount || 0);
        const targets = count > 0
          ? [selectedTargetFor(active, count), { ...target, selected: false }]
          : [target];
        respond(ok({
          targets,
          defaultTargetIds: [targets[0].id],
          ...active
        }));
        return;
      }
      if (name === "listSilenceTargets") {
        const active = activeSequence();
        const count = Number(window.__sequenceHost.selectedClipCount || 0);
        const target = {
          id: `audio-${active.sequenceID}`,
          audioTrackIndex: 0,
          clipName: `${active.sequenceName} A1`,
          fileName: `${active.sequenceID}.wav`,
          mediaPath: `C:\\Fixture\\${active.sequenceID}.wav`,
          selected: true,
          timelineStart: 0,
          timelineEnd: active.sequenceEnd,
          sequenceKey: active.sequenceKey,
          sequenceID: active.sequenceID,
          sequenceName: active.sequenceName
        };
        respond(ok({
          targets: [target],
          defaultTargetIds: [target.id],
          analysisRanges: count > 0 ? [selectedTargetFor(active, count)] : [],
          sequenceKey: active.sequenceKey,
          sequenceID: active.sequenceID,
          sequenceName: active.sequenceName
        }));
        return;
      }
      if (name === "setSilenceSelectionInOut") {
        respond(ok({ sequenceKey: activeSequence().sequenceKey }));
        return;
      }
      if (name === "setSubtitleSelectionInOut") {
        const count = Number(window.__sequenceHost.selectedClipCount || 0);
        respond(ok({
          sequenceKey: activeSequence().sequenceKey,
          inPoint: 6,
          outPoint: count > 1 ? 28 : 15
        }));
        return;
      }
      respond(ok({}));
    }
  };
})();
"""


def seed_subtitle_ready(page) -> None:
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          const sequence = { ...window.__sequenceHost.sequences.b, active: true };
          const target = {
            id: "target-sequence-b",
            mode: "sequence",
            title: "전체 시퀀스",
            selected: true,
            timelineStart: 0,
            timelineEnd: 42,
            duration: 42,
            segmentCount: 1,
            sequenceKey: sequence.sequenceKey,
            sequenceID: sequence.sequenceID,
            sequenceName: sequence.sequenceName,
            sequenceTimebase: sequence.sequenceTimebase,
            sequenceZeroPoint: sequence.sequenceZeroPoint,
            sequenceEnd: sequence.sequenceEnd
          };
          window.__sequenceHost.activeKey(sequence.sequenceKey);
          h.state.hostPremiere = true;
          h.state.subtitleBusy = false;
          h.state.subtitleEngineBusy = false;
          h.state.subtitleSourceBusy = false;
          h.state.subtitleSequenceListBusy = false;
          h.state.subtitleSequenceSyncBusy = false;
          h.state.subtitleProjectSequences = [
            { ...window.__sequenceHost.sequences.a, active: false },
            sequence
          ];
          h.state.subtitleCurrentSequenceKey = sequence.sequenceKey;
          h.state.subtitleCurrentSequenceName = sequence.sequenceName;
          h.state.subtitleSelectedSequenceKey = sequence.sequenceKey;
          h.state.subtitleSelectedSequenceID = sequence.sequenceID;
          h.state.subtitleSelectedSequenceName = sequence.sequenceName;
          h.state.subtitleValidatedSequenceKey = sequence.sequenceKey;
          h.state.subtitleValidatedSequenceID = sequence.sequenceID;
          h.state.subtitleValidatedSequenceName = sequence.sequenceName;
          h.state.subtitleTargetSequenceKey = sequence.sequenceKey;
          h.state.subtitleTargets = [target];
          h.state.subtitleDefaultTargetIds = [target.id];
          h.setToolDetail("subtitle");
          h.setSubtitleStagePanel("create");
          h.renderSubtitleSources([target], [target.id]);
          h.renderSubtitleRefreshGate();
          h.refreshSubtitleActionAvailability();
        }"""
    )


def verify_subtitle_first_click_after_focus(page) -> None:
    seed_subtitle_ready(page)
    expect(page.locator("#generateSubtitleButton")).to_be_enabled()
    page.evaluate(
        """() => {
          window.__sequenceHost.sequenceListDelay = 120;
          window.dispatchEvent(new Event("focus"));
          document.getElementById("generateSubtitleButton").click();
        }"""
    )
    page.wait_for_timeout(40)
    starts = page.evaluate(
        "window.__sequenceWorkflowHarness.subtitleGenerationStarts"
    )
    assert starts == 1, (
        "The first subtitle generation click was swallowed by focus-time "
        f"sequence synchronization (starts={starts})."
    )


def verify_sequence_list_refresh_adopts_active_sequence(page, artifact_dir: Path) -> None:
    sequence_a_key = "id:sequence-a"
    sequence_b_key = "id:sequence-b"
    seed_subtitle_ready(page)
    subtitle_select = page.locator("#subtitleSequenceSelect")
    subtitle_select.select_option(sequence_a_key)
    expect(subtitle_select).to_have_value(sequence_a_key)
    page.locator("#refreshSubtitleSequencesButton").click()
    expect(subtitle_select).to_have_value(sequence_b_key)

    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          const a = { ...window.__sequenceHost.sequences.a, active: false };
          const b = { ...window.__sequenceHost.sequences.b, active: true };
          h.state.hostPremiere = true;
          h.state.silenceSequenceListBusy = false;
          h.state.silenceProjectSequences = [a, b];
          h.state.silenceSelectedSequenceKey = a.sequenceKey;
          h.state.silenceSelectedSequenceID = a.sequenceID;
          h.state.silenceSelectedSequenceName = a.sequenceName;
          h.state.silenceCurrentSequenceKey = b.sequenceKey;
          h.state.silenceCurrentSequenceID = b.sequenceID;
          h.state.silenceCurrentSequenceName = b.sequenceName;
          h.state.silenceValidatedSequenceKey = a.sequenceKey;
          h.state.silenceTargetSequenceKey = a.sequenceKey;
          h.state.silenceTargets = [];
          h.setToolDetail("silence");
          h.renderSilenceRefreshGate();
        }"""
    )
    silence_select = page.locator("#silenceSequenceSelect")
    expect(silence_select).to_have_value(sequence_a_key)
    page.locator("#refreshSilenceSequencesButton").click()
    expect(silence_select).to_have_value(sequence_b_key)

    artifact_dir.mkdir(parents=True, exist_ok=True)
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator("#silenceSequenceController").screenshot(
            path=artifact_dir / f"silence-active-sequence-refresh-{width}.png"
        )
        page.evaluate(
            """() => {
              const h = window.__sequenceWorkflowHarness;
              h.setToolDetail("subtitle");
              h.renderSubtitleRefreshGate();
            }"""
        )
        page.locator("#subtitleRefreshGate").screenshot(
            path=artifact_dir / f"subtitle-active-sequence-refresh-{width}.png"
        )
        page.evaluate(
            """() => {
              const h = window.__sequenceWorkflowHarness;
              h.setToolDetail("silence");
              h.renderSilenceRefreshGate();
            }"""
        )


def verify_workflows_wait_for_sequence_apply(page, artifact_dir: Path) -> None:
    artifact_dir.mkdir(parents=True, exist_ok=True)
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          const sequence = { ...window.__sequenceHost.sequences.a, active: true };
          window.__sequenceHost.activeKey(sequence.sequenceKey);
          h.state.hostPremiere = true;
          h.state.silenceBusy = false;
          h.state.silenceSequenceListBusy = false;
          h.state.silenceProjectSequences = [
            sequence,
            { ...window.__sequenceHost.sequences.b, active: false }
          ];
          h.state.silenceCurrentSequenceKey = sequence.sequenceKey;
          h.state.silenceCurrentSequenceName = sequence.sequenceName;
          h.state.silenceSelectedSequenceKey = sequence.sequenceKey;
          h.state.silenceSelectedSequenceID = sequence.sequenceID;
          h.state.silenceSelectedSequenceName = sequence.sequenceName;
          h.state.silenceValidatedSequenceKey = "";
          h.state.silenceValidatedSequenceID = "";
          h.state.silenceTargetSequenceKey = "";
          h.state.silenceTargets = [];
          h.state.silenceDefaultTargetIds = [];
          h.setToolDetail("silence");
          h.renderSilenceRefreshGate();
        }"""
    )
    expect(page.locator("#silenceSequenceController")).to_be_visible()
    expect(page.locator(".silence-step-flow")).to_be_hidden()
    expect(page.locator("#silenceReviewLayout")).to_be_hidden()
    expect(page.locator("#silenceActions")).to_be_hidden()
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator("#silenceDetail").screenshot(
            path=artifact_dir / f"silence-before-sequence-apply-{width}.png"
        )

    page.locator("#applySilenceSequenceButton").click()
    page.wait_for_function(
        "!document.getElementById('silenceDetail').classList.contains('sequence-workflow-pending')"
    )
    expect(page.locator(".silence-step-flow")).to_be_visible()
    expect(page.locator("#silenceReviewLayout")).to_be_visible()
    expect(page.locator("#silenceActions")).to_be_visible()
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator("#silenceDetail").screenshot(
            path=artifact_dir / f"silence-after-sequence-apply-{width}.png"
        )

    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          const sequence = { ...window.__sequenceHost.sequences.a, active: true };
          h.state.subtitleBusy = false;
          h.state.subtitleSourceBusy = false;
          h.state.subtitleSequenceListBusy = false;
          h.state.subtitleSequenceSyncBusy = false;
          h.state.subtitleProjectSequences = [
            sequence,
            { ...window.__sequenceHost.sequences.b, active: false }
          ];
          h.state.subtitleCurrentSequenceKey = sequence.sequenceKey;
          h.state.subtitleCurrentSequenceName = sequence.sequenceName;
          h.state.subtitleSelectedSequenceKey = sequence.sequenceKey;
          h.state.subtitleSelectedSequenceID = sequence.sequenceID;
          h.state.subtitleSelectedSequenceName = sequence.sequenceName;
          h.state.subtitleValidatedSequenceKey = "";
          h.state.subtitleValidatedSequenceID = "";
          h.state.subtitleValidatedSequenceName = "";
          h.state.subtitleTargetSequenceKey = "";
          h.state.subtitleTargets = [];
          h.state.subtitleDefaultTargetIds = [];
          h.setToolDetail("subtitle");
          h.setSubtitleStagePanel("create");
          h.renderSubtitleSources([], []);
          h.renderSubtitleRefreshGate();
        }"""
    )
    expect(page.locator("#subtitleRefreshGate")).to_be_visible()
    expect(page.locator("#subtitleDetail .subtitle-workflow-stepper")).to_be_hidden()
    expect(page.locator('[data-subtitle-stage-panel="create"]')).to_be_hidden()
    expect(page.locator("#subtitleCommandDock")).to_be_hidden()
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator("#subtitleDetail").screenshot(
            path=artifact_dir / f"subtitle-before-sequence-apply-{width}.png"
        )

    page.locator("#refreshSubtitleGateButton").click()
    page.wait_for_function(
        "!document.getElementById('subtitleDetail').classList.contains('sequence-workflow-pending')"
    )
    expect(page.locator("#subtitleDetail .subtitle-workflow-stepper")).to_be_visible()
    expect(page.locator('[data-subtitle-stage-panel="create"]')).to_be_visible()
    expect(page.locator("#subtitleCommandDock")).to_be_visible()
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator("#subtitleDetail").screenshot(
            path=artifact_dir / f"subtitle-after-sequence-apply-{width}.png"
        )


def verify_current_selected_clip_range(page, artifact_dir: Path) -> None:
    seed_subtitle_ready(page)
    expect(page.locator("#subtitleEngineStatus")).to_have_count(0)
    expect(page.locator("#subtitleGpuNotice")).to_have_count(0)
    expect(page.locator("#selectSubtitleCurrentClipButton")).to_have_count(0)
    expect(page.locator("#selectSubtitleFullRangeButton")).to_have_count(0)
    button = page.locator('#subtitleSourceList input[data-subtitle-target-mode="selected"]')
    expect(button).to_be_visible()
    expect(button).to_be_enabled()
    page.evaluate("window.__sequenceHost.selectedClipCount = 0")
    button.click()
    expect(page.locator("#subtitleStatus")).to_contain_text(
        "자막을 만들 클립을 하나 이상 선택"
    )
    page.evaluate("window.__sequenceHost.selectedClipCount = 2")
    pending_row_count = page.locator(
        "#subtitleSourceList .silence-analysis-range-row"
    ).count()
    page.evaluate(
        """() => {
          const originalEvalScript = window.__adobe_cep__.evalScript;
          window.__subtitleHostReleaseTargets = null;
          window.__adobe_cep__.evalScript = function (script, callback) {
            if (script.indexOf("listSubtitleRanges") >= 0) {
              window.__subtitleHostReleaseTargets = function () {
                window.__subtitleHostReleaseTargets = null;
                window.__adobe_cep__.evalScript = originalEvalScript;
                originalEvalScript(script, callback);
              };
              return;
            }
            originalEvalScript(script, callback);
          };
        }"""
    )
    button.click()
    page.wait_for_function(
        "window.__sequenceWorkflowHarness.state.subtitleSourceBusy && "
        "typeof window.__subtitleHostReleaseTargets === 'function'"
    )
    expect(page.locator("#subtitleCurrentClipRefreshStatus")).to_be_visible()
    expect(page.locator("#subtitleCurrentClipRefreshStatus")).to_contain_text(
        "현재 선택 클립 가져오는 중"
    )
    expect(page.locator(".subtitle-source-panel")).to_have_attribute(
        "aria-busy", "true"
    )
    expect(
        page.locator("#subtitleSourceList .silence-analysis-range-row")
    ).to_have_count(pending_row_count)
    page.evaluate("window.__subtitleHostReleaseTargets()")
    page.wait_for_function(
        "!window.__sequenceWorkflowHarness.state.subtitleSourceBusy"
    )
    expect(page.locator("#subtitleCurrentClipRefreshStatus")).to_be_hidden()
    expect(page.locator(".subtitle-source-panel")).to_have_attribute(
        "aria-busy", "false"
    )
    expect(page.locator("#subtitleSourceSummary")).to_contain_text(
        "현재 선택 클립 2개"
    )
    expect(page.locator(".subtitle-source-panel .current-selection-snapshot-guide")).to_be_visible()
    expect(page.locator(".subtitle-source-panel .current-selection-snapshot-guide")).to_contain_text(
        "이 행을 다시 눌러야 갱신됩니다"
    )
    selected_row = page.locator(
        '#subtitleSourceList input[data-subtitle-target-id]:checked'
    ).locator("xpath=ancestor::label")
    expect(selected_row.locator("strong")).to_have_text("현재 선택 클립 2개")
    expect(selected_row.locator(".silence-row-main span")).to_contain_text(
        "0:06.0 - 0:28.0"
    )
    expect(selected_row.locator(".silence-row-main span")).to_contain_text(
        "선택 클립 2개"
    )
    expect(selected_row.locator(".silence-chip")).to_have_text("고정됨")
    assert "is-snapshot" in (selected_row.get_attribute("class") or "")
    subtitle_actions = page.locator(".subtitle-source-panel .subtitle-source-actions button")
    expect(subtitle_actions).to_have_count(0)
    expect(
        page.locator("#subtitleSourceList .silence-row strong").first
    ).to_have_text("현재 선택 클립 2개")
    selected_clip_panel = page.locator("#subtitleSelectedClipPanel")
    selected_clip_rows = page.locator(
        "#subtitleSelectedClipList .subtitle-selected-clip-row"
    )
    expect(selected_clip_panel).to_be_visible()
    expect(selected_clip_rows).to_have_count(2)
    assert selected_clip_rows.locator("strong").all_text_contents() == [
        "인터뷰 클립 1",
        "인터뷰 클립 2",
    ]
    assert selected_clip_rows.locator(".silence-row-main span").all_text_contents() == [
        "0:06.0 - 0:15.0 · 9초",
        "0:18.0 - 0:28.0 · 10초",
    ]
    artifact_dir.mkdir(parents=True, exist_ok=True)
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        sequence_controller = page.locator("#subtitleRefreshGate")
        sequence_controller.scroll_into_view_if_needed()
        sequence_buttons = sequence_controller.locator(
            ".subtitle-refresh-gate-actions button"
        )
        expect(sequence_buttons).to_have_count(2)
        assert [text.strip() for text in sequence_buttons.all_text_contents()] == [
            "시퀀스 목록 갱신",
            "이 시퀀스로 작업",
        ]
        expect(page.locator("#syncSubtitleToActiveButton")).to_have_count(0)
        sequence_layout = page.evaluate(
            "() => {"
            "const gate = document.getElementById('subtitleRefreshGate');"
            "const actions = gate.querySelector('.subtitle-refresh-gate-actions');"
            "const buttons = Array.from(actions.querySelectorAll('button'));"
            "return {"
            "gateOverflow: gate.scrollWidth - gate.clientWidth,"
            "actionOverflow: actions.scrollWidth - actions.clientWidth,"
            "buttonOverflows: buttons.map(button => "
            "button.scrollWidth - button.clientWidth)"
            "};"
            "}"
        )
        assert sequence_layout["gateOverflow"] <= 1, sequence_layout
        assert sequence_layout["actionOverflow"] <= 1, sequence_layout
        assert max(sequence_layout["buttonOverflows"], default=0) <= 1, sequence_layout
        sequence_controller.screenshot(
            path=artifact_dir / f"subtitle-sequence-controller-{width}.png"
        )
        page.locator(".subtitle-source-panel").scroll_into_view_if_needed()
        page.wait_for_timeout(50)
        layout = page.evaluate(
            "() => {"
            "const panel = document.querySelector('.subtitle-source-panel');"
            "return {"
            f"width: {width},"
            "panelOverflow: panel.scrollWidth - panel.clientWidth,"
            "offenders: Array.from(panel.querySelectorAll('*'))"
            ".filter(element => element.scrollWidth - element.clientWidth > 1)"
            ".map(element => ({"
            "tag: element.tagName, id: element.id, className: element.className,"
            "overflow: element.scrollWidth - element.clientWidth"
            "}))"
            "};"
            "}"
        )
        page.locator(".subtitle-source-panel").screenshot(
            path=artifact_dir / f"subtitle-current-clip-{width}.png"
        )
        assert layout["panelOverflow"] <= 1, layout

    subtitle_inout_calls = page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "setSubtitleSelectionInOut").length'
    )
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          window.__sequenceHost.selectedClipCount = 1;
          h.setToolDetail("library");
          h.setToolDetail("subtitle");
          h.handleSubtitleHostFocus();
        }"""
    )
    page.wait_for_timeout(700)
    expect(page.locator("#subtitleSourceSummary")).to_contain_text(
        "현재 선택 클립 2개 · 고정됨"
    )
    assert page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "setSubtitleSelectionInOut").length'
    ) == subtitle_inout_calls
    page.wait_for_function(
        "!window.__sequenceWorkflowHarness.state.subtitleSourceBusy && "
        "!window.__sequenceWorkflowHarness.state.subtitleSequenceListBusy && "
        "!window.__sequenceWorkflowHarness.state.subtitleSequenceSyncBusy"
    )
    expect(button).to_be_enabled()
    button.click()
    page.wait_for_function(
        "window.__sequenceHost.calls.filter(call => "
        f"call.name === 'setSubtitleSelectionInOut').length === {subtitle_inout_calls + 1}"
    )
    expect(page.locator("#subtitleSourceSummary")).to_contain_text(
        "현재 선택 클립 1개 · 고정됨"
    )
    assert page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "setSubtitleSelectionInOut").length'
    ) == subtitle_inout_calls + 1

    page.set_viewport_size({"width": 768, "height": 820})
    page.locator("#refreshSubtitleStatusButton").click()
    expect(page.locator("#subtitleStatusModal")).to_be_visible()
    page.wait_for_timeout(200)
    page.evaluate(
        "window.__sequenceWorkflowHarness.setSubtitleEngineStatus("
        '"WhisperX 준비 완료: 짧은 구간은 모델을 다시 불러오지 않습니다.")'
    )
    expect(page.locator("#subtitleStatusWhisperx")).to_have_text(
        "WhisperX 준비 완료: 짧은 구간은 모델을 다시 불러오지 않습니다."
    )
    expect(page.locator(".subtitle-status-range-card")).to_contain_text(
        "타임라인에서 선택 클립, 중첩 시퀀스, 다른 시퀀스로 바꾼 뒤 최신 구간을 다시 읽습니다."
    )
    expect(page.locator(".subtitle-status-range-card")).to_contain_text(
        "선택 클립 범위는 선택된 모든 클립을 포함하는 인/아웃을 사용합니다."
    )
    page.locator(".subtitle-status-modal").screenshot(
        path=artifact_dir / "subtitle-whisperx-status-modal-768.png"
    )
    page.locator("#closeSubtitleStatusModalButton").click()
    expect(page.locator("#subtitleStatusModal")).to_be_hidden()


def verify_subtitle_generation_cancel(page, artifact_dir: Path) -> None:
    seed_subtitle_ready(page)
    artifact_dir.mkdir(parents=True, exist_ok=True)
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          h.state.subtitleResult = {
            srtPath: "C:\\\\Fixture\\\\existing.srt",
            processedEntries: [
              { index: 1, start: 0, end: 2, text: "기존 자막 결과" }
            ],
            processedSrt: "1\\n00:00:00,000 --> 00:00:02,000\\n기존 자막 결과\\n"
          };
          h.subtitleProcessKills = 0;
          h.cancellableSubtitleProcess = null;
          h.configureCancellableSubtitleGeneration();
          h.refreshSubtitleActionAvailability();
          document.getElementById("generateSubtitleButton").click();
        }"""
    )
    page.wait_for_function(
        "window.__sequenceWorkflowHarness.cancellableSubtitleProcess"
    )
    expect(page.locator("#generateSubtitleButton")).to_be_hidden()
    expect(page.locator("#cancelSubtitleGenerationButton")).to_be_visible()
    expect(page.locator("#cancelSubtitleGenerationButton")).to_be_enabled()
    expect(page.locator("#cancelSubtitleGenerationButton")).to_have_text(
        "자막 생성 중지"
    )
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 720})
        page.locator("#subtitleGenerateActions").scroll_into_view_if_needed()
        page.wait_for_timeout(40)
        running_layout = page.evaluate(
            """() => {
              const actions = document.getElementById("subtitleGenerateActions");
              const cancel = document.getElementById("cancelSubtitleGenerationButton");
              const progress = document.getElementById("subtitleProgress");
              return {
                actionOverflow: actions.scrollWidth - actions.clientWidth,
                cancelOverflow: cancel.scrollWidth - cancel.clientWidth,
                progressOverflow: progress.scrollWidth - progress.clientWidth
              };
            }"""
        )
        assert running_layout["actionOverflow"] <= 1, running_layout
        assert running_layout["cancelOverflow"] <= 1, running_layout
        assert running_layout["progressOverflow"] <= 1, running_layout
        page.screenshot(
            path=artifact_dir / f"subtitle-cancel-running-{width}.png",
            full_page=False,
        )
    page.set_viewport_size({"width": 768, "height": 720})
    page.locator("#cancelSubtitleGenerationButton").hover()
    page.locator("#cancelSubtitleGenerationButton").focus()
    expect(page.locator("#cancelSubtitleGenerationButton")).to_be_focused()
    page.locator("#cancelSubtitleGenerationButton").click()
    page.wait_for_function(
        "!window.__sequenceWorkflowHarness.state.subtitleBusy"
    )
    result = page.evaluate(
        """() => ({
          processKills: window.__sequenceWorkflowHarness.subtitleProcessKills,
          cancelToken: window.__sequenceWorkflowHarness.state.subtitleGenerationCancelToken,
          resultPath: window.__sequenceWorkflowHarness.state.subtitleResult.srtPath,
          status: document.getElementById("subtitleStatus").textContent,
          stage: document.getElementById("subtitleProgressStage").textContent,
          progressCancelled: document.getElementById("subtitleProgress")
            .classList.contains("subtitle-progress-cancelled")
        })"""
    )
    assert result["processKills"] == 1, result
    assert result["cancelToken"] is None, result
    assert result["resultPath"] == "C:\\Fixture\\existing.srt", result
    assert result["status"] == (
        "자막 생성을 중지했습니다. 이전 자막 결과는 그대로 유지됩니다."
    ), result
    assert result["stage"] == "자막 생성 중지됨", result
    assert result["progressCancelled"] is True, result
    expect(page.locator("#cancelSubtitleGenerationButton")).to_be_hidden()
    expect(page.locator("#generateSubtitleButton")).to_be_visible()
    expect(page.locator("#generateSubtitleButton")).to_be_enabled()
    page.screenshot(
        path=artifact_dir / "subtitle-cancel-complete-768.png",
        full_page=False,
    )


def seed_silence_ready(page) -> None:
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          const sequence = { ...window.__sequenceHost.sequences.a, active: true };
          const target = {
            id: "audio-sequence-a",
            audioTrackIndex: 0,
            clipName: "인터뷰 A A1",
            fileName: "sequence-a.wav",
            mediaPath: "C:\\\\Fixture\\\\sequence-a.wav",
            selected: true,
            timelineStart: 0,
            timelineEnd: 36,
            sequenceKey: sequence.sequenceKey,
            sequenceID: sequence.sequenceID,
            sequenceName: sequence.sequenceName
          };
          window.__sequenceHost.activeKey(sequence.sequenceKey);
          window.__sequenceHost.calls.length = 0;
          h.state.hostPremiere = true;
          h.state.silenceBusy = false;
          h.state.silenceSequenceListBusy = false;
          h.state.silenceProjectSequences = [
            sequence,
            { ...window.__sequenceHost.sequences.b, active: false }
          ];
          h.state.silenceCurrentSequenceKey = sequence.sequenceKey;
          h.state.silenceCurrentSequenceName = sequence.sequenceName;
          h.state.silenceSelectedSequenceKey = sequence.sequenceKey;
          h.state.silenceSelectedSequenceID = sequence.sequenceID;
          h.state.silenceSelectedSequenceName = sequence.sequenceName;
          h.state.silenceValidatedSequenceKey = sequence.sequenceKey;
          h.state.silenceValidatedSequenceID = sequence.sequenceID;
          h.state.silenceTargetSequenceKey = sequence.sequenceKey;
          h.state.silenceTargets = [target];
          h.state.silenceDefaultTargetIds = [target.id];
          h.state.silenceTargetRevision = "seed";
          h.setToolDetail("silence");
          h.renderSilenceRefreshGate();
        }"""
    )


def verify_silence_refresh_after_tab_sync(page) -> None:
    seed_silence_ready(page)
    page.evaluate(
        """() => {
          window.__sequenceHost.silenceListDelay = 120;
          window.__sequenceWorkflowHarness.syncSilenceTargetsOnTabOpen();
        }"""
    )
    page.wait_for_timeout(80)
    expect(page.locator("#silenceRefreshGate")).to_have_count(0)
    page.locator("#applySilenceSequenceButton").click()
    page.wait_for_timeout(300)
    refresh_count = page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "listSilenceTargets").length'
    )
    assert refresh_count >= 2, (
        "The timeline range refresh click was swallowed by tab-open target "
        "synchronization."
    )
    page.set_viewport_size({"width": 880, "height": 720})
    silence_dock_position = page.evaluate(
        "getComputedStyle(document.querySelector('.silence-command-dock')).position"
    )
    assert silence_dock_position == "static", silence_dock_position


def verify_fixed_current_clip_snapshot(page, artifact_dir: Path) -> None:
    verify_current_selected_clip_range(page, artifact_dir)
    seed_silence_ready(page)
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          window.__sequenceHost.selectedClipCount = 1;
          h.state.silenceAnalysisRangeMode = "selected";
          h.state.silenceAnalysisRanges = [];
          h.renderSilenceAnalysisRanges();
        }"""
    )
    silence_row = page.locator(
        '#silenceAnalysisRangeList input[value="selected"]'
    )
    expect(silence_row).to_be_enabled()
    fixed_row = silence_row.locator("xpath=ancestor::label")
    expect(fixed_row).to_be_visible()
    fixed_row.click()
    page.wait_for_function(
        "window.__sequenceHost.calls.some(call => "
        "call.name === 'setSilenceSelectionInOut')"
    )
    expect(page.locator("#silenceAnalysisRangeSummary")).to_contain_text(
        "현재 선택 클립 1개 · 고정됨"
    )
    expect(fixed_row.locator(".silence-chip")).to_have_text("고정됨")
    expect(page.locator("#silenceAnalysisRangePanel .current-selection-snapshot-guide")).to_be_visible()
    assert "is-snapshot" in (fixed_row.get_attribute("class") or "")
    silence_inout_calls = page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "setSilenceSelectionInOut").length'
    )
    silence_list_calls = page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "listSilenceTargets").length'
    )
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          window.__sequenceHost.selectedClipCount = 2;
          h.setToolDetail("library");
          h.setToolDetail("silence");
          h.syncSilenceTargetsOnTabOpen();
        }"""
    )
    page.wait_for_timeout(700)
    expect(page.locator("#silenceAnalysisRangeSummary")).to_contain_text(
        "현재 선택 클립 1개 · 고정됨"
    )
    assert page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "setSilenceSelectionInOut").length'
    ) == silence_inout_calls
    assert page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "listSilenceTargets").length'
    ) == silence_list_calls
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator("#silenceAnalysisRangePanel").scroll_into_view_if_needed()
        panel_overflow = page.locator("#silenceAnalysisRangePanel").evaluate(
            "element => element.scrollWidth - element.clientWidth"
        )
        assert panel_overflow <= 1, panel_overflow
        page.locator("#silenceAnalysisRangePanel").screenshot(
            path=artifact_dir / f"silence-current-clip-{width}.png"
        )
    fixed_row.click()
    page.wait_for_function(
        "window.__sequenceHost.calls.filter(call => "
        f"call.name === 'setSilenceSelectionInOut').length === {silence_inout_calls + 1}"
    )
    expect(page.locator("#silenceAnalysisRangeSummary")).to_contain_text(
        "현재 선택 클립 2개 · 고정됨"
    )
    assert page.evaluate(
        'window.__sequenceHost.calls.filter(call => call.name === "setSilenceSelectionInOut").length'
    ) == silence_inout_calls + 1


def verify_responsive_layout(page, artifact_dir: Path) -> None:
    seed_subtitle_ready(page)
    page.evaluate(
        """() => {
          const h = window.__sequenceWorkflowHarness;
          h.state.subtitleResult = {
            srtPath: "C:\\\\Fixture\\\\processed.srt",
            target: h.state.subtitleTargets[0],
            processedEntries: [
              { index: 1, start: 0, end: 3, text: "좁은 창에서도 자막과 작업 버튼이 잘 보여야 합니다." }
            ],
            processedSrt: "",
            splitSettings: {}
          };
          h.setSubtitleStagePanel("review");
          h.renderSubtitlePreviewForSelectedVariant();
          h.refreshSubtitleActionAvailability();
          document.getElementById("subtitleStatus").textContent =
            "제품 데모 B의 현재 자막 작업 상태입니다.";
        }"""
    )
    artifact_dir.mkdir(parents=True, exist_ok=True)
    for width, label in ((880, "compact"), (620, "narrow")):
        page.set_viewport_size({"width": width, "height": 720})
        sequence_gate = page.locator("#subtitleRefreshGate")
        sequence_gate.scroll_into_view_if_needed()
        page.wait_for_timeout(50)
        header_layout = page.evaluate(
            """() => {
              const gate = document.getElementById("subtitleRefreshGate");
              const activeName = document.getElementById("subtitleActiveTimelineName");
              const summary = document.getElementById("subtitleSelectedSequenceSummary");
              const actions = gate.querySelector(".subtitle-refresh-gate-actions");
              const buttons = Array.from(actions.querySelectorAll("button"));
              const styleSummary = element => {
                const style = getComputedStyle(element);
                return {
                  whiteSpace: style.whiteSpace,
                  textOverflow: style.textOverflow,
                  overflowWrap: style.overflowWrap,
                  overflow: element.scrollWidth - element.clientWidth
                };
              };
              return {
                gateOverflow: gate.scrollWidth - gate.clientWidth,
                actionOverflow: actions.scrollWidth - actions.clientWidth,
                activeNameText: activeName.textContent,
                activeNameStyle: styleSummary(activeName),
                summaryText: summary.textContent,
                summaryStyle: styleSummary(summary),
                buttonTexts: buttons.map(button => button.textContent.trim()),
                buttonOverflows: buttons.map(button =>
                  button.scrollWidth - button.clientWidth
                ),
                buttonWhiteSpaces: buttons.map(button =>
                  getComputedStyle(button).whiteSpace
                )
              };
            }"""
        )
        assert header_layout["gateOverflow"] <= 1, header_layout
        assert header_layout["actionOverflow"] <= 1, header_layout
        assert header_layout["activeNameText"] == LONG_SEQUENCE_NAME, header_layout
        assert header_layout["summaryText"] == (
            f"선택한 시퀀스: {LONG_SEQUENCE_NAME}"
        ), header_layout
        for text_style in (
            header_layout["activeNameStyle"],
            header_layout["summaryStyle"],
        ):
            assert text_style["whiteSpace"] == "normal", header_layout
            assert text_style["textOverflow"] != "ellipsis", header_layout
            assert text_style["overflowWrap"] == "anywhere", header_layout
            assert text_style["overflow"] <= 1, header_layout
        assert header_layout["buttonTexts"] == [
            "시퀀스 목록 갱신",
            "이 시퀀스로 작업",
        ], header_layout
        assert max(header_layout["buttonOverflows"], default=0) <= 1, header_layout
        assert all(
            white_space == "normal"
            for white_space in header_layout["buttonWhiteSpaces"]
        ), header_layout
        sequence_gate.screenshot(
            path=artifact_dir / f"subtitle-sequence-header-{label}.png"
        )
        page.get_by_role("tab", name="생성 자막").click()
        expect(page.locator("#subtitlePreviewPanel")).to_be_visible()
        page.locator(".subtitle-next-actions").scroll_into_view_if_needed()
        page.wait_for_timeout(50)
        layout = page.evaluate(
            """() => {
              const workbench = document.querySelector(".subtitle-workbench");
              const dock = document.querySelector(".subtitle-command-dock");
              const actionPanel = document.querySelector(".subtitle-next-actions");
              const controls = actionPanel.querySelectorAll("button, select");
              return {
                workbenchColumns: getComputedStyle(workbench).gridTemplateColumns,
                dockPosition: getComputedStyle(dock).position,
                actionOverflow: actionPanel.scrollWidth - actionPanel.clientWidth,
                controlOverflows: Array.from(controls).map(control =>
                  control.scrollWidth - control.clientWidth
                )
              };
            }"""
        )
        assert layout["workbenchColumns"].split().__len__() == 1, layout
        assert layout["dockPosition"] == "static", layout
        assert layout["actionOverflow"] <= 1, layout
        assert max(layout["controlOverflows"], default=0) <= 1, layout
        page.screenshot(
            path=artifact_dir / f"sequence-workflow-{label}.png",
            full_page=False,
        )
        page.get_by_role("tab", name="제목/설명").click()
        expect(page.locator("#subtitlePreviewPanel")).to_be_hidden()
        expect(page.locator("#subtitleActionsPanel")).to_be_hidden()
        expect(page.locator("#refreshSubtitleInsightsButton")).to_have_count(0)
        expect(page.locator("#analyzeSubtitleInsightsButton")).to_be_enabled()
        workspace_overflow = page.locator(
            ".subtitle-current-result"
        ).evaluate("(element) => element.scrollWidth - element.clientWidth")
        assert workspace_overflow <= 1, workspace_overflow
        page.screenshot(
            path=artifact_dir / f"sequence-workflow-insights-{label}.png",
            full_page=False,
        )
    page.get_by_role("tab", name="시퀀스별 자막").click()
    page.locator(".subtitle-command-dock").scroll_into_view_if_needed()
    dock_clearance = page.evaluate(
        """() => {
          const history = document.querySelector(".subtitle-history-block");
          const dock = document.querySelector(".subtitle-command-dock");
          const historyRect = history.getBoundingClientRect();
          const dockRect = dock.getBoundingClientRect();
          return dockRect.top - historyRect.bottom;
        }"""
    )
    assert dock_clearance >= -1, dock_clearance
    page.screenshot(
        path=artifact_dir / "sequence-workflow-dock-clearance.png",
        full_page=False,
    )


def main() -> None:
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:8765")
    scenario = os.environ.get("HARNESS_SCENARIO", "all")
    artifact_dir = Path(
        os.environ.get(
            "HARNESS_ARTIFACT_DIR",
            str(
                REPO_ROOT
                / "harnesses"
                / "premiere-agent-runtime-qa"
                / "runs"
                / "subtitle-sequence-first-click-debug"
            ),
        )
    )
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            channel="chrome",
            headless=os.environ.get("PLAYWRIGHT_HEADLESS", "1") != "0"
        )
        page = browser.new_page(viewport={"width": 980, "height": 820})
        page_errors = []
        console_errors = []
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        page.on(
            "console",
            lambda message: console_errors.append(message.text)
            if message.type == "error" else None,
        )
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
        boot_fallback = page.locator("#bootFallback")
        if boot_fallback.is_visible() and "error" in (
            boot_fallback.get_attribute("class") or ""
        ):
            raise AssertionError({
                "bootFallback": boot_fallback.text_content(),
                "pageErrors": page_errors,
                "consoleErrors": console_errors,
            })
        page.wait_for_function(
            "window.__sequenceWorkflowHarness && "
            "window.__sequenceWorkflowHarness.state"
        )
        if scenario == "sequence-visibility":
            verify_workflows_wait_for_sequence_apply(page, artifact_dir)
        elif scenario == "sequence-refresh":
            verify_sequence_list_refresh_adopts_active_sequence(page, artifact_dir)
        elif scenario in ("current-clip", "current-clip-snapshot", "live-current-clip"):
            verify_fixed_current_clip_snapshot(page, artifact_dir)
        else:
            verify_subtitle_first_click_after_focus(page)
            verify_fixed_current_clip_snapshot(page, artifact_dir)
            verify_subtitle_generation_cancel(page, artifact_dir)
            verify_silence_refresh_after_tab_sync(page)
            verify_responsive_layout(page, artifact_dir)
        browser.close()


if __name__ == "__main__":
    main()
