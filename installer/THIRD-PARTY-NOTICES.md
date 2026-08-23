# TF agent bundled runtime notices

The self-contained installer bundles redistributable runtime components needed by TF agent.

- CPython 3.11: Python Software Foundation License.
- PyTorch, TorchAudio, TorchVision and Python wheels: their package license metadata is preserved inside the installed distributions.
- ONNX Runtime GPU: MIT License.
- FFmpeg essentials build: license and build README are installed beside `ffmpeg.exe` and `ffprobe.exe`.
- OpenAI Codex CLI: Apache-2.0, distributed as the standalone Windows executable without login state or credentials.
- WhisperX, alignment, background-removal and Supertonic model assets: bundled only from the locally verified runtime sources used for this release.

No API keys, Codex login state, user tokens, paid TTS license files, or machine-specific source paths are included in the runtime pack.
