# Codex Adapter

Use this adapter when running the harness in Codex.

## Execution Notes

- Report progress and final results in Korean.
- Use `rg` for search.
- Use `apply_patch` for manual file edits.
- Use `multi_tool_use.parallel` for independent reads/checks.
- Prefer targeted one-shot verification commands over watch mode.
- After significant frontend changes, use browser automation against the local route when the dev server is available.

## Suggested Run Command Shape

Ask Codex:

```text
$harness-manager run harnesses/frontend-shorts-workflow with this task:
<task request>
```

## Run Artifact

When using `$harness-manager run`, save a concise run note under:

```text
harnesses/frontend-shorts-workflow/runs/<YYYYMMDD-HHMMSS>/run.md
```

Include:
- Request
- RED command and failure
- Patch summary
- Verification results
- QA rubric notes
- Residual risks
