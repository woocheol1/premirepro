# Runtime QA Run Artifact

## Run ID

`2026-07-31-0045-subtitle-word-timing`

Repository SHA at final verification: `4fa210ca3663ad91da0e1d2e1cd991f996ea7494`

## Input

Improve WhisperX maximum-character subtitle splitting so every child caption uses its included first and last word timestamps, prefers natural Korean/English boundaries, preserves mixed/no-space text, and safely handles partial or missing word timestamps across preview, editable entries, SRT export, Premiere caption handoff, backup/restore, and setting reflow.

Changed implementation and regression coverage:

- `client/subtitle-ng-model.js`
- `tests/subtitle-ng-model.test.js`

Browser evidence:

- `manual-qa.html`
- `manual-qa.png`

## Operation

`regression-test`

The run combines model-level Node regressions, the existing panel wiring regression, full repository regression execution, static downstream flow review, and a browser-rendered 15-second representative result.

## Assumptions

- The generated WhisperX JSON is the canonical reflow source when `rawJsonText` exists.
- Preview, SRT export, and Premiere caption creation keep consuming the processed entry/SRT variant; no UI wiring change was required.
- Live Premiere was not mutated. Caption handoff was verified through the existing panel regression and the exact processed-entry payload rendered in the browser QA page.
- Four installer tests that require absent, untracked root setup files are pre-existing baseline failures and are outside this subtitle change.

## Commands

Working directory: `F:\CursorDevelopment\app\premirepro`

| Command | Exit | Result |
| --- | ---: | --- |
| `node --test tests/subtitle-ng-model.test.js` before implementation | 1 | 29 passed, 5 failed as expected |
| `node --check client/subtitle-ng-model.js` | 0 | Syntax valid |
| `node --test tests/subtitle-ng-model.test.js` | 0 | 34 passed, 0 failed |
| `node --test --test-name-pattern="subtitle generation reads WhisperX JSON word timings" tests/panel-regressions.test.js` | 0 | 1 passed, 0 failed |
| Deterministic 500-case mixed/partial-timestamp invariant probe | 0 | Text, max length, parent bounds, positive duration, and non-overlap all passed |
| `node --test tests/*.test.js` | 1 | 473 passed, 4 unrelated installer failures, 1 skipped |
| Chrome QA at `manual-qa.html` | pass | `PASS · 동기화 정상`; 4 captions; max 15/15; no overlap; no console warnings/errors |

## Static Checks

- WhisperX JSON parsing now retains words with partial or absent timestamps.
- Missing endpoints are interpolated only between known word anchors and the parent segment bounds, weighted by word text length.
- Fully timestamped words retain their source start/end values when valid and ordered.
- Max-character and oversized sentence/punctuation groups use the same natural-boundary selector.
- Punctuation-only tokens attach to preceding spoken text and cannot become a leading caption.
- Output text follows the source segment's original spacing, including no-space mixed Korean/English/numeric text.
- Reflow setting changes still start from `rawJsonText`, not previously processed timecodes.
- Preview, editable variants, SRT export, caption actions, history, and backup continue to share processed entries/SRT.
- `git diff --check` passed.
- JavaScript/HTML LSP was unavailable because the workspace has no TypeScript/Biome installation; Node syntax and runtime tests provided executable validation.

## Final Output

Pass for the requested subtitle timing behavior.

The 15-second browser scenario produced:

1. `00:00:00,200 → 00:00:01,100` — `먼저 짧게 말하고,`
2. `00:00:01,100 → 00:00:05,800` — `뒤에서는 WhisperX`
3. `00:00:05,800 → 00:00:12,000` — `2026 타임코드를 정확하게`
4. `00:00:13,400 → 00:00:14,800` — `맞춥니다`

The preview, generated SRT, and caption payload displayed the same four entries. Text was preserved, every entry stayed within the 15-second parent, and no entries overlapped.

Blocking issues: none for subtitle timing.

Residual risks:

- Live Premiere caption-track creation was not executed because it mutates the user's active timeline.
- If WhisperX word text does not correspond to the segment text even after whitespace normalization, the model intentionally falls back to parent-bounded text splitting to avoid deletion or duplication.
- Manual edits are still replaced when the user changes split settings because reflow intentionally restarts from the original raw transcription.

## QA Recommendation

Accept the subtitle timing change. Keep the new model regressions and browser QA artifact for repeatable coverage; perform one optional live Premiere caption import on a disposable sequence before a public installer release.
