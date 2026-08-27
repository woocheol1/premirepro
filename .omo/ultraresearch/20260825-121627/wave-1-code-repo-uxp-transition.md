# Wave 1: repo UXP transition

- Production remains CEP/ExtendScript; UXP fixture is read-only and pinned to 25.6.3.
- It enumerates components/params/keyframe support and clip speed but does not mutate interpolation, inspect mask-specific structures, or benchmark performance.
- Version/build telemetry exists in `host/index.jsx:1539-1560`, but no capability registry or UXP/CEP route selector exists.
- EXPAND: explicit mask classification, rollback-safe write probe, 25.6/26.x artifact matrix, Hybrid manifest v6 smoke.

