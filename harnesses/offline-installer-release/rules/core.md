# Core Rules

- Publish only the default artifact: `dist/release/TF-agent-<version>-offline-setup.zip` containing one setup EXE and all adjacent BIN slices. A direct or connected single-EXE artifact requires a new explicit user request.
- Treat `dist/internal` runtime packs, extracted payloads, standalone BIN slices and smoke folders as internal QA artifacts. Never publish BIN slices outside their approved installer ZIP.
- Reject and remove any public setup EXE above the Windows 4 GiB executable boundary; Zip64 archive support does not make an oversized PE executable launchable.
- Never reduce GPU support, model choices or feature coverage merely to meet the size boundary without explicit user approval.
- Build one portable shared Python runtime; keep WhisperX, Supertonic, Cutout and Cloud workers as separate processes.
- Use the GPU ONNX Runtime module for the shared runtime; Cutout may select its CPU execution provider.
- Preserve the approved Cutout decontamination path and its Pymatting, Numba, llvmlite, SciPy and scikit-image dependencies.
- Include Korean WhisperX ASR and alignment models once each, Supertonic 3 models, RemBG models, FFmpeg, ffprobe and the standalone local agent CLI.
- Never perform an install-time download in the self-contained release. A missing bundled item must fail with its exact step and error.
- Build the public candidate with `build-offline-split-installer.ps1`; do not substitute the connected or monolithic builder.
- Require users to extract the whole ZIP and keep the setup EXE and every numbered BIN slice together.
- Show extraction and setup progress. A full progress bar without a changing step label is a failure.
- Hash every runtime-pack file and record compressed, extracted and installed byte totals.
- Never include login state, API keys, user tokens, paid license files, projects, generated media, caches unrelated to required models, or machine-specific absolute source paths.
- Reinstall must preserve settings and user data. Uninstall must not delete projects, generated media or authentication state.
- After candidate verification, remove duplicate extracted QA copies, standalone split-installer output, obsolete size-audit slices, and empty staging folders while retaining the verified runtime pack, wheelhouse, native output, run evidence, and public ZIP.
- Do not claim release readiness without a disconnected clean-install run and real feature outputs.
