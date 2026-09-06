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

For normal Windows distribution, give every user the single setup executable:

```text
dist\release\TF-agent-0.1.11-setup.exe
```

The setup executable installs the base Premiere CEP panel and the compiled `TFZoomEffect.prm` native zoom effect, then starts `TF agent Setup Center` in automatic full mode. It automatically checks every applicable component, skips ready items, and installs only missing items. It skips every healthy compatible runtime during installation and upgrades. It never installs a global Python or Node.js runtime. GPU-only WhisperX and Supertonic are marked not applicable when NVIDIA hardware or its driver is unavailable. The same setup executable upgrades an existing installation while preserving healthy compatible runtimes. End-user PCs do not need the Premiere SDK or Visual Studio; administrator approval is used only to install the native effect into Adobe's shared MediaCore plug-in folder.

For the approved full offline distribution, give the user one ZIP:

```text
dist\release\TF-agent-0.1.11-offline-setup.zip
```

The ZIP contains one `TF-agent-0.1.11-offline-setup.exe` and its adjacent numbered BIN slices. Extract every file into one folder, then run only the EXE. Do not rename, omit, or move an individual BIN slice. The spanned installer installs the bundled shared Python runtime, GPU packages, models, FFmpeg, Codex CLI, panel, and native plug-in without downloading them during setup.

```text
docs\INSTALL-MANUAL-KO.md
```

macOS does not have a public installer package yet. Manual CEP testing is documented separately:

```text
docs\INSTALL-MANUAL-MAC-KO.md
```

On macOS, do not run `install-premiere-agent.ps1`, `setup-tf-agent.ps1`, or the Inno Setup installer script. The panel is copied manually to `/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent`, then opened from Premiere Pro.

If the automatic base panel install fails, use this recovery command from PowerShell:

```powershell
cd "$env:LOCALAPPDATA\TFAgent\installer\payload"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup
```

The installer:

- installs to `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent`
- removes any existing TF agent/legacy CEP extension folder first, then installs a fresh copy
- removes the previous root install at `com.dnal.aeagent` to avoid duplicate Premiere panels
- installs in copy mode by default so the backup folder is not copied into the live CEP extension
- enables CEP debug mode in `HKCU\Software\Adobe\CSXS.*`
- checks for Premiere Pro
- does not register a background service, startup task, or always-running helper

Managed optional files are kept under `%LOCALAPPDATA%\TFAgent`: `tools\ffmpeg`, `runtime\python`, `envs\whisperx`, `envs\supertonic`, `envs\cloud-tts`, `models`, and `cache`. Workers start only when a panel feature calls them and receive the panel process ID so they can stop if the panel exits.

AI features require Codex CLI on the target PC:

```powershell
codex --version
codex login
codex login status
```

Install Codex CLI from the official OpenAI guide: https://developers.openai.com/codex/cli

Setup Center probes all configured, PATH, standard install, npm-shim, and registered Windows PATH candidates. It skips installation and updates when a working authenticated CLI already exists. If only login is missing or expired, it runs interactive `codex login` against that exact CLI and preserves the existing CLI files and login state.

PowerShell options are also available:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1 -Mode Copy
.\setup-tf-agent.ps1 -Mode Status
```

Normal installer removal preserves downloaded runtimes and models so reinstall/upgrade does not download them again. Before uninstalling, an explicit purge is available by closing Premiere Pro and running `remove-tf-agent-runtime.ps1 -Purge` from the installed payload; after uninstall, reinstall the setup executable or use a retained internal payload copy to run the purge script.

Then restart Premiere Pro and open `Window > Extensions` or `Window > Extensions (Legacy) > TF agent`.

## Distribution

Create the default full-offline Windows release from the repository root:

```powershell
.\build-offline-split-installer.ps1
```

The default public artifact is only `dist\release\TF-agent-<version>-offline-setup.zip`. It contains one opaque Inno setup EXE and all adjacent BIN slices, with the complete runtime and models embedded. The recipient extracts the entire ZIP and runs only the setup EXE. Do not ship standalone BIN files, extracted payload folders, or raw payload zip packages to end users; those are intended only for internal QA.

Build a connected direct EXE only when a user explicitly requests that non-default release shape:

```powershell
.\build-windows-installer.ps1 -OutputRoot dist\release -NoPackageZip
```

Create an internal verified payload package when testing the installer contents:

```powershell
.\package-premiere-agent.ps1
```

The internal package is written to `dist/TF-agent-<version>-<timestamp>/` with a matching zip file. It includes the CEP runtime files, the setup center `.cmd`/PowerShell pair, the panel installer, engine setup scripts, the package verifier, and Windows/macOS manual distribution docs. It excludes development folders such as `.git`, `node_modules`, `tests`, `harnesses`, `bridge`, `after-effects-backup`, and `dist`.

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
