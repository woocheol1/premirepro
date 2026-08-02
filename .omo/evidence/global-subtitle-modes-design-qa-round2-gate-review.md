# Global subtitle modes design QA round 2

## recommendation

**REJECT** (`REVISE` for the requested visual-QA vocabulary)

## blockers

1. `violatedCriterion`: `CJK-PRECISION / mobile Korean mode instruction wraps without truncation or unnatural phrase splitting`
   - `observation`: The mobile normal hint splits the single Korean word `선택하세요` as `선 / 택하세요`, and the mobile split/merge hint splits `다음` as `다 / 음`. The complete copy remains visible, but these mid-word breaks fail the required CJK precision of the mobile wrapping fix.
   - `evidencePointer`: `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-normal.png` (hint below the result summary), `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-split-merge.png` (same region), and `client/styles.css:5754-5763` (`overflow-wrap: anywhere` permits the observed syllable-level break). The harness checks two-line height and non-truncation but not semantic word integrity at `tests/subtitle_split_merge_ui_harness.py:245-253`.

## originalIntent

Audit the latest global subtitle-preview mode UI after the mobile hint specificity fix. The whole preview must have one mode selector above the list: normal is fully read-only; text mode makes every single-language row editable without slash boundaries; split/merge makes every row read-only and exposes word-boundary slash controls plus a terminal merge slash. No per-row mode or action controls are allowed. Mobile Korean instructions must wrap rather than truncate, while tablet and desktop remain compact and overflow-free.

## desiredOutcome

All nine fresh captures and the live DOM show the same global three-mode behavior, with readable Korean instructions at mobile and compact single-line instructions at tablet and desktop.

## userOutcomeReview

The global-mode behavior passes. Direct Chromium reproduction found exactly one `#subtitlePreviewModeSwitch`, no nested/per-row mode controls, two read-only rows in normal mode, two editable rows and no slash actions in text mode, and two read-only boundary panels with five total slash actions in split/merge mode. Preview horizontal overflow was `0` at 375, 768, and 1280 CSS pixels. Source confirms the one selector at `client/index.html:1010-1015` and global row rendering at `client/index.js:26721-26779`.

Tablet and desktop captures are compact and overflow-free in all three modes. Mobile copy is fully visible in two lines, but two of the three states use unnatural Korean mid-word breaks. Because the requested round specifically gates the mobile Korean instruction and the applicable visual-QA CJK criterion treats unnatural semantic breaks as blocking, the shipped surface needs one more CSS adjustment.

## direct remove-ai-slops and programming pass

- No per-row mode/action abstraction remains in the scoped renderer; the mode state is applied once and each row is rendered from that state.
- No deletion-only test, requested-removal-only test, tautology, production parser/normalizer, or unnecessary extraction was added for this fix.
- `tests/subtitle_split_merge_ui_harness.py:196-214` exercises the observable global mode transition across all rows. Its mobile CSS-property assertions at `245-253` are somewhat implementation-oriented and can provide false confidence about line quality: they prove wrapping and non-truncation, not natural Korean word boundaries. Direct screenshot inspection exposed the gap.
- The existing code-review report explicitly records `omo:remove-ai-slops` and `omo:programming` coverage and discusses implementation-mirroring/false-confidence tests at `.omo/evidence/subtitle-split-merge-code-review.md`. That report predates the current global-selector round and is not treated as success evidence.

## reproduced evidence

- All eight non-capturing behavioral functions in `tests/subtitle_split_merge_ui_harness.py` passed against the local client.
- Live responsive probe at 375/768/1280 px: `modeSwitchCount=1`, `nestedModeControls=0`, mode editor counts `0/2/0`, action counts `0/0/5`, boundary counts `0/0/2`, and preview horizontal overflow `0` for normal/text/split-merge.
- Mobile hint computed style: `white-space: normal`, `text-overflow: clip`, `overflow: visible`, height `27px` at `13.5px` line-height; tablet and desktop height `14px` at the same line-height.
- All nine requested PNGs were opened at original resolution. Each PNG timestamp is `2026-08-01 18:59:16-18`, after `client/styles.css` at `18:59:08` and the harness at `18:58:50`.

## checkedArtifactPaths

- `F:/CursorDevelopment/app/premirepro/client/index.html`
- `F:/CursorDevelopment/app/premirepro/client/index.js`
- `F:/CursorDevelopment/app/premirepro/client/styles.css`
- `F:/CursorDevelopment/app/premirepro/tests/subtitle_split_merge_ui_harness.py`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-code-review.md`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-ui-qa-20260801/subtitle-split-merge-ui-manual-qa.md`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-normal.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-text-edit.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-split-merge.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-normal.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-text-edit.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-split-merge.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-normal.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-text-edit.png`
- `F:/CursorDevelopment/app/premirepro/harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-split-merge.png`

## exactEvidenceGaps

- `omo ulw-loop status --json` could not run because `omo` is unavailable on PATH, so the required non-ULW fallback report path is used.
- No notepad path or current-round executor packet was supplied. This did not prevent direct source, live-browser, report, manual-QA, and screenshot verification.
- The current harness does not assert natural Korean word boundaries; it only asserts wrapping-related computed styles and two-line height on mobile.
