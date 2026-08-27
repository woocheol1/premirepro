# Wave 1: Repository host bridge

## Findings

- Production path: CEP `CSInterface.evalScript` → `PremiereAgent` in `host/index.jsx` → ExtendScript DOM plus selected QE calls.
- Generic bridge schema intentionally excludes masks, tracking, effects, and keyframes: `bridge/server.js:22-41,773-786`; `bridge/codex-premiere-actions.schema.json:39-83`.
- Motion/keyframe writing is real but zoom-specific: Transform component lookup and `addKey`/`setValueAtKey` at `host/index.jsx:7631-8245`.
- Existing cutout mask is a raster keep-mask pipeline, not Premiere mask geometry.
- Manifest accepts PPRO `[14.0,99.9]`; any 26-only behavior needs capability/version gating.

## EXPAND

- LEAD: Probe runtime QE component/property objects to determine which Transform/effect properties expose `addKey` and `setValueAtKey` — WHY: concrete automation boundary — ANGLE: selected-clip diagnostic.
- LEAD: Investigate held UXP docs/probe fixture for newer mask/tracking APIs — WHY: production is CEP but UXP may differ — ANGLE: inspect docs and fixtures.
- LEAD: Generate capability matrix for all `PremiereAgent` exports/callers — WHY: new automation must preserve sequence identity and invalidation safeguards — ANGLE: compare host exports/client calls.
- LEAD: Determine whether effect preset application can generalize to property writes — WHY: current QE application lacks generic parameter mutation — ANGLE: inspect runtime diagnostics.

