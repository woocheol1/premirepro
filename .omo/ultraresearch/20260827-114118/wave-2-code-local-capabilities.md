# Wave 2: Local capabilities

## Findings

- Installed stable: `C:/Program Files/Adobe/Adobe Premiere Pro 2026/Adobe Premiere Pro.exe` version 26.3.2.2.
- Installed beta: Premiere Pro Beta 27.0.0.29.
- Existing UXP probe fixture/log targets stale 25.6.3 and is not current-host proof.
- No `.prproj` fixture exists in repository scope.
- Native TFZoomEffect binary exists, but SDK header/PiPL prerequisites and real-session evidence remain missing.
- Safest later empirical check is read-only UXP/ExtendScript capability discovery against stable 26.3.2 before any project mutation.

## EXPAND

- Inspect exact UXP probe API calls and CLI package/invocation.
- Use ExtendScript probe for version/QE collection.
- Keep any empirical output disposable; do not mutate projects.

