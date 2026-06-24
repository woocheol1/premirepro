# Claude Code Adapter Placeholder

This harness does not currently implement this runtime. The file exists to satisfy the portable harness adapter contract and to reserve a place for future runtime-specific notes.

If this runtime is added later:
- Keep runtime-specific auth, binary discovery, shell invocation, stream parsing, and model/profile behavior in this file.
- Do not move runtime-specific details into core harness files.
- Preserve parser source streams before diagnostic truncation.
- Redact secrets from logs, run artifacts, and reports.
