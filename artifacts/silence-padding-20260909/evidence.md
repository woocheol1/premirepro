# Silence onset investigation
Runtime: CEP JavaScript / ExtendScript; Node test seam.
Hypotheses:
1. Client reduces configured padding near minimum detection duration; inspect mapper output.
2. Host frame rounding extends deletion into preserved audio; independent host inspection.
3. Detector threshold includes quiet onset; actual user media is needed to measure this separately.
Artifacts: no instrumentation or background processes; this evidence record and regression tests are retained.
Plan: reproduce padding loss, preserve padding at mapper boundary, run related tests and production-function scenario.

Red: short detected pause test failed at sourceStart 0.7 assertion with original mapper.
Fix: detection minimum applies to raw silence; preserve full padding and require only one frame for actual deletion. Tests formerly required padding loss; updated assertions to require preserved audio instead.

Chrome production mapper check: {"cutStart":0.7,"cutEnd":0.85,"leadIn":0.09999999999999998}
10 focused boundary tests pass; syntax check passes. Broader suite: 89/91 before five additional cases. Unrelated failures: analysis-range markup exact-class assertion; scanner extraction omits async keyword after license authorize await was added.
Host review: normal nearest-frame snapping can alter padded boundaries by half a frame; no host change made in this fix.
Limitation: user media and actual Premiere playback not tested.
Plan outcome: mapper fix and regression validation complete; original-media listening validation unavailable.

## Second pass
Hypotheses: nearest-frame rounding eats padding; 40 ms item-matching tolerance includes adjacent short clips; client edge tolerance drops padding near clip end. Reproduce host paths first.
Plan: host boundary regressions, minimum host fix, host/client verification.

Host red: three frame-padding tests failed at start boundary, and adjacent two-frame clip test removed 2 items instead of 1.
Fix: silence-only inward frame rounding; DOM and QE collectors require positive overlap at both ends.

Second pass verification: host and client syntax parse pass.
not ok 31 - silence panel keeps live range rows without duplicate refresh choices
not ok 42 - silence scan reports ffmpeg failures even when stderr contains diagnostics
# tests 137
# pass 135
# fail 2
# duration_ms 1234.0767
