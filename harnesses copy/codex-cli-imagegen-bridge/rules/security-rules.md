# Security Rules

- Browser code must never directly spawn local processes.
- Do not create an arbitrary shell command API.
- Local daemon or bridge endpoints must bind to `127.0.0.1` by default.
- Apply Origin/Host checks when exposing local HTTP endpoints.
- Validate `cwd`, attachment paths, and artifact paths against the approved workspace root.
- Sanitize artifact file names.
- Apply binary allowlist or explicit user-configured binary override for local CLI providers.
- Redact API keys, bearer tokens, access tokens, auth JSON content, and secret env values from logs.
- Keep stdout/stderr tails size-limited and redacted.
- Do not tail-trim stdout before JSONL/stdout parser input is consumed. Preserve parser source stdout, redact it, and truncate only diagnostic/reporting copies after parsing.
- It is acceptable to keep stderr tails size-limited for user-facing diagnostics because stderr is not the generated-output source of truth.
- Support timeout, inactivity handling, user cancel, and child process cleanup.
- Do not store secrets in browser localStorage, generated artifacts, run notes, or QA reports.
- Treat local CLI auth files and OS credential store entries as sensitive.
