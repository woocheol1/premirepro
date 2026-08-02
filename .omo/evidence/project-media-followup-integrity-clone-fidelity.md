# Project Media Follow-up — Clone / Design-System Fidelity Review

## Recommendation

- recommendation: **REQUEST_CHANGES**
- confidence: **HIGH**
- blocker type: **evidence completeness only**
- product-code blocker: **none found**

## CRITICAL

None.

## HIGH

- **Selection-failure visibility is not exercised or captured.** The explicit requirement asks for both selection success and selection error visibility. `happy/actions.json` and `happy/project-panel-selection-1280.png` prove a successful `selectProjectMediaItem` call, but the edge scenario only injects a `listProjectMedia` load failure (`tests/project_media_explorer_ui_harness.py:200`). `edge/error.png` is therefore not evidence of the row-selection failure path, and `edge/host-state.json` records `selectProjectMediaCalls: 0`. Add a browser scenario where `selectProjectMediaItem` returns `{ok:false,error:...}`, assert `#projectMediaStatus.error-text`, and capture the rendered state.

## MEDIUM

None.

## LOW

- `tests/panel-regressions.test.js:5250-5317` mirrors substantial implementation detail with static regex assertions. Live browser evidence and behavioral model/host tests mitigate the risk, so this is non-blocking.

## Verified implementation integrity

- Live DOM/component tree: production rows are created as full-row native buttons with `textContent` in `client/index.js:19315-19339`; no raster, screenshot, `background-image`, or fixture-row substitute renders the UI.
- Token/design-system use: Project Media colors and states use the shared `--surface-*`, `--line*`, `--text`, `--muted`, `--accent`, `--cyan`, `--green`, and `--danger` tokens in `client/styles.css:12223-12952`; spacing/type follow the dense scales documented in `DESIGN.md`.
- Filename-free file column: `client/project-media-model.js:33-38` removes the final path component; `client/index.js:19329-19336` renders that directory; `client/styles.css:12595-12602` clamps it to two lines.
- Project location: labels use `프로젝트 위치` in `client/index.html:1370` and `client/index.html:1404`; `client/project-media-model.js:24-31` formats values with a leading backslash and backslash separators.
- Extension parity: Library and host contain the same 35 video extensions in `client/index.js:149` and `host/index.jsx:3694-3701`.
- Exact ProjectItem selection: full-row click delegates the row's `projectItemId` in `client/index.js:19343-19369`; `host/index.jsx:4282-4325` resolves the exact `nodeId` and calls `app.setProjectViewSelection([entry.item], viewId)` for the active-project view.
- Accessibility and responsive behavior: native button semantics, `aria-current`, live status, busy state, and visible focus are implemented in `client/index.html:1401-1406`, `client/index.js:19178-19240`, and `client/styles.css:12407-12428,12545-12568`. Fresh 1280/800/768/761/375 captures show contained layout, legible CJK, and visible row/chip focus.
- Navigation icon: live folder/video SVG in `client/index.html:85-90`, token-colored in `client/styles.css:526-540`.

## Evidence inspected

- `F:\CursorDevelopment\app\premirepro\.omo\evidence\project-media-followup-20260801\evidence-manifest.md`
- Every PNG and JSON under `F:\CursorDevelopment\app\premirepro\.omo\evidence\project-media-followup-20260801\happy`
- Every PNG and JSON under `F:\CursorDevelopment\app\premirepro\.omo\evidence\project-media-followup-20260801\edge`
- Every PNG and JSON under `F:\CursorDevelopment\app\premirepro\.omo\evidence\project-media-followup-20260801\regression`
- Current source and tests listed in the review task
- Fresh local verification: `node --test tests/project-media-model.test.js tests/project-media-host.test.js tests/panel-regressions.test.js` — 230 passed, 0 failed

All inspected captures were regenerated after the current rendered sources, have valid PNG signatures/dimensions, and their JSON artifacts parse successfully.

## Blockers

1. Provide fresh rendered evidence for a failed `selectProjectMediaItem` call, including the visible error status and an action/host-state receipt proving the selection call failed.
