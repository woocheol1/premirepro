# Manual QA: video semantic analysis (`분석`)

<verdict>PASS</verdict>

Confidence: High for browser/model/runtime/export behavior. The prior export-path finding was rechecked against a fresh smoke export after the fix.

## Summary

The live preview and focused contracts work for the tested flows. Playwright drove the real browser at 1280, 768, and 375 pixels; opening `분석` left the run idle, kept analysis disabled with no sources, rejected an unsupported `.txt`, rendered hydrated sources/scenes/inspector/timeline, and stopped playback exactly at the selected scene end (`1.4s`). The real FFmpeg smoke extracted metadata, six frames, a waveform, a proxy, and a semantic result. The fresh targeted suite is 41/41 and includes restart, deletion guard, scene-range, proxy-cancel, opaque-export, cache-invalidation, and ten-video batch cases.

The prior release-gate failure is cleared. A fresh serialized export omits the raw `source.path`, normalized absolute path, and runtime cache path; `result.sourceFingerprint` is now an opaque SHA-256 digest, and an independent scan confirms no path leakage.

Real authenticated Codex output is evidenced by `actual-codex-smoke.json` (`codexVersion: 0.149.0`, model `gpt-5.6-terra`, six frames, one valid scene spanning 0–24s). This QA run itself did not perform a second authenticated Codex login/API call; the artifact is treated as an adapter/runtime result and that residual is explicit.

## Scenario coverage

20 primary scenarios were brainstormed plus five augmentations in [scenario-brainstorm.md](scenario-brainstorm.md). This attempt executed 13 primary scenarios directly or through the live runtime/UI and 3 augmentations; six file-picker/host-boundary cases are covered by focused tests or remain residual where the public browser preview has no Premiere host.

Directly evidenced: S01, S02 (hydrated UI), S03 (model/runtime contract), S05, S07, S08 (controller tests/adapter boundary), S09, S10, S11, S12, S13, S14, S17, S18, S19, plus A01, A03, A04. S20 is a read-only contract residual at the real Premiere boundary.

## Test results

- `node --test tests/video-analysis-model.test.js tests/video-analysis-runtime.test.js tests/video-analysis-controller.test.js tests/video-analysis-ui.test.js`: 27 passed, 0 failed.
- `node .omo\\tmp-video-analysis-qa\\runtime-smoke.js`: exit 0; FFmpeg/ffprobe path produced 24s metadata, 6 frames, 320 waveform bins, 1 chunk, 1 scene, 2,393,006-byte proxy.
- Playwright live preview: 3 passed, 0 failed; no page errors or request failures in the executed browser scenarios.
- Actual Codex artifact: parses as JSON and records `codexVersion` 0.149.0, `gpt-5.6-terra`, 6 frames, 1 chunk, and 1 valid scene whose range is 0–24 seconds.

## Blocking issues

None observed after the current-worktree fix. The prior P1 export privacy finding is closed by the fresh path audit: the fingerprint is opaque and both normalized absolute and runtime-temp path scans are false.

## `manualQa` matrix

### `surfaceEvidence`

| Scenario ID | Criterion reference | Surface | Exact invocation | Verdict | Artifact refs |
|---|---|---|---|---|---|
| S01 | C-OPEN | Browser UI | `playwright.cmd test .../live-preview.spec.js --workers=1 --reporter=line` | PASS | A01, A02, A03 |
| S05 | C-EXTRACT | FFmpeg/runtime smoke | `node .omo\\tmp-video-analysis-qa\\runtime-smoke.js` | PASS | A04 |
| S09 | C-UI-RENDER | Browser UI | Same Playwright invocation, hydrated QA seam | PASS | A05, A06, A07, A08 |
| S10 | C-SCENE-SELECT | Browser UI | Playwright click `[data-scene-id="pw-scene-2"]` and inspect controller state | PASS | A02, A05 |
| S11 | C-PLAYBACK-END | Browser UI/player | Playwright click `#playSelectedVideoAnalysisSceneButton`; read `video.currentTime` after 1900ms | PASS | A02, A05 |
| S13 | C-EXPORT-SAFE | Runtime export JSON | Scan `.omo/evidence/video-analysis-qa/runtime-smoke-result.json` for original and normalized path forms | PASS | A09, A10 |
| S14 | C-VALIDATION | Browser UI/file input | Playwright `setInputFiles({name:'notes.txt', mimeType:'text/plain', ...})` | PASS | A02, A11 |
| S18 | C-RESPONSIVE | Browser UI | Playwright `setViewportSize` 1280x900, 768x900, 375x760 | PASS | A02, A05, A06, A07, A08 |
| S19 | C-CJK | Browser UI | Playwright hydrated source `서울-야간-장면.mp4` and inspector text | PASS | A02, A07 |
| S20 | C-READ-ONLY | Browser/CEP boundary | Browser preview with Premiere disconnected; focused read-only UI contracts | NOT_RUN (residual) | A02, A12 |

### `adversarialCases`

| Scenario ID | Criterion reference | Adversarial class | Expected behavior | Verdict | Artifact refs |
|---|---|---|---|---|---|
| A01 | C-OPEN | eager runtime inspection | Opening the tab is presentation-only and does not start FFmpeg/Codex work | PASS | A02, A03 |
| A02 | C-CANCEL-PARTIAL | cancellation/partial failure | Cancellation invalidates active work; completed source results remain after one source fails | PASS | A12 |
| A03 | C-CHUNK-BOUND | image/chunk boundary | Every Codex chunk has at most 12 images | PASS | A03, A04, A12 |
| A04 | C-PLAYBACK-END | exact range boundary | Selected-range playback pauses at exact end, not after it | PASS | A02, A05, A12 |
| A05 | C-RESPONSIVE | narrow viewport/overflow | Body and document scroll widths do not exceed viewport at 375/768/1280 | PASS | A02, A05, A06, A07 |
| A06 | C-INVALID-FORMAT | unsupported input | Unsupported extension is rejected, count remains zero, analysis remains disabled | PASS | A02, A11 |
| A07 | C-EXPORT-PRIVACY | path leakage | Safe export omits source filesystem identity and cache paths | PASS | A09, A10 |
| A08 | C-CODEX-REAL | external adapter boundary | A real Codex result is available with model/version and scene output; no false claim of a second login in this QA run | PASS (artifact boundary) | A13 |
| A09 | C-SEQUENCE-MUTATION | Premiere-only mutation | Analysis remains read-only and does not mutate an active sequence | NOT_APPLICABLE — this feature exposes no sequence-mutation action | A12 |
| A10 | C-EMPTY | empty selection | Empty list keeps start disabled and shows add-media guidance | PASS | A02, A03 |

## `artifactRefs`

| ID | Kind | Description | Path |
|---|---|---|---|
| A01 | script | Playwright browser QA script with exact selectors and invocations | [live-preview.spec.js](live-preview.spec.js) |
| A02 | test-log | Fresh Playwright result: 3 passed, no page errors; opening, hydration, playback, responsive, invalid format | [browser-playwright-result.json](browser-playwright-result.json) |
| A03 | test-log | Fresh focused model/runtime/controller/UI test result: 41/41 | [targeted-tests.txt](targeted-tests.txt) |
| A04 | runtime-log | Fresh real FFmpeg/ffprobe smoke result | [runtime-smoke-rerun.json](runtime-smoke-rerun.json) |
| A05 | screenshot | Empty analysis tab at 1280px | [live-open-1280.png](live-open-1280.png) |
| A06 | screenshot | Hydrated analysis tab at 1280px | [live-hydrated-1280.png](live-hydrated-1280.png) |
| A07 | screenshot | Hydrated analysis tab at 768px | [live-hydrated-768.png](live-hydrated-768.png) |
| A08 | screenshot | Hydrated analysis tab at 375px | [live-hydrated-375.png](live-hydrated-375.png) |
| A09 | audit | Path-leak audit of serialized export | [export-path-audit.json](export-path-audit.json) |
| A10 | export | Serialized runtime smoke JSON inspected for omission/leakage | [runtime-smoke-result.json](../video-analysis-qa/runtime-smoke-result.json) |
| A11 | screenshot | Unsupported `.txt` input result | [live-unsupported-768.png](live-unsupported-768.png) |
| A12 | test-log | Controller/model adversarial tests for cancel/partial/exact end/max-12 | [controller-adversarial-tests.txt](controller-adversarial-tests.txt) |
| A13 | runtime-log | Authenticated Codex artifact: version/model/6 frames/1 valid scene | [actual-codex-smoke.json](../video-analysis-qa/actual-codex-smoke.json) |

## Residuals

- The browser preview displays `DEV PREVIEW • Premiere is not connected`; real Premiere CEP host invocation and sequence-mutation observation were not available in this surface.
- The authenticated Codex invocation is evidenced by the supplied artifact, but this QA worker did not perform a second login/API call.
- The current worktree was already dirty before this QA run; no product source or test files were edited by this QA run.

## Re-QA after export/guard fix (2026-08-21)

Exact rerun commands:

```text
node --test tests/video-analysis-model.test.js tests/video-analysis-runtime.test.js tests/video-analysis-controller.test.js tests/video-analysis-ui.test.js
node .omo\\tmp-video-analysis-qa\\runtime-smoke.js
.\\.omo\\evidence\\video-analysis-review-qa\\node_modules\\.bin\\playwright.cmd test .omo/evidence/video-analysis-review-qa/live-preview.spec.js --workers=1 --reporter=line
```

Observed: 41/41 Node tests passed; FFmpeg smoke exited 0; Playwright 3/3 passed with no page errors; export audit found an opaque 64-character SHA-256 fingerprint and no absolute/runtime-temp path. New focused test names verified in the 41-test run include cancelled-source restart, active-run removal guard, selected-scene playback guard reset, proxy cancellation cleanup, ten-video batch bound, and path-free export.
