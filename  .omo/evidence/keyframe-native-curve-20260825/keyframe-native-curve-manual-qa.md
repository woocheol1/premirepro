# Keyframe/native curve manual QA

## Outcome

**PARTIAL.** The current-tree Zoom/In contract suite (15/15) and standalone native curve math test both pass. The browser harness timed out, the full plugin rebuild is blocked by missing Premiere SDK headers, and no test reaches a real Premiere Pro session. Consequently, these results confirm repository logic/math contracts only, not native effect registration or real Premiere keyframe/curve behavior.

## `manualQa`

### surfaceEvidence

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| ZI-NODE-001 | Zoom/In geometry, host contracts, native-engine selection | Node test runner | `node --test tests/zoom-in.test.js tests/zoom-templates.test.js` | PASS (15/15, 0 failed/skipped) | `A-ZI-NODE` |
| CURVE-MATH-001 | Native curve/timeline/crop math | MSVC x64 standalone executable | `cmd.exe /d /c 'call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" && cl.exe /nologo /std:c++20 /EHsc /W4 /WX native\zoom-effect\tests\zoom_math_test.cpp /Fe:tmp\manual-qa-native\zoom_math_test.exe /Fo:tmp\manual-qa-native\zoom_math_test.obj && tmp\manual-qa-native\zoom_math_test.exe'` | PASS (`zoom_math_test: PASS`) | `A-CURVE-MATH` |
| PREVIEW-VALIDATE-001 | Preview surface is structurally launchable | PowerShell preview validator | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\start-dev-preview.ps1 -ValidateOnly -NoBrowser` | PASS (preview validation only; Premiere explicitly NOT VERIFIED) | `A-PREVIEW-VALIDATE` |
| PREVIEW-UI-001 | Browser Zoom/In flow | Headless Chrome/Playwright local preview | `uv run tests/zoom_in_ui_harness.py --url http://127.0.0.1:41737/index.html --evidence-dir .omo\evidence\keyframe-native-curve-20260825\ui --headless` | FAIL (30s `wait_for_function` timeout; no state reached) | `A-PREVIEW-UI` |
| NATIVE-BUILD-001 | Full native effect build | PowerShell + Premiere SDK/MSVC build script | `powershell -NoProfile -ExecutionPolicy Bypass -File .\build-native-zoom-effect.ps1 -PremiereSdkPath 'C:\Program Files\Adobe\Adobe Premiere Pro 2026'` | FAIL/BLOCKED (missing `Examples\Headers` and PiPL SDK prerequisite) | `A-NATIVE-BUILD-BLOCKER` |
| PREMIERE-REAL-001 | Real Premiere Pro native effect registration/render/keyframes | Adobe Premiere Pro UI/host | No executable invocation possible; installed Premiere has no SDK test harness and no automated real-session driver in scope | FAIL/BLOCKED (missing runnable Premiere scenario/evidence) | `A-SCOPE` |

### adversarialCases

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| ADV-ZI-BOUNDARY | Zoom/In geometry | boundary crop/drag/pan | Selection and capped transform stay within normalized frame bounds | PASS via targeted assertions | `A-ZI-NODE` |
| ADV-ZI-KEYFRAME | Zoom/In host contract | localized Transform fallback + existing-keyframe policy | English QE no-op retries localized effect; replace-range preserves/removes expected keys in mocked host | PASS via targeted mock scenario | `A-ZI-NODE` |
| ADV-CURVE-BOUNDARY | Native curve math | curve endpoints, hold, zoom-out return, crop edge clamp | Progress clamps to expected 0/1 and crop remains inside frame | PASS via standalone math test | `A-CURVE-MATH` |
| ADV-CURVE-PLUGIN | Native curve engine | plugin compile/link/load | Full `.prm` builds against Premiere SDK and can be exercised | FAIL (blocker: SDK headers/PiPL converter absent) | `A-NATIVE-BUILD-BLOCKER` |
| ADV-PREVIEW-UI | Zoom/In user surface | browser action sequence | Preview loads, apply completes, template interactions remain usable with no console/page errors | FAIL (harness timeout; no PASS state) | `A-PREVIEW-UI` |
| ADV-PREMIERE-REAL | Real host behavior | real Premiere sequence/playhead/effect | Native effect registers in Premiere and produces actual keyframes/curve output | FAIL (blocked: no runnable real-Premiere automation/evidence) | `A-SCOPE` |

## `artifactRefs`

| id | kind | description | path |
|---|---|---|---|
| `A-ZI-NODE` | test-log | Zoom/In + template targeted Node suite, exact stdout and 15/15 pass | `.omo/evidence/keyframe-native-curve-20260825/manual-qa-zoom-in.log` |
| `A-CURVE-MATH` | test-log | Current-tree MSVC compile/run of native `zoom_math_test` | `.omo/evidence/keyframe-native-curve-20260825/manual-qa-native-math.log` |
| `A-NATIVE-BUILD-BLOCKER` | blocker-log | Full plugin build stopped at missing Premiere SDK headers | `.omo/evidence/keyframe-native-curve-20260825/manual-qa-native-build-blocker.log` |
| `A-PREVIEW-VALIDATE` | validation-log | Preview validator pass with explicit Premiere NOT VERIFIED output | `.omo/evidence/keyframe-native-curve-20260825/manual-qa-preview.log` |
| `A-PREVIEW-UI` | browser-log | Headless Zoom/In harness timeout and JSON failure artifact | `.omo/evidence/keyframe-native-curve-20260825/manual-qa-ui-harness.log` |
| `A-SCOPE` | inspection-note | Test-scope audit explaining mocks/static contracts and lack of real Premiere proof | `.omo/evidence/keyframe-native-curve-20260825/test-scope-inspection.md` |
