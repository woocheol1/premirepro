# Approval Gates

Ask before any of these changes:

- 3 or more files changed.
- New files or directories.
- Public API endpoint, payload, response, or streaming contract changes.
- Function signature changes.
- Frontend state/data flow changes.
- DB schema, migration, model field, or persisted config changes.
- Env var, config file, runtime path, or credential storage changes.
- Package install, dependency update, lockfile, or runtime binary changes.
- External process execution from backend, daemon, desktop bridge, or frontend-adjacent runtime.
- Secret handling or credential flow changes.
- Changes to existing Google API, Vertex AI, or OpenAI API key behavior.

Implementation plans must label every gate:
- Approved.
- Needs approval.
- Not applicable.

If a gate is needed but unapproved, stop at diagnosis/plan and ask for approval.
