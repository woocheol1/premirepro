# QA Rubric

Every required row is pass/fail. One failure blocks release.

| Gate | Pass evidence |
|---|---|
| Public artifact | `dist/release` contains one correctly versioned EXE; SHA-256 and bytes recorded |
| Archive integrity | Bootstrap reads Zip64 payload; all manifest sizes and SHA-256 values match |
| Offline behavior | Networking disabled; no URL/package/model request; missing item produces a local failure |
| Progress | Extraction filename/group and setup component step visibly change throughout installation |
| Shared runtime | Every worker resolves `runtime/shared-python/python.exe`; no component venv is installed |
| Package completeness | Runtime roots and required transitive native libraries are present; GPU ORT owns `onnxruntime` |
| Local agent CLI | Bundled CLI version and execution-help probes exit 0; login state was not bundled |
| FFmpeg | Bundled `ffmpeg -version` and `ffprobe -version` exit 0 |
| Cutout | Real input image produces a valid nonempty RGBA PNG through the approved decontamination path |
| WhisperX | Real Korean audio produces at least one segment and alignment output with offline flags |
| Supertonic | Real text produces a valid WAV; all four sessions report CUDAExecutionProvider |
| Cloud worker | Worker status starts from the shared runtime; HTTP/2, Brotli and Zstandard imports are available |
| Panel/native | CEP panel is installed and native zoom plug-in is present in Adobe MediaCore target |
| Reinstall | Healthy components are skipped and user settings remain unchanged |
| Uninstall | Installed binaries are removed; projects/settings/generated media remain |
| Size accounting | Manifest installed bytes, measured installed bytes and final EXE bytes are recorded and explained |

## Required QA Output

- Verdict: PASS or FAIL
- Setup EXE path, bytes and SHA-256
- Runtime manifest pack ID and installed bytes
- Commands and exit codes
- Manual scenarios and observable outputs
- Exact failures and owning workflow phase
- Remaining hardware or license limitations
