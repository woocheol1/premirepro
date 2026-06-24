# Harness Verification

Run these checks after scaffold or improvement:

- Core files exist: `README.md`, `manifest.md`, `intake.md`, `workflow.md`.
- Required rule, adapter, QA, and maintenance files exist.
- Role cards or workflow owners exist for recon, bridge architecture, image selector, and risk review.
- Rules include provider boundaries, approval gates, core rules, and security rules.
- Adapters include the active local CLI notes, generic CLI notes, and inactive runtime placeholders required by the portable contract.
- QA includes rubric, failure taxonomy, and sample tasks.
- Core files do not require a specific runtime or global skill.
- Runtime-specific details stay in `adapters/`.
- Sample run prompt uses `$harness-manager`.
- QA rubric catches:
  - local CLI auth used as a direct API key.
  - image generation routed through local CLI auth.
  - existing provider mutation without approval.
  - unconfirmed image model IDs.
  - parser source stdout truncated before generated content extraction.
