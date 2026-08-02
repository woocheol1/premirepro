# Todo 7 Pixel/Region Fidelity Gate Review

## Decision

- recommendation: **REJECT / REQUEST_CHANGES**
- confidence: **HIGH**
- reviewType: `PIXEL/REGION FIDELITY`
- goalId: `premiere-openmontage-auto-edit-task-7-pixel-fidelity`
- reportPath: `.omo/evidence/premiere-openmontage-auto-edit-task-7-pixel-fidelity-gate-review.md`
- attempt resolution: `omo ulw-loop status --json` was attempted but the `omo` executable is unavailable. The only `.omo/ulw-loop/goals.json` goal is the unrelated, blocked Project Media goal, while `.omo/boulder.json` names `premiere-openmontage-auto-edit` as active. This report therefore uses the required `.omo/evidence/<goal>-gate-review.md` fallback.

## originalIntent

Translate `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png` into a real, responsive CEP automatic-edit tab. The wide state must retain the concept's hierarchy, design material/token intent, component anatomy, content priority, and layout grammar. Narrow and short states are responsive extrapolations that must preserve the hierarchy and required actions without overflow or unreachable/clipped content.

## desiredOutcome

A live, token-driven DOM implementation with current-sequence status, analysis metrics, instruction and three strategies, a visually primary proposal CTA, detailed multi-track plan preview, warning/duration/original-preserved information, cancel-first confirmation modal, and sticky explicit apply action. At 360x520, 420x760, 971x620, and 971-wide concept comparison, the workflow must remain operable and its content reachable.

## userOutcomeReview

The wide UI is a real DOM implementation, uses the repository design tokens, preserves the broad section order, and supplies a good confirmation modal and sticky apply action. It does not faithfully preserve several concept-defining component anatomies or content priorities: the proposal CTA is reduced from the dominant full-width action to a small local button; the analysis section loses the five-column/icon anatomy and candidate-distribution bar; and the preview loses a track, locks, audio waveforms, and the detailed ruler.

More importantly, the responsive result is not functional. Live DOM reproduction shows that the scroll body has no vertical scroll range at the minimum, default, and short-wide sizes while each child panel is shorter than its own content and clips it with `overflow: hidden`. Required controls and information are therefore visually hidden and unreachable. This directly fails the responsive acceptance criterion and the requested user-visible outcome.

## Blockers

### 1. Responsive panels clip required workflow content and provide no scroll path

- violatedCriterion: `T7-AC-RESPONSIVE` — functional layouts at minimum 360x520, default 420x760, and short states; preserve hierarchy/actions without clipped primary content or overflow.
- observation: The designated `.auto-edit-scroll-body` cannot scroll vertically at the affected sizes because its `scrollHeight` equals `clientHeight`, while all three `.auto-edit-panel` children have content far taller than their allocated boxes and use `overflow: hidden`.
- quantitativeEvidence:
  - 360x520: body `367/367`, `canScroll=false`; analysis panel `46/249`, request `46/457`, preview `46/737` (`clientHeight/scrollHeight`). Proposal CTA is at y `672..714`, warning at `659..793`, preservation status at `989..1051`; their parent panels end at y `260`, `317`, and `373`.
  - 420x760: body `625/625`, `canScroll=false`; analysis `120/249`, request `120/462`, preview `120/703`. Proposal CTA is at y `788..830`; warning at `851..957`; preservation status at `1153..1201`; their panels end at y `370`, `501`, and `631`.
  - 971x620: body `532/532`, `canScroll=false`; analysis `119/201`, request `119/302`, preview `119/447`.
  - 971x1628 control case: all three panel `clientHeight` values equal `scrollHeight`; no clipping is present.
- evidencePointer:
  - `client/styles.css:7500` (`overflow-y: auto` scroll owner)
  - `client/styles.css:7667` (`.auto-edit-panel` with `overflow: hidden`)
  - `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/layout-preview-minimum-360x520.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/layout-preview-short-420x520.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/layout-preview-short-wide-971x620.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/fresh-29-contact-sheet.png`
- exactGap: The hierarchy is visible only as clipped section headers. The instruction/strategies/proposal action and most preview/warning/duration/preservation content are not reachable by scrolling.

### 2. Wide concept-defining CTA and preview anatomy are not faithfully translated

- violatedCriterion: `PIXEL-WIDE-FIDELITY` — wide state matches the concept's hierarchy, component anatomy, content priorities, and layout grammar.
- observation: The section ordering is similar, but the dominant creation CTA and timeline anatomy are materially different rather than responsive/token adaptations.
- quantitativeEvidence:
  - Proposal CTA: reference raw bounds `888x75`, about 95% of its section width; actual raw bounds `95x42`, about 12% of its section width. The normalized same-size diff is `60,000/60,000` changed pixels, similarity `0/100`.
  - Timeline: reference has 5 tracks (`V3,V2,V1,A1,A2`), 5 lock icons, 2 waveform lanes, and 8 primary time labels; actual has 4 tracks (`V2,V1,A1,A2`), no locks, no waveforms, and 3 time labels. Normalized diff is `233,984/234,000` changed pixels, similarity `0/100`.
  - Metrics: reference uses 5 inline icon metrics plus a three-part distribution bar; actual uses four 2x2 cards at the 971 viewport and moves the removal duration/distribution elsewhere. Normalized diff is `234,000/234,000` changed pixels.
- evidencePointer:
  - `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/reference-proposal-cta-normalized.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/actual-proposal-cta-normalized.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/reference-timeline-tracks-normalized.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/actual-timeline-tracks-normalized.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/reference-metrics-normalized.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/actual-metrics-normalized.png`
  - `client/index.html:233`, `client/index.html:268`, `client/index.html:282`
  - `tests/auto_edit_ui_harness.py:45` (four simplified fixture lanes)
- exactGap: Target-token adaptation is allowed, but it does not explain the lost CTA prominence or removal of the reference's track/lock/waveform/ruler anatomy.

### 3. Required long-warning responsive evidence does not show the warning

- violatedCriterion: `T7-QA-LONG-WARNING` — inject long Korean instruction/warning at required sizes and capture evidence that the state remains usable without overflow/clipping.
- observation: The minimum and default long-warning screenshots are byte-for-byte identical to their corresponding preview screenshots because the warning is clipped below the non-scrollable panel.
- quantitativeEvidence:
  - 360x520 preview and long-warning share SHA-256 `51dec0b90bfb1a5bf657beebecb588fcaa1aa0a9aef0b372f0c8908991fcc701`.
  - 420x760 preview and long-warning share SHA-256 `fe243165612bc2d09e3588207c8b97ff5af858890f6e5e4002f00287c3da69d3`.
- evidencePointer:
  - `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/screenshot-index.json`
  - `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/layout-long-warning-minimum-360x520.png`
  - `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/layout-long-warning-default-420x760.png`
  - `tests/auto_edit_ui_harness.py:119` (capture assertion checks horizontal overflow and footer action visibility, but not vertical reachability or expected warning visibility)
- exactGap: The evidence proves only that a screenshot file exists; it does not prove that the warning state is rendered or reachable at the two required responsive sizes.

## Region Verdicts

| Region | Verdict | Evidence-based assessment |
| --- | --- | --- |
| Header/current sequence | PASS WITH ADAPTATION | Same role, height, sequence priority, ready state, and refresh action. Actual adds target-appropriate explanatory copy and discrete badge/button. Raw reference `937x76`, actual `800x76`. |
| Analysis metrics | REQUEST_CHANGES | Values and broad purpose survive, but the 5-metric/icon row and distribution bar become four 2x2 cards; removed duration/mix are demoted to later regions. |
| Instruction/three strategies | PASS WITH ADAPTATION | Textarea, count, three mutually exclusive strategies, Korean copy, and section order are preserved with target orange/flat tokens. |
| Proposal CTA | REQUEST_CHANGES | Same semantic action, but the concept's dominant full-width CTA becomes a small `95x42` button, reversing its content priority. |
| Multi-track plan preview | REQUEST_CHANGES | Real live DOM lanes and keep/remove/move/cut colors exist, but reference-defining track detail is removed: 5 tracks to 4, locks/waveforms absent, ruler simplified. |
| Warning/duration/original-preserved | PASS WIDE; FAIL RESPONSIVE | Wide state includes warning, exact duration values, and a stronger explicit green preservation statement. At minimum/default/short it is clipped and unreachable. |
| Confirm modal | PASS | 420x760 capture shows centered scrim/modal, clear current-sequence target, safe cancel first, explicit confirm, and no visible overflow. Interaction receipt independently records focus trap and return. |
| Sticky footer | PASS WITH ADAPTATION | Always-visible explicit apply action is preserved and strengthened with next-step/status copy. It is smaller and flatter than the concept but follows repository tokens. |
| Narrow/default/short extrapolation | REQUEST_CHANGES | No horizontal overflow and footer visibility pass, but internal panel clipping makes the workflow non-operable. |

## Quantitative Pixel Evidence

Method:

1. Source artifacts were never modified.
2. The actual 971x1628 capture was top-cropped into a verifier-only `971x1619` derivative because the reference file is actually `971x1619` despite the harness's `971x1628` label.
3. Corresponding raw regions were cropped into separate verifier-only files, then each pair was normalized to the same dimensions with high-quality bicubic interpolation. Raw crop bounds are encoded by the region descriptions above; normalization is used only to let the bundled diff tool compare like-sized corresponding content.
4. Every pair was run through `node "C:\Users\PC\.codex\plugins\cache\sisyphuslabs\omo\4.19.0\skills\visual-qa\scripts\visual-qa.mjs" image-diff <reference> <actual>`.

| Pair | Dimensions | diffRatio | similarityScore | diffPixels |
| --- | ---: | ---: | ---: | ---: |
| Full wide, top-aligned | 971x1619 | 1.0000 | 0/100 | 1,572,020 / 1,572,049 |
| Sequence gate | 900x76 | 1.0000 | 0/100 | 68,400 / 68,400 |
| Metrics | 900x260 | 1.0000 | 0/100 | 234,000 / 234,000 |
| Request/strategy/CTA | 900x360 | 1.0000 | 0/100 | 323,994 / 324,000 |
| Proposal CTA | 800x75 | 1.0000 | 0/100 | 60,000 / 60,000 |
| Timeline tracks | 900x260 | 0.9999 | 0/100 | 233,984 / 234,000 |
| Warning/duration/preserved | 900x180 | 1.0000 | 0/100 | 161,998 / 162,000 |
| Sticky footer | 900x90 | 1.0000 | 0/100 | 81,000 / 81,000 |

All comparisons report `alphaChannelIntact=true`. Exact pixel scores are not used alone as blockers because the brief explicitly permits adaptation to target tokens and the existing app shell. The blocker is the direct visual/DOM evidence that component anatomy, CTA priority, and responsive reachability fail.

## Fresh Capture Audit

- Checked both indexes and all 29 listed PNG paths.
- Recomputed PNG signatures, byte lengths, and SHA-256 values: `29/29` valid, `0` invalid.
- Capture mtime range: `2026-08-02T08:33:56.9298821Z` to `2026-08-02T08:34:02.2298284Z`.
- Bound source hashes match the DoneClaim and source mtimes precede every capture.
- Contact sheet: `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/fresh-29-contact-sheet.png`.
- Existing layout receipt correctly records horizontal overflow `0` and primary footer visibility, but those counts do not detect the reproduced vertical clipping.

## Design-System, Programming, and Slop Pass

Direct pass results:

- GOOD: live DOM/component structure; no runtime bitmap/background-image substitute; `rg 'auto-edit-tab-concept' client` has no runtime match.
- GOOD: scoped `.auto-edit-detail` selectors and repository tokens drive colors, spacing, type, borders, radii, focus, and reduced motion. The orange accent difference from the purple concept is an allowed target-token adaptation, not a blocker by itself.
- GOOD: confirm/apply interaction is not decorative motion and has real state/focus behavior.
- FALSE-CONFIDENCE FINDING: `tests/auto-edit-ui-contract.test.js` is predominantly static implementation-shape checking. It can pass while rendered geometry is broken.
- FALSE-CONFIDENCE FINDING: `tests/auto_edit_ui_harness.py:119-140` checks horizontal overflow, footer/button visibility, busy state, and PNG dimensions, but never checks scroll reachability, child containment, or state-specific content visibility. This is why the clipping and identical long-warning screenshots pass.
- MAINTENANCE NOTE (non-blocking): the scoped auto-edit CSS region is about 869 source lines inside the already oversized monolithic stylesheet, above the `programming`/`remove-ai-slops` 250-pure-LOC trigger. No stated Todo 7 criterion requires a stylesheet split, so this is a NOTE rather than a blocker.
- No Todo 7 code-review report or manual-QA matrix was present under the task evidence directory at review time. This is not independently blocking because this direct gate pass inspected the diff/source and reproduced the failure.

The existing report packet therefore does not contain a trustworthy `remove-ai-slops`/`programming` overfit-coverage confirmation from code review. Direct review supplies that coverage and finds the rendered failure above.

## Checked Artifact Paths

- `.omo/plans/premiere-openmontage-auto-edit.md:124`
- `DESIGN.md`
- `design-qa.md`
- `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`
- `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/verification.md`
- `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/screenshot-index.json`
- `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/preview-apply/screenshot-index.json`
- all 29 indexed fresh PNGs
- `client/index.html:205`
- `client/styles.css:7477`
- `tests/auto-edit-ui-contract.test.js`
- `tests/auto_edit_ui_harness.py`
- all files under `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pixel-compare/`

## Approval Conditions

1. Make the scroll body own the full intrinsic workflow height at 360x520, 420x760, and short-wide sizes; no panel may clip required descendants.
2. Add rendered assertions that every required responsive control/state is reachable, not merely present in the DOM, and that long-warning captures visibly differ from normal preview captures.
3. Restore concept-level prominence for proposal generation and materially closer timeline anatomy/content priority in the wide comparison state, while retaining the repository token system.
4. Re-capture all affected states and re-run the full pixel/region and responsive gate on the same source revision.
