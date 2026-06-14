# TF agent Distribution Guide

This guide describes how to package, install, verify, update, and troubleshoot the TF agent Premiere Pro CEP extension for distribution.

## Package contents

The distributable package is generated under `dist/TF-agent-<version>-<timestamp>/` and as a matching `.zip` file. It contains only runtime and installation assets:

- `CSXS/manifest.xml`
- `client/**`
- `host/index.jsx`
- `install-premiere-agent.cmd`
- `install-premiere-agent.ps1`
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
- Extracted TF agent distribution package containing `install-premiere-agent.cmd`, `install-premiere-agent.ps1`, `CSXS/manifest.xml`, `client/**`, and `host/index.jsx`

AI editing, subtitle correction, and translation:

- Codex CLI installed and authenticated
- `codex` or `codex.cmd` discoverable from `PATH` or `%APPDATA%\npm\codex.cmd`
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

1. Extract the distribution zip to any local folder.
2. Close Premiere Pro if it is running.
3. Run:

   ```powershell
   .\install-premiere-agent.cmd
   ```

4. The command launches `install-premiere-agent.ps1 -Mode Copy`.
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

2. Confirm `CSXS/manifest.xml`, `client/index.html`, and `host/index.jsx` exist in the installed folder.
3. Restart Premiere Pro.
4. Open `Window > Extensions (Legacy) > TF agent`.
5. Use the panel status actions for WhisperX and TTS if those engines are needed.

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

3. Keep both the generated folder and `.zip` only if needed for QA.
4. Test the zip on a clean Windows user profile when possible.
5. Distribute the verified zip.
6. Instruct users to run `install-premiere-agent.cmd` from the extracted package.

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
