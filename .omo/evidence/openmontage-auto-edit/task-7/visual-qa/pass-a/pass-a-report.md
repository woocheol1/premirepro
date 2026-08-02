# Todo 7 Adversarial Verification and Visual QA Pass A

## Recommendation

- `recommendation`: **REJECT / REVISE**
- `adversarialVerdict`: **needs-fix**
- `confidence`: **HIGH (0.99)**

## Original intent

Redesign the Premiere CEP automatic-edit tab as real, scoped, token-driven HTML/CSS based on the generated concept hierarchy. The workflow must expose only the current active sequence; analysis metrics; an IME-safe instruction; three strategies; proposal generation; a live timeline/operation preview; warnings/durations/original-preserved status; cancel-first confirmation; and a sticky explicit apply action. No caption/transcript UI, runtime bitmap substitution, framework, unrelated-tab styling, clipped controls, horizontal overflow, or inaccessible narrow/short states is allowed.

## Desired outcome

At 360x520, 420x760, the wide concept comparison, and short-height variants, the workflow body must scroll instead of shrinking/clipping its panels. Every required control and state must remain reachable, focus-visible, and truthfully evidenced. The harness must fail nonzero when that contract is violated.

## User outcome review

The wide 971x1628 surface is a real DOM implementation with coherent repository tokens, correct active-sequence hierarchy, all required content, a live interval preview, visible original-preserved messaging, and a sticky explicit apply footer. The narrow and short-height outcome is not usable: grid rows shrink the analysis/request/preview panels to the available height while each panel hides overflow. At 360x520 the scan button itself is clipped, so the user cannot start the workflow. At 420x760 and 971x620 the textarea, all three strategies, proposal command, preview, operations, and warning content are clipped. The scroll owner reports no scroll range, so users cannot recover the hidden controls by scrolling.

## Blockers

### 1. Required controls are clipped and unreachable at contracted viewports

- `tag`: `[product]`
- `violatedCriterion`: `T7-RESPONSIVE-SCROLL` — Todo 7 requires narrow/short panel scrolling and functional layouts at 360x520, 420x760, and the wide/short comparison viewports without clipped primary actions; DESIGN.md says the 360x520 minimum must remain operational with the footer outside one bounded scroll body.
- `evidencePointer`:
  - `client/styles.css:7492-7510` defines the bounded grid/scroll body.
  - `client/styles.css:7667-7672` sets `.auto-edit-panel { overflow: hidden; }`.
  - Fresh images `layout/layout-preview-minimum-360x520.png`, `layout/layout-preview-default-420x760.png`, `layout/layout-preview-short-420x520.png`, and `layout/layout-preview-short-wide-971x620.png` visibly show compressed cards with missing interior controls.
  - Independent live-DOM probe against the real panel and the harness preload seam:
    - 360x520: scroll body `clientHeight=367`, `scrollHeight=367`, `canScroll=false`; scan button rect `272..314` lies outside analysis panel `212..260`; textarea `390..484`, strategies `499..615`, proposal CTA `672..714` lie outside request panel `268..317`; preview `469..621` and action list `633..647` lie outside preview panel `325..373`.
    - 420x760: scroll body `clientHeight=625`, `scrollHeight=625`, `canScroll=false`; textarea `484..578`, strategies `593..709`, and proposal CTA `788..830` exceed request panel `378..501`; preview `633..813` and actions `825..839` exceed preview panel `509..631`.
    - 971x620: scroll body `clientHeight=532`, `scrollHeight=532`, `canScroll=false`; textarea/strategies/proposal and preview/actions exceed their `282..403` and `411..532` panels.
    - 971x1628 control rectangles remain within their panels, proving this is responsive/short-height shrinkage rather than missing DOM.
- `impact`: the 360x520 minimum cannot start analysis; narrow/default users cannot reach the instruction, strategy, proposal, preview-operation, or warning controls; keyboard focus can enter controls that are visually clipped.
- `requiredFix`: make workflow grid children retain content height and let `.auto-edit-scroll-body` own vertical overflow; then assert reachability of every required control/state at each contracted viewport, not just the sticky apply button.

### 2. The harness reports PASS on the clipping/accessibility failure

- `tag`: `[evidence]`
- `violatedCriterion`: `T7-HARNESS-FAIL-CLOSED` — Todo 7 requires the Playwright harness to exit nonzero on overflow/accessibility/state mismatch.
- `evidencePointer`:
  - `tests/auto_edit_ui_harness.py:124-131` checks document/root horizontal overflow, footer visibility, the open-confirm button, `aria-busy`, and apply-disabled semantics only.
  - `tests/auto_edit_ui_harness.py:161-170` captures all requested states but never asserts scan, textarea, strategy, proposal, cancel, retry, stop, preview, warning, or operation-list reachability inside their clipping ancestors.
  - Verifier runs `layout-run-1/harness-summary.json` and `layout-run-2/harness-summary.json` both say `passed:true` with 27 screenshots while the live-DOM measurements above prove required controls are clipped.
- `impact`: current green receipts provide false confidence for the exact responsive/accessibility contract they claim to enforce.
- `requiredFix`: for every visible required control, compare its rect against the viewport and all overflow-clipping ancestors, assert that the scroll owner has a usable scroll range when content exceeds it, scroll controls into view and verify focus visibility, and add a regression that fails on the current CSS.

### 3. Korean status copy has narrow-width semantic orphans

- `tag`: `[product]`
- `violatedCriterion`: `T7-KOREAN-TYPOGRAPHY` — Todo 7 requires reuse of Korean typography conventions and readable narrow layouts.
- `evidencePointer`: `layout/layout-preview-minimum-360x520.png` and `layout/layout-applying-minimum-360x520.png` split the footer heading at `적 / 용`; `layout/layout-host-unavailable-minimum-360x520.png` splits `확인 / 한`. `client/styles.css:8141-8153` gives footer copy wrapping/`overflow-wrap:anywhere` without semantic `word-break: keep-all` protection.
- `impact`: the minimum contracted surface contains orphaned suffixes in the persistent primary-status area.
- `requiredFix`: apply natural Korean line-breaking to footer headings/status and recapture the complete minimum state set.

### 4. Current-tree combined regression evidence is not frozen or green

- `tag`: `[evidence]`
- `violatedCriterion`: `T7-CURRENT-TREE-GREEN` — the DoneClaim binds completion to unchanged input hashes and a passing exact combined command.
- `evidencePointer`:
  - Verifier artifact `combined-regressions.tap` records exit `1`, 346/350 passed, four failures at `tests/auto-edit-host-snapshot.test.js:304`, `:322`, `:340`, and `:360`.
  - During this review `tests/auto-edit-host-snapshot.test.js` changed from the receipt hash `1199b4...` to `fd26d1...` and then `6b2868...`, so the executor's eight-input frozen binding no longer describes the current tree.
  - The three rendered sources remain at the receipt hashes: `client/index.html=f0a7ac...`, `client/index.js=2b62ee...`, `client/styles.css=ea190e...`; therefore this is a concurrent evidence/freeze gap, not evidence that the responsive product defect came from a newer rendered source.
- `impact`: the exact current-tree combined success claim cannot be reproduced.
- `requiredFix`: stabilize the Todo 4 host test/source pair, recalculate all bound hashes, rerun the exact combined command, and capture a new complete fresh set after the responsive fix.

## Nonblocking findings and slop/overfit review

- `[evidence]` `tests/auto_edit_ui_harness.py:173-190` uses a pre-filled `fixture.result` and manually transitions to success after the confirm click. It proves selection, click recording, plan/result equality, and a displayed `originalPreserved=true` mock value, but it does not independently snapshot or compare an original. This is acceptable only as a Todo 7 UI mock; it must not be cited as real original-preservation proof for Todo 8.
- `[evidence]` `layout-long-warning-minimum-360x520.png` is byte-identical to `layout-preview-minimum-360x520.png`, and the same is true at 420x760. The wide long-warning capture visibly contains the warning. The duplicates are explained by the same clipping defect, and do not evidence warning visibility at narrow widths.
- `[maintenance]` `tests/auto-edit-ui-contract.test.js` is primarily source-string/regex coverage. The requested removal assertions are tied to explicit criteria, but the suite mirrors implementation tokens and does not exercise computed layout. Its four green tests therefore do not offset the browser-level blocker.
- `[maintenance]` The preview/apply fixture encodes most behavior in one large raw JavaScript string. No unnecessary production abstraction, runtime framework, or bitmap fake was found, but the fixture's constant success object creates a risk of future misleading-success claims.
- No blocker is assigned merely for the existing monolithic HTML/CSS/test files; that is outside Todo 7's stated acceptance criteria.

## What is good

- Real DOM/component hierarchy; no `<img>`, canvas, `background-image`, `url(...)`, runtime concept path, or screenshot substitution exists in the scoped auto-edit surface.
- Scoped CSS is rooted under `.auto-edit-detail`; an independent scan found zero escaped auto-edit selectors, zero raw color literals, and zero image URLs in the scoped block.
- Repository color/surface/line/accent/focus/overlay tokens are consistently reused.
- Current-active-sequence-only gate, refresh, four transcript-free metrics, IME textarea, three native radios, proposal CTA, timeline tracks, operation rows, warning/durations, original-preserved status, retry/stop controls, sticky apply, and explicit modal all exist.
- The modal is cancel-first, traps forward/backward Tab, closes on Escape, and returns focus to the opener in the verifier run.
- IME count remains unchanged during composition and updates after `compositionend`.
- Host-unavailable, loading, error, recovery, applying, stopping, and success styling/statuses are distinct; apply stays disabled outside preview/long-warning in the mock matrix.
- No horizontal document/root overflow, invalid PNG, dimension mismatch, empty/black capture, console error, or page error was found.
- Repeated layout runs passed deterministically at the checks they currently implement; preview/apply also exited 0.
- No unrelated-tab selector escape or `dist` mutation was found.

## Commands and exits

- `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pass-a/ui-contract.tap tests/auto-edit-ui-contract.test.js` -> exit `0`, 4/4.
- Exact combined command with destination `pass-a/combined-regressions.tap` -> exit `1`, 346/350, four concurrent Todo 4 host-snapshot failures.
- `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .../pass-a/layout-run-1` -> exit `0`, 27 captures.
- Same layout invocation to `layout-run-2` -> exit `0`, 27 captures.
- `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .../pass-a/preview-apply-run` -> exit `0`, 2 captures.
- Scoped `git diff --check` -> exit `0`.
- `node --check tests/auto-edit-ui-contract.test.js` -> exit `0`.
- `node --check tests/ai-edit-panel.test.js` -> exit `0`.
- Independent PNG index/signature/dimension/byte/hash/mtime validation -> 29/29 valid, 0 stale relative to the eight receipt-bound inputs at capture time.
- Independent live-DOM clipping probe -> command exit `0`; reproduced clipping at 360x520, 420x760, and 971x620, absent at 971x1628.

## Checked artifacts

- Contract/reference: `AGENTS.md`; `.omo/plans/premiere-openmontage-auto-edit.md` Todo 7; `DESIGN.md`; `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`; `task-7/done-claim.md`; `task-7/dirty-attribution.md`; `fresh-after-task4/verification.md`.
- Production/test scope: `client/index.html` `#autoEditDetail`; `client/styles.css:7477-8354`; all of `tests/auto-edit-ui-contract.test.js`; all of `tests/auto_edit_ui_harness.py`; directly related assertions at `tests/ai-edit-panel.test.js:558-585`.
- Fresh indexes/receipts: both `screenshot-index.json`, both `harness-summary.json`, both `layout-checks.json`, both `browser-events.json`, `layout/interaction-checks.json`, `preview-apply/preview-apply-comparison.json`, `ui-contract.tap`, and `combined-regressions.tap`.
- Directly opened 29/29 fresh images:
  - minimum: `layout-{empty,analyzed,preview,applying,success,long-warning,host-unavailable}-minimum-360x520.png` (7)
  - default: `layout-{empty,analyzed,preview,applying,success,long-warning,host-unavailable}-default-420x760.png` (7)
  - concept: `layout-{empty,analyzed,preview,applying,success,long-warning,host-unavailable}-concept-971x1628.png` (7)
  - state: `state-{loading,error,recovery,stopping}-default-420x760.png` (4)
  - short: `layout-preview-short-420x520.png`, `layout-preview-short-wide-971x620.png` (2)
  - preview/apply: `preview-apply-confirm.png`, `preview-apply-success.png` (2)

## Exact evidence gaps

1. No current capture demonstrates reachable narrow/default warning, strategy, proposal, or operation controls because those controls are clipped.
2. The harness has no assertion over overflow-clipping ancestors, scroll-range ownership, or scroll-to/focus visibility for required controls.
3. The mock does not independently compare an original snapshot before/after apply; `originalPreserved` is a preset result field.
4. The current combined suite is changing concurrently and is not bound to the executor receipt.

## Terminal verdicts

### AdversarialVerify

`needs-fix` — the exact harness passes are false-positive for the required responsive/accessibility contract, and the current exact combined suite is not green/frozen.

### VISUAL QA PASS A

`REVISE` — product clipping at three contracted responsive/short viewports blocks approval; evidence-only gaps also require recapture/retest after repair.
