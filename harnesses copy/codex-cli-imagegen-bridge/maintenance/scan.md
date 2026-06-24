# Scan Checklist

Use `$harness-manager` mode `scan` to inspect this harness for:

- Stale local CLI auth or CLI reference assumptions.
- Stale image model tier names or final model IDs.
- Missing approval gates after project rules change.
- Adapter details leaking into core files.
- Missing sample tasks or QA failure cases.
- Drift from project-local bridge reference documents.
- Missing security controls for local process execution.
- Parser source output being truncated before generated content extraction.

Do not auto-delete phases or shrink rules during scan. Propose reductions under `improvements/` first.
