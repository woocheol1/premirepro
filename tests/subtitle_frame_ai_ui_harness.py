import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"


def inject_harness(index_js):
    source = index_js.read_text(encoding="utf-8")
    hook = """
  window.__TFAgentSubtitleFrameAiHarness = {
    state: state,
    setToolDetail: setToolDetail,
    setSubtitleStagePanel: setSubtitleStagePanel,
    setSubtitleSubtab: setSubtitleSubtab,
    setFrameAiSubtab: setFrameAiSubtab,
    renderSubtitlePreviewForSelectedVariant: renderSubtitlePreviewForSelectedVariant,
    renderSubtitleWordList: renderSubtitleWordList,
    refreshSubtitleNgCandidates: refreshSubtitleNgCandidates,
    refreshSubtitleActionAvailability: refreshSubtitleActionAvailability,
    refreshFrameAiActionAvailability: refreshFrameAiActionAvailability
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise RuntimeError("Unable to inject TF agent subtitle/frame AI test harness hook.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def cep_mock_script():
    return """
(() => {
  const sequence = {
    sequenceID: "fallback-sequence-id",
    sequenceName: "Fallback Sequence",
    sequenceTimebase: "254016000000",
    sequenceZeroPoint: 0,
    sequenceEnd: 12
  };
  const target = {
    id: "target-1",
    mode: "sequence",
    modeLabel: "Sequence",
    title: "전체 시퀀스",
    selected: true,
    timelineStart: 0,
    timelineEnd: 12,
    duration: 12,
    segmentCount: 1,
    sequenceKey: "id:fallback-sequence-id",
    sequenceID: sequence.sequenceID,
    sequenceName: sequence.sequenceName,
    sequenceTimebase: sequence.sequenceTimebase,
    sequenceZeroPoint: sequence.sequenceZeroPoint,
    sequenceEnd: sequence.sequenceEnd
  };
  function ok(data) {
    return JSON.stringify({ ok: true, data });
  }
  function commandName(script) {
    const match = String(script || "").match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/);
    return match ? match[1] : "";
  }
  window.__tfAgentHostCalls = [];
  window.__adobe_cep__ = {
    getSystemPath: () => "",
    evalScript: (script, callback) => {
      const name = commandName(script);
      window.__tfAgentHostCalls.push(name);
      if (name === "ping") {
        callback(ok({ premiereHost: true }));
        return;
      }
      if (name === "getContext") {
        callback(ok({
          projectPath: "C:\\\\Fixture\\\\subtitle-fallback.prproj",
          projectName: "subtitle-fallback.prproj",
          activeSequence: {
            id: sequence.sequenceID,
            name: sequence.sequenceName,
            timebase: sequence.sequenceTimebase,
            zeroPoint: sequence.sequenceZeroPoint,
            end: sequence.sequenceEnd
          }
        }));
        return;
      }
      if (name === "listSubtitleRanges") {
        callback(ok({
          type: "listSubtitleRanges",
          targets: [target],
          defaultTargetIds: [target.id],
          sequenceKey: target.sequenceKey,
          sequenceID: sequence.sequenceID,
          sequenceName: sequence.sequenceName,
          sequenceTimebase: sequence.sequenceTimebase,
          sequenceZeroPoint: sequence.sequenceZeroPoint,
          sequenceEnd: sequence.sequenceEnd
        }));
        return;
      }
      if (name === "readSequenceCaptions") {
        callback(ok({
          type: "readSequenceCaptions",
          supported: false,
          captions: [],
          errors: ["현재 Premiere CEP 호스트에서 읽을 수 있는 캡션 트랙 API가 감지되지 않았습니다."],
          sequenceKey: target.sequenceKey,
          sequenceID: sequence.sequenceID,
          sequenceName: sequence.sequenceName,
          target
        }));
        return;
      }
      if (name === "seekTimeline") {
        callback(ok({ time: 0 }));
        return;
      }
      callback(ok({}));
    }
  };
})();
"""


def seed_current_subtitle_result(page):
    page.evaluate(
        """() => {
          const h = window.__TFAgentSubtitleFrameAiHarness;
          const entries = [
            { index: 1, start: 0, end: 3, text: "오프닝에서 문제를 짧게 제시합니다." },
            { index: 2, start: 3, end: 7, text: "프리미어 자동화로 반복 편집 시간을 줄이는 핵심을 설명합니다." },
            { index: 3, start: 7, end: 11, text: "마지막에는 바로 실행할 수 있는 작업 흐름을 정리합니다." }
          ];
          const target = {
            id: "target-1",
            mode: "sequence",
            title: "전체 시퀀스",
            selected: true,
            timelineStart: 0,
            timelineEnd: 12,
            duration: 12,
            sequenceKey: "id:fallback-sequence-id",
            sequenceID: "fallback-sequence-id",
            sequenceName: "Fallback Sequence",
            sequenceTimebase: "254016000000",
            sequenceZeroPoint: 0,
            sequenceEnd: 12
          };
          h.state.hostPremiere = true;
          h.state.subtitleBusy = false;
          h.state.subtitleCodexBusy = false;
          h.state.subtitlePreviewVariant = "processed";
          h.state.subtitleCaptionVariant = "processed";
          h.state.subtitleCaptionMode = "korean";
          h.state.subtitleResult = {
            target,
            splitSettings: { mode: "semantic", maxChars: 42 },
            processedEntries: entries,
            subtitleVariants: {
              processed: {
                kind: "processed",
                label: "원본",
                entries,
                srt: "",
                path: "",
                updatedAt: new Date().toISOString()
              }
            },
            rawSrtText: "",
            processedSrt: "",
            srtPath: "",
            runDir: "",
            createdAt: new Date().toISOString()
          };
          h.setToolDetail("subtitle");
          h.setSubtitleStagePanel("review");
          h.setSubtitleSubtab("insights");
          h.renderSubtitlePreviewForSelectedVariant();
          h.renderSubtitleWordList();
          h.refreshSubtitleNgCandidates();
          h.refreshSubtitleActionAvailability();
        }"""
    )


def main():
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:5173")
    artifact_dir = Path(os.environ.get(
        "HARNESS_ARTIFACT_DIR",
        str(REPO_ROOT / "harnesses" / "premiere-agent-runtime-qa" / "runs" / "subtitle-frame-ai-ui-harness-latest")
    ))
    artifact_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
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
        page.wait_for_function("window.__TFAgentSubtitleFrameAiHarness && window.__TFAgentSubtitleFrameAiHarness.state")

        seed_current_subtitle_result(page)

        page.click("#refreshSubtitleInsightsButton")
        expect(page.locator("#subtitleInsightStatus")).to_contain_text("활성 자막 3개")
        expect(page.locator("#subtitleInsightStatus")).not_to_contain_text("실패")
        expect(page.locator("#subtitleInsightTitleList li")).to_have_count(3)
        expect(page.locator("#subtitleInsightDescription")).to_contain_text("프리미어 자동화")
        assert page.evaluate("window.__tfAgentHostCalls.includes('readSequenceCaptions')") is True

        page.evaluate(
            """() => {
          const h = window.__TFAgentSubtitleFrameAiHarness;
          h.setToolDetail("frameAi");
          h.setFrameAiSubtab("thumbnail");
              h.state.frameAiSource = null;
              h.refreshFrameAiActionAvailability();
            }"""
        )
        page.fill("#frameAiThumbnailReferenceUrlInput", "https://www.youtube.com/watch?v=dQw4w9WgXcQ")
        page.fill("#frameAiThumbnailPromptInput", "핵심 메시지가 크게 보이는 정보형 썸네일")
        page.click("#refreshFrameAiThumbnailSubtitleButton")
        expect(page.locator("#frameAiThumbnailSummary")).to_contain_text("Fallback Sequence")
        expect(page.locator("#frameAiThumbnailSummary")).to_contain_text("프리미어 자동화")
        expect(page.locator("#frameAiThumbnailSummary")).not_to_contain_text("자막 반영 실패")
        expect(page.locator("#generateFrameAiThumbnailButton")).to_be_enabled()

        page.screenshot(path=str(artifact_dir / "subtitle-frame-ai-caption-api-fallback.png"), full_page=True)
        browser.close()


if __name__ == "__main__":
    main()
