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
    renderSubtitlePreviewForSelectedVariant: renderSubtitlePreviewForSelectedVariant,
    refreshSubtitleActionAvailability: refreshSubtitleActionAvailability,
    renderSilenceRefreshGate: renderSilenceRefreshGate,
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
    return {
      id: `selected-${sequence.sequenceID}-s6000-e28000`,
      mode: "selected",
      title: `현재 선택 클립 ${count}개`,
      selected: true,
      selectedItemCount: count,
      selectedClipName: "인터뷰 클립 1",
      selectedClipNames: ["인터뷰 클립 1", "인터뷰 클립 2"],
      timelineStart: 6,
      timelineEnd: 28,
      duration: 22,
      segmentCount: 2,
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
          sequenceKey: active.sequenceKey,
          sequenceID: active.sequenceID,
          sequenceName: active.sequenceName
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


def verify_current_selected_clip_range(page, artifact_dir: Path) -> None:
    seed_subtitle_ready(page)
    page.evaluate("window.__sequenceHost.selectedClipCount = 2")
    button = page.locator("#selectSubtitleCurrentClipButton")
    expect(button).to_be_visible()
    expect(button).to_be_enabled()
    button.click()
    expect(page.locator("#subtitleSourceSummary")).to_contain_text(
        "현재 선택 클립 2개"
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
    artifact_dir.mkdir(parents=True, exist_ok=True)
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator(".subtitle-source-panel").scroll_into_view_if_needed()
        page.wait_for_timeout(50)
        layout = page.evaluate(
            "() => {"
            "const panel = document.querySelector('.subtitle-source-panel');"
            "const actions = document.querySelector('.subtitle-source-actions');"
            "const buttons = Array.from(actions.querySelectorAll('button'));"
            "return {"
            f"width: {width},"
            "panelOverflow: panel.scrollWidth - panel.clientWidth,"
            "actionOverflow: actions.scrollWidth - actions.clientWidth,"
            "buttonOverflows: buttons.map(button => "
            "button.scrollWidth - button.clientWidth),"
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
        assert layout["actionOverflow"] <= 1, layout
        assert max(layout["buttonOverflows"], default=0) <= 1, layout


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


def verify_silence_apply_after_tab_sync(page) -> None:
    seed_silence_ready(page)
    page.evaluate(
        """() => {
          window.__sequenceHost.silenceListDelay = 50;
          window.__sequenceHost.sequenceListDelay = 180;
          window.__sequenceWorkflowHarness.syncSilenceTargetsOnTabOpen();
        }"""
    )
    page.select_option("#silenceSequenceSelect", "id:sequence-b")
    page.wait_for_timeout(80)
    page.evaluate("document.getElementById('refreshSilenceGateButton').click()")
    page.wait_for_timeout(260)
    opened_b = page.evaluate(
        """window.__sequenceHost.calls.some(call =>
          call.name === "openProjectSequence" &&
          call.data.sequenceKey === "id:sequence-b"
        )"""
    )
    assert opened_b is True, (
        "The first silence sequence apply click was swallowed by tab-open "
        "target synchronization."
    )
    page.set_viewport_size({"width": 880, "height": 720})
    silence_dock_position = page.evaluate(
        "getComputedStyle(document.querySelector('.silence-command-dock')).position"
    )
    assert silence_dock_position == "static", silence_dock_position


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
            "연결 다시 확인",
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
            "window.__sequenceWorkflowHarness && "
            "window.__sequenceWorkflowHarness.state"
        )
        if scenario == "current-clip":
            verify_current_selected_clip_range(page, artifact_dir)
        else:
            verify_subtitle_first_click_after_focus(page)
            verify_current_selected_clip_range(page, artifact_dir)
            verify_subtitle_generation_cancel(page, artifact_dir)
            verify_silence_apply_after_tab_sync(page)
            verify_responsive_layout(page, artifact_dir)
        browser.close()


if __name__ == "__main__":
    main()
