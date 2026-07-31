# Run notes

## Latest failed runtime session

Source log: `C:\Users\PC\AppData\Local\Temp\CEP12-PPRO.log`

The latest failed session contained three `applySilenceRanges` calls:

| Call | Time | Requested | Removed | Razored | DOM misses | Retry | Retry flag |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 00:18:28.367 | 125 | 4 | 5 | 1 | 121 | true |
| 2 | 00:18:32.154 | 121 | 14 | 15 | 1 | 106 | false |
| 3 | 00:19:00.457 | 125 | 44 | 45 | 1 | 74 | false |

Call 1 first missed raw range `467.823229-467.874729`, snapped to
`467.817289781317-467.867289847915`.

Call 2 retried that already-cut range. QE razor made no additional split, the host
reported `Target audio track was not found for razor cuts`, then continued without
putting the range in either removed or retry. Its partition was therefore
`14 removed + 106 retry = 120`, not the 121 requested ranges, and the client dropped
the remaining retry payload because `needsDomRefreshRetry` was false.

The first new public-DOM miss in call 2 was range id 105 at processing ordinal 16,
snapped to `424.133898263385-424.167231641117`.

Before call 1, A1/V1 each contained one clip at
`0-493.617324145971`. After calls 1 and 2, A1/V1 each contained 22 aligned clips and
the cut-only `424.133898263385-424.167231641117` segment remained. After call 3,
A1/V1 each contained 60 aligned clips and the cut-only
`285.533713653266-285.567047030998` segment remained.

## Atomic diagnostic and proven boundary cause

After delayed-DOM collection was fixed, transaction
`silence-1785432396814-1` provided a more precise real-runtime failure:

```text
apply: requested 125, removed 125, razored 125, DOM misses 0
commit verification: requested 125, remaining 30, committed false
rollback: originalUnchanged true, stagedSequenceDeleted true
```

The 30 remaining ranges existed identically on the linked audio and video tracks.
Their source overlap tails ranged from `0.01270003392301` to
`0.0248917823838` seconds. Representative source boundaries were:

```text
range 120: requested end 474.8414049, next clip in 474.8172991,
           remaining overlap 0.02410584
range 106: remaining overlap 0.0248917823838
range 92:  remaining overlap 0.01270003392301
range 0:   remaining overlap 0.02157854
```

At approximately 60fps these are 0.76 to 1.49 frames. QE returned the preceding
frame's timecode when CTI was sampled exactly on a frame boundary. The old
apply-time 1.5-frame tolerance then accepted a segment ending one frame before the
requested end. The strict source verifier correctly rejected the tails. This
separates the failure from silence detection, absolute-range ripple movement,
linked A/V double-ripple, and target-ID invalidation.

The fix obtains the QE display timecode from a CTI probe one quarter frame inside
the requested frame. The razor is still issued at the requested frame timecode.
DOM collection now treats any overlap greater than 1ms as a candidate while
retaining the 40ms boundary tolerance for matching.

## Failing-first regressions

Both regressions use linked A/V, two checked source clips with a ten-second gap, one
unchecked sentinel clip, 36 back-to-front ranges, 60fps QE timecodes, and ripple
movement.

The delayed-DOM regression failed before the collection fix:

```text
No timeline items found inside 91-91.5
razor 91-91.5: Target audio track was not found for razor cuts
removedRanges: 0 of 36
```

The QE-boundary-flooring regression then failed before the CTI probe fix:

```text
requestedRanges: 36
remainingRanges: 36
representative remaining overlap: 0.0166667 seconds
committed: false
```

After both fixes, each regression removes 36/36 ranges, reports zero remaining
ranges, preserves the source-to-source gap, leaves the unchecked sentinel
unchanged, and commits only after source-interval and linked A/V boundary
verification. The injected linked-track remove failure deletes the staging
sequence, restores the exact baseline, and leaves the preceding user undo sentinel
untouched.

## Automated checks

```text
Focused silence/client regression:
213 tests, 213 passed, 0 failed

Full repository regression:
481 tests, 476 passed, 4 failed, 1 skipped
```

All four full-suite failures are existing `ENOENT` references to the absent
`setup-tf-agent.cmd` or `setup-tf-agent.ps1`. The full result and real Premiere
result are recorded in `qa-report.md`.
