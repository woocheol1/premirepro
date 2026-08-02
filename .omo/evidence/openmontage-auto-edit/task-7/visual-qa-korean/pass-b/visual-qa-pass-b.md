# Todo 7 Korean Fix — Visual QA Pass B

## Terminal result

`VISUAL QA PASS B: PASS`

- `recommendation`: **APPROVE**
- `confidence`: **HIGH**
- `blockers`: **none**
- `review mode`: read-only post-Korean-fix visual fidelity/CJK gate
- `authoritative capture set`: `revision/korean-fix/` — 34 layout/state PNGs plus 2 preview/apply PNGs, 36/36 directly opened

One failing page would fail this gate. No page failed.

## Original intent

Todo 7 asks for a responsive HTML/CSS redesign of only `#autoEditDetail`, derived from the imagegen concept without blindly copying its pixels. The surface must keep the current-active-sequence-only workflow, five analysis metrics, Korean IME-safe request input, three strategy choices, proposal command, live five-track preview, warning/duration/original-preserved material, explicit confirmation, sticky apply footer, distinct loading/error/recovery/applying/stopping/success states, and functional 360x520, 420x760, wide, and short layouts. It must reuse the repository's TF Agent tokens, Korean typography, focus, and reduced-motion conventions, and must not introduce horizontal overflow or clipped primary actions.

The focused repair intent was narrower: eliminate every Korean eojeol split, orphan ending, tofu glyph, and baseline clip, including the previously reproduced `시퀀스로` and `유지하고` defects, without regressing the repaired scroll/layout hierarchy.

## Desired outcome

Users should receive a dense but readable TF Agent automatic-edit workflow that preserves the concept's information hierarchy and material anatomy, behaves correctly at every contracted viewport/state, and never splits a Korean whitespace-delimited eojeol across rendered lines. The exact 971x1619 comparison must contain the full requested anatomy, while intentional TF shell/token differences from the generated concept remain explainable under the hierarchy/art-direction contract.

## User-outcome review

The shipped current source satisfies the requested user-visible outcome. The former CJK blocker is visibly gone: at 360px the guidance wraps between `다른` and `시퀀스로`, never inside `시퀀스로`; at both 971px long-warning sizes the long direction keeps `유지하고` intact. No screenshot shows an orphan particle/ending, single-syllable semantic tail, tofu box, dropped glyph, baseline/descender clipping, or corrupted Korean. The rendered-line probe reports no Korean split for any visible DOM text node or mirrored textarea value in all 34 layout states.

The exact 971x1619 populated surface retains five metrics, the keep/remove/move distribution, a full-width proposal command, five V3/V2/V1/A1/A2 lanes, five inline SVG locks, eight ruler labels, two waveform lanes, keep/remove/move/cut interval grammar, three selected operations with confidence, warning/duration/original-preserved material, and the sticky explicit apply footer. The confirmation modal and success result are clean and distinct. Narrow and short layouts remain bounded by one scroll owner with the footer persistently visible.

## Current-source binding and freshness

The reviewer independently hashed the current relevant inputs:

| Input | Current SHA-256 | UTC mtime |
|---|---|---|
| `client/index.html` | `746dc8e24069f5a544fa7cedafbf3b10342fc93500ffceccd22d6d55e6263a42` | `2026-08-02T09:10:26.5503305Z` |
| `client/styles.css` | `4c374e7f3c0528b732cb65c8639ff7255c10ba802a5b822b7ef815f5103b575a` | `2026-08-02T12:45:26.0037027Z` |
| `client/index.js` | `2b62ee475e3574ca83542b502ef9d41bad32f696c31be206d3fb159828105676` | `2026-08-02T08:23:47.5224630Z` |
| `DESIGN.md` | `0ba8c38073d832eef731db7bd3bff13164fb6090b64fcecd923471e840e90b5c` | `2026-08-02T09:12:53.9632770Z` |
| `tests/ai-edit-panel.test.js` | `3ec15643696e9115e7e4fe68c5d4318f1fe18d11e3123896497c14eb6d4700da` | `2026-08-02T08:21:48.1371202Z` |
| `tests/auto-edit-host-snapshot.test.js` | `b945c45ae3f1a128353921db6ae2b4454e6d636e7955f364b1830fad6e100aaf` | `2026-08-02T12:44:41.2293144Z` |
| `tests/auto-edit-ui-contract.test.js` | `3fac3c4e2a0af8f2d401146b981b18ef0a508cb5324c24f63d5653511cbe47e4` | `2026-08-02T12:45:10.8651101Z` |
| `tests/auto_edit_ui_harness.py` | `a7e16c2aef407f4872d80e263c3a1295ee6e25befe19e9b7ee6d4ec686af455c` | `2026-08-02T12:46:39.8166294Z` |

- Latest relevant source: `tests/auto_edit_ui_harness.py`, `2026-08-02T12:46:39.8166294Z`.
- Oldest authoritative capture: `layout-empty-minimum-360x520.png`, `2026-08-02T12:46:50.422Z`.
- Newest authoritative capture: `preview-apply-success.png`, `2026-08-02T12:47:22.875Z`.
- Stale indexed captures: `0/36`.

The DoneClaim's original frozen table still describes `revision/final/` and therefore contains pre-Korean-fix hashes for CSS and the two Korean-fix tests. Its appended Korean revision section correctly points to `revision/korean-fix/`, but it does not add a replacement frozen hash table. This is an `[evidence] [NOTE]`, not a blocker: the current source/capture binding above was reproduced independently, all captures are newer than the current inputs, and no Todo 7 success criterion requires the DoneClaim table itself to be updated.

## Capture/index/alpha/compositing audit

Both authoritative indexes were parsed and checked against the files on disk.

- Indexed and present: `36/36`.
- PNG signature: `36/36` valid.
- Indexed dimensions: `36/36` match IHDR.
- Indexed byte lengths: `36/36` match.
- Indexed SHA-256: `36/36` match.
- Self image-diff: `36/36` have `dimensionsMatch=true`, `diffRatio=0`, and `alphaChannelIntact=true`.
- Dimension coverage: `360x520` (7), `420x760` (13), `971x1628` (7), `971x1619` (7), `420x520` (1), `971x620` (1).
- Direct original-detail opening: concept `1/1`; authoritative captures `36/36`.
- Direct compositing review: no partial/black frame, opaque compositor gap, missing page band, transparent corruption, or blank capture.

## CJK and overflow evidence

The current CSS uses Korean-safe wrapping at the former failure sites:

- `client/styles.css:7596-7602`: sequence guidance uses `overflow-wrap: break-word` plus `word-break: keep-all`.
- `client/styles.css:7820-7836`: textarea uses `overflow-wrap: normal`, `word-break: keep-all`, and local `overflow-x: auto` for an unbroken non-Korean token.
- Strategy, warning, footer, preserved-status, headings, and other scoped copy retain `word-break: keep-all`.

The current harness no longer checks only a small footer list. `tests/auto_edit_ui_harness.py:133-157` walks every visible auto-edit text node with `Range.getClientRects()` and mirrors each visible textarea using computed typography. Every whitespace-delimited token containing Hangul is rejected if its glyph rectangles span more than one rendered line. All 34 layout records and both preview/apply records contain `korean_word_splits=[]`.

Aggregate layout evidence:

- Horizontal overflow: `0/34` nonzero.
- Clipping violations: `0/34`.
- Korean eojeol splits: `0/34`.
- Primary action hidden/clipped: `0/34`.
- `aria-busy` mismatch: `0/34`.
- Content-exceeding states: `18`; all 18 have a positive single-owner scroll range.
- Minimum positive scroll range: `679px`.
- Browser console errors: `0`; page errors: `0`.
- IME: value `한글`, counter remains `0 / 300` during composition and becomes `2 / 300` after composition.

## Long-warning distinction

The long-warning state is visually and numerically distinct, not a duplicate capture:

| Comparison | Dimensions | Diff pixels | Diff ratio | Similarity | Alpha |
|---|---:|---:|---:|---:|---|
| preview vs long-warning, 360x520 | match | `54,550` | `0.2914` | `71/100` | intact |
| preview vs long-warning, 420x760 | match | `95,980` | `0.3007` | `70/100` | intact |

Direct inspection confirms the warning card, full warning copy, durations, preserved-status material, and footer are visible and distinct. The 971px long-warning captures additionally show the long textarea value itself with `유지하고` intact.

## All-page trace — 36/36

Every row below was directly opened. `PASS-CJK` means no eojeol split, orphan particle/ending, tofu, dropped glyph, or baseline clipping was seen; `PASS-LAYOUT` means no new page overflow, primary-action clipping, or compositor defect was seen.

### Minimum 360x520 — 7/7

1. `layout-empty-minimum-360x520.png` — `PASS-CJK`, `PASS-LAYOUT`; scrolled analysis/disabled-footer state is clean.
2. `layout-analyzed-minimum-360x520.png` — `PASS-CJK`, `PASS-LAYOUT`; analyzed status is distinct and footer copy is natural.
3. `layout-preview-minimum-360x520.png` — `PASS-CJK`, `PASS-LAYOUT`; former `시퀀스 / 로` defect is repaired: `시퀀스로` remains one eojeol.
4. `layout-applying-minimum-360x520.png` — `PASS-CJK`, `PASS-LAYOUT`; gate copy remains intact; progress/stop/disabled apply are bounded.
5. `layout-success-minimum-360x520.png` — `PASS-CJK`, `PASS-LAYOUT`; green success footer has no final-syllable orphan.
6. `layout-long-warning-minimum-360x520.png` — `PASS-CJK`, `PASS-LAYOUT`; full warning material is visible and word-boundary wrapped.
7. `layout-host-unavailable-minimum-360x520.png` — `PASS-CJK`, `PASS-LAYOUT`; retry/error footer is readable and bounded.

### Default 420x760 — 11/11

8. `layout-empty-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; metrics/distribution and disabled footer are clean.
9. `layout-analyzed-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; analyzed footer is distinct.
10. `layout-preview-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; gate, five metrics, and footer show no clipped Korean.
11. `layout-applying-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; cyan progress/stop state is bounded.
12. `layout-success-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; green success state is clean.
13. `layout-long-warning-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; warning, operations, durations, preserved status, and footer are visible and distinct.
14. `layout-host-unavailable-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; retry/error state is clean.
15. `state-loading-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; busy footer has no orphan.
16. `state-error-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; failure/retry copy remains intact.
17. `state-recovery-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; `있습니다` remains intact; retry stays visible.
18. `state-stopping-default-420x760.png` — `PASS-CJK`, `PASS-LAYOUT`; amber stopping/progress state is bounded.

### Concept-width 971x1628 — 7/7

19. `layout-empty-concept-971x1628.png` — `PASS-CJK`, `PASS-LAYOUT`; complete empty hierarchy/material.
20. `layout-analyzed-concept-971x1628.png` — `PASS-CJK`, `PASS-LAYOUT`; full-width proposal and analyzed state are distinct.
21. `layout-preview-concept-971x1628.png` — `PASS-CJK`, `PASS-LAYOUT`; full five-track material and enabled apply are present.
22. `layout-applying-concept-971x1628.png` — `PASS-CJK`, `PASS-LAYOUT`; anatomy persists under applying state.
23. `layout-success-concept-971x1628.png` — `PASS-CJK`, `PASS-LAYOUT`; success/preserved/footer material is clean.
24. `layout-long-warning-concept-971x1628.png` — `PASS-CJK`, `PASS-LAYOUT`; former `유지 / 하고` split is repaired; `유지하고` renders intact.
25. `layout-host-unavailable-concept-971x1628.png` — `PASS-CJK`, `PASS-LAYOUT`; host-unavailable material remains complete.

### Exact reference-size 971x1619 — 7/7

26. `layout-empty-reference-971x1619.png` — `PASS-CJK`, `PASS-LAYOUT`; exact-size empty hierarchy is complete.
27. `layout-analyzed-reference-971x1619.png` — `PASS-CJK`, `PASS-LAYOUT`; exact-size analyzed hierarchy is complete.
28. `layout-preview-reference-971x1619.png` — `PASS-CJK`, `PASS-LAYOUT`; exact-size populated hierarchy/material contract is complete.
29. `layout-applying-reference-971x1619.png` — `PASS-CJK`, `PASS-LAYOUT`; applying anatomy/footer are complete.
30. `layout-success-reference-971x1619.png` — `PASS-CJK`, `PASS-LAYOUT`; success anatomy/footer are complete.
31. `layout-long-warning-reference-971x1619.png` — `PASS-CJK`, `PASS-LAYOUT`; former `유지 / 하고` defect is repaired and the complete long-warning material is visible.
32. `layout-host-unavailable-reference-971x1619.png` — `PASS-CJK`, `PASS-LAYOUT`; exact-size error anatomy is complete.

### Short/modal/result — 4/4

33. `layout-preview-short-420x520.png` — `PASS-CJK`, `PASS-LAYOUT`; gate/metrics/footer are bounded with a positive scroll range.
34. `layout-preview-short-wide-971x620.png` — `PASS-CJK`, `PASS-LAYOUT`; compact wide hierarchy/footer remain bounded.
35. `preview-apply-confirm.png` — `PASS-CJK`, `PASS-LAYOUT`; fully composited scrim/modal, cancel-first actions, and Korean copy are unclipped.
36. `preview-apply-success.png` — `PASS-CJK`, `PASS-LAYOUT`; modal is gone and green success/footer material is clean.

## Exact-size image diff and all-hotspot trace

Reproduced invocation:

`node C:\Users\PC\.codex\plugins\cache\sisyphuslabs\omo\4.19.0\skills\visual-qa\scripts\visual-qa.mjs image-diff .omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png .omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/layout/layout-preview-reference-971x1619.png`

Consumed fields:

- `dimensionsMatch=true`; both images are `971x1619`.
- `totalPixels=1,572,049`.
- `diffPixels=1,572,011`.
- `diffRatio=1`.
- `similarityScore=0`.
- `alphaChannelIntact=true`.
- `hotspots=64`.

The generated concept is an art-direction/hierarchy reference, not an exact TF shell raster target. Todo 7 explicitly says to reuse the existing variables/components and not copy pixels blindly. The actual retains the persistent TF Agent left rail, orange/cyan/green repository tokens, compact Bahnschrift/Segoe typography, dark primary-action shell, and denser operational spacing, whereas the concept uses a full-width purple presentation. The raw zero score therefore records intentional full-frame styling/geometry differences; it does not override the region-by-region hierarchy/material pass.

| Hotspot grids | Pixel band | Count and exact ratios | Direct visual cause under the contract |
|---|---:|---|---|
| `(0..7,0)` | `y=0..201` | 8; all `1.0` | Concept has a full-width title/hamburger and one large sequence band. Actual preserves the TF product rail at left, then uses a compact kicker/title plus active-sequence gate. Geometry, type, palette, and padding differ across the entire band. |
| `(0..7,1)` | `y=202..403` | 8; all `1.0` | Both contain analysis/request hierarchy, but actual uses five compact token-backed metric cells and begins request material earlier; concept uses larger icon metrics and more presentation spacing. The left rail continues in grid 0. |
| `(0..7,2)` | `y=404..606` | 8; `(2,2)=0.9999`, other 7=`1.0` | Both contain direction input, three strategies, and a full-width proposal CTA. Actual uses rectangular TF chips, smaller type, orange emphasis, and different vertical rhythm; concept uses purple pills and a taller violet CTA. |
| `(0..7,3)` | `y=607..808` | 8; `(3,3)=0.9999`, other 7=`1.0` | Concept starts its larger preview/ruler/tracks here. Actual starts a denser live preview at another vertical offset with the persistent rail and compact ruler/legend anatomy. |
| `(0..7,4)` | `y=809..1010` | 8; all `1.0` | Both contain timeline material, but lane height, interval positions, lock glyphs, waveform treatment, semantic colors, and raster density differ intentionally. Actual also reaches selected operation rows earlier. |
| `(0..7,5)` | `y=1011..1213` | 8; all `1.0` | Concept continues its large timeline/warning/duration block. Actual contains compact operation rows, duration cells, and original-preserved status at different scale/positions. |
| `(0..7,6)` | `y=1214..1415` | 8; `(0,6),(2,6),(7,6)=1.0`; `(1,6),(3,6),(4,6),(6,6)=0.9999`; `(5,6)=0.9996` | Concept continues lower warning/duration/apply material; actual workflow content has ended, leaving TF shell canvas plus rail because its compact hierarchy fits earlier. |
| `(0..7,7)` | `y=1416..1618` | 8; `(0..6,7)=1.0`; `(7,7)=0.9998` | Concept ends with one large full-width purple apply CTA. Actual keeps empty shell space and a separate sticky TF-token footer at the bottom, plus the product rail. |

This table accounts for every returned hotspot record, including all eight ratios below `1.0`. Direct inspection of both full-resolution images confirms that the actual still contains every required hierarchy/material element; no hotspot corresponds to missing Todo 7 content, CJK corruption, alpha damage, or overflow.

## Direct remove-ai-slops / programming pass

The current production/test surface was reviewed directly, and the older review reports were checked for explicit skill-perspective coverage.

- `tests/auto-edit-ui-contract.test.js` contains deletion/absence assertions for the legacy sequence picker, caption/transcript material, old marker modes, and runtime concept PNG. These are deletion-only/static assertions, but each maps directly to an explicit Todo 7 acceptance criterion; they are not excessive or blocking.
- The same suite mirrors implementation details through selectors, CSS properties, media-query text, and harness-source tokens. This is implementation-coupled and supplies limited confidence by itself; the real-browser geometry and screenshot evidence is the behavioral proof.
- The former detector-overfit finding is resolved: the harness now scans all visible DOM text and mirrored textarea values, not only footer fragments. The `getClientRects()` probe directly covers the two former misses.
- The preview/apply fixture still presets `originalPreserved=true` and then asserts it. This is tautological as proof of a real host transaction, but Todo 7 requires a UI state fixture, not Todo 8 host-mutation proof. It remains a scoped `[evidence] [NOTE]`.
- The 36-image matrix is not excessive: it is the complete enumerated state/viewport/modal/result surface the brief requests.
- The harness is `241` pure lines (`290` total), in the programming warning band but below the 250-pure-line defect threshold; the no-excuse checker reports no violations. A future substantive expansion should split the preload fixture from geometry probing. This is a maintenance note, not a criterion failure.
- No prompt/prose pin, bitmap fake, deletion-only test unrelated to a criterion, useless removal test, implementation-mirroring expected-value tautology beyond the scoped fixture above, unnecessary production extraction/parser/normalizer, speculative abstraction, dead visual helper, or gratuitous animation was found.
- Prior Pass A and Pass B reports explicitly covered deletion-only tests, implementation mirroring, the preset success fixture, raster substitution, parser/normalizer absence, and the earlier detector overfit. Those reports are stale for the repair, so this direct current-tree pass is authoritative; their presence does not substitute for it.

## Reproduced nonvisual regression receipt

The reviewer reran:

`node --test tests/auto-edit-ui-contract.test.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js`

Result: `400/400` passed, `0` failed, `0` skipped/cancelled/todo; exit `0`.

## Findings

1. `[product] [PASS] [CJK]` All 36 pages are free of Korean eojeol splits/orphan endings/tofu/baseline clipping; prior `시퀀스로` and `유지하고` failures are visibly repaired.
2. `[product] [PASS] [responsive]` All contracted viewports/states remain operational with no horizontal overflow or clipped primary action; every content-overflowing layout has positive single-owner scroll.
3. `[product] [PASS] [hierarchy/material]` The exact 971x1619 surface contains every requested concept-derived anatomy element while correctly retaining the TF Agent token system.
4. `[product] [PASS] [state distinction]` Long-warning, busy, error, recovery, stopping, success, modal, and result material are visually distinct.
5. `[evidence] [PASS] [integrity]` All 36 indexed files match signature, dimensions, byte count, hash, freshness, alpha, and compositing requirements.
6. `[evidence] [NOTE] [DoneClaim]` The frozen hash table was not rewritten for the Korean revision; the independent binding in this report closes the verification gap without creating a product blocker.
7. `[evidence] [NOTE] [fixture scope]` Preset `originalPreserved=true` is visual-state evidence only and must not be cited as Todo 8 transaction proof.
8. `[maintenance] [NOTE] [tests]` Static CSS/source regex assertions are implementation-coupled, and the harness is in the 200–250 pure-LOC warning band. Neither violates a stated Todo 7 criterion.

## Exact evidence gaps

1. The minimum/default long-warning screenshots are intentionally scrolled to the warning, so the narrow textarea is not itself visible in those two frames. This does not leave the CJK outcome unverified: the current all-node/mirrored-textarea probe checks it in every state, and both wide long-warning frames visibly show the same value with `유지하고` intact.
2. The preview/apply fixture does not independently snapshot a real host sequence before and after apply. Real original-preservation proof belongs to Todo 8 and is outside this Todo 7 visual criterion.
3. The current DoneClaim appendix points at the correct Korean evidence but does not publish replacement current hashes. The hashes and freshness relation are reproduced above.

None of these gaps violates a Todo 7 visual success criterion.

## Checked artifact paths

- Brief/design: `.omo/plans/premiere-openmontage-auto-edit.md:124-130`; `DESIGN.md`; `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`.
- Current source: `client/index.html:205-357`; `client/styles.css:7477-8517`; relevant auto-edit bindings in `client/index.js`.
- Current tests/harness: all of `tests/auto-edit-ui-contract.test.js`; all of `tests/auto_edit_ui_harness.py`; combined Node test surface listed above.
- Claims/history: `task-7/done-claim.md`; `task-7/revision/korean-fix/verification.md`; prior `visual-qa/pass-b/visual-qa-pass-b.md`; prior `visual-qa-final/pass-b/todo-7-gate-review.md`; prior final Pass A blocker report.
- Authoritative evidence: every field/file under `task-7/revision/korean-fix/layout/` and `task-7/revision/korean-fix/preview-apply/`; `combined-regressions.tap`; `exact-size-diff.json`.
- Direct image inspection: the concept PNG and all 36 indexed authoritative captures, individually opened at original detail.
- Notepad: no notepad path was supplied; no notepad artifact was relied upon.

## Final recommendation

**APPROVE — `VISUAL QA PASS B: PASS`, confidence HIGH.**

