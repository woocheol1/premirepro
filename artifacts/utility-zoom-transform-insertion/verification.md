# Utility Zoom Transform insertion — 2026-09-10

Status: SOURCE FIX AND LOCAL DEPLOYMENT VERIFIED; LIVE PREMIERE QA PENDING. Goal is not complete.

## Evidence and scope
- User-reported failure: disabled optional Effects feature plus localized Transform QE calls returning false/true without a recognized new component.
- Installed Adobe Premiere Pro 2026 txt/KnownPluginCache.txt has AE.ADBE Geometry and AE.ADBE Geometry2 with the identical localized name key $$$/MediaCore/FiltersAndEffects/Category/Transform=Transform.
- Existing host/preset-built-in-effects.jsx already suppresses the legacy same-name alias and resolves using getVideoEffectByName(matchName, true). Zoom omitted that path.
- Modern AE.ADBE Geometry2 and unprefixed ADBE Geometry2 now resolve before localized name fallback. Disabled optional Effects catalog is skipped; it is not enabled globally.
- Exact function-only comparison against installed-before.jsx proves this turn only changed addZoomInTransformComponent in host/index.jsx. Existing Motion, selection, source geometry and unrelated work were preserved.
- This identifies and fixes the missing stable lookup at the regression level. Live Adobe causality is still unproven: no fresh QE operation was observed.

## Tests
- red.log: four newly added tests fail against pre-fix source (three locales and disabled catalog error).
- green.log: 136/136 pass: utility host/model/ES3, legacy zoom/templates, built-in effects, effect catalog and mask-to-motion host.
- Covers exact modern IDs, name-only host exceptions/fallback, effect reuse, read-back scale and position, preserving Motion, and true-without-insertion rejection.
- expanded-suite.log: 136 pass / 1 fail. tests/utility-host-reload.test.js expects hostJsonCall to contain loader logic; current client uses a license guard wrapper. preexisting-host-reload.log reproduces the same failure while supplying the pre-fix host. Client/test not changed here.
- Node host syntax parsing passed. LSP fresh diagnostics timed out for both changed files; no clean-LSP claim.

## Local deployment
- Source and installed host SHA256: f0a4fa8aa00035ab078af2cad94de2825ef051a3b936681c79d57ec8a3fb32d0.
- Original installed host SHA256: 4da29c7312434c4a9d83ee4b6d50b6bdb1ff820d377e2eac2e31b5e2b5dbf0b0; backup: installed-before.jsx.
- Copied only host/index.jsx after verifying original hash. No public candidate or runtime pack changed. This is local development repair, not an offline installer release pass.

## Live verification blocker and next step
- Premiere process 12180 was running; local CEP inspector 8099 refused connection.
- Native Computer Use initialization failed repeatedly because node_repl kernel cannot launch: windows sandbox failed: helper_unknown_error: setup refresh had errors. No usable native window control was obtained.
- Reopen TF agent panel to reload installed host, connect one ordinary video clip in Utility Zoom, apply 150% with changed position, verify one Transform and actual parameter values/render; apply again and verify no duplicate. Test same sequence/source dimensions and differing dimensions.
- Do not mark goal complete until that actual surface is observed. If failure persists, capture modern-ID lookup attempt results and actual clip component IDs; do not blindly widen component matching.
