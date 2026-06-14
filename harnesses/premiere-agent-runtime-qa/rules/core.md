# Core Rules

- Rule: Keep runtime QA separate from documentation operations.
- Rule: Run the repository Node regression suite after changes touching `client/`, `host/`, `bridge/`, installers, managed engine scripts, or tests.
- Rule: Do not run install or uninstall scripts unless the user explicitly asks for installation work.
- Rule: Treat live Premiere Pro verification as manual coverage unless the user explicitly asks to perform it.
- Rule: Do not store real API keys, auth tokens, or private local credentials in run artifacts.
- Rule: Verify bridge action changes across server allowlists, JSON schema, host handlers, client payloads, and tests.
- Rule: Preserve UTF-8 without BOM for files covered by encoding tests.
- Rule: Keep `after-effects-backup/` out of runtime QA unless the request targets backup compatibility.
- Rule: Store one-time command output and findings in `runs/`, not durable rules.
- Rule: Patch the smallest durable harness file that prevents repeated QA failures.
