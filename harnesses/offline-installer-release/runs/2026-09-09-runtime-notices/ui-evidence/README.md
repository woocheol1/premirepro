# Runtime notice browser QA

Result: PASS for the scoped frontend checks. `report.json` records source SHA-256 hashes, 0 page errors, 0 idle status mutations, localized text and element dimensions. Chrome was run headlessly through installed Python Playwright. `qa.py` and `synthetic-node-mock.js` reproduce this evidence without downloading dependencies or contacting services.

- Actual TTS flow: clicked TTS, Generate tab, entered Korean speech, clicked Generate. Existing preview Node/CEP fixture simulated no NVIDIA GPU. Real generation failure handler displayed an assertive alert, retained original diagnostic, and re-enabled Generate.
- Persistent TTS notice switched Korean/English/Japanese at 375/768/1280 widths. All 9 states retained original diagnostic and had no notice horizontal overflow. No idle MutationObserver recursion observed during the 700ms observation window.
- Subtitle DLL notice: direct real i18n renderer invocation, with synthetic `cudnn64_9.dll` failure. Preview sequence gate CSS removed only for layout capture after fixture refresh settled. All 9 locale/width combinations retained original details and had no notice overflow. This is NOT a subtitle generation test.
- Cutout CPU fallback: direct real i18n renderer invocation on the Cutout tab, in Korean/English/Japanese at 1280px. Text correctly says processing completed on CPU and PNG remains usable. This is NOT image inference evidence.
- Six error categories classified/rendered in all three languages: missing GPU, GPU memory, DLL, missing package, missing model, unavailable GPU runtime.

Pixel inspection: opened Korean TTS 375px, Japanese subtitle 375px, and Korean Cutout 1280px screenshots. Notice glyphs and original diagnostics render visibly; no tofu or horizontal clipping. Existing surrounding narrow subtitle form geometry and Japanese sidebar wrapping are outside this notice change. Japanese long phrases wrap at the narrow content width.

Fixture adjustments: zlib empty stub and path.win32 self-reference provide modules absent from the old preview fixture; NVIDIA existence/where lookups deliberately fail. The preview-only fixed badge was moved to the top so it does not obscure original error text. Production files were not changed by this QA task. Earlier attempts encountered those fixture gaps and sequence-refresh timing, resolved in the final run.

Limitations: simulated backend, browser preview, no Premiere-host execution, no clean-PC install, no physical GPU absence, and no actual CUDA/WhisperX/Supertonic inference in this evidence. Public installer verification must rely on separate runtime/install artifacts.
