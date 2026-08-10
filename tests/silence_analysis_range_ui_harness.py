import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"
CEP_MOCK = REPO_ROOT / "tests" / "fixtures" / "dev-preview-cep-mock.js"


def inject_harness(index_js: Path) -> str:
    source = index_js.read_text(encoding="utf-8")
    hook = """
  window.__silenceAnalysisRangeHarness = {
    state: state,
    setToolDetail: setToolDetail,
    renderSilenceWorkMode: renderSilenceWorkMode,
    renderSilenceRefreshGate: renderSilenceRefreshGate,
    renderSilenceAnalysisRanges: renderSilenceAnalysisRanges,
    renderSilenceTargets: renderSilenceTargets,
    updateSilenceStepFlow: updateSilenceStepFlow,
    selectedSilenceTargets: selectedSilenceTargets,
    silenceRemovalPayload: silenceRemovalPayload,
    scanSilenceRemoval: scanSilenceRemoval,
    cancelSilenceScan: cancelSilenceScan,
    node: node
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise RuntimeError("Unable to inject silence analysis range harness.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def seed_range_workspace(page) -> None:
    page.evaluate(
        """() => {
          const h = window.__silenceAnalysisRangeHarness;
          const sequence = {
            sequenceKey: "id:sequence-a",
            sequenceID: "sequence-a",
            sequenceName: "인터뷰 편집본",
            name: "인터뷰 편집본",
            active: true
          };
          h.state.hostPremiere = true;
          h.state.silenceBusy = false;
          h.state.silenceWorkMode = "sequence";
          h.state.silenceSelectedSequenceKey = sequence.sequenceKey;
          h.state.silenceSelectedSequenceID = sequence.sequenceID;
          h.state.silenceSelectedSequenceName = sequence.sequenceName;
          h.state.silenceCurrentSequenceKey = sequence.sequenceKey;
          h.state.silenceValidatedSequenceKey = sequence.sequenceKey;
          h.state.silenceTargetSequenceKey = sequence.sequenceKey;
          h.state.silenceProjectSequences = [sequence];
          h.state.silenceAnalysisRangeMode = "selected";
          h.state.silenceAnalysisRanges = [
            {
              id: "subtitle-selected-s22000-e28000",
              mode: "selected",
              title: "현재 선택 클립",
              selectedItemCount: 1,
              segmentCount: 2,
              timelineStart: 22,
              timelineEnd: 28,
              duration: 6
            },
            {
              id: "subtitle-inout-s5000-e15000",
              mode: "inout",
              title: "In/Out",
              segmentCount: 1,
              timelineStart: 5,
              timelineEnd: 15,
              duration: 10
            },
            {
              id: "subtitle-sequence-s0-e40000",
              mode: "sequence",
              title: "전체",
              segmentCount: 2,
              timelineStart: 0,
              timelineEnd: 40,
              duration: 40
            }
          ];
          h.state.silenceTargets = [
            {
              id: "a0-c0",
              sequenceKey: sequence.sequenceKey,
              sourceProjectItemNodeId: "source-a",
              audioTrackIndex: 0,
              audioTrackName: "A1",
              clipName: "인터뷰 전반",
              fileName: "interview.wav",
              timelineStart: 0,
              timelineEnd: 20,
              sourceIn: 10,
              sourceOut: 30,
              duration: 20
            },
            {
              id: "a0-c1",
              sequenceKey: sequence.sequenceKey,
              sourceProjectItemNodeId: "source-b",
              audioTrackIndex: 0,
              audioTrackName: "A1",
              clipName: "인터뷰 후반",
              fileName: "interview-2.wav",
              timelineStart: 20,
              timelineEnd: 40,
              sourceIn: 0,
              sourceOut: 20,
              duration: 20
            }
          ];
          h.state.silenceDefaultTargetIds = ["a0-c0", "a0-c1"];
          h.setToolDetail("silence");
          h.renderSilenceWorkMode();
          h.renderSilenceAnalysisRanges();
          h.renderSilenceTargets(h.state.silenceTargets, h.state.silenceDefaultTargetIds);
          h.renderSilenceRefreshGate();
          h.updateSilenceStepFlow("scan");
        }"""
    )


def verify_scan_cancel_restart(page) -> None:
    seed_range_workspace(page)
    initial_range_count = page.locator(
        "#silenceAnalysisRangeList .silence-analysis-range-row"
    ).count()
    initial_target_count = page.locator("#silenceTargetList .silence-row").count()
    page.evaluate(
        """() => {
          const h = window.__silenceAnalysisRangeHarness;
          const listResponse = {
            ok: true,
            data: {
              sequenceKey: h.state.silenceTargetSequenceKey,
              sequenceID: h.state.silenceSelectedSequenceID,
              sequenceName: h.state.silenceSelectedSequenceName,
              targets: h.state.silenceTargets.map(function (target) {
                return Object.assign({}, target, { mediaPath: "C:\\\\media\\\\interview.wav" });
              }),
              defaultTargetIds: h.state.silenceDefaultTargetIds.slice(),
              analysisRanges: h.state.silenceAnalysisRanges.slice()
            },
            error: ""
          };
          window.process = {
            platform: "win32",
            env: { PREMIERE_AGENT_FFMPEG: "C:\\\\mock\\\\ffmpeg.exe" }
          };
          window.__silenceScanChildren = [];
          h.node.available = true;
          h.node.fs = { existsSync: function () { return true; } };
          h.node.childProcess = {
            spawn: function () {
              const listeners = {};
              const child = {
                killed: false,
                stderr: { on: function () {} },
                on: function (name, listener) { listeners[name] = listener; },
                kill: function () {
                  this.killed = true;
                  window.setTimeout(function () {
                    if (listeners.close) { listeners.close(1); }
                  }, 0);
                  return true;
                }
              };
              window.__silenceScanChildren.push(child);
              return child;
            }
          };
          window.__silenceListCalls = 0;
          window.__releaseFirstSilenceList = null;
          window.__firstSilenceListSettled = false;
          window.__adobe_cep__.evalScript = function (script, callback) {
            let value;
            if (script.indexOf("listSilenceTargets") >= 0) {
              window.__silenceListCalls += 1;
              value = JSON.stringify(listResponse);
              if (window.__silenceListCalls === 1) {
                window.__releaseFirstSilenceList = function () {
                  window.__releaseFirstSilenceList = null;
                  callback(value);
                  window.setTimeout(function () {
                    window.__firstSilenceListSettled = true;
                  }, 0);
                };
                return;
              }
            } else if (script.indexOf("resolveSilenceTargets") >= 0) {
              value = JSON.stringify({
                ok: true,
                data: { targets: listResponse.data.targets },
                error: ""
              });
            } else {
              value = JSON.stringify({ ok: false, data: {}, error: "UNEXPECTED_HOST_CALL" });
            }
            window.setTimeout(function () { callback(value); }, 0);
          };
        }"""
    )

    scan_button = page.locator("#scanSilenceButton")
    cancel_button = page.locator("#cancelSilenceScanButton")
    scan_button.click()
    page.wait_for_function(
        "window.__silenceListCalls === 1 && "
        "typeof window.__releaseFirstSilenceList === 'function'"
    )
    expect(cancel_button).to_be_visible()
    expect(cancel_button).to_be_enabled()
    expect(page.locator("#silenceScanProgressText")).to_contain_text("확인 중")
    expect(
        page.locator("#silenceAnalysisRangeList .silence-analysis-range-row")
    ).to_have_count(initial_range_count)
    expect(page.locator("#silenceTargetList .silence-row")).to_have_count(
        initial_target_count
    )

    cancel_button.click()
    page.wait_for_function(
        "!window.__silenceAnalysisRangeHarness.state.silenceScanInProgress"
    )
    expect(scan_button).to_be_visible()
    expect(scan_button).to_be_enabled()

    scan_button.click()
    page.wait_for_function("window.__silenceScanChildren.length === 1")
    expect(cancel_button).to_be_visible()
    expect(cancel_button).to_be_enabled()
    expect(page.locator("#silenceScanProgressText")).to_contain_text("ffmpeg 스캔 중")
    assert page.evaluate(
        "window.__silenceAnalysisRangeHarness.state.silenceBusy"
    ) is True

    page.evaluate("window.__releaseFirstSilenceList()")
    page.wait_for_function("window.__firstSilenceListSettled")
    expect(cancel_button).to_be_visible()
    expect(cancel_button).to_be_enabled()
    assert page.evaluate(
        "window.__silenceAnalysisRangeHarness.state.silenceBusy"
    ) is True

    cancel_button.click()
    page.wait_for_function(
        "!window.__silenceAnalysisRangeHarness.state.silenceScanInProgress && "
        "window.__silenceScanChildren[0].killed"
    )
    expect(scan_button).to_be_visible()
    expect(scan_button).to_be_enabled()
    scan_button.click()
    page.wait_for_function("window.__silenceScanChildren.length === 2")
    expect(cancel_button).to_be_visible()
    expect(cancel_button).to_be_enabled()
    expect(page.locator("#silenceScanProgressText")).to_contain_text("ffmpeg 스캔 중")
    cancel_button.click()
    page.wait_for_function(
        "!window.__silenceAnalysisRangeHarness.state.silenceScanInProgress && "
        "window.__silenceScanChildren[1].killed"
    )
    expect(scan_button).to_be_visible()
    expect(scan_button).to_be_enabled()
    subtitle_button = page.locator("#subtitleToolButton")
    expect(subtitle_button).to_be_enabled()
    subtitle_button.click()
    expect(subtitle_button).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#subtitleDetail")).to_be_visible()
    expect(page.locator("#subtitleRefreshGate")).to_be_visible()
    expect(page.locator("#refreshSubtitleSequencesButton")).to_be_enabled()


def verify_range_workspace(page, artifact_dir: Path) -> None:
    seed_range_workspace(page)
    expect(page.locator("#silenceRefreshGate")).to_have_count(0)
    expect(page.locator(".silence-work-mode-switch")).to_have_count(0)
    expect(page.locator("#syncSilenceToActiveButton")).to_have_count(0)
    sequence_buttons = page.locator("#silenceSequenceController button")
    expect(sequence_buttons).to_have_count(2)
    assert [text.strip() for text in sequence_buttons.all_text_contents()] == [
        "시퀀스 목록 갱신",
        "이 시퀀스로 작업",
    ]
    workflow_steps = page.locator(".silence-step-flow .silence-step")
    expect(workflow_steps).to_have_count(3)
    assert [text.strip() for text in workflow_steps.locator("strong").all_text_contents()] == [
        "분석 범위",
        "무음 설정·스캔",
        "검토·제거",
    ]
    assert [text.strip() for text in workflow_steps.locator(":scope > span:first-child").all_text_contents()] == [
        "1",
        "2",
        "3",
    ]
    assert [text.strip() for text in workflow_steps.locator("small").all_text_contents()] == [
        "선택·인/아웃·전체",
        "기준·여백·탐지",
        "구간 확인·적용",
    ]
    expect(page.locator("#silenceSequenceSelect")).to_have_value("id:sequence-a")
    expect(page.locator("#selectSilenceFullRangeButton")).to_have_count(0)
    expect(page.locator("#silenceAnalysisRangeHint")).to_have_count(0)
    expect(page.locator("#refreshSilenceTargetsButton")).to_have_count(0)
    workflow_steps.nth(1).click()
    expect(page.locator("#silenceAdvancedPanel")).to_be_visible()
    expect(workflow_steps.nth(1)).to_have_class(re.compile(r"\bactive\b"))
    artifact_dir.mkdir(parents=True, exist_ok=True)
    page.set_viewport_size({"width": 768, "height": 820})
    page.screenshot(
        path=artifact_dir / "silence-combined-settings-scan-tablet.png",
        full_page=False,
    )
    page.locator("#toggleSilenceAdvancedButton").click()
    expect(page.locator("#silenceAdvancedPanel")).to_be_hidden()
    expect(workflow_steps.nth(1)).to_have_class(re.compile(r"\bactive\b"))
    apply_sequence_button = page.locator("#applySilenceSequenceButton")
    apply_sequence_button.hover()
    apply_sequence_button.focus()
    expect(apply_sequence_button).to_be_focused()

    range_rows = page.locator("#silenceAnalysisRangeList .silence-analysis-range-row")
    expect(range_rows).to_have_count(3)
    assert range_rows.locator("strong").all_text_contents() == [
        "현재 선택 클립",
        "인/아웃 구간",
        "전체 시퀀스",
    ]
    expect(page.locator('#silenceAnalysisRangeList input[value="selected"]')).to_be_checked()
    expect(page.locator("#scanSilenceButton")).to_have_text("현재 선택 클립 스캔")

    page.locator('#silenceAnalysisRangeList input[value="inout"]').click()
    expect(page.locator("#scanSilenceButton")).to_have_text("인/아웃 구간 스캔")

    inout_state = page.evaluate(
        """() => {
          const h = window.__silenceAnalysisRangeHarness;
          const target = h.selectedSilenceTargets()[0];
          const payload = h.silenceRemovalPayload();
          return {
            visibleCount: h.state.silenceVisibleTargets.length,
            timelineStart: target.timelineStart,
            timelineEnd: target.timelineEnd,
            sourceIn: target.sourceIn,
            sourceOut: target.sourceOut,
            rangeMode: payload.analysisRange.mode,
            rangeStart: payload.analysisRange.timelineStart,
            rangeEnd: payload.analysisRange.timelineEnd
          };
        }"""
    )
    assert inout_state == {
        "visibleCount": 1,
        "timelineStart": 5,
        "timelineEnd": 15,
        "sourceIn": 15,
        "sourceOut": 25,
        "rangeMode": "inout",
        "rangeStart": 5,
        "rangeEnd": 15,
    }

    page.locator('#silenceAnalysisRangeList input[value="sequence"]').click()
    expect(page.locator("#scanSilenceButton")).to_have_text("전체 시퀀스 스캔")
    assert page.evaluate(
        "window.__silenceAnalysisRangeHarness.state.silenceVisibleTargets.length"
    ) == 2

    page.evaluate(
        """() => {
          const h = window.__silenceAnalysisRangeHarness;
          h.state.silenceAnalysisRanges = h.state.silenceAnalysisRanges.filter(function (range) {
            return range.mode !== "selected";
          });
          h.state.silenceAnalysisRangeMode = "sequence";
          h.renderSilenceAnalysisRanges();
          const response = {
            ok: true,
            data: {
              sequenceKey: "id:sequence-a",
              sequenceID: "sequence-a",
              sequenceName: "인터뷰 편집본",
              sequenceTimebase: "1001",
              targets: h.state.silenceTargets,
              defaultTargetIds: ["a0-c0", "a0-c1"],
              analysisRanges: [
                {
                  id: "subtitle-selected-s24000-e30000",
                  mode: "selected",
                  title: "현재 선택 클립",
                  selectedItemCount: 1,
                  segmentCount: 1,
                  timelineStart: 24,
                  timelineEnd: 30,
                  duration: 6
                },
                {
                  id: "subtitle-inout-s5000-e15000",
                  mode: "inout",
                  title: "In/Out",
                  segmentCount: 1,
                  timelineStart: 5,
                  timelineEnd: 15,
                  duration: 10
                },
                {
                  id: "subtitle-sequence-s0-e40000",
                  mode: "sequence",
                  title: "전체",
                  segmentCount: 2,
                  timelineStart: 0,
                  timelineEnd: 40,
                  duration: 40
                }
              ],
              defaultAnalysisRangeIds: ["subtitle-selected-s24000-e30000"],
              allAudioTargetCount: 2,
              secondaryAudioTargetCount: 0
            },
            error: ""
          };
          const selectionInOutResponse = {
            ok: true,
            data: {
              sequenceKey: "id:sequence-a",
              analysisRange: response.data.analysisRanges[0],
              inPoint: 24,
              outPoint: 30
            },
            error: ""
          };
          window.__silenceHostCalls = [];
          window.__silenceHostHoldTargets = false;
          window.__silenceHostReleaseTargets = null;
          window.__silenceSequenceInOut = { inPoint: 5, outPoint: 15 };
          window.__adobe_cep__.evalScript = function (script, callback) {
            let value;
            window.__silenceHostCalls.push(script);
            if (script.indexOf("setSilenceSelectionInOut") >= 0) {
              window.__silenceSequenceInOut = { inPoint: 24, outPoint: 30 };
              value = JSON.stringify(selectionInOutResponse);
            } else if (script.indexOf("listSilenceTargets") >= 0) {
              value = JSON.stringify(response);
            } else {
              value = JSON.stringify({ ok: false, data: {}, error: "UNEXPECTED_HOST_CALL" });
            }
            if (script.indexOf("listSilenceTargets") >= 0 && window.__silenceHostHoldTargets) {
              window.__silenceHostReleaseTargets = function () {
                window.__silenceHostReleaseTargets = null;
                callback(value);
              };
              return;
            }
            window.setTimeout(function () { callback(value); }, 0);
          };
        }"""
    )
    expect(page.locator("#silenceAnalysisRangeList .silence-analysis-range-row")).to_have_count(3)
    expect(page.locator('#silenceAnalysisRangeList input[value="selected"]')).to_be_visible()
    expect(page.locator('#silenceAnalysisRangeList input[value="selected"]')).not_to_be_checked()
    pending_range_count = page.locator(
        "#silenceAnalysisRangeList .silence-analysis-range-row"
    ).count()
    pending_target_count = page.locator("#silenceTargetList .silence-row").count()
    page.evaluate("window.__silenceHostHoldTargets = true")
    page.locator('#silenceAnalysisRangeList input[value="selected"]').click()
    page.wait_for_function(
        "window.__silenceAnalysisRangeHarness.state.silenceBusy && "
        "typeof window.__silenceHostReleaseTargets === 'function'"
    )
    expect(page.locator("#silenceCurrentClipRefreshStatus")).to_be_visible()
    expect(page.locator("#silenceCurrentClipRefreshStatus")).to_contain_text(
        "현재 선택 클립 가져오는 중"
    )
    expect(page.locator("#silenceAnalysisRangePanel")).to_have_attribute(
        "aria-busy", "true"
    )
    expect(
        page.locator("#silenceAnalysisRangeList .silence-analysis-range-row")
    ).to_have_count(pending_range_count)
    expect(page.locator("#silenceTargetList .silence-row")).to_have_count(
        pending_target_count
    )
    page.evaluate("window.__silenceHostReleaseTargets()")
    page.wait_for_function(
        "window.__silenceAnalysisRangeHarness.state.silenceAnalysisRangeMode === 'selected' && "
        "!window.__silenceAnalysisRangeHarness.state.silenceBusy"
    )
    expect(page.locator("#silenceCurrentClipRefreshStatus")).to_be_hidden()
    expect(page.locator("#silenceAnalysisRangePanel")).to_have_attribute(
        "aria-busy", "false"
    )
    expect(page.locator("#scanSilenceButton")).to_have_text("현재 선택 클립 스캔")
    host_state = page.evaluate(
        """() => ({
          methods: window.__silenceHostCalls.map(function (script) {
            const match = script.match(/PremiereAgent\.([A-Za-z0-9_]+)/);
            return match ? match[1] : "unknown";
          }),
          inPoint: window.__silenceSequenceInOut.inPoint,
          outPoint: window.__silenceSequenceInOut.outPoint,
          statusHasBounds: /0:24\.0[\s\S]*0:30\.0/.test(
            document.getElementById("silenceStatus").textContent
          )
        })"""
    )
    assert host_state == {
        "methods": ["setSilenceSelectionInOut", "listSilenceTargets"],
        "inPoint": 24,
        "outPoint": 30,
        "statusHasBounds": True,
    }, host_state
    selected_state = page.evaluate(
        """() => {
          const target = window.__silenceAnalysisRangeHarness.selectedSilenceTargets()[0];
          return {
            title: target.clipName,
            timelineStart: target.timelineStart,
            timelineEnd: target.timelineEnd,
            sourceIn: target.sourceIn,
            sourceOut: target.sourceOut
          };
        }"""
    )
    assert selected_state == {
        "title": "인터뷰 후반",
        "timelineStart": 24,
        "timelineEnd": 30,
        "sourceIn": 4,
        "sourceOut": 10,
    }

    artifact_dir.mkdir(parents=True, exist_ok=True)
    for width, label in ((375, "mobile"), (768, "tablet"), (1280, "desktop")):
        page.set_viewport_size({"width": width, "height": 820})
        page.locator("#silenceAnalysisRangePanel").scroll_into_view_if_needed()
        page.wait_for_timeout(80)
        overflow = page.evaluate(
            """() => ({
              document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              panel: document.getElementById("silenceAnalysisRangePanel").scrollWidth -
                document.getElementById("silenceAnalysisRangePanel").clientWidth,
              sequence: document.getElementById("silenceSequenceController").scrollWidth -
                document.getElementById("silenceSequenceController").clientWidth,
              columns: getComputedStyle(document.getElementById("silenceReviewLayout")).gridTemplateColumns
            })"""
        )
        assert overflow["document"] <= 1, overflow
        assert overflow["panel"] <= 1, overflow
        assert overflow["sequence"] <= 1, overflow
        if width <= 980:
            assert len(overflow["columns"].split()) == 1, overflow
        expect(page.locator("#refreshSilenceTargetsButton")).to_have_count(0)
        page.screenshot(path=artifact_dir / f"silence-analysis-range-{label}.png", full_page=False)


def main() -> None:
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:8765")
    artifact_dir = Path(
        os.environ.get(
            "HARNESS_ARTIFACT_DIR",
            str(REPO_ROOT / "tmp" / "silence-analysis-range-qa"),
        )
    )
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            channel="chrome",
            headless=os.environ.get("PLAYWRIGHT_HEADLESS", "1") != "0",
        )
        page = browser.new_page(viewport={"width": 980, "height": 820})
        page.add_init_script(path=CEP_MOCK)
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
            "window.__silenceAnalysisRangeHarness && window.__silenceAnalysisRangeHarness.state"
        )
        verify_scan_cancel_restart(page)
        verify_range_workspace(page, artifact_dir)
        browser.close()


if __name__ == "__main__":
    main()
