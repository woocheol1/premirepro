# Runtime size breakdown

User raised the installer size concern during build. Values below come from the verified runtime manifest, decimal GB, before installer compression.

| Component | GB |
| --- | ---: |
| PyTorch including CUDA DLLs | 3.753 |
| Whisper ASR large-v3-turbo | 1.622 |
| Korean wav2vec2 alignment | 1.267 |
| Supertonic models | 0.398 |
| ONNX Runtime | 0.380 |
| SAM background-removal model | 0.376 |
| Codex executable | 0.297 |
| BiRefNet model | 0.224 |
| U2Net model | 0.176 |
| FFmpeg and ffprobe | 0.198 |

Runtime manifest total: 9,607,729,534 bytes. Final ZIP: 5,597,488,577 bytes. Previous ZIP was 5,597,737,417 bytes, so this candidate is 248,840 bytes smaller. Latest UI edits did not cause the large baseline footprint.

The two WhisperX entries are different required models (ASR and Korean alignment), not duplicate caches. Splitting base installer and optional engines would substantially reduce initial distribution size, but changes the current complete-offline policy. No model, GPU capability or runtime feature was removed in this run. No approval for a different release architecture was received before this candidate was built.
