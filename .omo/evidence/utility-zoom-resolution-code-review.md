# Utility Zoom resolution conversion code review

- `codeQualityStatus`: **WATCH**
- `recommendation`: **APPROVE**
- `blockers`: **None**

## Scope and evidence

This bounded review covered `utilityZoomPixelAspect`, `utilityZoomSource`, `utilityZoomSnapshot`, and `applyUtilityZoomTransform` in `host/index.jsx:8163-8337`, plus the resolution, Motion-preservation, pixel-aspect, and metadata regressions in `tests/utility-zoom-host.test.js:165-230`. The workspace's active ULW metadata is for an unrelated, completed Project Media goal, so this report uses the required fallback evidence path. No task-specific notepad was supplied; the only ULW notepad found belongs to an older session.

Reviewed evidence:

- `artifacts/utility-zoom-resolution-fix/red.log`: 12 expected failures before the mismatch-gate fix.
- `artifacts/utility-zoom-resolution-fix/tests.log`: 64 tests passed, 0 failed, including 43 Utility Zoom host tests.
- Independent rerun: `node --test tests/utility-zoom-host.test.js` passed 43/43.
- Independent parse check: `host/index.jsx` parsed successfully with `new Function(...)`.
- `artifacts/utility-zoom-resolution-fix/browser-qa.json`: 375/768/1280 fixtures report no errors or horizontal overflow, one apply per width, and retained portrait aspect.
- `artifacts/utility-zoom-resolution-fix/investigation.md`: explicitly records that Premiere was running but its CEP debugger/host inspector was unavailable; it does not claim live Premiere rendering verification.

## Findings by severity

### CRITICAL

None.

### HIGH

None.

### MEDIUM

None.

### LOW

None requiring a code change. Live Premiere execution remains unverified, and Premiere's implicit Scale-to-Frame state has no documented getter in this path. The implementation and evidence state that limit rather than claiming support, so it is a release-validation watch item rather than a correctness finding for the stated native-source-plus-Motion-scale model.

## Correctness review

The forward and inverse mappings are algebraically consistent. `host/index.jsx:8251-8255` scales source coverage by the preserved intrinsic Motion scale, maps Transform Position/Anchor from source space, and maps Motion Position into sequence space. `host/index.jsx:8302-8313` applies the inverse for a centered Transform anchor. For a centered written anchor, substituting the inverse into the forward expression returns the requested sequence-space center. Intrinsic Motion Position, Anchor, and Scale are read but never written.

Coverage uses source width times source PAR divided by sequence width times sequence PAR, while height uses the respective frame heights (`host/index.jsx:8203-8205`). The focused tests exercise QHD-to-HD, 4K-to-HD, HD-to-4K, sub-HD-to-HD, landscape-to-portrait, QHD pixel anchors with HD Motion pixels, 75% existing Motion scale, static moved Motion position/anchor, and non-square PAR. No concrete P1/P2 mapping error was found.

The metadata logic is boundary parsing that the goal requires, not speculative production normalization. It accepts XML element and RDF attribute VideoInfo, project-columns JSON, XMP `videoFrameSize` attribute/element structures, comma-separated dimensions, and numeric or ratio PAR (`host/index.jsx:8163-8205`). Missing dimensions fail explicitly instead of reverting to sequence dimensions. No concrete P1/P2 metadata error was found.

## Required skill-perspective check

The `omo:remove-ai-slops` and `omo:programming` skills were loaded and consulted. The production parsing exists at the Premiere metadata boundary and directly enables required source-dimension/PAR behavior; it is not needless extraction or a speculative abstraction. The regression cases assert observable inspection/apply results, preserved Motion values, host write coordinates, failure behavior, and multiple resolution/PAR/metadata shapes. They are not deletion-only, tautological, prose-pinning, or brittle prompt tests. The dimension table uses the specified affine geometry as an oracle, but also verifies the host round trip and concrete written coordinates, so it provides regression value rather than merely mirroring a constant. The diff violates neither skill perspective.

## Recommendation

Approve the bounded source/sequence conversion. Keep live Premiere rendering and implicit Scale-to-Frame behavior explicit in release QA; neither is represented as verified by the current artifacts.
