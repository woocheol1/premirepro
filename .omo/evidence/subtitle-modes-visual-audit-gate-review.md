# Subtitle preview three-mode visual gate review

## recommendation

**APPROVE**

## blockers

None.

## originalIntent

Audit the fresh Premiere subtitle-preview implementation and captures for three mutually exclusive active-row modes: normal mode with only `수정` and `분할·결합`; text-edit mode with editable text and only `수정 완료`, without split boundaries; split-merge mode with non-editable text, word `/` split controls, a terminal merge boundary, and only `분할·결합 완료`. Narrow wrapping, target size, visible keyboard focus, ARIA, and non-color cues must remain usable.

## desiredOutcome

Users can enter either editing mode without exposing controls from the other mode, complete the mode back to the normal row, and operate the UI at mobile, tablet, and desktop panel widths with no clipping or horizontal overflow. Interactive controls have accessible names, visible keyboard focus, and at least 24 CSS-pixel targets.

## userOutcomeReview

PASS. The nine requested fresh captures show the exact three states at all three widths. Mobile stacks timecode, text, actions, and the boundary panel without collision; tablet and desktop preserve the compact two-column row. Mode state is identifiable by structure and text labels, not color alone: editable field plus `수정 완료` in text mode, and a labeled boundary panel plus dashed/amber terminal merge divider and `분할·결합 완료` in split-merge mode. No requested capture shows clipping, truncation, or horizontal overflow.

The current DOM renderer makes only text mode contenteditable and only split-merge mode render boundaries (`client/index.js:26770-26817`). Buttons and boundaries have per-row ARIA labels (`client/index.js:26783-26805`, `26850-26870`). CSS provides 28 px action targets, 24 px boundary targets, explicit focus rings, a dashed merge divider, wrapping tokens, and a stacked narrow layout (`client/styles.css:65-66`, `5891-6012`, `11349-11368`).

## reproducedEvidence

- `node --check client/index.js`: PASS.
- `node --test tests/subtitle-ng-model.test.js tests/panel-regressions.test.js`: PASS, 267/267.
- Non-capturing Playwright probe: PASS, 11 checks. Re-ran all eight behavioral functions from `tests/subtitle_split_merge_ui_harness.py` except the capture writer, then independently checked all three modes at 375, 768, and 1280 px.
- At each width the probe verified exact active-row action labels/counts; text mode `contenteditable=true`, `role=textbox`, and an accessible name; absence of split controls in text mode; non-editability and two split plus one terminal merge control in split-merge mode; non-empty ARIA names; all control dimensions at least 24x24 px; dashed terminal divider; keyboard `:focus-visible` with a 2 px solid outline; and preview horizontal overflow no greater than 1 px.
- All nine required PNGs were opened at original resolution and inspected directly.

## checkedArtifactPaths

- `F:/CursorDevelopment/app/premirepro/client/index.js`
- `F:/CursorDevelopment/app/premirepro/client/styles.css`
- `F:/CursorDevelopment/app/premirepro/tests/subtitle_split_merge_ui_harness.py`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-code-review.md`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-ui-clone-fidelity.md`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-ui-qa-20260801/`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-normal.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-text-edit.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-split-merge.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-normal.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-text-edit.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-split-merge.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-normal.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-text-edit.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-split-merge.png`

## skillPerspectiveReview

Direct `omo:remove-ai-slops` and `omo:programming` pass: no scoped production extraction, parsing, normalization, dead helper, broad catch, or deletion-only test was added solely to satisfy this visual requirement. The Python harness asserts observable browser behavior and generated surfaces; exact Korean labels are part of the stated user-visible contract. The source-regex checks in `tests/panel-regressions.test.js:4201-4223` mirror implementation and offer weaker confidence, but they are not the approval basis because the independent browser probe exercises the real DOM. This is a NOTE, not a blocker against any stated criterion.

The existing code-review report explicitly includes both required skill perspectives and overfit/implementation-mirroring coverage. Its prior FAIL observations are stale relative to the inspected current source and tests (for example, editable-text clicks now return before row seek at `client/index.js:26295-26303`, persistence now fails closed, and current model tests cover short word timing and Korean spacing). The report was not treated as proof of success.

## exactEvidenceGaps

- `omo ulw-loop status --json` could not run because `omo` is not on PATH; the mandated non-ULW fallback report path is used.
- No notepad path or executor success packet was supplied or found. Neither is a stated success criterion for this scoped visual audit.
- The requested nine captures do not include the three older `*-keyboard-focus.png` files. This is not a gap in the conclusion because focus was reproduced directly in the live browser at every requested width without rewriting the fresh captures.

