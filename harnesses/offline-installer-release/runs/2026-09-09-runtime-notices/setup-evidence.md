# Setup authentication notice verification

- Scope: setup-tf-agent.ps1; automatic required-step classification and final setup table only.
- Confirmed defect: a synthetic installed CLI with AuthRequired=true produced one failure under OfflineOnly (setup-auth-red.log).
- Fix: emit USER_ACTION_REQUIRED with actionable Korean/Japanese/English explanation instead of attempting install/login or recording an install failure. Language follows Windows UI culture. Keep Get-CodexStatus readiness unchanged for runtime UI.
- Preserve missing CLI and unknown authentication-probe failures with their underlying diagnostics. No offline download attempt or installer invocation occurs.
- PowerShell source stays BOM-free and ASCII-safe; localized strings use Unicode escapes because Windows PowerShell 5.1 otherwise interprets BOM-free non-ASCII scripts using the active ANSI code page.
- Verification: powershell.exe -NoProfile -ExecutionPolicy Bypass -File harnesses/offline-installer-release/runs/2026-09-09-runtime-notices/setup-auth-check.ps1 (exit 0). Parses real source and executes extracted actual functions, with synthetic component states. Four status cases, three locales, and final status output pass (setup-auth-green.log).
- Contract command: node --test tests/self-contained-installer.test.js tests/install-scripts.test.js tests/runtime-layout-install.test.js tests/tts-provider-runtime-manifest.test.js. 44 pass, 1 fail: existing install-premiere-agent.cmd violates tests/install-scripts.test.js:39. This work did not create or change that file or weaken the check (setup-contracts.log).
- Limitation: synthetic status verification is not a clean offline installation. No live CLI/authentication state, installed runtime, public ZIP, or user environment modified. Existing public ZIP does not contain this source change until rebuilt and validated.
