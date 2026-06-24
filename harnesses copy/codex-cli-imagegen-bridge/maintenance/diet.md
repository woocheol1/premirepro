# Diet Checklist

Use diet only after scan or QA identifies excessive, duplicated, or stale harness content.

Allowed without approval:
- Propose reductions under `improvements/`.
- Identify duplicated rules.
- Identify adapter details that should move out of core files.
- Identify stale examples or run artifacts.

Requires approval:
- Delete rules.
- Remove workflow phases.
- Merge or shrink roles.
- Rename or archive the harness.
- Remove adapter files.
- Apply changes that reduce behavior or verification coverage.

Never remove the parser-source preservation rule or the approval-gate discipline as part of diet work.
