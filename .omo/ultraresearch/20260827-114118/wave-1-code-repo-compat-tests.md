# Wave 1: Repository compatibility and QA

## Findings

- CEP manifest declares PPRO `[14.0,99.9]`, with no feature gate; `app.version` is only reported.
- Premiere 25.6.3 is an active test fixture. A native Zoom path targets the Premiere 26 SDK but lacks completed real-host proof.
- No historical mask/tracking implementation was found; motion/keyframe work centers on commits `aa46605` and `8e1a5bb`.
- A 26-only implementation must not silently break the existing older-host contract.

## EXPAND

- Inspect `git show 8e1a5bb` for native source and payload changes.
- Audit host action dispatch for the version-gate insertion point.
- Review repo-held hybrid/CEP/native documentation for coexistence constraints.

