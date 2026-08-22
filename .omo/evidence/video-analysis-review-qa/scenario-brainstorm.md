# Video semantic analysis manual QA scenario brainstorm

Date: 2026-08-21
Surface: `http://127.0.0.1:41737/` served by `start-dev-preview.ps1 -Serve -NoBrowser -Port 41737`

## Priority scenarios (20)

| ID | Priority | Scenario | Intended evidence |
|---|---|---|---|
| S01 | P0 | Open the `분석` tab and verify opening does not inspect runtime or start extraction. | browser action log, request log |
| S02 | P0 | Select one supported video and confirm file validation plus metadata summary. | DOM snapshot/action log |
| S03 | P0 | Select multiple supported videos and verify all are listed with independent metadata. | DOM snapshot/action log |
| S04 | P0 | Select a folder containing supported and unsupported files; verify supported files only and clear validation messaging. | action log |
| S05 | P0 | Explicitly start analysis and verify FFmpeg metadata/frame/waveform extraction begins. | runtime smoke JSON, browser state |
| S06 | P0 | Analyze more than three files and verify semantic jobs are capped at three concurrent jobs. | controller/runtime evidence |
| S07 | P0 | Cancel an in-flight analysis and verify active work stops, UI reports cancellation, and partial results remain. | cancellation action log |
| S08 | P0 | Force one semantic job failure in a multi-file run and verify successful/partial results remain visible. | partial-result action log |
| S09 | P0 | Render source/player, scene inspector, read-only V1+AI+A1 timeline after analysis. | screenshots at 1280/768/375 |
| S10 | P0 | Select a scene and verify player/inspector/timeline selection synchronizes. | interaction JSON/screenshot |
| S11 | P0 | Play a selected range and verify playback stops at the exact end boundary. | action log with expected vs observed |
| S12 | P0 | Stop playback manually and verify state returns to paused without changing analysis data. | action log |
| S13 | P0 | Export analyzed results as JSON and verify source filesystem paths are omitted. | export JSON |
| S14 | P1 | Reject an unsupported extension and show actionable validation error. | action log |
| S15 | P1 | Reject malformed/zero-byte media and show metadata failure without crashing. | action log |
| S16 | P1 | Re-open analysis tab after visiting another tab and verify state is retained. | navigation action log |
| S17 | P1 | Verify broad extension coverage and maximum 12 images per extraction chunk. | runtime smoke JSON |
| S18 | P1 | Resize to 375, 768, and 1280; verify no document overflow and controls remain usable. | layout metrics/screenshots |
| S19 | P1 | Use long Korean/CJK filename/title and verify no mojibake or clipped critical text. | screenshot/DOM text |
| S20 | P1 | Confirm no Premiere sequence mutation or host sequence call occurs during analysis/export. | host/API request log |

## Augmentations (5)

| ID | Scenario augmentation | Why it matters |
|---|---|---|
| A01 | Empty selection, then analyze. | Validates disabled/guarded start state. |
| A02 | Duplicate the same file in a multi-select. | Exercises stable source identity and dedup behavior. |
| A03 | Cancel immediately after start, then start again. | Detects stale cancellation tokens and restart races. |
| A04 | Export before any result and export after partial result. | Checks safe empty/partial export contracts. |
| A05 | Keyboard-only tab/scene/range controls at 375px. | Checks accessible focus and narrow layout operability. |

## Execution selection

Executed this attempt: S01, S02, S03, S05, S07, S08 (adapter boundary), S09, S10, S11, S12, S13, S14, S17, S18, S19, S20 (browser boundary), plus A01, A03, A04. S04, S06, S15, S16, A02, and A05 are covered by targeted tests or marked residual where the public preview has no file-picker/host fixture.
