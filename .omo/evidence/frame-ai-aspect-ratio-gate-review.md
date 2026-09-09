# Frame AI aspect ratio gate review

- recommendation: APPROVE
- blockers: none

## originalIntent

Allow Frame AI users to choose landscape 16:9 or portrait 9:16, prevent portrait source/result previews from being cropped, make generated images request the chosen ratio, and confirm 2/3-result concurrent generation behaves correctly.

## desiredOutcome

The Frame AI tab exposes a ratio selector; source and generated previews render the full image in the selected canvas at narrow and wide panel widths; single and batch requests propagate the selected ratio through app-server and legacy fallback; concurrent candidates start without waiting for earlier candidates, use distinct output paths, and retain valid results under partial failure.

## userOutcomeReview

APPROVE. The selected ratio is read from `frameAiAspectRatioSelect`, drives both preview shells through panel CSS variables, is locked while generation is active, and is included in single and batch payloads. Both prompt builders explicitly request one PNG at the selected ratio and instruct recomposition/extension without stretching or letterboxing. The batch path launches all candidates before awaiting `Promise.all`, gives each candidate a unique output/response path and variant index, preserves ordered selection, and handles partial/all failures without treating authorization rejection as a successful null result.

Real Chrome QA passed six viewport/ratio cases at 375, 768, and 1280 px. I inspected all six screenshots and reran `browser-qa.cjs`; source and result fixtures use `object-fit: contain`, preserve TOP and BOTTOM, and can be fully reached by panel scrolling. I independently reran the focused tests: 10 relevant `ai-edit-panel` scenarios and 12 aspect-ratio/concurrency scenarios passed.

## remove-ai-slops and programming review

Direct review found no scope-drifting production abstraction, dead code, defensive wrapper, or unnecessary normalization in the focused change. The new tests include some source extraction and prompt-text matching, but they verify meaningful scheduling and ratio propagation contracts; observable browser QA independently covers the preview behavior, so they do not create false confidence for the stated outcome. The one-line `autoEditMarkup` correction only narrows an existing assertion to the Auto Edit detail and is appropriately scoped.

No separate code-review report was supplied in this bounded handoff. The direct skill-perspective pass and evidence directory support approval; absence of another report is not a criterion failure.

## checkedArtifacts

- `client/index.html`
- `client/index.js`
- `client/styles.css`
- `client/codex-adapter.js`
- `tests/frame-ai-aspect-ratio.test.js`
- `tests/frame-ai-concurrency.test.js`
- scoped correction in `tests/ai-edit-panel.test.js`
- `artifacts/frame-ai-aspect-20260909/browser-qa.cjs`
- `artifacts/frame-ai-aspect-20260909/browser-evidence.json`
- all six PNG screenshots under `artifacts/frame-ai-aspect-20260909/`
- `artifacts/frame-ai-aspect-20260909/targeted-tests.log`
- `artifacts/frame-ai-aspect-20260909/README.md`

## verification

- Browser QA rerun: PASS, six viewport/ratio cases plus count-toggle and busy-state locking.
- Focused Node tests rerun: PASS, 22/22.
- JavaScript syntax: PASS for `client/index.js`, `client/codex-adapter.js`, and the browser QA harness.
- LSP diagnostics: unavailable because both requests timed out; syntax and behavioral tests supply the applicable evidence.
- Combined broader run: one unrelated existing Auto Edit source-extraction assertion fails on line-ending-sensitive matching; the focused Frame AI scenarios pass and this failure is outside the requested change.

## exactEvidenceGaps

- No live remote image generation was executed, so final server-produced pixel dimensions were not measured. The verified contract is that 16:9 or 9:16 is propagated to both generation paths and explicitly required in their prompts.
- No real Premiere timeline insertion was executed in this review. This does not affect the ratio selector, preview rendering, or local concurrency scheduling criteria.

