# Utility 확대/축소 verification

Date: 2026-09-09

## Delivered behavior

- Fourth Utility tab: 확대/축소. Sequence list refresh and explicit sequence use.
- Exactly one selected video clip is captured by sequence ID, node ID, track/index and trimmed bounds. Stale selection or sequence format rejects apply/seek.
- Sequence aspect-ratio canvas, source footprint rectangle, eight uniform resize handles, fixed center anchor, drag and arrow-key placement, pixel position fields.
- 50–200% range and all sixteen 10% presets. Default margin guard clamps scale/position against supported baseline coverage. Protected resizing preserves the rectangle center.
- Trimmed-only seek range; host snaps to included sequence frames and excludes out-point. Latest seek is serialized; apply is disabled while a seek is pending. Releasing the slider captures the current Premiere frame as a reference.
- Explicit apply reuses a static Transform or creates one through the project's existing effect pipeline. Anchor is centered; normalized and pixel coordinate variants use the component anchor as the stable unit hint, including offscreen placement and pixel-origin recentering; Position and Scale Height/Width are written with readback and rollback. Intrinsic Motion remains unchanged.

## Evidence

- `artifacts/utility-zoom/tests.log`: 50/50 geometry, host VM, existing Zoom and retired-utility contracts pass.
- `artifacts/utility-zoom/browser-qa.json` and `browser-qa.log`: real Chrome, full production panel DOM, test-only CEP and license bridge fixtures, 375/768/1280px. No page exceptions or document horizontal overflow. Sequence connect, guarded50/unrestricted50,150 preset, move, center, handle resize, frame seek3.96s in a4s trimmed clip, apply, portrait ratio, stale-selection error, tab keyboard navigation pass.
- `artifacts/utility-zoom/empty-*.png`, `resize-*.png`, `applied-*.png`, `portrait-*.png`: visual state captures. Final narrow footer buttons occupy their own full-width row; sequence commands have their own row and an automated readable-size assertion.
- JavaScript syntax checked for new controller/view/model and updated main/i18n scripts. ExtendScript exercised through VM tests.
- Imagegen concept: `docs/design/utility-zoom/concept.png`. Production UI is DOM/CSS/JS; concept is documentation only.

## Limits

Actual Premiere execution was unavailable: no Adobe Premiere Pro process was running when checked, and this session exposes no Premiere bridge/native control. Host VM tests and browser fixtures establish contracts, not an observed real Premiere render. No installer was built or released. This is an existing CEP surface, not a deployable web page; no Lighthouse score is claimed. The visual-diff skill's Bun runtime was unavailable; differing concept/CEP dimensions also preclude an exact pixel-fidelity claim.

Supported placement requires matching effective source/sequence dimensions and pixel aspect, centered static intrinsic Motion, and at most one static unrotated/unskewed Transform. Other effects, animated Motion/Transform, differing footage dimensions, unknown source dimensions or moved base Motion produce actionable instructions instead of guessed placement. Nesting is the suggested workaround; the tool does not alter the user's sequence structure automatically. Frame captures are current Premiere composites, explicitly labeled references; unapplied draft transforms are shown by geometry, not fabricated as a rendered image. Geometric margin protection does not remove baked-in black bars, transparent source content or masks.

Adobe documents that fixed effects run after standard effects and identifies Transform as the standard-effect counterpart of Motion: https://helpx.adobe.com/ca/premiere/desktop/add-video-effects/types-of-effects/types-of-effects.html . This supports preserving Motion and compensating its supported centered scale; it does not document implicit Scale-to-Frame-Size detection or all CEP coordinate contracts, hence explicit unsupported cases.

One separately run existing test, `tests/utility-host-reload.test.js`, fails because it expects the old implementation inside `hostJsonCall`; that function already delegates through `TFAgentLicenseFeatureGuard` to `authorizedHostJsonCall` in the pre-existing working tree. The zoom change does not modify either function and does not weaken that test.

## Resolution follow-up

The matching-resolution and centered-Motion restrictions described above are superseded by [resolution-fix.md](resolution-fix.md). General source-to-sequence conversion now supports HD/QHD/4K and different aspect ratios while preserving static Motion. See the separate evidence for the current runtime-verification limits.
