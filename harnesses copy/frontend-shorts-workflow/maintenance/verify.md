# Verify

Harness verification checklist:
- `manifest.md` declares `Harness Contract Version: 0.3.0`.
- Core files are tool-agnostic.
- Runtime instructions are under `adapters/`.
- `qa/rubric.md` includes no-backend/no-schema/no-dependency failure criteria.
- `workflow.md` includes Recon, TDD, Patch, Verify, and QA phases.
- `templates/task.md` includes verification commands.
