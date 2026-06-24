# Local CLI Image Model Bridge Harness

This harness guides repeated planning, implementation-readiness, QA, and improvement work for adding a selected local CLI text provider and a separate image model selector to TFstudio.

The goal is to keep existing cloud API and API-key based flows intact while designing additive local CLI bridge behavior. Image generation must stay separate from local CLI auth and route through the image provider/model selector.

Use `$harness-manager` for:
- `run`: produce a diagnosis, boundary design, implementation plan, or verification plan.
- `qa`: review a completed harness run against the rubric.
- `improve`: update this harness after QA finds repeatable gaps.
- `scan`: inspect this harness for drift, missing gates, or stale adapter notes.

Do not use this harness to directly patch application code unless the run request explicitly approves implementation after diagnosis and approval gates are complete.
