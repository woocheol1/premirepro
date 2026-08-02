# Todo 7 final gate review / Visual QA Pass A

## Recommendation

- `recommendation`: **REJECT**
- `AdversarialVerify`: **needs-fix**
- `VISUAL QA PASS A`: **REVISE**
- `blockers`: 1
- Review date: 2026-08-02 Asia/Seoul
- Attempt resolution: `omo ulw-loop status --json` was attempted, but `omo` is unavailable. This report therefore uses the required `.omo/evidence/<goal>-gate-review.md` fallback.

## Original intent

Translate the image-generated Auto Edit concept into a real, token-driven, responsive `#autoEditDetail` HTML/CSS surface. Preserve the current-active-sequence-only hierarchy, five analysis metrics and distribution, Korean instruction input, three strategies, full-width proposal command, five-lane live timeline preview, warning/duration/original-preserved material, explicit cancel-first confirmation, sticky apply footer, accessible busy/error/recovery/stopping/success states, IME behavior, reduced motion, and functional 360x520, 420x760, wide, and short-height layouts. Do not ship or load the concept PNG, introduce a framework, alter unrelated tabs, or substitute a bitmap.

## Desired outcome

Users should be able to traverse the entire workflow at every contracted viewport without clipped or unreachable content, with the apply footer continuously accessible and Korean guidance/input wrapping at natural word boundaries. The 36 authoritative captures and binary receipts should faithfully prove that result on the current source.

## User outcome review

The old scroll/clipping blocker is repaired. At 360x520, 420x760, and 971x620, every overflowing populated state has a positive `.auto-edit-scroll-body` range; owner-only independent probing reaches the scan action, textarea, all three strategy radios, proposal action, preview, operations, warning, durations, preserved status, and apply action with zero clipping against overflow ancestors. The sticky footer remains visible throughout. The wide/reference hierarchy, five lanes and locks, ruler, waveforms, dense operation grammar, long-warning distinction, modal, IME, reduced motion, and state treatments otherwise pass.

The shipped visual still fails the explicitly requested Korean-orphan review. The active-sequence safety copy and textarea use `overflow-wrap: anywhere` with normal word breaking. Current rendered evidence splits Hangul eojeols between lines. The harness returns success because its orphan detector examines only two footer nodes and a short hard-coded suffix list. Thus the all-36 packet is current and structurally valid but its exit-0 result is misleading for the Korean-typography criterion.

## Blockers

### 1. Korean guidance and long instruction break inside Hangul words

- `violatedCriterion`: `T7-WHAT-KOREAN-TYPOGRAPHY / REQUEST-KOREAN-ORPHAN-DETECTION` — Todo 7 requires reuse of Korean typography and the final verifier request explicitly requires Korean orphan detection on the all-36 current evidence.
- `observation`: At 360px the active-sequence sentence splits `시퀀스로` into `시퀀스 / 로`. The long textarea additionally splits `호흡은` into `호 / 흡은`, `기존` into `기 / 존`, and `재배치해` into `재 / 배치해`. At 420px it splits `이어지는` into `이 / 어지는` and `미디어를` into `미 / 디어를`. At 971x1619 it splits `유지하고` into `유지 / 하고`.
- `rootCause`: `.auto-edit-sequence-copy small` and `.auto-edit-instruction-field textarea` retain `overflow-wrap: anywhere` and computed `word-break: normal`; current source is `client/styles.css:7596-7600` and `client/styles.css:7819-7832`.
- `falsePositiveMechanism`: `tests/auto_edit_ui_harness.py:129-139` persists and checks only footer visual lines. It does not inspect the active-sequence guidance or textarea line boundaries, so both fresh verifier layout runs exit 0 while the semantic splits remain.
- `evidencePointer`:
  - `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/layout-preview-minimum-360x520.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/layout-long-warning-reference-971x1619.png`
  - `client/styles.css:7596`
  - `client/styles.css:7819`
  - `tests/auto_edit_ui_harness.py:129`
- `requiredFix`: Apply Korean-safe wrapping to the active-sequence guidance and textarea, extend the rendered detector beyond footer-only hard-coded cases to flag any intra-eojeol Hangul line boundary, regenerate all affected authoritative captures, and rerun Pass A on the newly frozen source.

## Fresh reproduced evidence

- UI contract: `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-a/verifier-ui-contract.tap tests/auto-edit-ui-contract.test.js` -> exit 0, 6/6.
- Exact combined suite: `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-a/verifier-combined-regressions.tap tests/auto-edit-ui-contract.test.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js` -> exit 0, 358/358.
- Fresh layout run: `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-a/verifier-layout` -> exit 0, 34 captures.
- Repeated layout run: same command to `verifier-layout-repeat` -> exit 0, 34 captures; 34/34 hashes match the first fresh verifier run.
- Fresh preview/apply: `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-a/verifier-preview-apply` -> exit 0, 2 captures.
- Correct dependency-aware typecheck: `uv run --with basedpyright --with 'typer>=0.12,<1' --with 'playwright>=1.40' basedpyright --level error tests/auto_edit_ui_harness.py` -> 0 errors.
- Python no-excuse checker -> no violations; harness pure LOC 223 (warning band, not a Todo 7 blocker).
- `node --check` for both relevant JS tests, in-memory Python compile, scoped `git diff --check`, and `git status --short -- dist` all pass/empty.

## Authoritative artifact audit

- All 36 authoritative PNGs were individually opened and visually inspected: 34 layout/state captures and 2 preview/apply captures.
- Both screenshot indexes were independently revalidated: 36/36 PNG signatures, dimensions, byte counts, and SHA-256 values match.
- Current frozen input hashes match the eight hashes declared by `revision/final/verification.md`.
- Every authoritative PNG mtime is later than all eight frozen source/test mtimes; stale count 0.
- Dimensions/counts: 360x520 (7), 420x520 (1), 420x760 (13), 971x620 (1), 971x1619 (7), 971x1628 (7).
- Two fresh verifier layout runs are bit-identical. Three authoritative error/recovery/host-unavailable default images differ bitwise from the fresh run but are visually equivalent, source-bound, and non-stale; this is a NOTE, not the blocker.

## Adversarial classes

- Scroll regression at 360x520, 420x760, 971x620: **confirmed fixed**. Minimum positive populated range is 679px; zero owner-only clipping violations; footer always visible.
- Required reachability: **PASS**. Scan, textarea, three strategies, proposal, preview, operations, warning, durations, preserved status, five locks, and apply are reachable/visible. Interactive controls focus with document scroll remaining zero.
- Long warning: **PASS** for visibility/distinction. Minimum/default preview and long-warning hashes differ and the warning is visible.
- Korean orphans: **FAIL** as blocker above.
- Busy/error/recovery/stopping: **PASS visually/state-wise**. `aria-busy` and apply-disabled matrix are correct; loading exposes cancel, applying exposes stop, stopping disables stop, error/recovery expose retry.
- Modal: **PASS**. Cancel-first focus, backward/forward trap, Escape close, and focus return reproduced.
- IME: **PASS**. Count remains 0 during composition and becomes 2 after `compositionend`; value remains `한글`.
- Reduced motion: **PASS** by scoped media rule/static and computed-browser review.
- Bitmap/runtime concept: **PASS**. Auto Edit markup contains no `img`, canvas, background image, or URL; runtime concept references under `client/` are zero.
- Tokens/scoping: **PASS**. Scoped block has zero raw color literals and zero escaped `.auto-edit-*` selectors.
- Unrelated tabs/distribution: **PASS within Todo 7 attribution**. Auto Edit selectors remain scoped; dirty attribution separates unrelated same-file edits; `dist` is unchanged.
- Timeout/cancel applicability: **UI-state PASS, runtime proof N/A to Todo 7**. The isolated harness proves only visual availability/disablement, not a real Codex timeout or host cancellation. Do not reuse it as Todo 6/8 runtime evidence.

## Direct remove-ai-slops / programming pass

- Deletion/absence assertions for the legacy sequence picker, caption/transcript copy, obsolete marker modes, and runtime concept PNG are static removal tests, but each maps directly to an explicit Todo 7 criterion and is not excessive.
- The UI contract mirrors CSS properties and harness source strings. Those implementation-coupled checks supply limited confidence and are non-blocking because the browser probe covers geometry; however, the footer-only Korean assertion creates the false success described by the blocker.
- The preview/apply fixture pre-fills `result.originalPreserved=true` and then asserts it. That is tautological for real original-sequence preservation; it is acceptable only as Todo 7 UI-state fixture evidence and must not be used for Todo 8 transaction claims.
- The 36-image matrix is not excessive; it is the requested state/viewport surface.
- No prose/prompt pin, bitmap fake, unnecessary production parser/normalizer, speculative production extraction, dead visual abstraction, or gratuitous animation was found.
- The harness is 223 pure lines and one raw JavaScript fixture/probe is very large. This is a maintenance warning, not a stated-criterion blocker; split before the next substantive expansion.
- Earlier Pass A/Pass B artifacts explicitly contain the same deletion-only, implementation-mirroring, preset-success, bitmap, parser/normalizer, and oversized-harness perspectives. No revised standalone code-review report exists; this direct current-tree pass supplies the current coverage.

## Checked artifact paths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md:124-130`
- `DESIGN.md`
- `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`
- `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-7/dirty-attribution.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pass-a/pass-a-report.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/clone-fidelity/todo-7-clone-fidelity.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-b/todo-7-gate-review.md`
- `.omo/evidence/openmontage-auto-edit/task-7/revision/final/verification.md`
- Every file under `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/`
- Every file under `.omo/evidence/openmontage-auto-edit/task-7/revision/final/preview-apply/`
- `client/index.html` Auto Edit block
- `client/styles.css:7477-8511`
- `tests/auto-edit-ui-contract.test.js`
- `tests/auto_edit_ui_harness.py`
- Related assertions in `tests/ai-edit-panel.test.js`
- Fresh verifier-owned output under `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-a/`

## Exact evidence gaps

1. The current harness checks semantic wrapping only in footer copy; it has no general Hangul intra-word line-boundary assertion for sequence guidance, textarea content, warnings, operation reasons, modal copy, or preserved-status copy.
2. Narrow/default long-warning captures are intentionally scrolled to the warning and therefore do not expose the textarea top; the exact/wide current capture and independent rendered mirror reproduce the instruction split.
3. Preview/apply does not independently snapshot original before/after; `originalPreserved` is preset. This is outside Todo 7 host-integration scope.
4. No current standalone code-review/manual-QA matrix/notepad path was supplied. Earlier reports plus this direct pass cover the review; absence is not itself a Todo 7 blocker.
5. The harness preload owns modal/state/IME behavior for this isolated HTML/CSS task. It must not be cited as proof that later production controller/apply integration is complete.

## Terminal verdict

`AdversarialVerify: needs-fix`

`VISUAL QA PASS A: REVISE`

The scroll/fidelity repair is real, but approval remains blocked until Korean-safe wrapping and broad rendered orphan detection replace the current `overflow-wrap: anywhere`/footer-only false-positive path and the affected evidence is freshly recaptured.
