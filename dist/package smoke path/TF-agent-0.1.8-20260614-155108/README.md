# TF agent

Buildless Adobe Premiere Pro CEP panel for talking to local agent CLIs and building Premiere-native editing tools. The root project is Premiere Pro-only; the former After Effects implementation is kept in `after-effects-backup/`.

## What Is Included

- `CSXS/manifest.xml`: CEP panel manifest for Premiere Pro host `PPRO`
- `client/`: dark panel UI, tabs, settings, chat/agent composer, bridge startup
- `host/index.jsx`: Premiere Pro ExtendScript bridge exposed as `PremiereAgent`
- `bridge/server.js`: localhost Codex daemon on `127.0.0.1:17456`
- `bridge/codex-premiere-actions.schema.json`: temporary safe-action schema while Premiere actions are connected
- Library browser tool for connecting local asset folders, previewing files, importing them into the project, and adding supported media to the active sequence
- Photo/media search tool for Pexels, Unsplash, and Pixabay API results with local download cache and Premiere import/timeline handoff

## Current Scope

- Chat mode reads a Premiere context map from the active project and active sequence when available.
- Agent mode applies only allowlisted Premiere CEP actions. Current actions include markers, track mute, clip selection, media import, project item insert/overwrite, MOGRT insertion, caption track creation from SRT/segments, clip move/remove/disable/rename, sequence in/out, work area, scene edit detection on selected clips, sequence creation from Project panel selection, and Project panel bin organization.
- Agent mode can also create a generated solid color matte file and place it on an empty target video-track range for simple background requests.
- Library mode connects local folders in the CEP panel, previews images/video/audio where Chromium supports the file type, shows SVG/AI/After Effects design-asset previews or metadata fallbacks, imports files with `Project.importFiles()`, and adds image/video/audio/MOGRT assets to the active sequence at the playhead. Safe SVG assets are converted to cached PNG timeline proxies before insertion.
- Photo/media mode searches remote providers after the user stores API keys in Settings. Photos use Pexels, Unsplash, and Pixabay; videos use Pexels and Pixabay; GIF/sticker search is limited to Pixabay image API results. Downloaded files are cached under `%LOCALAPPDATA%\TFAgent\media-cache` on Windows or `~/Library/Application Support/TFAgent/media-cache` on macOS before Premiere import/timeline insertion.
- Project library organize mode creates/reuses Project panel bins and moves related ProjectItems into them by source folder, media type, or extension without moving files on disk.
- Subtitle/NG mode installs/runs WhisperX locally, mixes the selected/in-out/full timeline audio range into one WAV, requires NVIDIA/CUDA GPU execution, uses CUDA/float16 only, generates SRT, and can scan generated subtitles for NG candidates before creating a Premiere caption track.
- Template mode connects local `.mogrt` folders, searches title/lower-third/template files, previews metadata, and inserts a selected MOGRT into the active sequence.
- Unsupported edit requests still return an edit plan instead of running legacy After Effects actions.
- Arbitrary After Effects-style shape/text layer generation and automatic silence removal are still planned.

## Install

For a new machine or a distributed zip, start with the setup center:

```powershell
.\setup-tf-agent.cmd
```

The setup center is the single first-run entry point. Press `Enter` or choose `1` on the first screen for the recommended required setup. It automatically checks and installs missing required items: TF agent panel, Codex CLI, and Python 3.11. Choose `2` for full automatic setup, which also checks and installs Node.js LTS, WhisperX, and TTS. If an item fails, the setup center prints the failing step and the error message before exiting. The `.cmd` launcher runs the PowerShell script with `ExecutionPolicy Bypass`, so a default Windows policy does not block the first run.

If you only need to install the Premiere panel and skip dependency checks, run:

```powershell
.\install-premiere-agent.cmd
```

The installer:

- installs to `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent`
- removes any existing TF agent/legacy CEP extension folder first, then installs a fresh copy
- removes the previous root install at `com.dnal.aeagent` to avoid duplicate Premiere panels
- installs in copy mode by default so the backup folder is not copied into the live CEP extension
- enables CEP debug mode in `HKCU\Software\Adobe\CSXS.*`
- checks for Premiere Pro and can run TTS setup when requested

PowerShell options are also available:

```powershell
.\install-premiere-agent.ps1 -Mode Copy
.\setup-tf-agent.ps1 -Mode Status
.\setup-tf-agent.ps1 -Mode SetupRequired
.\setup-tf-agent.ps1 -Mode SetupAll
```

There is no separate uninstall script. Run the installer again to remove the previous copy and install the current version.

Then restart Premiere Pro and open `Window > Extensions` or `Window > Extensions (Legacy) > TF agent`.

## Distribution

Create a verified distribution package from the repository root:

```powershell
.\package-premiere-agent.ps1
```

The package is written to `dist/TF-agent-<version>-<timestamp>/` with a matching zip file. It includes the CEP runtime files, the setup center `.cmd`/PowerShell pair, the panel installer, engine setup scripts, the package verifier, and distribution docs. It excludes development folders such as `.git`, `node_modules`, `tests`, `harnesses`, `bridge`, `after-effects-backup`, and `dist`.

Create a Windows setup executable with:

```powershell
.\build-windows-installer.ps1
```

The executable installs the panel and offers to open the setup center after installation.

Verify an existing package folder or zip:

```powershell
.\verify-premiere-agent-package.ps1 -PackagePath .\dist\TF-agent-<version>-<timestamp>.zip
```

See `docs/DISTRIBUTION_GUIDE.md` for the fresh-machine dependency checklist, install requirements, update procedure, engine setup conditions, troubleshooting logs, and distribution prohibitions.

## After Effects Backup

The original After Effects-specific version is isolated in:

```text
after-effects-backup/
```

That folder keeps its own `CSXS/manifest.xml`, installer, host script, and bridge under the old `com.dnal.aeagent` identity.
