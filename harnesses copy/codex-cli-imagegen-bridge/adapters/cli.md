# Generic CLI Adapter Notes

Use this adapter for runtime-neutral local CLI bridge behavior.

## Contract

- Discover binary availability separately from auth status.
- Pass long prompts through stdin.
- Keep shell-specific invocation rules inside the adapter.
- Keep provider/model/profile/reasoning config at the adapter boundary.
- Normalize stdout/stderr/JSONL/SSE into stable run events before UI rendering.
- Preserve complete parser source streams before truncating diagnostic copies.
- Redact secrets before storage, reporting, or user-facing display.
- Keep timeout, inactivity, cancel, and process cleanup states distinct.

## Parser Source Versus Diagnostics

Parser source output is not a log tail. Do not truncate parser source output before generated content is extracted. Create a separate redacted diagnostic copy after parsing when a user-facing error or run note needs limited output.
