# Pairing failure investigation

The user's real pairing code was not transcribed or replayed. Read-only local status initially reported UNLINKED and no session. The bridge later stopped listening; no live CEP pairing response could be inspected. Website source was not available locally. The real claim failure remains unconfirmed.

Fixed a confirmed diagnostic defect: typed network/protocol errors were replaced by generic SERVICE_ERROR copy. The manager now preserves safe error codes and messages. Contract failures identify the field, never the received value. TLS certificate failures remain protocol failures (no offline allowance) and show only an allowlisted code. Backend explicitly imports Node URL instead of depending on CEP globals; this is a compatibility hardening, not a confirmed root cause.

Validation: all 118 license tests passed; changed modules passed Node syntax checks. Real Chrome QA confirmed network/contract diagnostics are visible and tools remain locked, with no page or console errors. Screenshot inspected personally. HTTPS verify using an intentionally invalid diagnostic session against the installed backend returned the expected SESSION_EXPIRED/401 in standalone Node. This does not establish successful pairing inside Premiere.

Development installation: two changed backend files copied after backup, all 24 sync target hashes verified. Backup: ../license-first-run-20260909/installed-backup-20260909-170424-096. Premiere was not restarted, and user account/session/project files were not changed. No public installer was produced.

Remaining verification: restart Premiere after saving work, inspect web device count, then use a newly issued code once. If it fails, the displayed detailed message is required to distinguish transport/TLS/claim-contract failure. Do not infer a success-schema mismatch from generic SERVICE_ERROR alone.
