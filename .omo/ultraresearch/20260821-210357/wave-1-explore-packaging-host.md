# Wave 1: Packaging and host constraints

## Key findings

- This is a Node-enabled CEP extension; Premiere host range is PPRO 14.0-99.9.
- Managed dependencies are per-user under %LOCALAPPDATA%\TFAgent with pinned versions/hashes and state-driven setup.
- FFmpeg is already a shared managed dependency; video analysis should reuse it instead of adding another detector/runtime.
- Public distribution is installer-only under dist/release; optional large runtimes/models must stay in a separate optional runtime pack.
- Package folders/zips are internal QA artifacts, not end-user output.

## Evidence

- CSXS/manifest.xml:1-64
- runtime-common.ps1:6-272
- runtime-lock.json:3-25
- install-ffmpeg.ps1:18-83
- setup-tf-agent.ps1
- package-premiere-agent.ps1:1-55,177-220
- build-windows-installer.ps1:1-31,100-190
- AGENTS.md

## EXPAND

- LEAD: full setup-tf-agent.ps1 probe order - WHY: exact dependency integration - ANGLE: setup state machine.
- LEAD: full installer script and package verifier - WHY: only needed if release payload changes - ANGLE: installer behavior.
- LEAD: other client FFmpeg/WhisperX model contracts - WHY: reusable job schemas - ANGLE: implementation planning.

