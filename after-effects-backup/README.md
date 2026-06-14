# AE Agent

Buildless Adobe After Effects CEP panel for talking to local agent CLIs. This folder is a backup of the original After Effects-specific implementation.

## What is included

- `CSXS/manifest.xml`: CEP panel manifest for After Effects host `AEFT`
- `client/`: dark panel UI, provider settings, chat/agent composer, bridge startup
- `host/index.jsx`: safe ExtendScript API exposed as `AEAgent`
- `bridge/server.js`: localhost Codex daemon on `127.0.0.1:17456`
- `bridge/codex-ae-actions.schema.json`: Codex structured output schema for AE actions
- `docs/AE_AGENT_GUIDE.md`: AE scripting/effect references and agent action rules

The panel never runs arbitrary JSX from the model. In Agent mode Codex must return JSON with safe action types, and `host/index.jsx` executes only the allowlisted actions.

## Modes

- Chat mode is read-only. It gathers a project-wide map of compositions, layers, sources, text, parenting, effects, and key effect properties so the assistant can discuss the current AE project professionally.
- Agent mode applies changes. It uses the same project context, but must return safe action JSON that the host executes through the allowlisted action API.

## Install

Run the installer from this folder:

```powershell
.\install-ae-agent.cmd
```

The installer:

- installs to `%APPDATA%\Adobe\CEP\extensions\com.dnal.aeagent`
- tries a symlink first, then falls back to copy mode
- enables CEP debug mode in `HKCU\Software\Adobe\CSXS.*`
- checks for After Effects and Codex CLI

Running `install-ae-agent.cmd` with no arguments performs a clean reinstall: it stops AE Agent CEP/bridge processes, removes stale AE Agent extension folders, clears CEP cache/logs, then installs again. PowerShell options are also available:

```powershell
.\install-ae-agent.ps1 -Reinstall -Mode Copy -Force
```

Then:

1. Restart After Effects if it is already open.
2. In After Effects, enable script file/network access:
   - `Edit > Preferences > Scripting & Expressions > Allow Scripts To Write Files And Access Network`
3. Open `Window > Extensions` or `Window > Extensions (Legacy) > AE Agent`.

To remove the development install:

```powershell
.\uninstall-ae-agent.cmd
```

## Codex bridge

The panel auto-starts the extension-owned bridge if `/api/health` is not reachable. The bridge:

- binds only to `127.0.0.1`
- requires a shared token stored outside the repo under the user app data folder
- detects `codex.cmd` first on Windows
- supports `codex login status`, ChatGPT login, device login, and API-key login through stdin
- starts runs with `codex exec --json --skip-git-repo-check --sandbox read-only -C <extensionRoot> -`

Manual checks from PowerShell:

```powershell
$root = "C:\CursorDevelopment\app\premirepro"
$tokenDir = Join-Path $env:APPDATA "AEAgent"
New-Item -ItemType Directory -Force -Path $tokenDir | Out-Null
$tokenFile = Join-Path $tokenDir "bridge-token.json"
if (!(Test-Path $tokenFile)) {
  $token = -join ((48..57 + 97..102) | Get-Random -Count 64 | ForEach-Object {[char]$_})
  @{ token = $token; createdAt = (Get-Date).ToString("o") } | ConvertTo-Json | Set-Content $tokenFile -Encoding ASCII
}
node "$root\bridge\server.js" --extension-root "$root" --token-file "$tokenFile"
```

In a second PowerShell:

```powershell
$token = (Get-Content "$env:APPDATA\AEAgent\bridge-token.json" | ConvertFrom-Json).token
Invoke-WebRequest "http://127.0.0.1:17456/api/health" -Headers @{ "X-AE-Agent-Token" = $token }
Invoke-WebRequest "http://127.0.0.1:17456/api/agents" -Headers @{ "X-AE-Agent-Token" = $token }
Invoke-WebRequest "http://127.0.0.1:17456/api/skills" -Headers @{ "X-AE-Agent-Token" = $token }
```

## Safe action types

Codex Agent mode may return:

- `ensureComp`
- `createComp`
- `setCompSettings`
- `createShapeLayer`
- `createTextLayer`
- `createNullLayer`
- `setLayerTransform`
- `setParent`
- `addEffect`
- `setKeyframes`

Actions target the active composition by default. For project-wide context requests that need to modify a different composition, the action may include `comp` or `compName` with the exact composition name from the AE context. Use `createComp` for a new composition and `setCompSettings` for width, height, duration, frame rate, pixel aspect, background color, work area, display start time, or rename changes.

The effect allowlist is intentionally limited to built-in AE effects and expression controls with known match names: Fill, Gaussian Blur, Fast Box Blur, Glow, Drop Shadow, Tint, Gradient Ramp, 4-Color Gradient, Fractal Noise, Turbulent Displace, Transform, Slider Control, Angle Control, Color Control, Checkbox Control, Point Control, 3D Point Control, Dropdown Control, and Layer Control.

## Skills

The Skills panel lists AE-specific instruction packs. You can also type slash commands directly:

- `/character-rig`
- `/kinetic-text`
- `/logo-reveal`
- `/lower-third`
- `/motion-bg`
- `/effect-polish`

Typing `/skills` in the chat shows the same list. If no slash command is provided, the bridge automatically selects a matching skill from prompt keywords and injects the skill guidance into the agent prompt.
