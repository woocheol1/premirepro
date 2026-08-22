# Wave 2: Setup/runtime state machine

## Key findings

- Generic lifecycle is probe, skip ready, install missing, re-probe, aggregate exact failure, then reprint final status.
- Optional runtime pack is preferred before network download and all archives are hash-checked.
- A new isolated Python component requires lock entry, allowlist/path, installer, status probe, setup table/JSON, repair step, receipts, and tests.
- FFmpeg plus cloud vision MVP requires no new local runtime component.
- A local OCR/VLM/embedding model should be a separate optional component, not implicitly added to WhisperX.

## Evidence

- setup-tf-agent.ps1:430-531,659-810
- runtime-common.ps1:21-38,54-109,130-273
- install-ffmpeg.ps1:18-89

## EXPAND

none - integration decision is now explicit.

