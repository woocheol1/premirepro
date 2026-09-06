# Speaker Camera Cut Conflict-Safe Expansion Design

## Problem

Speaker Camera Cuts currently prevents every operation when any detectable Adobe native multicam item exists. That protects an unsupported native-angle workflow, but it also blocks useful ordinary track operations. At the same time, reviewed speaker ranges can overlap, repeated mappings can write the same track more than once in one interval, and a locked mapped track can fail after another QE razor has already run.

## Considered approaches

1. **Block every ambiguous sequence.** This is safest but repeats the over-restriction the user rejected.
2. **Normalize conflicts and block only the exact unsafe target.** This preserves usable workflows while making the final execution plan deterministic. This is the selected approach.
3. **Replace the CEP/QE workflow with Adobe native multicam creation and angle switching.** The documented public API does not expose the required end-to-end mutation surface, so this cannot replace the current implementation.

## Accepted behavior

### Native multicam passthrough

A detectable native multicam clip no longer blocks analysis or application. The workflow treats the TrackItem as the angle currently rendered by Premiere, can prepare ordinary timeline edit points around it, and can enable or disable that TrackItem like another mapped camera clip. The panel shows a warning that native internal-angle creation and switching are outside this feature. Host results report `nativeMulticamPassthrough` so the warning is not lost across the CEP boundary.

### Overlap resolution

Before any timeline mutation, reviewed segments are converted into non-overlapping execution intervals:

1. Collect and frame-deduplicate every reviewed start and end boundary.
2. For each atomic interval, find every reviewed speaker segment covering its midpoint.
3. Select the highest-confidence candidate.
4. When confidence is tied, keep the previous winning speaker when possible to avoid a needless camera cut.
5. If no previous winner can break the tie, preserve review order.
6. Merge adjacent execution intervals that use the same speaker, video track, and audio track.

The host remains the final authority even if the UI receives stale or manually edited overlapping rows. Results expose reviewed count, execution count, resolved conflict interval count, and the `confidenceThenContinuity` policy.

### Shared cameras and mapping conflicts

Multiple speakers may intentionally share one video track, such as a wide two-shot. The client model preserves reused video indexes, and the host computes the desired state once per unique track: a video track is enabled when any mapping for the winning speaker targets it. The same rule applies to audio during `switchVideoAndAudio`.

Separate-audio analysis still requires one unique file-backed audio track per enabled speaker because two speaker identities assigned to the same microphone cannot be distinguished by relative track loudness. A duplicate audio mapping disables analysis and apply with an actionable message; it does not invalidate the entire sequence or unrelated tracks.

### Locked tracks

Before preparing any boundary, the host checks mapped track lock state through the same readable method/property strategy used by Auto Edit. A positively locked mapped track fails before the first razor or visibility change. An unavailable lock-state accessor does not block the operation; QE and assignment read-back remain the runtime authority. Empty or gapped mapped tracks remain supported and are skipped at boundaries where no clip spans the cut.

### Failure boundary

All QE tracks and known lock states are preflighted before the first razor. Visibility changes occur only after every boundary is prepared and are rolled back as one unit on assignment failure. Unexpected QE runtime failure can still leave already-created edit points because QE has no supported transaction rollback, but it must never leave a partial camera visibility switch or return semantic success.

## UI

The existing dense layout and tokens remain unchanged. The persistent notice explains native current-angle passthrough. When a native item is detected, status and engine text show a warning without disabling controls or clearing mappings. Mapping conflicts are shown next to the action controls, while valid shared-camera mappings remain usable.

## Verification

- Host VM: overlapping confidence winner, continuity tie, shared camera, native passthrough, existing boundaries, locked-track preflight, visibility rollback, both edit policies.
- Model: shared video accepted, duplicate microphone reported, next mapping selects an unused microphone.
- Browser: normal and native-warning flows remain actionable at 375, 768, and 1280 pixels with no overflow.
- Existing multicam model, host, panel regression, and full Node suites are rerun; unrelated dirty-worktree failures are reported without being changed.

