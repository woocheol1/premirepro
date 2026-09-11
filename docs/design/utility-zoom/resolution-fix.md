# Source-to-sequence resolution fix

User case:2560×1440 source in1920×1080 sequence. HD, QHD, UHD4K and portrait sequences use actual dimensions rather than a resolution-name allowlist.

## Cause and change

The original exact-dimensions gate rejected every mismatched clip. It also conflated missing private VideoInfo metadata with a valid resolution mismatch. The failing-first host run reproduces12 failures; after the source-space affine change the related host/model/legacy suite passes66 tests.

Position in intrinsic Motion is measured in the sequence frame; its anchor and the Transform points are measured in source space. Pixel-valued properties now use the appropriate frame dimensions, while normalized values preserve their component coordinate convention. Each axis has its own coverage factor:

coverageX = sourceWidth × sourcePAR / (sequenceWidth × sequencePAR) × MotionScale /100
coverageY = sourceHeight / sequenceHeight × MotionScale /100

center = MotionPosition + coverage × (TransformPosition + (0.5 − TransformAnchor) × TransformScale /100 − MotionAnchor)

When applying, the Transform anchor becomes0.5 in source space and the inverse maps the desired sequence position back into the existing source-space Transform. Intrinsic Motion values are preserved, including static off-center placement.

For the user's QHD-to-HD example, native Motion100 gives coverage4/3, so Transform75 covers the HD frame. If Motion is already75, coverage becomes1 and Transform100 covers it. Default margin protection uses these actual coverage values and clamps each axis independently.

Source metadata supports VideoInfo RDF elements and attributes, project-column JSON and XMP videoFrameSize; no fallback fabricates source dimensions from the sequence. Aspect ratios accept numeric values and ratio strings such as4:3 or1/1. Unknown metadata has a specific recovery error.

## Evidence

- artifacts/utility-zoom-resolution-fix/red.log:27 pass,12 fail before the geometry fix.
- artifacts/utility-zoom-resolution-fix/tests.log:66 pass,0 fail after the fix (host,model,legacyZoom).
- artifacts/utility-zoom-resolution-fix/browser-qa.json and PNGs:real Chrome with test-only CEP fixtures, QHDsource→HDsequence at375/768/1280px; no browser exceptions or page overflow, applying and trimmed seeking work through the full UI; portrait sequence preserves the landscape source rectangle ratio.
- Host regressions include QHD→HD,4K→HD,HD→4K,720p→1080p,landscape→portrait, source/sequence pixel units, Motion75, static Motion offset/anchor, asymmetric PAR and metadata fallbacks.

## Runtime limit

Premiere is running in this session but its CEP8099 debug endpoint is unavailable. No live ExtendScript execution or rendered Adobe pixel result is claimed. The user's project and timeline were not modified for probes. Adobe documents source/sequence coordinate separation at https://helpx.adobe.com/premiere-pro/how-to/move-anchor-point.html . Public CEP APIs do not expose a getter for implicit Scale-to-Frame-Size resampling; that operation must not be inferred from a Motion percentage. The calculation here uses native source dimensions and explicit Motion scale (including Set-to-Frame-Size's explicit scale). Existing rotation/animation/other-effect guards remain separate from the removed resolution restriction.

Independent review: `.omo/evidence/utility-zoom-resolution-code-review.md`, APPROVE with no blockers; live-rendering limitations remain explicitly recorded.

## Bidirectional matrix

Following the user request for every direction, tests cross SD854×480, HD1280×720, FHD1920×1080, QHD2560×1440, UHD3840×2160, DCI4096×2160 and8K7680×4320, plus every portrait transpose. All196 source/sequence pairings are exercised with Motion50/75/100, Transform50/100/200 and three placements.10,584 guarded/unguarded applications verify source→sequence mapping, inverse roundtrip, preserved Motion, frame coverage and specific200% unfillable errors. Separate cases reverse source/sequence pixel-aspect ratios. All66 combined tests pass. No hardcoded production resolution catalog was introduced.
