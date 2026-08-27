# Test-scope inspection

- `tests/zoom-in.test.js` passed all 12 Zoom/In tests, but host-facing tests use `vm.runInNewContext` with fake `app`, `qe`, sequence, clip, and parameter objects. Several tests are source regex contracts rather than execution against Adobe.
- `native/zoom-effect/tests/zoom_math_test.cpp` passed after MSVC compilation, but it includes only `../zoom_math.hpp`; it does not compile `TFZoomEffect.cpp`, load the `.prm`, or call any Premiere SDK surface.
- `tests/dev-preview.test.js` passed its two checks. `start-dev-preview.ps1 -ValidateOnly -NoBrowser` explicitly prints `Premiere status: NOT VERIFIED`.
- The Playwright `tests/zoom_in_ui_harness.py` run produced a non-empty failure artifact with `Page.wait_for_function: Timeout 30000ms exceeded`; therefore it is not evidence of successful browser behavior.
- A full native plugin rebuild was attempted and failed at the missing Premiere SDK header prerequisite. No real Premiere Pro session was run in this pass.
