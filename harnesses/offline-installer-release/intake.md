# Intake

## Original User Explanation

Create one installer file that contains every required dependency, installs to managed locations, performs no install-time downloads, and works immediately on another PC. Preserve a reusable harness and require future agents to consult it through `AGENTS.md`.

## Parsed Goal

Build and repeatedly verify a self-contained TF agent Windows release.

## Repeated Output

`dist/release/TF-agent-<version>-setup.exe` plus internal run evidence under this harness.

## Current Process Hypothesis

The previous installer copied the panel, then launched runtime setup that could download Python, packages, FFmpeg, models, local agent CLI assets, and TTS assets. Runtime components were split across four venvs and setup progress could appear stalled.

## Constraints

- Public output is installer-first and contains one EXE only.
- Installation is state-driven and shows the current step and exact underlying failure.
- All Python workers use one shared portable Python runtime but remain separate processes.
- No network is allowed during self-contained installation.
- Preserve full WhisperX, alignment, Cutout decontamination, Supertonic CUDA, Cloud TTS protocol extras, FFmpeg and local agent CLI functionality.
- Do not package secrets, login state, paid license files, source paths or user data.

## Examples

- Another PC receives only the setup EXE and can install immediately.
- Reinstall skips healthy items and prints final status.
- A missing or corrupt bundled file names the exact file and stops before online fallback.

## Risks

- Inno's approximately 4 GB single-EXE ceiling.
- Raw venvs contain absolute paths and duplicate Torch/CUDA files.
- CPU/GPU ONNX packages overwrite the same module.
- Models are duplicated across cache layouts.
- Runtime pack exists but installers still contact package/model URLs.
- Public release accidentally contains raw payloads, ZIPs or BIN slices.

## Harness Readiness

Repeated and regression-prone. Prior runs exposed stalled progress, online downloads, duplicated environments, oversized payloads, and Inno split-output limits. A lightweight document-only sample is insufficient; real packaging and installation are required.

## Unknowns

Hardware-specific GPU execution cannot be accepted on a machine without a supported NVIDIA GPU; record it as not applicable only when the release target explicitly excludes GPU features.

## First Sample Task

Build version 0.1.10, disconnect networking, install it into a clean Windows test profile, run all component status and feature smokes, then verify that `dist/release` contains only the versioned EXE.
