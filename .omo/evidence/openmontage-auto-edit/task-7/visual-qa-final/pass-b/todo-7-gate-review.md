# VISUAL QA PASS B

VERDICT: **REVISE**

recommendation: **REJECT**

confidence: **HIGH (0.97)**

## Original intent

Todo 7 redesigns only `#autoEditDetail` and its scoped CSS from the generated auto-edit concept. The user-visible surface must retain the current-active-sequence-only gate, five analysis metrics and distribution, IME-safe Korean direction input, three strategy choices, a full-width proposal command, a live five-track edit preview, warning/duration/original-preserved material, explicit confirm/cancel modal, sticky apply footer, state distinctions, and responsive 360x520, 420x760, short-height, and wide behavior. The concept is a hierarchy/art-direction contract; the surrounding TF Agent shell and its token palette are not an identical-pixel target.

## Desired outcome

A dense TF Agent-native automatic-edit workflow whose live HTML/CSS preserves the concept's hierarchy and material emphasis, remains reachable through one bounded scroll owner, clearly distinguishes every state, and renders Korean without tofu, baseline clipping, orphaned particles/final syllables, or semantic mid-word breaks at every captured viewport.

## User outcome review

The earlier wide-hierarchy, footer-wrap, and invisible-long-warning blockers are materially repaired. The 971x1619 populated capture now contains five inline metrics, the keep/remove/move distribution, a full-width proposal CTA, five V/A lanes, five inline-SVG locks, eight ruler labels, two SVG waveforms, dense keep/remove/move/cut intervals, three operations, durations, original-preserved status, and the sticky footer. The narrow long-warning captures are now visibly distinct and show the warning panel. The modal and footer are visually coherent and unclipped.

The shipped artifact still does not satisfy the requested Korean precision. At 360px, the active-sequence guidance breaks the single eojeol `시퀀스로` into `시퀀스 / 로`, orphaning the particle `로`. In the wide long-instruction state, the single eojeol `유지하고` breaks into `유지 / 하고`, splitting a verb stem from its connective ending. The source explains both: the sequence guidance and textarea allow `overflow-wrap: anywhere` without Korean `word-break: keep-all`. One failing page fails Pass B.

## Blockers

### 1. `[product] [HIGH]` Korean semantic words still split mid-eojeol

- `violatedCriterion`: `T7-KOREAN-TYPOGRAPHY` — Todo 7 requires reuse of Korean typography conventions and readable narrow layouts; this Pass B explicitly requires no Korean semantic wrapping/orphan syllables across all states.
- `observation`: `layout-preview-minimum-360x520.png`, `layout-applying-minimum-360x520.png`, and `layout-success-minimum-360x520.png` render the active-sequence guidance as `...다른 시퀀스` / `로 전환하지 않습니다.`, leaving the particle `로` at the start of the next line. `layout-long-warning-concept-971x1628.png` and `layout-long-warning-reference-971x1619.png` render the direction text as `...자연스럽게 유지` / `하고 기존 B-roll은...`, splitting `유지하고`.
- `sourceCause`: `client/styles.css:7596-7600` gives `.auto-edit-sequence-copy small` `overflow-wrap:anywhere` with no Korean keep-all rule. `client/styles.css:7819-7835` does the same for `.auto-edit-instruction-field textarea`.
- `evidencePointer`: `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/layout-preview-minimum-360x520.png`; `layout-applying-minimum-360x520.png`; `layout-success-minimum-360x520.png`; `layout-long-warning-concept-971x1628.png`; `layout-long-warning-reference-971x1619.png`; `client/styles.css:7596`; `client/styles.css:7819`.
- `requiredFix`: use Korean-safe line breaking for the sequence guidance and textarea (`word-break: keep-all` with a non-anywhere fallback where practical), then recapture the complete 36-image matrix. The long-warning textarea must remain visible in at least one exact/wide capture so `유지하고` can be rechecked.

## Exact-size image-diff

Invocation:

`node C:\Users\PC\.codex\plugins\cache\sisyphuslabs\omo\4.19.0\skills\visual-qa\scripts\visual-qa.mjs image-diff .omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png .omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/layout-preview-reference-971x1619.png`

All returned fields were consumed:

- `command=image-diff`
- `dimensionsMatch=true`
- reference and actual are both `971x1619`
- `totalPixels=1,572,049`
- `diffPixels=1,572,011`
- `diffRatio=1`
- `similarityScore=0`
- `alphaChannelIntact=true`
- `hotspots=64`
- summary: `0/100 similarity; 1572011/1572049 pixels differ; 64 hotspot region(s).`

The zero raw score is expected from full-frame comparison of a generated raster against a live TF Agent shell: the persistent left product rail, token palette, typography/rasterization, padding, and vertical density differ everywhere. It does not negate the hierarchy contract. Every hotspot is accounted for below.

### All-hotspot evidence trace

| Hotspot grids | Pixel band | Direct visual cause |
|---|---:|---|
| `(0..7,0)` | `x=0..970, y=0..201` | Reference uses a full-width title/hamburger and one large active-sequence band. Actual preserves the TF Agent left rail at `x≈0..126`, then renders a compact kicker/title and active-sequence gate. Palette, typography, and geometry therefore differ across all eight cells. |
| `(0..7,1)` | `x=0..970, y=202..403` | Both surfaces contain analysis/request material, but the actual five metrics use TF token-backed compact cells and its request panel begins earlier; the reference uses large icon metrics and a heavier distribution treatment. The left rail continues through `(0,1)`. |
| `(0..7,2)` | `x=0..970, y=404..606` | Both surfaces contain long direction text, three strategies, and a full-width proposal CTA. Actual uses rectangular TF chips, smaller type, orange token emphasis, and different padding; reference uses purple pill controls and a taller textarea/CTA. `(2,2)` is `0.9999`; the other seven cells are `1.0`. |
| `(0..7,3)` | `x=0..970, y=607..808` | Reference begins its large preview header/ruler/tracks. Actual begins the live preview at a different vertical offset and scale, with TF sidebar and compact ruler anatomy. `(3,3)` is `0.9999`; the other seven cells are `1.0`. |
| `(0..7,4)` | `x=0..970, y=809..1010` | Both contain timeline material, but segment positions, lane heights, lock glyphs, waveforms, colors, and raster density differ. Actual also begins its operation rows in this band while the reference continues its larger five-lane table. All eight cells are `1.0`. |
| `(0..7,5)` | `x=0..970, y=1011..1213` | Reference continues timeline/warning/duration content. Actual contains operation rows, duration cells, and original-preserved status at different positions and scale. All eight cells are `1.0`. |
| `(0..7,6)` | `x=0..970, y=1214..1415` | Reference still contains lower warning/duration/apply material. Actual's workflow content has ended and the region is largely the TF shell canvas plus the persistent rail. `(0,6)`, `(2,6)`, `(7,6)` are `1.0`; `(1,6)`, `(3,6)`, `(4,6)`, `(6,6)` are `0.9999`; `(5,6)` is `0.9996`. |
| `(0..7,7)` | `x=0..970, y=1416..1618` | Reference ends with a large full-width purple apply CTA. Actual keeps empty shell space and a separate sticky TF-token footer at the bottom, plus the product rail. `(0..6,7)` are `1.0`; `(7,7)` is `0.9998`. |

This covers every one of the 64 returned hotspot records, including the eight non-`1.0` ratios.

## Capture/index/alpha/compositing/freshness audit

Independent reproduction over both current indexes:

- indexed captures: `36`
- valid PNG signatures: `36/36`
- indexed byte lengths: `36/36`
- indexed SHA-256 values: `36/36`
- self-decode/self-diff `dimensionsMatch=true`, `diffRatio=0`: `36/36`
- `alphaChannelIntact=true`: `36/36`
- directly opened at original detail: concept `1/1`; final captures `36/36`
- direct compositing review: no black/partial frames, opaque compositor gaps, blank corruption, or missing page regions
- dimensions present: `360x520`, `420x520`, `420x760`, `971x620`, `971x1619`, `971x1628`
- exact-size states: seven `971x1619` captures
- latest frozen input mtime: `2026-08-02T09:12:53.9632770Z`
- oldest final capture mtime: `2026-08-02T09:15:23.6871405Z`
- stale captures: `0`

All eight frozen-source hashes in the revised DoneClaim were independently recomputed and match the current files exactly.

Long-warning distinction is now objective and visible:

- 360x520 preview vs warning: `dimensionsMatch=true`, `diffPixels=54,558`, `diffRatio=0.2914`, `similarityScore=71`, `alphaChannelIntact=true`, 42 hotspots.
- 420x760 preview vs warning: `dimensionsMatch=true`, `diffPixels=95,980`, `diffRatio=0.3007`, `similarityScore=70`, `alphaChannelIntact=true`, 42 hotspots.

## Evidence fields consumed

- Both `screenshot-index.json` files: every path, state, viewport, width, height, byte length, and SHA-256 value.
- Both `layout-checks.json` files: every state/viewport, overflow, primary visibility, aria-busy value, scroll range, content-exceeds flag, reached count, clipping violations, and persisted footer-line array.
- `layout/interaction-checks.json`: IME `한글`, counter `0/300` during composition and `2/300` after; cancel-first focus; backward/forward trap; opener focus return.
- Both `browser-events.json` files: empty console/page errors, complete state/action walks, modal open/close/confirm actions, and focus arrays.
- Both `harness-summary.json` files: scenario, exact invocation, pass/failure, screenshot count, server cleanup, and stated preload seam.
- `preview-apply-comparison.json`: `fast`, `fixture-plan-v1`, before `872.6`, after `438.7`, operations `remove-01/move-02/remove-03`, result hash match, applied `3`, and preset `originalPreserved=true`.
- Current TAP receipts and an independent rerun: `358/358` pass, zero failures/skips.

## All-page evidence trace (36/36)

### Minimum 360x520 (7)

1. `layout-empty-minimum-360x520.png` — analysis/metrics and disabled footer visible; no tofu, baseline clipping, compositor defect, or horizontal overflow. Capture is scrolled below the header.
2. `layout-analyzed-minimum-360x520.png` — analyzed footer state is distinct; no footer orphan. Capture is scrolled below the header.
3. `layout-preview-minimum-360x520.png` — top gate and enabled apply footer are visible; footer repair holds, but gate guidance breaks `시퀀스 / 로`. **Fail.**
4. `layout-applying-minimum-360x520.png` — cyan busy state, progress, stop, and disabled apply are distinct; gate guidance again breaks `시퀀스 / 로`. **Fail.**
5. `layout-success-minimum-360x520.png` — green success footer is distinct and the earlier final-syllable footer orphan is gone; gate guidance again breaks `시퀀스 / 로`. **Fail.**
6. `layout-long-warning-minimum-360x520.png` — now scrolled to and visibly renders the full warning, durations, preserved status, and footer; warning copy wraps at word boundaries with no tofu/baseline clipping.
7. `layout-host-unavailable-minimum-360x520.png` — red retry state and disabled apply are distinct; footer phrase is natural and unclipped.

### Default 420x760 (11)

8. `layout-empty-default-420x760.png` — five metrics/distribution and empty footer state are visible; no clipping or footer orphan.
9. `layout-analyzed-default-420x760.png` — analyzed footer state is distinct; no Korean final-syllable orphan.
10. `layout-preview-default-420x760.png` — top gate and enabled footer are readable; no tofu/baseline clipping.
11. `layout-applying-default-420x760.png` — cyan progress/stop/disabled-apply state is clear.
12. `layout-success-default-420x760.png` — green success state is clear; footer repair holds.
13. `layout-long-warning-default-420x760.png` — warning, all three operations, durations, preserved status, and footer are visibly distinct from normal preview.
14. `layout-host-unavailable-default-420x760.png` — red gate/footer and retry command are clear; no semantic footer orphan.
15. `state-loading-default-420x760.png` — cyan busy footer and disabled apply are distinct; no clipping.
16. `state-error-default-420x760.png` — red failure/retry state and original-preserved copy are readable.
17. `state-recovery-default-420x760.png` — recovery copy no longer strands the final syllable `다`; retry remains visible.
18. `state-stopping-default-420x760.png` — amber stopping state, progress, and disabled commands are distinct.

### Concept-width 971x1628 (7)

19. `layout-empty-concept-971x1628.png` — five metrics/distribution, full-width proposal command, empty preview, durations, preserved status, and footer render with no clipping.
20. `layout-analyzed-concept-971x1628.png` — analyzed command/badge/footer state is distinct.
21. `layout-preview-concept-971x1628.png` — five live tracks, five SVG locks, eight ruler labels, two waveform lanes, interval grammar, three operations, durations, preserved status, and enabled apply are all present.
22. `layout-applying-concept-971x1628.png` — same anatomy remains while cyan busy/stop state is distinct.
23. `layout-success-concept-971x1628.png` — green applied/preserved/footer state is distinct.
24. `layout-long-warning-concept-971x1628.png` — warning is visible and materially distinct, but long direction text breaks `유지 / 하고`. **Fail.**
25. `layout-host-unavailable-concept-971x1628.png` — red host/gate/footer state is distinct; empty preview remains readable.

### Exact reference-size 971x1619 (7)

26. `layout-empty-reference-971x1619.png` — exact-size empty hierarchy is complete.
27. `layout-analyzed-reference-971x1619.png` — exact-size analyzed hierarchy is complete.
28. `layout-preview-reference-971x1619.png` — exact-size populated hierarchy/material contract is complete; this is the actual used for the 64-hotspot diff.
29. `layout-applying-reference-971x1619.png` — exact-size cyan applying/stop/footer state is complete.
30. `layout-success-reference-971x1619.png` — exact-size green success state is complete.
31. `layout-long-warning-reference-971x1619.png` — exact-size warning is visible, but direction text breaks `유지 / 하고`. **Fail.**
32. `layout-host-unavailable-reference-971x1619.png` — exact-size red host-unavailable state is complete.

### Responsive short/modal/result (4)

33. `layout-preview-short-420x520.png` — compact header/gate/metrics and persistent apply footer remain bounded; positive single-owner scroll range is recorded.
34. `layout-preview-short-wide-971x620.png` — header, gate, five metrics, request, strategies, and footer remain within the short viewport; positive single-owner scroll range is recorded.
35. `preview-apply-confirm.png` — fully composited modal/scrim; cancel-first order, Korean copy, two actions, and modal bounds are clean.
36. `preview-apply-success.png` — modal is gone; green success/footer state is visible and unclipped.

## Hierarchy/material review at 971x1619

- Five metrics: PASS.
- Keep/remove/move distribution: PASS.
- Full-width proposal CTA: PASS.
- Five V3/V2/V1/A1/A2 tracks: PASS.
- Five live inline-SVG lock controls: PASS.
- Eight ruler labels: PASS.
- Two SVG waveform lanes: PASS.
- Dense keep/remove/move/cut grammar: PASS.
- Three selected operation rows with confidence: PASS.
- Warning/duration/original-preserved material: PASS.
- Sticky apply footer: PASS.
- Explicit confirm modal and success state: PASS.
- No bitmap/screenshot substitution: PASS.

## Responsive extrapolation review

The narrow/short layouts use one positive vertical scroll range rather than clipping card descendants. `layout-checks.json` reports zero horizontal overflow and zero persisted clipping violations for all 34 layout captures; all 18 content-overflowing layouts have a positive scroll range (minimum `679px`). Required targets and five track locks are programmatically scrolled/focused by the harness. Direct images confirm that the footer remains visible at 360x520, 420x520, 420x760, and 971x620. The responsive geometry therefore passes; only the Korean line-breaking blocker remains.

## Direct remove-ai-slops / programming review

Direct pass over the current production diff, `tests/auto-edit-ui-contract.test.js`, and all of `tests/auto_edit_ui_harness.py`:

- Deletion-only/absence assertions for the legacy sequence picker, captions/transcripts, marker modes, and runtime concept PNG exist, but each maps directly to explicit Todo 7 acceptance criteria. They are not blockers.
- The static UI-contract suite mirrors CSS implementation details (specific selectors/properties/media queries) and the harness source text. This is implementation-coupled and supplies limited confidence by itself; real-browser screenshots/geometry checks remain the behavioral evidence.
- The harness's Korean detector is overfit to footer strings only. It does not inspect the active-sequence guidance or textarea, which is why its `passed=true` result coexists with the directly visible `시퀀스 / 로` and `유지 / 하고` defects. This is a maintenance/evidence NOTE; the product CJK defect is the blocker.
- The preview/apply fixture's `originalPreserved=true` value is preset and then asserted. It is tautological as proof of real original preservation; it is acceptable only as Todo 7 visual-state fixture evidence and must not be reused as Todo 8 host-transaction proof.
- The 36-image matrix is not excessive: it is the complete enumerated state/viewport surface the user requested.
- No prompt/prose pin, bitmap fake, unnecessary production parser/normalizer, speculative production abstraction, dead visual extraction, or gratuitous animation was found.
- The harness passes the Python no-excuse checker and is in the 200-250 pure-LOC warning band; the next substantive change should split the preload fixture from geometry probing. This does not violate a Todo 7 success criterion.
- The scoped CSS block is large, but file/module architecture is not a Todo 7 acceptance criterion and is recorded only as maintenance context.

Code-review coverage check: the earlier Pass A report contains an explicit `slop/overfit review` and identifies source-regex coupling and the preset success fixture. The prior Pass B explicitly applies `remove-ai-slops/programming` and covers deletion-only tests, implementation mirroring, raster substitution, unnecessary parsers/normalizers, and missing report coverage. Neither report is revised after the repair, so this direct current-tree pass is authoritative. Report staleness is not itself a blocker because no success criterion requires a new code-review report.

## What is good and must not regress

- Real DOM/CSS; no concept image or raster/background substitution.
- TF token-driven colors and scoped selectors.
- Exact repaired wide anatomy and full-width commands.
- Single bounded scroll owner with reachable controls and locks.
- Footer Korean repair, including success/recovery final syllables.
- Long-warning visibly distinct at 360 and 420.
- No tofu, dropped glyphs, baseline clipping, black/partial compositing, horizontal overflow, or browser/page errors.
- Clear cyan/red/amber/green state material.
- Modal scrim, cancel-first layout, focus trap/return, and IME receipts.

## Checked artifact paths

- Brief/design: `.omo/plans/premiere-openmontage-auto-edit.md` Todo 7; `DESIGN.md`; `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`.
- Executor/current evidence: `task-7/done-claim.md`; `task-7/revision/final/verification.md`; prior `visual-qa/pass-b/visual-qa-pass-b.md`; `visual-qa/pass-a/pass-a-report.md`; `visual-qa/clone-fidelity/todo-7-clone-fidelity.md`.
- Current source/diff: `client/index.html` auto-edit tree; `client/styles.css:7477-8511`; relevant `client/index.js` bindings; `DESIGN.md`; full task-owned HTML/CSS diff; related `tests/ai-edit-panel.test.js` diff.
- Tests: all of `tests/auto-edit-ui-contract.test.js`; all of `tests/auto_edit_ui_harness.py`; current combined 358-test rerun.
- Current final evidence: every file/field under `task-7/revision/final/layout/` and `task-7/revision/final/preview-apply/`; all 36 PNGs individually opened.
- Notepad: no notepad path was supplied; no notepad artifact was relied upon.

## Exact evidence gaps

1. The current harness persists only footer visual lines and only detects a short hard-coded footer orphan list. It does not persist/check semantic line groups for sequence guidance, textarea content, warnings, operation reasons, modal copy, or preserved-status copy.
2. Minimum/default long-warning captures are intentionally scrolled to the warning, so they do not visually prove the long textarea's narrow semantic wrapping. Source and the exact/wide long-warning captures already prove the current rule can split an eojeol.
3. The preview/apply fixture does not independently snapshot the original before/after; its `originalPreserved` field is preset. This is not required as real host proof for Todo 7, but it must remain explicitly scoped.
4. No revised post-repair code-review artifact exists; the direct current-tree slop/programming review above fills the review gap without converting it into a blocker.

## Terminal verdict

`VISUAL QA PASS B — VERDICT REVISE` — wide hierarchy, responsive reachability, capture integrity, footer wrapping, and warning distinction pass, but Korean semantic line breaking still fails in the 360px sequence guidance and the wide long instruction.
