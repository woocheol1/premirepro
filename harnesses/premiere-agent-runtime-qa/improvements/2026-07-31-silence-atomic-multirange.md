# Silence removal atomic multi-range gate

## Repeated failure

Real Premiere runs could cut and ripple several silence ranges, stop after a delayed
public-DOM refresh, and leave the already-applied edits on the timeline. Existing
single-range and response-count checks did not reproduce or reject that state.

The first atomic runtime diagnostic exposed a second boundary defect after the DOM
refresh path was fixed. `applySilenceRanges` reported 125/125 removed, but source
interval verification found 30 requested intervals still present on both A1 and V1.
Every remainder was only `0.01270003392301` to `0.0248917823838` seconds long.
Premiere QE was flooring an exact-boundary CTI sample to the preceding display
frame, while the apply-time 1.5-frame tolerance accepted the resulting early end
cut. This was a cut-boundary defect, not a silence-detection mismatch.

## Proposed durable gate

Add a silence-removal scenario to the runtime QA harness that requires:

- a 60.01 fps sequence;
- linked A/V on matching tracks;
- two checked source clips separated by a timeline gap;
- at least 30 non-overlapping ranges processed back-to-front;
- a QE cut that becomes visible to the public DOM only on the next host call;
- a QE timecode adapter that can floor an exact frame-boundary CTI sample to the
  preceding displayed frame;
- ripple movement after every successful removal;
- one unchecked source clip that must remain unchanged;
- post-apply verification based on the resulting track/source boundaries;
- an injected linked-track removal failure that must restore the exact pre-run
  timeline fingerprint without consuming the preceding user undo entry.

The run must fail unless it ends in exactly one of these states:

1. every requested source interval is absent and linked A/V boundaries remain
   aligned; or
2. the complete pre-operation timeline fingerprint is restored.

## Evidence fields

Record request count, removed count, resumed-cut count, DOM refresh misses, failed
range count, post-verification remaining count and details, staging rollback result,
and the before and after A/V boundary signatures.
