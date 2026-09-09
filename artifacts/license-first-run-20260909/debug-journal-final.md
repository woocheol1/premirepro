# Debug journal: first-run account-only gate

## Task
Show only login/device activation until permission is verified; investigate visible SERVICE_ERROR. No live Premiere project edits or process termination.

## Plan
1. Completed: implemented pre-auth UI gate and corrected installer Bridge omission.
2. Completed: browser first-paint/keyboard states, real installed Bridge and source contracts verified.
3. Completed: scoped installation sync approved/executed,24 hashes verified, backups and evidence retained.

## Hypotheses and observations
- H1 UI logic only opens the settings drawer, leaving normal .shell visible: confirmed screenshot and current license-required handler.
- H2 installed payload is incomplete: confirmed current client source hashes match installed but bridge/server.js and bridge/license/license-manager.js absent; install-premiere-agent.ps1 copyExcludedEntries includes bridge.
- H3 live backend/DPAPI refused authentication: not reached; existing APPDATA/PremiereAgent/bridge-token.json absent, distinguishing from actual server denial.

## Artifacts
- artifacts/license-first-run-20260909/: promoted verification evidence and scoped development-install backup, retained.
- No temporary production instrumentation, no inspector attachment, no runtime worker/CEP process stopped.
- Any local bridge probe must use an isolated port/profile and exit after verification.

- Installed-before probe reproduced MODULE_NOT_FOUND from the actual installed license client in an isolated temp profile. No production account/session used.
- client bridge error mapping red→green proven; missing module now LICENSE_BRIDGE_MISSING with installation guidance and no local path.
- Scoped development sync script dry-run resolves all paths inside existing installation root, lists24 files and will back up changed installedfiles before writes.

- Final real installed probe: UNLINKED, allowed=false, protocol1. Both isolated temporary profiles removed; no live process left behind.
- Browser QA and retained artifacts promoted to permanent verification evidence. No temporary source instrumentation remains.
