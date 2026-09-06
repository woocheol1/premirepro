# Mask To Motion manual QA

Date: 2026-08-27  
Host: Adobe Premiere Pro 26.3.2  
Project: `mask-to-motion-gate.prproj`  
Sequence: `moving-square`

## Observed workflow

1. Reloaded the installed `com.dnal.premiereagent` CEP panel and opened `마스크 모션`.
2. Selected the tracked V1 source clip and clicked `① 마스크 불러오기`.
3. Observed `Rectangle Mask 02`, 120 keyframes, range `0초 - 3.97초`, mode `사각형 / Similarity`, and output `Motion: Position`.
4. Added a separate `moving-square.mp4` clip instance to V2 and selected it.
5. Applied the default Motion Position output and observed status `moving-square.mp4에 마스크 모션 120개를 적용했습니다.`
6. Enabled Position, Scale, Rotation, and `Transform 효과에 적용`.
7. Observed the output summary `Transform: Position, Scale, Rotation`, applied again, and observed the same 120-key completion status.
8. Program Monitor output changed to the selected V2 target during the workflow, and the timeline showed the separate V1 source and V2 target clips.

## Automated evidence

- `ui-production/`: 12 production-state screenshots driven through real UI events and the production state machine, including the 700px dock-equivalent width.
- `ui-production/console-errors.json`: no console errors.
- `ui-production/http-errors.json`: no HTTP errors.
- Targeted Node suite: 41 passed, 0 failed.

## Final panel design QA

1. Copied the final `index.html`, `styles.css`, and `index.js` into the installed development CEP extension and verified matching SHA-256 hashes.
2. Closed and reopened TF Agent, then opened `마스크 모션` in the real Premiere docked panel.
3. Confirmed the always-visible `Premiere Pro 26 이상` chip at the top of the tab.
4. Confirmed the 01 source-mask and 02 motion-application sections, their controls, and both primary buttons remain fully visible at the real dock width.
5. Confirmed the responsive 760px breakpoint removes the previous horizontal overflow; no bottom horizontal scrollbar remains.
6. The redesign did not change parser, conversion-model, or host-writing behavior; the real-host conversion observations above remain applicable.

## Host-only defects found and fixed during QA

- CEP Node integration caused browser UMD modules to execute relative CommonJS `require`; loaded browser globals now take precedence.
- CEP project-item node IDs and `.prproj` MasterClip IDs are different namespaces; the false cross-namespace equality check was removed. Exact sequence, track, and clip indexes remain the source selector.
