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
- Python only when the user wants WhisperX subtitle/NG or TTS engine setup
- NVIDIA GPU and compatible drivers for GPU-only WhisperX/TTS engine execution

The installer does not require administrator rights for the default user-level CEP install path.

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
