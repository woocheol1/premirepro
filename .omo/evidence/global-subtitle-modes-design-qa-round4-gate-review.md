# Global subtitle modes design QA round 4

## recommendation

**APPROVE** (`PASS` for the requested gate vocabulary)

## blockers

None.

## originalIntent

Ship one global subtitle-preview mode selector above the whole list, with mutually exclusive `일반`, `수정`, and `분할·결합` behavior. Normal must keep every row read-only; text mode must make every single-language row editable and expose no split/merge controls; split/merge mode must keep row text read-only and expose its boundary controls for every row. At mobile width, both `#subtitlePreviewHint` and `.subtitle-preview-text` must wrap Korean/CJK copy at natural word boundaries without ellipsis, clipping, syllable-level Hangul breaks, or horizontal overflow.

## desiredOutcome

At mobile, tablet, and desktop widths, users see one selector controlling the entire subtitle list. Each mode changes all rows consistently, and the Korean hint/caption copy remains fully readable and contained on mobile.

## userOutcomeReview

PASS. The HTML contains one global group with exactly the three requested labels and no row-level mode markup. [product] `client/index.html:1010-1016`

The global click handler updates one `state.subtitlePreviewMode`, re-renders the selected variant, and applies the active/disabled state to the three controls in the single switch. [product] `client/index.js:26393-26438`

The row renderer creates plain text in normal mode, adds `contenteditable=true` only when the global mode is `text`, and appends a boundary panel only when the global mode is `split-merge`. This logic runs for every single-language entry; bilingual rows reset to normal/read-only. [product] `client/index.js:26774-26852` [product] `client/index.js:28705-28723`

Every non-empty split/merge row receives word-boundary slash controls and a terminal merge slash; the last row's terminal merge control remains rendered but disabled because there is no next row. [product] `client/index.js:26855-26901`

The focused Playwright harness asserts the observable global transition across both fixture rows: zero editors/actions in normal, two editors and no boundaries/actions in text, and two boundary panels with no editors in split/merge. [evidence] `tests/subtitle_split_merge_ui_harness.py:196-214`

The CJK CSS uses normal whitespace, normal overflow wrapping, and `word-break: keep-all` for both the hint and caption text; the hint is visible with no ellipsis and the preview container suppresses no overflowing child because the measured child width stays contained. [product] `client/styles.css:5754-5765` [product] `client/styles.css:5807-5824` [product] `client/styles.css:5878-5886`

The current harness injects actual Korean caption text, asserts the exact DOM text, verifies `white-space: normal`, `overflow-wrap: normal`, `word-break: keep-all`, `scrollWidth <= clientWidth + 1`, and a multi-line height, then executes that check from `main`. [evidence] `tests/subtitle_split_merge_ui_harness.py:232-247` [evidence] `tests/subtitle_split_merge_ui_harness.py:307-316`

An independent current-source browser reproduction passed all nine non-capturing behavior functions. Its additional mobile probe measured the hint at `clientWidth=221`, `scrollWidth=221`, `clientHeight=27`, `lineHeight=13.5`, `overflow=visible`, `textOverflow=clip`, `whiteSpace=normal`, `overflowWrap=normal`, and `wordBreak=keep-all`; it also measured one `#subtitlePreviewModeSwitch`, three global mode buttons, and zero mode buttons inside `#subtitlePreview`. [evidence] live Playwright probe executed 2026-08-01 during this review against `client/index.html` and injected current `client/index.js`

All nine requested captures were opened at original resolution. Mobile normal/text/split-merge show complete two-line Korean hints with natural phrase/word boundaries and no ellipsis or clipped text; all three widths show one selector above the whole list, no row-local mode controls, normal read-only rows, text-only editable rows, and split/merge boundary panels on both rows. No requested image shows horizontal overflow. [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-normal.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-text-edit.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-split-merge.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-normal.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-text-edit.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-split-merge.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-normal.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-text-edit.png` [evidence] `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-split-merge.png`

`node --check client/index.js` passed during this review. [evidence] terminal invocation executed 2026-08-01

## direct remove-ai-slops and programming pass

- No deletion-only test, test that merely verifies a requested removal, tautological expected value, unnecessary production extraction, parsing layer, normalization layer, dead helper, or speculative abstraction was introduced for this scoped UI outcome.
- The global-mode harness exercises rendered DOM behavior rather than only grepping source. The exact CSS-value assertions are implementation-coupled and would be weak alone, but they are paired with exact Korean DOM content, multi-line geometry, horizontal containment, live mode transitions, and direct screenshot inspection. This is a NOTE, not false-confidence coverage that violates a criterion. [evidence] `tests/subtitle_split_merge_ui_harness.py:196-247`
- The renderer is direct and scoped: one global mode state and one per-entry render branch. No per-row mode state/control abstraction remains. [product] `client/index.js:26407-26438` [product] `client/index.js:26774-26852`
- The existing code-review report explicitly records both `omo:remove-ai-slops` and `omo:programming` perspectives and identifies implementation-mirroring/false-confidence tests. It predates this final global-mode/CJK round and is not used as success proof. [evidence] `.omo/evidence/subtitle-split-merge-code-review.md:28-33`
- The broader HIGH findings in that older report address pointer focus, persistence, short timing, and merge spacing. They are outside the stated selector/mode/CJK criteria for this gate and therefore remain NOTES rather than blockers here. [evidence] `.omo/evidence/subtitle-split-merge-code-review.md:41-57`

## checkedArtifactPaths

- `F:/CursorDevelopment/app/premirepro/client/index.html`
- `F:/CursorDevelopment/app/premirepro/client/index.js`
- `F:/CursorDevelopment/app/premirepro/client/styles.css`
- `F:/CursorDevelopment/app/premirepro/tests/subtitle_split_merge_ui_harness.py`
- `F:/CursorDevelopment/app/premirepro/tests/subtitle_split_merge_fixture.py`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-code-review.md`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-ui-clone-fidelity.md`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-ui-qa-20260801/subtitle-split-merge-ui-manual-qa.md`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-ui-qa-20260801/harness-pass.txt`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-split-merge-ui-qa-20260801/node-tests.txt`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/global-subtitle-modes-design-qa-round2-gate-review.md`
- `F:/CursorDevelopment/app/premirepro/.omo/evidence/subtitle-modes-visual-audit-gate-review.md`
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

- `omo ulw-loop status --json` could not run because `omo` is unavailable on PATH. The repository's ULW files describe an unrelated Project Media goal, so this report uses the required non-ULW fallback path.
- No current-round executor packet or notepad path was supplied or found. Neither is a stated success criterion for this bounded source-and-artifact gate.
- The supplied PNG timestamps are `2026-08-01 19:11:54-56`, while the filesystem currently reports later writes for `client/index.html` (`19:12:30`) and `client/styles.css` (`19:12:38`). This weakens timestamp-based source identity, but it does not block a stated UI criterion because the current source was independently reproduced in Chromium and the supplied images were used only for direct visual confirmation.
- The persisted manual-QA and code-review reports predate the current global-mode/CJK fix. Their prose is treated as untrusted context; approval rests on direct source inspection, current-source live reproduction, and direct inspection of all nine supplied images.
