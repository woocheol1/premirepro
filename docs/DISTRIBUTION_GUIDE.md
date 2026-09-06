# TF agent Distribution Guide

This guide describes how to package, install, verify, update, and troubleshoot the TF agent Premiere Pro CEP extension for distribution.

## Internal package contents

The payload package is generated under `dist/TF-agent-<version>-<timestamp>/` and as a matching `.zip` file. Treat this package as an internal QA artifact, not the public release artifact. It contains runtime and installation assets:

- `CSXS/manifest.xml`
- `client/**`
- `host/index.jsx`
- `install-premiere-agent.ps1`
- `setup-tf-agent.ps1`
- `install-whisperx.ps1`
- `install-supertone3-tts.ps1`
- `verify-premiere-agent-package.ps1`
- `README.md`
- `docs/INSTALL-MANUAL-KO.md`
- `docs/INSTALL-MANUAL-MAC-KO.md`
- `docs/DISTRIBUTION_GUIDE.md`

Development-only files must not be included:

- `.git`
- `node_modules`
- `after-effects-backup`
- `bridge`
- `tests`
- `harnesses`
- `dist`
- temporary files and logs
- standalone `uninstall-premiere-agent.*` scripts

Create a package from any working directory by running the script in the repository root:

```powershell
.\package-premiere-agent.ps1
```

The packaging script resolves the source folder from its own script location, validates required files, creates the package folder, creates the zip, and runs package verification on both outputs.

Do not ship the extracted package folder or raw zip package to end users. CEP panels are installed as HTML/JS/ExtendScript assets, so distributing the folder directly makes casual modification trivial. Use the Windows executable installer as the public artifact, and reserve folder/zip outputs for QA, smoke tests, and installer payload verification.

An explicitly approved offline spanned-installer ZIP is different from a raw payload ZIP: it contains only an Inno setup EXE and its checksum-protected BIN slices. End users must extract all parts together and run the EXE.

## Windows executable installer

Use the executable installer for public Windows distribution. Do not distribute extracted payload folders or raw zip packages to end users.

Build the default public release from the repository root:

```powershell
.\build-offline-split-installer.ps1
```

The builder:

- creates a verified payload with `package-premiere-agent.ps1`
- verifies that payload with `verify-premiere-agent-package.ps1`
- verifies every complete runtime-pack file against `manifest.json`
- compiles `installer/TF-agent.iss` with Inno DiskSpanning
- writes only `dist/release/TF-agent-<version>-offline-setup.zip` by default, or the `-OutputRoot` you provide
- does not require a user-specific path or a fixed checkout location

### Full offline spanned installer ZIP

The default release uses a split Inno installer set wrapped in one transferable ZIP so the complete runtime does not cross the Windows single-EXE boundary:

```powershell
.\build-offline-split-installer.ps1
```

The public output is:

```text
dist\release\TF-agent-<version>-offline-setup.zip
```

After extraction, keep `TF-agent-<version>-offline-setup.exe` and every numbered `.bin` file in the same folder. Run only the EXE. Inno reads the adjacent slices automatically, verifies their checksums, installs the complete local runtime pack, and runs final setup with downloads disabled.

The build machine must have Inno Setup installed. The builder finds the compiler in this order:

1. `INNO_SETUP_ISCC`
2. `iscc.exe` on `PATH`
3. common Inno Setup 7 and Inno Setup 6 install locations under Program Files or LocalAppData

If the compiler is not found, install Inno Setup or set `INNO_SETUP_ISCC` to the full `ISCC.exe` path. Inno Setup's command-line compiler is `ISCC.exe`, and build paths with spaces must be quoted by the caller or passed as separate arguments.

The generated installer expands the verified payload under:

```text
%LOCALAPPDATA%\TFAgent\installer
```

It installs the compiled `native/TFZoomEffect.prm` into Adobe's shared MediaCore plug-in folder and installs the base CEP panel automatically by running the bundled `install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup`. A non-zero panel-install exit code fails setup instead of leaving a silent payload-only installation. The target PC does not need the Premiere SDK, Visual Studio, or a separate preset file.

The installer never installs NVIDIA drivers or credentials. It adds `TF agent Automatic Setup and Repair` to the current user's Start menu and launches the state-driven full setup after installation. The flow checks every applicable component, skips healthy items, installs missing items, and pauses only for unavoidable Codex authentication.

```text
docs\INSTALL-MANUAL-KO.md
```

If the automatic base install fails, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup` from the payload folder to see the underlying PowerShell error. Optional dependencies remain state-driven and user-selected in the setup center.

## TF agent setup center

The public installer creates a Start menu shortcut named `TF agent Automatic Setup and Repair` and shows a checked post-install option to launch it once. There is no component-number choice and no background service or startup task is registered.

For an internal QA payload folder, or for recovery from the installed payload, start the setup center manually:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\setup-tf-agent.ps1
```

The command explicitly uses `ExecutionPolicy Bypass`, which avoids the default Windows script-execution-policy block on first run. With no arguments the PowerShell entrypoint runs full automatic setup: it checks current status, skips ready items, installs missing applicable items, and prints a failure summary with the underlying error if a step fails:

1. installing the Premiere CEP panel
2. installing or locating Codex CLI
3. installing the shared, pinned FFmpeg runtime under `%LOCALAPPDATA%\TFAgent\tools\ffmpeg`

The same automatic flow also checks and installs when applicable:

- a private Python 3.11 runtime bootstrapped by a pinned, hash-verified `uv`
- an isolated WhisperX environment and initial model cache
- an isolated Supertonic environment and samples
- an isolated cloud TTS provider environment

Targeted modes remain available only for diagnostics and support.

Useful modes:

```powershell
.\setup-tf-agent.ps1 -Mode Status
.\setup-tf-agent.ps1 -Mode SetupRequired
.\setup-tf-agent.ps1 -Mode SetupAll
.\setup-tf-agent.ps1 -NoInstall
```

`-Mode Status` prints readiness without installing anything. `-Mode SetupRequired` runs the automatic recommended sequence for the panel, Codex CLI, and shared FFmpeg. `-Mode SetupAll` adds the isolated WhisperX, Supertonic, and cloud TTS environments. `-NoInstall` is a dry-run guard for smoke testing the prompts and dependency list.

The setup center deliberately keeps account sign-in, secret entry, GPU driver installation, and paid/licensed engine access explicit. It may open the official installer or download dependency packages, but it does not silently bundle secrets, mutate the system `PATH`, or install Python packages into global site-packages.

Codex CLI handling is conflict-safe: Setup Center probes every configured/PATH/common/npm/registered-PATH candidate until one returns a valid Codex version. A working authenticated CLI is never reinstalled or updated. A missing or expired login starts only an interactive `codex login` for the resolved binary, while an unclassified auth failure stops with diagnostics instead of overwriting the CLI or login state. Account identifiers, tokens, and bearer values are redacted from displayed probe errors.

## Installation requirements

Target systems:

- Windows 10 or Windows 11
- Adobe Premiere Pro with CEP extension support
- PowerShell 5.1 or PowerShell 7
- User-level write access to `%APPDATA%\Adobe\CEP\extensions`
- Internet access for optional engine, package, and model downloads
- no preinstalled Python or Node.js is required; selected Python features use TF agent's private runtime
- NVIDIA GPU and compatible drivers for GPU-only WhisperX/TTS engine execution

The installer requests administrator rights to install the native zoom effect into Adobe's shared MediaCore plug-in folder. The CEP panel and optional managed runtimes remain in user-scoped locations.

macOS is not a public installer target yet. The CEP assets can be copied manually for QA or controlled installs, but `install-premiere-agent.ps1`, `setup-tf-agent.ps1`, and `installer/TF-agent.iss` are Windows-only. Use `docs/INSTALL-MANUAL-MAC-KO.md` for the current macOS manual path and limitation statement.

### Fresh Windows machine dependency checklist

Use this checklist when installing TF agent on a new computer. The base CEP panel and the optional AI/engine features have different requirements.

Base panel install:

- Windows 10 or Windows 11
- Adobe Premiere Pro installed and able to load CEP/Extensions or Extensions (Legacy)
- PowerShell 5.1 or PowerShell 7
- User-level write access to `%APPDATA%\Adobe\CEP\extensions`
- Internal QA payload folder containing `setup-tf-agent.ps1`, `install-premiere-agent.ps1`, `CSXS/manifest.xml`, `client/**`, and `host/index.jsx`

AI editing, subtitle correction, and translation:

- Codex CLI installed and authenticated
- `codex` or `codex.cmd` discoverable through the Codex CLI discovery order below
- no separate Node.js install is required for the panel; use only the official Codex installer path exposed by Setup Center
- OpenAI/Codex account or API authentication configured for the CLI
- CEP Node integration available in the Premiere panel runtime

WhisperX subtitle/NG generation:

- private Python 3.11 under `%LOCALAPPDATA%\TFAgent\runtime\python`, installed automatically by pinned `uv`
- isolated environment under `%LOCALAPPDATA%\TFAgent\envs\whisperx\.venv`
- NVIDIA GPU
- NVIDIA driver with `nvidia-smi` working
- CUDA-capable PyTorch; the installer currently targets `torch==2.8.0+cu126`, `torchvision==0.23.0+cu126`, and `torchaudio==2.8.0+cu126`
- FFmpeg, either from the TF agent managed tool folder or the user environment
- Disk space for PyTorch, WhisperX, model cache, temporary WAV files, and subtitle history

TTS generation:

- isolated environment under `%LOCALAPPDATA%\TFAgent\envs\supertonic\.venv`
- NVIDIA GPU and `nvidia-smi`
- CUDA-capable PyTorch
- TTS Python packages installed by `install-supertone3-tts.ps1`, including `supertonic`, `numpy`, `soundfile`, `hf-xet`, `onnxruntime`, `onnxruntime-gpu`, and `protobuf<7`
- Required package/model/license access for the target TTS engine on that machine

Multicam speaker analysis:

- Premiere timeline tracks already synchronized by the user
- Separate speaker audio tracks for the supported VAD/level-analysis path, or WhisperX diarization setup for mixed-audio speaker separation
- FFmpeg and the same GPU/Python requirements used by WhisperX
- Hugging Face token and pyannote-compatible access if diarization is enabled by the chosen WhisperX setup

After Effects MOGRT creation:

- Adobe After Effects
- `after-effects/typomotion-mogrt-generator.jsx`
- Permission to run scripts through `File > Scripts > Run Script File...`
- Manual Essential Graphics export readiness, because automatic `.mogrt` export depends on the installed After Effects version

Developer/package verification:

- Node.js for `node --check` and `node --test`
- PowerShell for installer/package/verifier parser checks
- Optional Git for source-control workflows

## Windows 10/11 install flow

For public distribution:

1. Close Premiere Pro if it is running.
2. Extract the entire `TF-agent-<version>-offline-setup.zip` into one folder.
3. Keep the setup EXE and every numbered BIN slice together, then run only `TF-agent-<version>-offline-setup.exe`.
4. Let Automatic Setup and Repair check every applicable component. Healthy items are skipped.
5. Restart Premiere Pro.
6. Open `Window > Extensions (Legacy) > TF agent`.

For an existing installation, extract the newer offline ZIP and run its setup EXE with all BIN slices adjacent. The stable Inno Setup AppId upgrades the installed files, uses the same state checks, and does not reinstall healthy runtimes. If a release introduces a new required component, only that component is installed by the automatic flow.

### Managed runtime layout and lifecycle

```text
%LOCALAPPDATA%\TFAgent
|-- bootstrap\uv
|-- runtime\python
|-- envs\whisperx\.venv
|-- envs\supertonic\.venv
|-- envs\cloud-tts\.venv
|-- tools\ffmpeg
|-- models
|-- cache
`-- state\runtime-manifest.json
```

Each Python feature has a separate environment so package upgrades cannot break unrelated features. FFmpeg is shared because it is a standalone media tool used by subtitles, media conversion, and analysis. Workers are started on demand by the panel and are not installed as services or startup processes.

Normal uninstallation preserves this runtime tree for repair, upgrade, and reinstall. A user who explicitly wants to reclaim the data can close Premiere Pro and run `remove-tf-agent-runtime.ps1 -Purge`; the script refuses to remove anything except the exact per-user `%LOCALAPPDATA%\TFAgent` root.

For recovery, the automatic base-install command remains available from the installed payload:

```powershell
cd "$env:LOCALAPPDATA\TFAgent\installer\payload"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup
```

For internal QA payload folders only:

1. Extract the QA payload zip to any local folder.
2. Close Premiere Pro if it is running.
3. Run the setup center manually if you need the status/menu helper:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\setup-tf-agent.ps1
   ```

4. If you only need to install the base panel without dependency checks, run:

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup
   ```

5. The PowerShell installer uses its own script root as the source folder, so it works after extraction to any path.
6. The installer writes the extension to:

   ```text
   %APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent
   ```

7. If an older TF agent or legacy root extension is present, it is removed first and the new copy is installed.
8. CEP debug mode is enabled under the current user's `HKCU\Software\Adobe\CSXS.*` keys.
9. Premiere Pro must be restarted before opening the new panel.
10. Open the panel from `Window > Extensions` or `Window > Extensions (Legacy) > TF agent`.

There is no standalone uninstall script. Run the installer again to remove the previous extension copy and install the current package.

## macOS manual install flow

The current macOS state is manual/limited support, not public installer distribution. Use this only with a verified internal payload or a controlled checkout.

Official Adobe Premiere PProPanel guidance uses the root system extension folder:

```text
/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent
```

Adobe's CEP Cookbook also documents a per-user extension folder:

```text
~/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent
```

For this project, prefer the root `/Library` path to match the Premiere sample documentation. The macOS guide copies `CSXS`, `client`, and `host`, enables unsigned CEP loading with `PlayerDebugMode`, restarts Premiere Pro, and opens `Window > Extensions (Legacy) > TF agent`.

Windows-only files on macOS:

- `install-premiere-agent.ps1`: Windows CEP install helper; do not run on macOS.
- `setup-tf-agent.ps1`: Windows dependency/setup center; do not run on macOS.
- `installer/TF-agent.iss`: Inno Setup script for Windows `.exe`; no effect on macOS.
- `.cmd` launchers: Windows command prompt wrappers; no effect on macOS.

WhisperX/TTS automatic setup remains Windows/NVIDIA CUDA oriented and is not macOS-supported by the current scripts.

## Codex CLI discovery order

Codex-powered features use a portable discovery order. No installer hard-codes a developer profile path, and the panel does not mutate the system `PATH`.

1. `CODEX_BIN`
2. a per-user `settings.json` file
3. `PATH` / Windows `PATHEXT`
4. `CODEX_INSTALL_DIR` with `codex`, `codex.exe`, `codex.cmd`, `codex.bat`, or `codex.ps1`
5. common npm/global paths such as `%APPDATA%\npm\codex.cmd`, npm prefix `bin/codex`, `~/.npm-global/bin/codex`, and `~/.local/bin/codex`
6. packaged/common app paths such as `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin\codex.exe`
7. Homebrew/general macOS paths `/opt/homebrew/bin/codex` and `/usr/local/bin/codex`
8. final fallback to `codex`

On Windows, extensionless candidates from `PATH`, `CODEX_BIN`, or settings are expanded to `.cmd`, `.exe`, `.bat`, and `.ps1` sibling candidates before the raw extensionless path is tried. This avoids npm shim cases where PowerShell can resolve `codex`, but CEP's Node process cannot spawn the extensionless shim directly.

Supported settings files:

```text
%APPDATA%\TFAgent\settings.json
%APPDATA%\PremiereAgent\settings.json
%LOCALAPPDATA%\TFAgent\settings.json
~/Library/Application Support/TFAgent/settings.json
~/Library/Application Support/PremiereAgent/settings.json
~/.config/TFAgent/settings.json
~/.config/PremiereAgent/settings.json
```

Supported JSON keys:

```json
{
  "codexPath": "C:\\Tools\\codex.cmd"
}
```

macOS example:

```json
{
  "codexPath": "~/.local/bin/codex"
}
```

The aliases `codexBin`, `codexBinary`, and `codexCliPath` are also accepted. If the configured file is missing, invalid, or points to a nonexistent executable, the panel continues to the next candidate and reports a clear Codex CLI error when no runner can be used.

Frame AI image generation uses the user's existing Codex CLI login session only. The primary runtime path is `codex app-server --stdio --enable image_generation`; TF agent listens for `imageGeneration` items, accepts `savedPath` only inside the managed Frame AI output directory or Codex generated-images safe root, and decodes base64 `result` artifacts into the managed output path when no safe `savedPath` is present. The legacy `codex exec` imagegen2 prompt remains as a compatibility fallback and still verifies the generated file before it is offered to Premiere.

## WhisperX engine setup

WhisperX is used by the subtitle/NG workflow. Automatic setup is available from the panel and through the included `install-whisperx.ps1` script.

Automatic setup expects:

- No preinstalled Python or manual per-venv installation is required
- a private Python 3.11 runtime bootstrapped automatically by the pinned, hash-verified `uv` under `%LOCALAPPDATA%\TFAgent\runtime\python`
- an isolated environment under `%LOCALAPPDATA%\TFAgent\envs\whisperx\.venv`
- FFmpeg available through TF agent's local tool path or the user environment
- NVIDIA GPU/CUDA availability for GPU-only execution

The setup flow installs packages only into the managed WhisperX environment and reports failures in the panel with Korean status messages.

## TTS engine setup

TTS setup is provided by `install-supertone3-tts.ps1` and the TTS panel install/repair action.

Automatic setup expects:

- No preinstalled Python or manual per-venv installation is required
- a private Python 3.11 runtime bootstrapped automatically by the pinned, hash-verified `uv` under `%LOCALAPPDATA%\TFAgent\runtime\python`
- an isolated environment under `%LOCALAPPDATA%\TFAgent\envs\supertonic\.venv`
- NVIDIA GPU detection through `nvidia-smi` or Windows device information
- access to the supported TTS engine package, license, and runtime API on the target machine

CPU fallback is intentionally not provided. If GPU or engine access is unavailable, the setup center shows the exact failing step and the next action the user must take.

## Package verification

Verify a package folder:

```powershell
.\verify-premiere-agent-package.ps1 -PackagePath .\dist\TF-agent-<version>-<timestamp>
```

Verify a package zip:

```powershell
.\verify-premiere-agent-package.ps1 -PackagePath .\dist\TF-agent-<version>-<timestamp>.zip
```

The verifier checks:

- required runtime files
- `CSXS/manifest.xml` extension id `com.dnal.premiereagent`
- Premiere host `PPRO`
- absence of development-only folders
- absence of standalone uninstall scripts
- installer source-root behavior
- remove-before-install policy
- CEP browser storage safety
- PowerShell parser validity
- optional `node --check` validation when Node.js is installed
- UTF-8 BOM absence in text files
- Windows and macOS manual install guide coverage

## Installation verification

After installation:

1. Confirm the folder exists:

   ```text
   %APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent
   ```

2. Confirm `CSXS/manifest.xml`, `client/index.html`, `client/codex-adapter.js`, and `host/index.jsx` exist in the installed folder.
3. Restart Premiere Pro.
4. Open `Window > Extensions (Legacy) > TF agent`.
5. Use the panel status actions for WhisperX and TTS if those engines are needed.

### Post-install smoke checklist

Run this checklist on at least one path with spaces, such as `C:\Temp\TF agent install smoke`, before publishing a release:

1. Run `TF-agent-<version>-setup.exe` from the path with spaces.
2. Confirm the installer installs the TF agent panel automatically.
3. Confirm `%LOCALAPPDATA%\TFAgent\installer\payload\docs\INSTALL-MANUAL-KO.md` exists.
4. Confirm `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent\CSXS\manifest.xml` exists.
5. Confirm `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent\client\codex-adapter.js` exists.
6. Confirm `TF agent Automatic Setup and Repair` is available in the Start menu.
7. Confirm healthy runtimes are skipped and only missing applicable components are installed.
8. Open Premiere Pro and verify `Window > Extensions (Legacy) > TF agent` appears.
9. With Codex CLI installed and authenticated, run a Codex-backed panel action and confirm it starts.
10. Temporarily remove or rename the Codex CLI candidate path and confirm the setup center and panel report a clear Codex CLI missing/login message instead of silently failing.
11. Run WhisperX/TTS install or status checks only on a machine with the required Python, GPU, and package access.

## Troubleshooting logs

Useful locations:

- PowerShell output from the manual `install-premiere-agent.ps1` run
- CEP/Premiere temporary logs under `%TEMP%`
- TF agent local data and tool folders under `%LOCALAPPDATA%\TFAgent`
- WhisperX and TTS setup output shown in the panel status area

If the panel does not appear, reinstall the package, restart Premiere Pro, and check the CEP logs under `%TEMP%`.

If an engine setup fails, verify Python, NVIDIA driver/CUDA availability, package/license access, and local venv permissions before retrying from the panel.

## Re-release and update procedure

1. Run the code and script validation commands locally.
2. Run:

   ```powershell
   .\package-premiere-agent.ps1
   ```

3. For public installer releases, run:

   ```powershell
   .\build-offline-split-installer.ps1
   ```

4. Keep internal setup parts and extracted copies only while needed for QA.
5. Test the extracted setup set on a clean Windows user profile when possible.
6. Keep only `TF-agent-<version>-offline-setup.zip` in `dist\release` for public distribution.
7. Do not distribute standalone BIN files, raw payload zip packages, or extracted payload folders except to internal QA.

## Prohibited distribution behavior

- Use administrator rights only for the native Adobe MediaCore plug-in installation.
- Do not distribute extracted CEP payload folders or raw payload zips to end users.
- Do not force system PATH changes.
- Do not delete CEP browser storage.
- Do not delete saved panel settings during reinstall.
- Do not write to global Python site-packages by default.
- Do not restore standalone `uninstall-premiere-agent.*` scripts.
- Do not hard-code machine-specific user paths.

## macOS note

The package contents are mostly platform-neutral CEP assets, but the public installer and setup center are Windows-first. macOS has no `.pkg`, `.zxp`, notarized installer, or engine setup automation in this repository. Current status is manual possible for the CEP panel, limited/unsupported for the Windows PowerShell dependency installers, and not a public macOS distribution path until a separate signed/notarized installer and engine validation are added.
