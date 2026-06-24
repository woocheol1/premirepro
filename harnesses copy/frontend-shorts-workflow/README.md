# Frontend Shorts Workflow Harness

This harness guides repeated frontend TDD work for the TFstudio shorts project workflow under `/projects/shorts/:id`.

It keeps shorts work separate from the existing longform/direct workflow, protects the no-backend/no-schema boundary, and makes local draft data handoffs explicit across `영상 리스트`, `SRT 자막`, `장면 선택/분할`, and `내보내기`.

Use `$harness-manager` for:
- `run`: execute a specific shorts workflow task.
- `qa`: review a completed run against the rubric.
- `improve`: patch this harness after QA finds repeatable gaps.
- `scan`: check harness health and contract drift.
