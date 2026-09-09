# Latest source offline installer candidate — 2026-09-09

## Identity and intake
- Request: commit all current changes and create latest dist.
- Version: 0.1.11; branch codex/windows-managed-runtime; no upstream configured, no push performed.
- Source SHA: 582cf858b2e874644ffa868fd704d3a40bf82cc5.
- Documentation/QA commit: 860bff6. Integrated product source: 0821d86. Packaging repair: 582cf85.
- Full existing feature scope preserved; no models or GPU dependencies dropped.

## Completed plan
1. Source review and commits: COMPLETE. All requested source/docs/QA evidence committed; common credential-pattern audit reported no real credential signatures.
2. Source contracts: COMPLETE. contracts.log: 46/46; feature-contracts.log: 163/163; root PowerShell scripts parsed. Broader preexisting panel failures documented by prior run were outside this targeted release suite and are not claimed resolved.
3. Runtime verification and assembly: COMPLETE. build-offline-split-installer.ps1; all 26,544 runtime files size/hash verified, then package-only retry used -SkipRuntimeManifestVerification for the unchanged verified pack. runtime-manifest-verification.log preserves full verification.
4. Archive/source integrity and cleanup: COMPLETE. All four extracted parts verified; ZIP64 footer verified; public directory contains one ZIP. Duplicate split outputs, extracted parts, and recreated source-audit payload removed using resolved dist containment and Remove-Item -LiteralPath.
5. Disconnected clean install, feature/lifecycle QA: BLOCKED: no clean disconnected Windows test surface supplied/available for this run; live development installation not overwritten. No installer launched against the user's live installation.

## Build and integrity
- Public ZIP: dist/release/TF-agent-0.1.11-offline-setup.zip.
- Bytes: 5,597,488,577.
- SHA-256: 89888e6bed6ce3ecc5b1af0130b1f9e9d5e95246e2429249156c9810d4d7c208.
- Setup EXE: 4,753,356 bytes. BINs: 2,095,246,592; 2,100,000,000; 1,396,633,831 bytes. All meet executable/slice limits.
- Per-part hashes: installer-set-manifest.json.
- Runtime pack: ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e; manifest bytes 9,607,729,534. This is runtime-pack size, not a freshly measured installed footprint.
- Build reached final public ZIP message, errors log empty. Integrity script exited 0; ZIP extraction and all part hashes pass.
- Compiler automatically deleted original staging after success. Independent review during compilation hash-matched eight critical original staging entrypoints (package-review.md). Recreated payload after build matched all 134 client/bridge/host/CSXS files; this latter comparison is a reproducible packaging check, not extraction of files from the Inno payload.
- Package verifier passed for actual build payload, including required licensing bridge, JavaScript and PowerShell syntax, secrets/path scan and forbidden artifacts.

## Repairs and retries
- Removed obsolete tracked install-premiere-agent.cmd, forbidden by existing test and package verifier; no production callers. Git retains recovery. No test weakened.
- Initial runtime count rejected two generated packaging/__pycache__ .pyc files. Removed only generated cache within resolved dist; no dependency/model/manifest edited. Full hash check then passed.
- Corrected test classification of internal frame candidate helper: denial rejects LICENSE_REQUIRED rather than UI-level null; recovery notification assertion retained.
- Found package excluded bridge while current installer requires it. Added explicit nine-file bridge allowlist, client license verification, syntax checks and nested node_modules rejection. Dependency closure regression passes. Interrupted obsolete assembly before final ZIP, rebuilt corrected source.
- Initial archive verification completed four hashes but source comparison encountered automatic staging removal; preserved facts here, recreated payload and reran verification successfully.

## Manual/executable evidence and limits
- Bundled Codex 0.149.0 --version and exec --help executed successfully; FFmpeg/ffprobe 8.0.1 version probes succeeded (CLI logs).
- Current run did not execute installed panel/native, Korean transcription/alignment, Cutout or Supertonic generation. Prior runtime-notices run holds local real feature artifacts; those are not clean-install evidence for this candidate.
- Reinstall settings preservation and uninstall data preservation: not run.
- Network-disabled install/progress/final component status: not run.
- Existing unsigned installer and GPU portability limitations remain.
- Size concern and component measurements: size-breakdown.md. Candidate is 248,840 bytes smaller than previous ZIP. Optional-engine architecture was proposed but not adopted without user direction.

## Verdict
BUILD PASS / ARCHIVE INTEGRITY PASS / TARGETED CONTRACTS PASS / INSTALL QA BLOCKED.
The requested latest dist candidate is produced. Full public release acceptance remains blocked until clean disconnected install, installed feature outputs and lifecycle tests pass.
