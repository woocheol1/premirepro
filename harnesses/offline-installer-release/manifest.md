# Harness Manifest

## Identity

- Name: offline-installer-release
- Version: 0.2.0
- Harness Contract Version: 0.3.0
- Created: 2026-08-24
- Updated: 2026-08-25
- Status: active

## Purpose

Produce one transferable Windows ZIP containing an Inno setup EXE and adjacent checksum-protected BIN slices. The installer set contains the TF agent panel, native plug-in, shared Python runtime, required Python distributions, WhisperX Korean models, Cutout models, Supertonic model, FFmpeg/ffprobe, and standalone local agent CLI without user secrets or install-time downloads.

## Portable Contract

The core harness files are tool-agnostic. Product-specific execution behavior belongs only in `adapters/`.

## Supported Execution Model

The active agent owns the pipeline. Packaging and review are separate logical roles even when one agent performs both. All durable evidence is file-based under `runs/`.

## Quality Gates

Quality gates are checks that must run before QA or final delivery when they are available for the task.

- Gate: Source contracts
  - Trigger: before packaging
  - Pass signal: installer/runtime contract tests and PowerShell parsing pass
  - Failure signal: exact file, assertion or parser error
- Gate: Runtime manifest
  - Trigger: after offline pack construction
  - Pass signal: every bundled file matches manifest size and SHA-256; no secret/path scan finding
  - Failure signal: first mismatched or prohibited file
- Gate: Single public artifact
  - Trigger: after outer setup construction
  - Pass signal: `dist/release` contains only one correctly versioned `TF-agent-<version>-offline-setup.zip`
  - Failure signal: unexpected file list or filename
- Gate: Disconnected install
  - Trigger: every candidate release
  - Pass signal: install finishes with networking disabled and prints final component status
  - Failure signal: exact missing component, attempted URL, exit code and setup log
- Gate: Feature smoke
  - Trigger: after disconnected install
  - Pass signal: panel/native plug-in, local agent CLI version, FFmpeg, Cutout PNG, WhisperX Korean transcribe/align, Supertonic CUDA WAV, and Cloud worker status pass
  - Failure signal: feature, command, provider list and underlying error
- Gate: Lifecycle
  - Trigger: before public handoff
  - Pass signal: reinstall preserves user settings; uninstall removes installed binaries without deleting projects/settings
  - Failure signal: unexpected persisted or deleted path

## Capability Boundary

### Required Capabilities

- Windows PowerShell execution and parsing
- Inno Setup compilation
- Inno DiskSpanning compilation and ZIP64 packaging
- Filesystem hashing and byte accounting
- Disconnected Windows installation and feature smoke testing

### Optional External Skills Or Tools

- Project-native Node tests and package verifier
- Harness manager for later run, QA, scan, and improvement cycles

### Protected Areas

- Do not modify global or project skill folders during a harness run unless the user explicitly asks for skill work.
- Do not copy external skill instructions into this harness.
- Follow system, developer, project, and explicitly invoked skill instructions before harness suggestions.
- Never package API keys, local agent CLI login state, user tokens, paid license files, user projects, generated media, or machine-specific absolute paths.
- Do not delete release or staging targets unless their resolved paths are inside this repository's `dist` root.

## Success Criterion

The harness succeeds when a fresh Windows profile can extract the one-file ZIP distribution, run its setup EXE while all BIN slices remain adjacent, install with networking disabled, use every bundled feature, and reproduce the recorded installed size and component manifest.
