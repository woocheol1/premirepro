## Local Portable Path Policy

For gstack, use the canonical global skills root `~/.agents/skills`, resolved from the current user's home directory. Do not hard-code a machine-specific absolute profile path, and do not use `~/.codex/skills/gstack` as a fallback. If a repo-local `.agents/skills/gstack` exists, use it only for that repo; otherwise derive paths from `GSTACK_SKILLS_ROOT` or `~/.agents/skills`. If the optional gstack runtime `bin` directory is absent, skip helper commands instead of probing a fixed path.

## Release Distribution Policy

### Mandatory offline installer harness

Before changing installer packaging, runtime paths, bundled dependencies, models, FFmpeg, Codex, release cleanup, installer size, offline behavior, or install/reinstall/uninstall QA, read and follow:

- `harnesses/offline-installer-release/README.md`
- `harnesses/offline-installer-release/manifest.md`
- `harnesses/offline-installer-release/rules/core.md`
- `harnesses/offline-installer-release/workflow.md`
- `harnesses/offline-installer-release/qa/rubric.md`
- `harnesses/offline-installer-release/runs/latest-status.md`

Update the harness run status and save artifact-backed evidence for every public installer candidate. A build-only result is not a release pass.

Public end-user distribution must be installer-first.

- Public release output belongs under `dist\release`.
- The public release artifact should be only `TF-agent-<version>-setup.exe` unless the user explicitly asks for an additional runtime pack.
- Do not distribute extracted CEP payload folders or raw payload zip files to end users. They expose the HTML/JS/ExtendScript payload directly and are only for internal QA, smoke tests, or installer payload verification.
- `package-premiere-agent.ps1` output folders and zip files are internal QA payloads. They must not be treated as final public release artifacts.
- After release cleanup, remove old smoke folders, old package folders, old package zips, and old installer outputs unless the user explicitly asks to preserve them.
- Before deleting generated artifacts, verify every computed delete target is inside the intended `dist` root and use `Remove-Item -LiteralPath`; never use broad `git clean`, `git reset --hard`, or wildcard deletion for this cleanup.

Optional runtime dependencies must be separated from the public installer.

When the user explicitly requests a self-contained, no-download installer, the runtime pack remains an internal build/QA artifact but may be embedded in the single public setup EXE through the Zip64 bootstrap workflow defined by `harnesses/offline-installer-release`. In that mode, do not publish the runtime pack as a second artifact.

- If offline or low-network distribution is needed, create a separate optional runtime pack instead of stuffing everything into a raw zip payload.
- Recommended layout:

  ```text
  dist
  |-- release
  |   `-- TF-agent-<version>-setup.exe
  `-- optional-runtime-pack
      |-- README.md
      |-- manifest.json
      |-- python\
      |-- node\
      |-- ffmpeg\
      |-- wheels\
      `-- models\
  ```

- The installer/setup center should prefer a detected local runtime pack when present, then fall back to official internet installers or package sources.
- Never include Codex login state, OpenAI API keys, user tokens, paid TTS license files, machine-specific absolute paths, or developer-only secrets in either the installer or runtime pack.
- Only include redistributable runtimes, wheels, models, or tools when their license and size are acceptable for the intended audience.

Installer behavior should remain state-driven.

- Check whether each dependency is already installed.
- Skip ready items.
- Install missing items automatically for the selected setup mode.
- Show the exact failing step and underlying error when installation fails.
- Reprint final status after setup.
