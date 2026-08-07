# Windows managed runtime implementation plan

## Goal

Make the public Windows installer usable on a clean per-user Windows machine without relying on a preinstalled Python, Node.js, FFmpeg, `uv`, or Python packages. The Premiere CEP panel remains the only long-lived surface; helper workers run only while a feature is active.

## Existing behavior to preserve

- The public artifact remains `dist\release\TF-agent-<version>-setup.exe`.
- The base CEP panel installs without optional AI engines.
- Installation is per-user and does not require administrator rights.
- Existing panel settings and user-created media are preserved across repair and ordinary uninstall.
- Codex authentication and provider API secrets are never packaged.

## Deliverables

### 1. Managed runtime contract

- Add a shared PowerShell runtime helper that resolves only `%LOCALAPPDATA%\TFAgent`-relative paths.
- Bootstrap a pinned standalone `uv` when no local runtime pack or existing managed copy is available.
- Install a TF agent-owned Python 3.11 without changing system PATH.
- Record component state and versions in `state\runtime-manifest.json`.
- Serialize runtime mutation with a per-user lock.

### 2. Shared FFmpeg component

- Add a standalone, state-driven FFmpeg installer.
- Store FFmpeg at `tools\ffmpeg`, independent of WhisperX and NVIDIA availability.
- Make all CEP FFmpeg consumers resolve the shared location first.

### 3. Isolated feature environments

- Move WhisperX to `envs\whisperx\.venv`.
- Move Supertonic to `envs\supertonic\.venv`.
- Move cloud TTS to `envs\cloud-tts\.venv`.
- Pin feature package versions and keep model/cache roots under `%LOCALAPPDATA%\TFAgent`.
- Prefetch and verify the default Korean WhisperX model during a full engine install.
- Keep TTS requests one-shot and WhisperX scoped to the CEP panel lifetime.

### 4. Installer, repair, and release integration

- Update Setup Center status and install ordering: panel, Codex, shared FFmpeg, then selected feature runtimes.
- Remove global Python and Node.js installation from the recommended end-user flow.
- Add the new runtime files to copy install, internal package verification, and the Inno payload.
- Change the Windows installer default public output to `dist\release`.
- Preserve managed runtimes on ordinary uninstall and document the explicit purge command rather than deleting user data implicitly.

### 5. Verification

- Add static regression tests for path isolation, bootstrap behavior, package inclusion, manifest state, and release output.
- Parse every changed PowerShell file with the Windows PowerShell parser.
- Run targeted Node installer/runtime tests and Python worker tests.
- Build and verify an internal payload and, when Inno Setup is available, build the public installer.
- Exercise status/no-install surfaces without installing large dependencies on the development machine.

### 6. Codex CLI coexistence

- Reuse the conflict-safe discovery pattern from `F:\CursorDevelopment\app\auto_movie2`: configured path, live PATH, common/native/npm locations, and registered Windows PATH values are candidates rather than a single source of truth.
- Probe candidates until one returns a valid Codex version, then classify `login status` separately as ready, missing/expired, or unknown.
- Skip installation and updates for a working authenticated CLI.
- For missing/expired authentication, run only interactive login against the resolved binary and preserve existing CLI files and login state.
- Redact tokens, authorization values, bearer strings, and email addresses from displayed probe diagnostics.

## Out of scope

- Bundling optional runtimes inside the public setup executable.
- Installing or updating NVIDIA display drivers.
- Shipping credentials, Codex login state, or paid provider assets.
- Migrating CEP localStorage API keys to Windows Credential Manager in this installer-focused change.
- Production certificate procurement. The release still requires separate Authenticode/CEP signing before public publication.

## Acceptance criteria

- No feature installer requires a system Python or global Node.js.
- FFmpeg installation does not require WhisperX or an NVIDIA GPU.
- Feature environments cannot overwrite each other's packages.
- Re-running setup skips ready components and reports exact failing steps.
- A stale or broken Codex candidate cannot mask a later working candidate, and a login-only problem cannot trigger reinstall/update.
- Package verification proves the bootstrap/runtime files are present and secret-free.
- Tests and package smoke verification pass from the current working tree without changing unrelated user edits.
