from __future__ import annotations

from playwright.sync_api import Page


def seed_subtitles(page: Page) -> None:
    page.evaluate(
        """() => {
          const h = window.__TFAgentSubtitleSplitMergeHarness;
          const entries = [
            {
              index: 1,
              start: 0,
              end: 2,
              text: "first caption line",
              words: [
                { text: "first", start: 0, end: 0.5 },
                { text: "caption", start: 0.55, end: 1.2 },
                { text: "line", start: 1.25, end: 2 }
              ]
            },
            {
              index: 2,
              start: 2.1,
              end: 4,
              text: "second caption",
              words: [
                { text: "second", start: 2.1, end: 2.8 },
                { text: "caption", start: 2.85, end: 4 }
              ]
            }
          ];
          const srt = "1\\n00:00:00,000 --> 00:00:02,000\\nfirst caption line\\n\\n2\\n00:00:02,100 --> 00:00:04,000\\nsecond caption\\n";
          h.state.subtitleBusy = false;
          window.__subtitleSplitMergeHostCalls = [];
          h.state.subtitleProjectContext = {
            projectPath: "C:/Fixture/subtitle-split-merge.prproj",
            projectName: "subtitle-split-merge.prproj",
            activeSequence: {
              sequenceID: "sequence-split-merge",
              sequenceKey: "id:sequence-split-merge",
              name: "분할 결합 검증"
            }
          };
          h.state.subtitlePreviewVariant = "processed";
          h.state.subtitlePreviewDisplayMode = "single";
          h.state.activeSubtitlePreviewIndex = -1;
          h.state.subtitlePreviewMode = "normal";
          h.state.subtitleResult = {
            id: "subtitle-split-merge-harness",
            resultId: "subtitle-split-merge-harness",
            target: {
              sequenceID: "sequence-split-merge",
              sequenceKey: "id:sequence-split-merge",
              sequenceName: "분할 결합 검증",
              timelineStart: 0,
              timelineEnd: 4,
              duration: 4
            },
            splitSettings: { mode: "semantic", maxChars: 30, timingStartPadding: 0, timingEndPadding: 0, fillGaps: false },
            processedEntries: entries,
            processedSrt: srt,
            subtitleVariants: {
              processed: { kind: "processed", label: "원본", entries, srt, path: "" }
            }
          };
          h.state.subtitleSelectedSequenceKey = "id:sequence-split-merge";
          h.state.subtitleSelectedSequenceID = "sequence-split-merge";
          h.state.subtitleSelectedSequenceName = "분할 결합 검증";
          h.state.subtitleCurrentSequenceKey = "id:sequence-split-merge";
          h.state.subtitleCurrentSequenceName = "분할 결합 검증";
          h.state.subtitleValidatedSequenceKey = "id:sequence-split-merge";
          h.state.subtitleValidatedSequenceID = "sequence-split-merge";
          h.state.subtitleTargetSequenceKey = "id:sequence-split-merge";
          h.state.subtitleTargets = [h.state.subtitleResult.target];
          h.setWorkspaceTab("tools");
          h.setToolDetail("subtitle");
          document.getElementById("subtitleDetail").classList.remove("sequence-workflow-pending");
          h.setSubtitleStagePanel("review");
          h.renderSubtitlePreviewForSelectedVariant();
          h.refreshSubtitleActionAvailability();
          document.getElementById("subtitleDetail").classList.remove("sequence-workflow-pending");
        }"""
    )
    page.wait_for_timeout(50)
    page.evaluate(
        """() => {
          const h = window.__TFAgentSubtitleSplitMergeHarness;
          document.getElementById("subtitleDetail").classList.remove("sequence-workflow-pending");
          h.setSubtitleStagePanel("review");
          h.renderSubtitlePreviewForSelectedVariant();
        }"""
    )
