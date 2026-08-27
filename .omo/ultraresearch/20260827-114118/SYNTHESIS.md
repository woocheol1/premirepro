# Ultraresearch Synthesis: LucaMotive Mask To Motion and TF agent integration

Workers: 24 · Waves: 3 (1 saturation + 2 expansion) · Ranked sources: 18 · Verifications: 2

## Executive summary

Mask To Motion is not a tracker of its own and it does not use Premiere's AI Object Mask. The user first creates and tracks a regular Ellipse, Rectangle, or Pen mask with Premiere 26's native mask tracker. The UXP panel then imports the saved tracking data, lets the user choose a target clip and output properties, and writes Motion/Transform/Corner Pin keyframes to that target. Object Mask is explicitly unsupported. [Source 1][Source 2][Source 3][Source 7]

The exact panel is a two-step state machine: `Import Mask` then `Convert to Motion`. After import it shows the tracked source clip, a mask selector, detected keyframe count, Position/Scale/Rotation checkboxes, and the options current-time reference, reverse stabilization, Transform output, or (for perspective tracking) Corner Pin output. The supplied video directly confirms the Korean UI and its enabled/disabled states at 04:08–04:42, 06:22, 07:52 and 12:35. [Source 2][Source 3][Verification 1]

The critical engineering finding is that Adobe's public Premiere UXP/ExtendScript APIs expose component keyframes but do not expose regular mask-path geometry or tracking data. UXP does expose the active saved project path and, with `localFileSystem: fullAccess`, can read that `.prproj`. Because the product requires Save → Import/Analyze and analysis is fast, the strongest evidence-based hypothesis is that it parses persisted regular-mask data from the gzip/XML project graph, then writes ordinary component keyframes. That mechanism is not disclosed by LucaMotive and no public tracked-mask `.prproj` sample was found, so it remains the first implementation gate rather than a settled fact. [Source 2][Source 4][Source 5][Source 6][Source 9][Source 12][Verification 2]

## 1. Exact user workflow

1. Premiere Pro 26.0 or newer is required. Select the source timeline clip. [Source 1][Source 2]
2. In the new Premiere 26 Toolbar mask flyout, choose Ellipse, Rectangle or Pen. Do not choose Object Mask. [Source 1][Source 3][Source 7]
3. Draw the mask around the object. In the video the presenter disables direct manipulation first so dragging edits the mask rather than the clip's Motion transform. [Source 3, 01:35–02:16]
4. In Effect Controls, expand the unassigned or effect mask and run the native tracker. Premiere exposes one-frame and range tracking in both directions. The tracker wrench can enable Position, Scale, Rotation and Perspective; the video visibly shows those four choices. [Source 3, 02:18–03:34 and 12:13–12:19][Source 7]
5. Open `Window > UXP Plugins > Mask To Motion`. Select the tracked source clip and press `Import Mask`. [Source 2][Source 3, 04:04–04:18]
6. The project must be saved. The demonstrated flow is Import → Save → Analyze. Analysis is described as quick because it is retrieving already tracked data rather than retracking pixels. [Source 2][Source 3, 04:18–04:42]
7. If several masks exist, choose one from the imported-mask dropdown. The panel shows the mask name and detected keyframe count. [Source 2][Source 3, 04:42 and 06:09–06:25]
8. Select the target timeline clip, choose Applied Items and options, align the target/anchor at the reference frame, then press `Convert to Motion`. [Source 2][Source 3, 04:42–05:05]
9. Conversion writes keyframes to the target. Re-running conversion replaces existing keyframes in the target range; it is not a merge/preserve workflow. [Source 1][Source 2][Source 3, 05:20–05:56]

## 2. Panel and button/state structure

| Region/state | Visible structure | Behavior |
|---|---|---|
| Header | `Mask To Motion`, menu icon, contextual guide banner | Guide text changes with state; manual link is visible at the panel footer. [Source 3][Verification 1] |
| Empty state | `① Import Mask` primary; `② Convert to Motion` disabled | Import requires a selected tracked source clip. [Source 2][Source 3, 04:08] |
| Imported state | `Re-import`; enabled `Convert to Motion` | Re-import refreshes the persisted tracking snapshot. [Source 3, 04:42] |
| Source data | Tracked clip name; mask dropdown; green keyframe count | Video examples show 197, 151 and 290 detected keyframes. These are examples, not product limits. [Source 3, 04:42, 07:52, 12:35] |
| Applied Items | `Position`, `Scale`, `Rotation` checkboxes | Normal motion mode can apply any combination; video defaults initially to Position. [Source 2][Source 3, 04:42] |
| Options | `Fix based on current time`, `Reverse stabilization`, `Apply to Transform effect` | Current-time reference makes the user's aligned frame the neutral pose. [Source 2][Source 3] |
| Reverse stabilization | Position/Scale/Rotation become forced/locked; current-time reference locks | The inverse motion is applied to the target/frame, visually stabilizing the tracked subject. [Source 3, 07:49–08:17] |
| Transform output | `Apply to Transform effect` | Writes to Premiere's Transform effect so Shutter Angle can create motion blur. [Source 1][Source 3, 08:18–11:28] |
| Perspective import | Ordinary items/options disable; `Apply to Corner Pin` is forced | Red guide instructs adding Video Effects > Distort > Corner Pin first; green note says perspective-tracked masks are limited to Corner Pin mode. [Source 3, 12:13–12:35] |
| Completion/error | Completion message after conversion; inline warning/guide banners | Manual confirms success feedback; video confirms the red missing-Corner-Pin warning. [Source 2][Source 3] |

## 3. Functional outputs and practical behavior

- **Position follow:** center/anchor follows mask translation. This is the simplest and most common use. [Source 1][Source 3]
- **Scale and Rotation:** optional normal-mode outputs make a graphic grow/rotate with the tracked shape. The demo shows Position-only failing to grow with a face, then adding Scale/Rotation. [Source 3, 05:13–06:03]
- **Multiple masks:** import recognizes multiple regular masks and lets the user select the desired one. [Source 2][Source 3, 06:09–06:25]
- **Target types:** video, still/image, text and graphics are supported observable targets. [Source 1][Source 2][Source 3]
- **Reverse stabilization:** converts tracked motion to its inverse so the subject stays fixed and the frame moves. [Source 1][Source 3, 07:10–08:17]
- **Transform/motion blur:** writing to Transform instead of intrinsic Motion enables Shutter Angle; the user must tune the angle to match footage. [Source 1][Source 3, 08:18–11:44]
- **Perspective screen replacement:** native tracker Perspective must be enabled before tracking; imported data is then converted to the target Corner Pin effect. [Source 1][Source 3, 11:49–14:01]
- **Anchor Point matters:** arrows/labels or offset inserts need their anchor/reference moved near the tracked region before conversion. [Source 2][Source 3, 09:50–10:36]
- **Inherited tracker limits:** the plugin does not improve Premiere tracking. Small/fast/occluded/blurred subjects can produce bad data. [Source 1][Source 7]
- **Source stability:** after import, moving or retiming the tracked source can cause errors; target duration should approximately match the tracked range. [Source 1][Source 2]

## 4. What “Premiere 26 mask tracking” means here

Premiere 26 introduced a redesigned masking surface and AI Object Mask, but these are distinct concepts. Regular Ellipse/Rectangle/Pen masks are still vector masks and use the native tracker. Mask To Motion accepts only those regular masks. It explicitly rejects AI Object Mask, whose potentially large data is stored externally in a neighboring `<Project Name> Masks` folder. [Source 1][Source 7][Source 8]

The product's 26.0 minimum therefore should not be described as “Object Mask support.” A more accurate description is “built against the Premiere 26 regular-mask/tracker representation and UXP environment.” Older similar products broke across recent Premiere mask architecture changes, which reinforces the need for an exact version gate and fixture-based parser tests. [Source 1][Source 15]

## 5. Likely internal mechanism, with confidence levels

### High confidence

1. The panel is a Premiere UXP plugin. [Source 2]
2. It imports existing tracking rather than running a new pixel tracker. [Source 2][Source 3]
3. It writes ordinary Position/Scale/Rotation or Corner Pin keyframes and overwrites the chosen target range. [Source 1][Source 2][Source 3]
4. Public UXP component APIs can write typed keyframes inside `project.lockedAccess` / `executeTransaction`, but public docs/samples contain no mask-path accessors. [Source 6][Source 9][Source 10][Source 11]

### Strong inference, not confirmed vendor implementation

1. The UXP panel calls `Project.getActiveProject()` and reads `project.path`. [Source 4]
2. With `localFileSystem: fullAccess`, it reads the saved `.prproj` without a picker. [Source 5]
3. It inflates the gzip project and locates the selected regular mask's persisted tracking samples. The forced Save/Analyze step and fast import strongly fit this design. [Source 2][Source 12][Source 13]
4. It converts each frame's mask geometry into a transform and writes target component keyframes. [Source 3][Source 9]

This hypothesis must not be presented as known fact until a real tracked-mask project is diffed. The strongest public Adobe mask tutorial project was verified as gzip/XML but contained no serialized mask structures. [Verification 2]

## 6. Conversion mathematics implied by the behavior

- **Position:** track the mask reference point/centroid relative to the user's reference frame.
- **Scale/rotation:** fit a similarity transform between reference and current mask points. A least-squares Procrustes/Kabsch fit is more stable than axis-aligned bounding boxes; the exact vendor estimator is unknown. [Source 14]
- **Current-time fixation:** use the relative transform `M(t) M(t0)^-1`, so the target's manually aligned current frame is neutral. [Source 14]
- **Reverse stabilization:** apply the full inverse transform `M(t)^-1`; negating Position alone is wrong when scale/rotation are active. [Source 14]
- **Perspective:** map four consistently ordered mask corners to Corner Pin with a homography; reject degenerate/self-crossing quads. [Source 14]
- **Normalization:** account for source/target resolution, pixel aspect, crop, clip offsets, frame rate and time remapping before emitting ticks. [Source 14]

Occlusion/confidence weighting, temporal smoothing, vertex correspondence and fallback thresholds are not observable from the product. These require our own documented behavior rather than guessing LucaMotive's constants. [Source 14]

## 7. Current repository findings

- The product panel is currently CEP/vanilla HTML/CSS/JS, not React/Vue: `F:/CursorDevelopment/app/premirepro/CSXS/manifest.xml:22`, `client/index.html`, `client/index.js`. [Source 16]
- The manifest broadly enables PPRO 14.0–99.9, so a 26-only feature needs an internal version/capability gate instead of narrowing the whole extension. `F:/CursorDevelopment/app/premirepro/CSXS/manifest.xml:12`. [Source 16]
- Best UI precedent: `client/index.html:2258` Zoom detail for clip/keyframe flow; `client/index.html:747` and `client/cutout-mask-editor.js` for mask interaction. [Source 16]
- Exact first-class panel insertion: sidebar `client/index.html:55`; state/element/listeners in `client/index.js:197,1165,2608`; opener around `client/index.js:7364`; detail dispatch `client/index.js:11065-11100`. [Source 16]
- The host already writes Transform Position/Scale keyframes and reports written/removed/preserved counts: `host/index.jsx:7919-7955,8021-8235`. [Source 16]
- Generic bridge actions currently reject arbitrary effects/keyframes; do not start by widening the Codex action schema. `bridge/server.js:22-41,773-786`. [Source 16]
- A UXP capability fixture already enumerates component chains, match names, keyframe support and keyframe lists: `tests/fixtures/premiere-uxp-speed-probe/main.js:35-72`. [Source 16]
- Stable Premiere 26.3.2.2 and beta 27.0.0.29 are installed locally, but the existing UXP log/fixture targets stale 25.6.3 and is not current-host proof. [Source 17]

## 8. Recommended architecture for TF agent

### Gate 0: prove extraction before building UI

Create a disposable regular-UXP probe for stable Premiere 26.3.2. It should save a controlled project, read `Project.path`, inflate the `.prproj`, and diff three copies: before mask, after one tracked frame, after full tracking. The gate passes only when it can identify the chosen regular mask, its time samples, coordinate space and tracker-mode flags without private UI automation. [Source 4][Source 5][Source 12]

Use a bundled pure-JS gzip inflater and XML parser as the portable baseline. Premiere UXP is not a standard browser; `DOMParser`, `DecompressionStream` and Node `zlib` are not proven in 26.3. WebAssembly may be optional behind a feature test. [Source 18]

### MVP architecture after Gate 0 passes

- **CEP main panel:** keep the existing UI shell, add a first-class Mask-to-Motion detail next to Zoom In, reuse shared buttons/status patterns and Cutout mask preview only where useful. [Source 16]
- **UXP companion:** own saved-project access, parser, version gate, stable project/sequence/clip identity, component discovery and transaction-bound keyframe writes. [Source 4][Source 5][Source 9]
- **Handoff:** versioned local JSON request/result under existing project-local cache or a narrow localhost message. Include project/sequence/clip identity, imported mask ID, track range, reference time, output mode, sample transforms and existing-keyframe policy.
- **Keyframe writer:** reuse the semantic contract of existing Zoom writer—replace/preserve range, tick-based timing, written/removed/preserved counts, explicit unsupported capability errors—while using UXP transactions where possible. [Source 9][Source 16]
- **Undo/progress:** one logical UXP transaction where supported plus a pre-write snapshot/compensating transaction; stages `save → import → parse → fit → write → complete` with cancellation before write.
- **No native addon for MVP:** a `.uxpaddon` raises the host floor to 26.2 and adds platform binaries/signing/installer risk without solving the unknown serialization. [Source 16]

## 9. Delivery sequence

1. **Research spike:** regular-mask `.prproj` before/after diff; runtime parser smoke; current 26.3.2 read-only capability report.
2. **Position-only vertical slice:** one Ellipse mask, one selected target clip, current-time reference, replace-range policy, undo snapshot.
3. **Scale/Rotation:** robust similarity fit, multiple-mask selector, target anchor guidance, explicit confidence/error reporting.
4. **Reverse stabilization + Transform:** matrix inverse, Transform component discovery/add, motion-blur guidance.
5. **Perspective:** Perspective flag detection, Corner Pin precondition, ordered-corner/homography output.
6. **Compatibility/QA:** 26.0/26.2/26.3 fixtures, different resolutions/frame rates/speeds, source move/retime rejection, existing keyframes, short clips, occlusion and bad tracking, clean install.
7. **Distribution only after proof:** then read the mandatory offline-installer harness and add the UXP payload to the public offline installer. No installer work is authorized or necessary during this analysis.

## Contradictions resolved

- **“Uses the new 26 mask tracker” vs “Object Mask unsupported”:** resolved by separating Premiere 26's redesigned regular shape-mask tracker from AI Object Mask. [Source 1][Source 7][Source 8]
- **Product exists vs no public mask-path API:** unresolved at API level but plausibly explained by reading the saved project file. This remains an inference until project diff proof. [Source 4][Source 5][Source 6][Verification 2]
- **Broad CEP host support vs 26-only feature:** preserve the broad shell and gate only the feature/UXP companion. [Source 16]
- **Marketing speed claims:** no independent benchmark; excluded from verified findings. [Source 1][claim-ledger.md]

## Gaps

- Exact regular-mask XML node names and encoding.
- LucaMotive's actual parser, fitting estimator, weights, smoothing and confidence thresholds.
- Adobe Exchange version/publish/rating metadata; route did not hydrate in repeated public-browser attempts.
- Independent hands-on reviews and performance/quality measurements.
- Real-host 26.3.2 UXP parser/keyframe transaction observation. This is the next implementation spike, not an external research lead.

## Sources ranked

1. LucaMotive product page — https://lucamotive.com/en/products/mask-to-motion/
2. LucaMotive manual — https://lucamotive.com/en/products/mask-to-motion/manual/
3. Supplied launch/tutorial video — https://www.youtube.com/watch?v=alCZZVrxZxo
4. Adobe UXP Project API — https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/project
5. Adobe UXP filesystem/manifest permissions — https://developer.adobe.com/premiere-pro/uxp/plugins/concepts/manifest/ and https://developer.adobe.com/premiere-pro/uxp/resources/recipes/filesystem-operations/
6. Adobe ObjectMaskUtils — https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/objectmaskutils
7. Adobe Track masks — https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/track-masks.html
8. Adobe Object masking/storage — https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/object-masking.html
9. Adobe ComponentParam reference pinned SHA — https://github.com/AdobeDocs/uxp-premiere-pro/blob/80ebed56ee15661a5ca6be917a10ae28d853ee2a/src/pages/ppro-reference/classes/componentparam.md#L23-L216
10. Adobe UXP samples pinned SHA — https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/08366381094c599cb5a2065574567d105a7dd322/sample-panels/premiere-api/src/keyframe.ts#L72-L243
11. Adobe UXP changelog/lockedAccess — https://github.com/AdobeDocs/uxp-premiere-pro/blob/80ebed56ee15661a5ca6be917a10ae28d853ee2a/src/pages/changelog/index.md#L47-L65
12. Adobe public clip-mask sample — https://learndownload.adobe.com/pub/learn/premiere/create-clip-masks.zip
13. `re-prproj` container parser pinned SHA — https://github.com/geekshootjack/re-prproj/blob/14a27717f3377ee90f9c8ba95f017fece8022504/README.md#L7-L11
14. Transformation evidence: Goodall Procrustes paper — https://academic.oup.com/jrsssb/article/53/2/285/7028139 and OpenCV calibration transforms — https://docs.opencv.org/3.4.11/d9/d0c/group__calib3d.html
15. Prior-art compatibility evidence — https://aescripts.com/auto-motion-tracker-for-objects/ and https://community.adobe.com/questions-729/new-masking-object-mask-data-in-the-external-file-1419998
16. Current repository source — `CSXS/manifest.xml`, `client/index.html`, `client/index.js`, `host/index.jsx`, `bridge/server.js`, `tests/fixtures/premiere-uxp-speed-probe/`
17. Local installed-host/file metadata captured in `wave-2-code-local-capabilities.md`
18. Adobe UXP introduction/runtime caveat — https://developer.adobe.com/premiere-pro/uxp/introduction/

## Verified claims

- Code/empirical: video panel structure and states — CONFIRMED/PARTIAL (`verify-video-watch.md`).
- Code/empirical: `.prproj` gzip/XML format — CONFIRMED; public tutorial project as tracked-mask fixture — REFUTED (`verify-prproj-public-sample.md`).
- Non-code: see `claim-ledger.md` and `verified-claims.md`; unbenchmarked marketing and undisclosed parser behavior remain unresolved.

## Expansion trace

- Wave 1: 15 lanes covered vendor docs, video/browser, Adobe 26, APIs, prior art, codebase UI/host/data/QA and two repository deep dives.
- Wave 2: 6 lanes expanded saved-project serialization, UXP filesystem permissions, conversion math, CEP/UXP architecture, Marketplace metadata and local installed capabilities.
- Wave 3: 3 lanes sought a real tracked-mask project, closed UXP parsing primitives, and retried rendered Marketplace metadata.
- Convergence: zero unchecked external research leads remain. The remaining unknowns require creating a controlled Premiere fixture and running an implementation probe.

