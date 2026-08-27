# Verification: Zoom keyframe contract

- Command: `node --test tests/zoom-in.test.js tests/zoom-templates.test.js`
- Environment: Windows, Node test runner available in repository environment.
- Result: exit 0; 15 tests passed, 0 failed, duration 101.9719 ms.
- Confirmed: current JS/ExtendScript fixture contracts write keyframes, call interpolation modes, route native-vs-editable engines, preserve template settings, and distinguish code paths.
- Not confirmed: actual Premiere 25/26 runtime interpolation shape, velocity handles, persistence after save/reopen, or Effect Controls UI appearance. Mocks cannot prove host behavior.
- Verdict: PARTIAL.

## Native math follow-up

- MSVC-compiled `native/zoom-effect/tests/zoom_math_test.cpp` returned `zoom_math_test: PASS`.
- Full `.prm` rebuild was blocked by missing Premiere SDK `Examples\Headers` and PiPL converter.
- Headless Zoom/In browser harness timed out after 30 seconds; no UI pass is claimed.
- Evidence: `.omo/evidence/keyframe-native-curve-20260825/manual-qa-native-math.log`, `manual-qa-native-build-blocker.log`, `ui/zoom-in-browser-events.json`.

