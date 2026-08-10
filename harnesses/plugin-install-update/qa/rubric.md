# QA Rubric

Score each category 0-2.

| Category | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Automatic flow | Numbered choices | Partial automation | One state-driven setup/update flow |
| Component contract | Implicit/ad hoc | Partial metadata | Versioned probes, dependencies, receipts, applicability |
| Skip behavior | Reinstalls healthy items | Some skips | All compatible items probed and skipped |
| New dependency handling | Manual full reinstall | Setup only | Setup and update share reconciliation |
| Update boundary | Runtime/user data bundled | Boundary unclear | Complete CEP payload, no unchanged runtime payload |
| Activation safety | Partial update possible | Limited recovery | Stage, verify, activate, preserve previous on failure |
| Preservation | Data/auth risk | Some checks | Settings, auth, runtime, models, caches verified preserved |
| Artifact integrity | Missing/version-only | Partial hashes | Separate lanes, matching versions, SHA-256, forbidden-file scan |
| Automated scenarios | Happy path only | Partial matrix | All ten workflow scenarios recorded |
| Manual surface QA | None | Setup or update only | Both observed through Premiere on disposable profile/VM |

## Verdict

- 19-20: release-ready when all blocking checklist items pass.
- 15-18: implementation usable but not release-ready; fix missing gate evidence.
- 0-14: contract failure; do not distribute.

Any `PARTIAL_ACTIVATION`, `ROLLBACK_DATA_LOSS`, `PUBLIC_PAYLOAD_EXPOSURE`,
credential exposure, or missing manual gate is blocking regardless of score.
