# Mask To Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** Implemented and manually verified in Premiere Pro 26.3.2x2 on 2026-08-27. The checklist below preserves the original execution history; the shipped scope expanded through the parity features described here.

**Goal:** Convert Premiere Pro 26 regular-mask tracking into selectable `Motion` or `Transform` Position·Scale·Rotation tracks, reverse stabilization, current-time anchoring, and perspective `Corner Pin` output.

**Architecture:** Reuse the Node-enabled CEP panel to read the saved `.prproj` with built-in `fs` and `zlib`, split XML/path parsing and conversion math into dependency-free UMD modules, and use one ExtendScript boundary for Motion, Transform, and Corner Pin writes. Gate the UI on real Premiere 26 fixtures; do not add UXP, helper processes, runtime assets, or installer changes.

**Tech Stack:** Vanilla CEP HTML/CSS/JavaScript, Node built-ins (`fs`, `zlib`, `crypto`, `node:test`), ExtendScript, Premiere Pro 26.3.2, installed Chrome UI harness.

---

## Task 1: Prove the `.prproj` container boundary with tests

**Files:**
- Add: `client/mask-to-motion-project.js`
- Add: `tests/mask-to-motion-project.test.js`

- [ ] Add a failing Given/When/Then test for `decodeProject(buffer, gunzipSync)` that accepts gzip XML beginning with a Premiere project root and returns XML plus SHA-256-independent metadata supplied by the caller.
- [ ] Add failing tests for a non-gzip buffer, corrupt gzip, and decompressed non-XML input with exact error codes `PROJECT_NOT_GZIP`, `PROJECT_GZIP_INVALID`, and `PROJECT_XML_INVALID`.
- [ ] Run `node --test tests/mask-to-motion-project.test.js` and confirm failure because the module does not exist.
- [ ] Add the minimum UMD module using an injected `gunzipSync` function so the pure model is testable without binding CEP globals.
- [ ] Re-run the targeted test and confirm the container boundary passes.

The public boundary for this task is:

```js
decodeProject(buffer, gunzipSync) -> {
  xml: string,
  compressedBytes: number,
  uncompressedBytes: number,
  rootName: string
}
```

## Task 2: Build a deterministic project-difference probe

**Files:**
- Modify: `client/mask-to-motion-project.js`
- Add: `tools/probe-mask-to-motion-project.js`
- Modify: `tests/mask-to-motion-project.test.js`

- [ ] Add failing tests that `indexXml(xml)` records element paths, attributes, text fingerprints, occurrence counts, and numeric token shapes without depending on attribute order.
- [ ] Add failing tests that `diffIndexes(before, after)` returns stable `added`, `removed`, and `changed` records sorted by structural path and never writes either project.
- [ ] Run the targeted test and confirm the missing index/diff assertions fail.
- [ ] Implement only the XML token/index logic required by the tests, preserving raw candidate snippets for later schema inspection.
- [ ] Add a CLI accepting two or three `.prproj` paths and `--output <json>`; it must read with `fs`, decompress with `zlib.gunzipSync`, hash each compressed file with `crypto`, and write a redacted structural report rather than a modified project.
- [ ] Run `node --check tools/probe-mask-to-motion-project.js` and the targeted test.
- [ ] Run the CLI against the already-verified public Adobe sample to confirm gzip/XML diagnostics work before controlling Premiere.

## Task 3: Capture real Premiere Pro 26 mask fixtures

**Files:**
- Evidence: `.omo/evidence/mask-to-motion-20260827/baseline.prproj`
- Evidence: `.omo/evidence/mask-to-motion-20260827/single-mask.prproj`
- Evidence: `.omo/evidence/mask-to-motion-20260827/tracked-mask.prproj`
- Evidence: `.omo/evidence/mask-to-motion-20260827/project-diff.json`
- Evidence: `.omo/evidence/mask-to-motion-20260827/README.md`

- [ ] Create a short deterministic moving-shape media fixture inside the evidence directory with the existing installed FFmpeg; record the exact command and SHA-256.
- [ ] Launch Premiere Pro 26.3.2 and create a separate diagnostic project in the evidence directory; do not open or alter the user's working project.
- [ ] Import the media, create one sequence, apply an effect with a regular Ellipse mask, and save the three named snapshots at the no-mask, one-frame-mask, and completed forward-track states.
- [ ] Record the installed Premiere version/build, sequence size, frame rate, clip start, mask name, tracking direction, and save times in `README.md`.
- [ ] Run the probe CLI over the three snapshots and inspect the report until the mask identity, geometry record, time samples, and clip/effect linkage are isolated.
- [ ] Capture Premiere screenshots of the Effect Controls mask and its tracked state, plus hashes and file sizes of all three projects.

Gate 0 passes only if the same structural mapping deterministically yields a non-empty ordered sample set from `tracked-mask.prproj` and a single sample from `single-mask.prproj`. If this condition fails, stop product edits, keep the diagnostic artifacts, and report the exact schema/runtime blocker.

## Task 4: Turn the observed schema into a tested mask-track parser

**Files:**
- Modify: `client/mask-to-motion-project.js`
- Modify: `tests/mask-to-motion-project.test.js`
- Add: `tests/fixtures/mask-to-motion/README.md`
- Add: minimal redacted XML fragments under `tests/fixtures/mask-to-motion/`

- [ ] Redact the smallest XML fragments that preserve clip/effect/mask/sample relationships; do not commit full user or diagnostic project files as test fixtures.
- [ ] Add a failing fixture test for `extractRegularMaskTracks(xml, selector)` that returns the observed mask ID/name/type and ordered `{ticks, points}` samples.
- [ ] Add failing tests for no regular mask, Object Mask only, multiple ambiguous candidates, missing clip linkage, and a previously unseen serialization version.
- [ ] Run the targeted test and confirm the extraction assertions fail.
- [ ] Implement the exact observed schema mapping without speculative alternate-schema fallbacks.
- [ ] Re-run the parser against all three real evidence projects twice and compare canonical JSON output byte-for-byte.

The extraction boundary is:

```js
extractRegularMaskTracks(xml, selector) -> {
  premiereVersion: string,
  source: { sequenceId, trackIndex, clipId, nodeId, startTicks, endTicks },
  effect: { componentId, displayName },
  masks: [{ id, name, kind, trackingMode, samples: [{ ticks, points }] }]
}
```

## Task 5: Implement Position conversion as pure policy

**Files:**
- Add: `client/mask-to-motion-model.js`
- Add: `tests/mask-to-motion-model.test.js`

- [ ] Add failing tests for polygon centroid, current-time versus first-sample reference selection, translation relative to the existing Position value, source-to-sequence tick offset, and stable chronological ordering.
- [ ] Add failing tests for normalized and pixel Position bases observed from Premiere, duplicate frame collision, reverse stabilization math, and invalid/degenerate masks.
- [ ] Run `node --test tests/mask-to-motion-model.test.js` and confirm failure because the model is absent.
- [ ] Implement the minimum pure UMD functions `polygonCentroid`, `selectReferenceSample`, and `buildPositionKeyframes` using only coordinate/timing rules proven in Task 3.
- [ ] Re-run both mask-to-motion test files and confirm all math/contract tests pass.

## Task 6: Add the host selection and Position writer boundary

**Files:**
- Modify: `host/index.jsx`
- Add: `tests/mask-to-motion-host.test.js`

- [ ] Add failing source-contract and VM-fake tests for `getMaskToMotionTarget` returning project path, Premiere version, active sequence identity, selected/playhead clip identity, format, timeline range, and current Position.
- [ ] Add failing tests for `applyMaskToMotionPosition` replacing keys only inside the requested range, preserving outside keys, writing all ordered samples, and returning written/removed/preserved counts.
- [ ] Run `node --test tests/mask-to-motion-host.test.js` and confirm the new host functions are absent.
- [ ] Implement the two host functions by reusing the existing active-target, `makeTime`, property lookup, range removal, and `setValueAtKey` conventions; keep `.prproj` read-only.
- [ ] Register the two actions in the existing JSON host dispatch.
- [ ] Re-run the host test and `node --check`-equivalent ExtendScript source contract tests used by the repository.

## Task 7: Add the first-class panel workflow

**Files:**
- Modify: `client/index.html`
- Modify: `client/index.js`
- Modify: `client/styles.css`
- Modify: `tests/ui_regression_harness.py`
- Add: `tests/mask-to-motion-ui.test.js`

- [ ] Add failing contract tests for the sidebar entry, saved-project guide, `마스크 불러오기`, mask selector, sample count, `위치` selection, reference-time option, and disabled/enabled `모션으로 변환` states.
- [ ] Add failing browser scenarios for no project, unsaved project, no regular mask, imported mask, loading, successful application, and schema error with exact actionable messages.
- [ ] Run the targeted Node and Chrome harness scenarios and confirm the surface is absent.
- [ ] Load the two UMD models before `index.js`, add the `마스크 모션` tool to the existing detail router, and keep state local to the feature.
- [ ] On import, call `getMaskToMotionTarget`, verify Premiere 26+, wait for a stable saved file stat, decode/extract the chosen mask, and invalidate imported data if the file stat or target identity changes.
- [ ] On convert, build Position keyframes and call `applyMaskToMotionPosition` once; display the host's written/removed/preserved counts.
- [ ] Use existing design tokens and responsive layout; do not expose Scale, Rotation, stabilization, Transform-effect, or Corner Pin controls until implemented.
- [ ] Re-run the targeted Node and Chrome harness at the panel's narrow and wide widths; confirm keyboard operation, accessible labels, no overflow, and accurate disabled/busy/error/success states.

## Task 8: Verify in the real host and review the complete diff

**Files:**
- Modify only if verification exposes a defect in Tasks 1-7.
- Evidence: `.omo/evidence/mask-to-motion-20260827/position-applied.prproj`
- Evidence: `.omo/evidence/mask-to-motion-20260827/qa-result.json`

- [ ] Reload the development CEP extension in Premiere 26.3.2, open a copy of the diagnostic tracked project, and run `마스크 불러오기` then `모션으로 변환`.
- [ ] Inspect Effect Controls and the Program Monitor to confirm Position keys exist at the expected sample times and the visual target follows the tracked mask center.
- [ ] Save the applied diagnostic project under the new evidence name and record expected versus actual key count, first/middle/last Position values, and preserved outside-range keys.
- [ ] Run `node --test tests/mask-to-motion-project.test.js tests/mask-to-motion-model.test.js tests/mask-to-motion-host.test.js tests/mask-to-motion-ui.test.js` and the targeted Chrome harness.
- [ ] Run JavaScript syntax checks for every changed JS file and the repository diagnostics covering `host/index.jsx`.
- [ ] Inspect `git diff --check`, the changed-file diff, and `git status --short`; preserve all pre-existing user changes and identify them separately from this feature.
- [ ] Do not build or modify public installer artifacts. Packaging and offline-installer QA are a separate release task governed by `harnesses/offline-installer-release`.

## Task 9: Collapse the panel into the Utility-native two-step layout

**Files:**
- Modify: `DESIGN.md`
- Modify: `docs/superpowers/specs/2026-08-27-mask-to-motion-design.md`
- Modify: `client/index.html`
- Modify: `client/styles.css`
- Modify: `tests/mask-to-motion-ui.test.js`
- Modify: `tests/mask_to_motion_ui_harness.py`

- [x] Replace the heading badge, guide card, nested source card, two option cards, four-cell summary card, permanent Object Mask note, and separate footer with one heading, two numbered workflow rows, one inline data summary, and one status strip.
- [x] Preserve the IDs used by `renderMaskToMotionPanel`, including `maskToMotionReadyBadge` as a visually hidden live-state compatibility node, so no parser, conversion, or host behavior changes.
- [x] Keep an always-visible `Premiere Pro 26 이상` requirement chip in the heading, independent from busy, ready, success, and error states.
- [x] Keep `loadMaskToMotionButton` in the source row and `applyMaskToMotionButton` in the conversion row; place `maskToMotionManualButton` as a quiet heading action.
- [x] Render Position, Scale, and Rotation in one three-segment grid and render current-time fixation, reverse stabilization, Transform, and conditional Corner Pin as flat compact option rows.
- [x] Combine `maskToMotionSampleCount`, `maskToMotionRange`, `maskToMotionTrackingMode`, and `maskToMotionOutputSummary` into one responsive metadata strip without removing their accessible labels or IDs.
- [x] Update the UI contract test to assert the two numbered stage labels, inline summary, single visible status surface, and the absence of the retired guide and visible readiness badge.
- [x] Run `node --test tests/mask-to-motion-ui.test.js tests/mask-to-motion-project.test.js tests/mask-to-motion-model.test.js tests/mask-to-motion-host.test.js` and expect all tests to pass.
- [x] Run `python tests/mask_to_motion_ui_harness.py --evidence-dir .omo/evidence/mask-to-motion-20260827/ui-production` with real Chrome and inspect idle, busy, ready, reverse, Transform, Perspective, error, and success screenshots at 360px, 420px, the real dock-equivalent 700px, and 900px widths.
- [x] Copy only changed CEP client assets into the installed development extension, reload the TF Agent panel, and use the diagnostic Premiere project to confirm both steps remain reachable and the converted target still receives motion keyframes.
