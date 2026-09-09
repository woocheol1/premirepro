# Authentication installer copy correction

Date: 2026-09-09. Source-only correction; no public installer candidate was built or installed.

Read all six mandatory offline-installer-release harness documents before edits. The existing public candidate and its remaining disconnected-install/lifecycle gates are unchanged.

Changed install-premiere-agent.ps1 to retain the bridge directory during Copy installation. Added required preflight assets: client/license-bridge-client.js, client/license-feature-guard.js, client/license-settings.js, client/license-access-screen.js, bridge/server.js, bridge/codex-premiere-actions.schema.json, and all seven bridge/license/license-{backend,config,errors,manager,routes,state,store}.js modules. Existing Test-RequiredFiles rejects a missing asset with its full path before process shutdown begins.

Verification:
- installer-red.tap: two expected failures before source edits; actual copy omitted bridge/server.js, required list omitted license-bridge-client.js.
- installer-green.tap: 2/2 pass. Runs the real Install-WithCopy function against a fresh tiny fixture in Windows TEMP, substitutes only progress output and destructive prior-install removal, and observes every Bridge/auth file copied with tests excluded. Separately executes the actual preflight for each required missing path.
- installer-parser.txt: PowerShell parser exit 0.
- node --check tests/license-installer.test.js: exit 0.
- installer-harness-suite.tap: mandatory four-file source contract suite, 44 pass / 1 fail. Existing failure: standalone uninstall scripts are consolidated into the installer, tests/install-scripts.test.js:39. Unrelated standalone uninstall artifact left unchanged.

No actual installer invocation, process termination, runtime download, settings mutation, or release build. Public release readiness is not asserted. Root task owns installed developer payload synchronization and UI validation.
