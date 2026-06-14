# TF agent Distribution Guide

This guide describes how to package, install, verify, update, and troubleshoot the TF agent Premiere Pro CEP extension for distribution.

## Package contents

The distributable package is generated under `dist/TF-agent-<version>-<timestamp>/` and as a matching `.zip` file. It contains only runtime and installation assets:

- `CSXS/manifest.xml`
- `client/**`
- `host/index.jsx`
- `install-premiere-agent.cmd`
- `install-premiere-agent.ps1`
- `setup-tf-agent.cmd`
- `setup-tf-agent.ps1`
- `install-whisperx.ps1`
- `install-supertone3-tts.ps1`
- `verify-premiere-agent-package.ps1`
- `README.md`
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

## Windows executable installer

Use the executable installer when you need a normal Windows setup file instead of asking users to extract a zip and run the command script manually.

Build it from the repository root:

```powershell
.\build-windows-installer.ps1
```

The builder:

- creates a verified payload with `package-premiere-agent.ps1`
- verifies that payload with `verify-premiere-agent-package.ps1`
- compiles `installer/TF-agent.iss` with Inno Setup
- writes `dist/installer/TF-agent-<version>-setup.exe`
- does not require a user-specific path or a fixed checkout location

The build machine must have Inno Setup installed. The builder finds the compiler in this order:

1. `INNO_SETUP_ISCC`
2. `iscc.exe` on `PATH`
3. common Inno Setup 7 and Inno Setup 6 install locations under Program Files or LocalAppData

If the compiler is not found, install Inno Setup or set `INNO_SETUP_ISCC` to the full `ISCC.exe` path. Inno Setup's command-line compiler is `ISCC.exe`, and build paths with spaces must be quoted by the caller or passed as separate arguments.

The generated installer is a thin wrapper over the existing PowerShell installer. It expands the verified payload under:

```text
%LOCALAPPDATA%\TFAgent\installer
```

Then it runs:

```powershell
install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup
```

At the end of an interactive install, the wizard offers to open the `TF agent setup center`. That setup center is the first-run hub for dependencies and links, so a new user does not need to hunt for separate Python, Codex CLI, Node.js, GPU, WhisperX, or TTS instructions.

The optional TTS setup task is available in the installer UI but is unchecked by default, because first-time TTS setup can download large Python/GPU packages and depends on the target machine's NVIDIA/Python state. Users can still run TTS install/repair later from the panel or by running `install-supertone3-tts.ps1`.

## TF agent setup center

Use `setup-tf-agent.cmd` as the single first-run entry point for fresh machines and extracted zip packages:

```powershell
.\setup-tf-agent.cmd
```

The `.cmd` launcher calls `setup-tf-agent.ps1` with `ExecutionPolicy Bypass`, which avoids the default Windows script-execution-policy block on first run. The setup center checks the machine, shows a status table, and makes the recommended path the default. Press `Enter` or choose `1`; the setup center automatically checks current status, skips ready items, installs missing required items, and prints a failure summary with the underlying error if a step fails:

1. installing the Premiere CEP panel
2. installing or locating Codex CLI
3. installing Python 3.11 through `winget`

Choose `2` for full automatic setup. It runs the required setup above, then automatically checks and installs:

- Node.js LTS through `winget`
- WhisperX subtitle engine
- TTS voice engine

Other menu items still exist for targeted repair and official setup links.

Useful modes:

```powershell
.\setup-tf-agent.ps1 -Mode Status
.\setup-tf-agent.ps1 -Mode SetupRequired
.\setup-tf-agent.ps1 -Mode SetupAll
.\setup-tf-agent.ps1 -NoInstall
```

`-Mode Status` prints readiness without installing anything. `-Mode SetupRequired` runs the automatic required sequence for the panel, Codex CLI, and Python. `-Mode SetupAll` runs full automatic setup for required items plus Node.js, WhisperX, and TTS. `-NoInstall` is a dry-run guard for smoke testing the prompts and dependency list.

The setup center deliberately keeps account sign-in, secret entry, GPU driver installation, and paid/licensed engine access explicit. It may open the official installer or download dependency packages, but it does not silently bundle secrets, mutate the system `PATH`, or install Python packages into global site-packages.

## Installation requirements

Target systems:

- Windows 10 or Windows 11
- Adobe Premiere Pro with CEP extension support
- PowerShell 5.1 or PowerShell 7
- User-level write access to `%APPDATA%\Adobe\CEP\extensions`
- Internet access for optional engine, package, and model downloads
- Python only when the user wants WhisperX subtitle/NG, TTS, or mixed-audio speaker analysis
- NVIDIA GPU and compatible drivers for GPU-only WhisperX/TTS engine execution

The installer does not require administrator rights for the default user-level CEP install path.

### Fresh Windows machine dependency checklist

Use this checklist when installing TF agent on a new computer. The base CEP panel and the optional AI/engine features have different requirements.

Base panel install:

- Windows 10 or Windows 11
- Adobe Premiere Pro installed and able to load CEP/Extensions or Extensions (Legacy)
- PowerShell 5.1 or PowerShell 7
- User-level write access to `%APPDATA%\Adobe\CEP\extensions`
- Extracted TF agent distribution package containing `setup-tf-agent.cmd`, `setup-tf-agent.ps1`, `install-premiere-agent.cmd`, `install-premiere-agent.ps1`, `CSXS/manifest.xml`, `client/**`, and `host/index.jsx`

AI editing, subtitle correction, and translation:

- Codex CLI installed and authenticated
- `codex` or `codex.cmd` discoverable through the Codex CLI discovery order below
- Node.js/npm when installing or updating the Codex CLI
- OpenAI/Codex account or API authentication configured for the CLI
- CEP Node integration available in the Premiere panel runtime

WhisperX subtitle/NG generation:

- Python 3 discoverable as `py -3`, `python`, or `python3`
- `python -m venv` support
- NVIDIA GPU
- NVIDIA driver with `nvidia-smi` working
- CUDA-capable PyTorch; the installer currently targets `torch==2.8.0+cu126`, `torchvision==0.23.0+cu126`, and `torchaudio==2.8.0+cu126`
- FFmpeg, either from the TF agent managed tool folder or the user environment
- Disk space for PyTorch, WhisperX, model cache, temporary WAV files, and subtitle history

TTS generation:

- Python 3 and the shared TF agent Python venv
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

For the executable installer, run `TF-agent-<version>-setup.exe`. The installer copies the panel and offers to open the `TF agent setup center` for missing dependencies.

For the zip package:

1. Extract the distribution zip to any local folder.
2. Close Premiere Pro if it is running.
3. Run the setup center:

   ```powershell
   .\setup-tf-agent.cmd
   ```

4. Press `Enter` or choose `1` for the recommended automatic setup. It skips ready items and installs missing required items. Choose `2` when the target PC should also install Node.js, WhisperX, and TTS in the same run. For scripted required setup, run:

   ```powershell
   .\setup-tf-agent.ps1 -Mode SetupRequired
   ```

   For scripted full setup, run:

   ```powershell
   .\setup-tf-agent.ps1 -Mode SetupAll
   ```

5. If you only need to install the base panel without dependency checks, run:

   ```powershell
   .\install-premiere-agent.cmd
   ```

6. The command launches `install-premiere-agent.ps1 -Mode Copy`.
7. The PowerShell installer uses its own script root as the source folder, so it works after extraction to any path.
8. The installer writes the extension to:

   ```text
   %APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent
   ```

9. If an older TF agent or legacy root extension is present, it is removed first and the new copy is installed.
10. CEP debug mode is enabled under the current user's `HKCU\Software\Adobe\CSXS.*` keys.
11. Premiere Pro must be restarted before opening the new panel.
12. Open the panel from `Window > Extensions` or `Window > Extensions (Legacy) > TF agent`.

There is no standalone uninstall script. Run the installer again to remove the previous extension copy and install the current package.

## Codex CLI discovery order

Codex-powered features use a portable discovery order. No installer hard-codes a developer profile path, and the panel does not mutate the system `PATH`.

1. `CODEX_BIN`
2. `PATH`
3. common install shims such as `%APPDATA%\npm\codex.cmd`
4. a per-user `settings.json` file
5. final fallback to `codex`

Supported settings files:

```text
%APPDATA%\TFAgent\settings.json
%APPDATA%\PremiereAgent\settings.json
%LOCALAPPDATA%\TFAgent\settings.json
```

Supported JSON keys:

```json
{
  "codexPath": "C:\\Tools\\codex.cmd"
}
```

The aliases `codexBin`, `codexBinary`, and `codexCliPath` are also accepted. If the configured file is missing, invalid, or points to a nonexistent executable, the panel continues to the next candidate and reports a clear Codex CLI error when no runner can be used.

## WhisperX engine setup

WhisperX is used by the subtitle/NG workflow. Automatic setup is available from the panel and through the included `install-whisperx.ps1` script.

Automatic setup expects:

- Python installed and discoverable from the user environment
- a local virtual environment under the TF agent tools folder
- FFmpeg available through TF agent's local tool path or the user environment
- NVIDIA GPU/CUDA availability for GPU-only execution

The setup flow must not install Python packages into global site-packages by default. It uses a local venv and reports failures in the panel with Korean status messages.

## TTS engine setup

TTS setup is provided by `install-supertone3-tts.ps1` and the TTS panel install/repair action.

Automatic setup expects:

- Python installed and discoverable from the user environment
- a local virtual environment under the TF agent tools folder
- NVIDIA GPU detection through `nvidia-smi` or Windows device information
- access to the supported TTS engine package, license, and runtime API on the target machine

CPU fallback is intentionally not provided. If GPU or engine access is unavailable, the panel should show a clear failure and the next action the user must take.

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

1. Extract the zip or run `TF-agent-<version>-setup.exe` from the path with spaces.
2. Run `.\setup-tf-agent.cmd -Mode Status -NoInstall` from the extracted folder, or confirm the installer opens the `TF agent setup center` after install.
3. Confirm `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent\CSXS\manifest.xml` exists.
4. Confirm `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent\client\codex-adapter.js` exists.
5. Open Premiere Pro and verify `Window > Extensions (Legacy) > TF agent` appears.
6. With Codex CLI installed and authenticated, run a Codex-backed panel action and confirm it starts.
7. Temporarily remove or rename the Codex CLI candidate path and confirm the setup center and panel report a clear Codex CLI missing/login message instead of silently failing.
8. Run WhisperX/TTS install or status checks only on a machine with the required Python, GPU, and package access.

## Troubleshooting logs

Useful locations:

- Installer console output from `install-premiere-agent.cmd`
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

3. For executable installer releases, run:

   ```powershell
   .\build-windows-installer.ps1
   ```

4. Keep the generated folder, `.zip`, and `.exe` only if needed for QA.
5. Test the zip and executable installer on a clean Windows user profile when possible.
6. Distribute the verified zip or `TF-agent-<version>-setup.exe`.
7. Instruct zip users to run `setup-tf-agent.cmd` from the extracted package.

## Prohibited distribution behavior

- Do not require administrator rights for the default installer path.
- Do not force system PATH changes.
- Do not delete CEP browser storage.
- Do not delete saved panel settings during reinstall.
- Do not write to global Python site-packages by default.
- Do not restore standalone `uninstall-premiere-agent.*` scripts.
- Do not hard-code machine-specific user paths.

## macOS note

The package contents are platform-neutral CEP assets, but the current installer and verification flow are Windows-first PowerShell scripts. macOS distribution needs a separate installer path for `~/Library/Application Support/Adobe/CEP/extensions` and engine setup validation before it should be published.
