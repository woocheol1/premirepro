# Core Rules

- Preserve existing provider flows unless the user explicitly approves changing them.
- Treat local CLI execution as additive and adapter-owned.
- Do not treat local CLI auth/session state as a direct API credential.
- Keep image generation selection separate from local CLI auth.
- Keep browser code away from direct process execution.
- Keep provider-specific flags, auth probes, model names, stream formats, and shell behavior in adapters.
- Preserve complete parser source streams until generated content is extracted.
- Redact secrets before storing, reporting, or displaying process output.
- Truncate only diagnostic/reporting copies after parser source data has been consumed.
- Do not expose raw `{placeholder}` tokens in Codex-generated text shown to users. Reusable structure analysis must be written as natural-language generalization; template variables belong only in explicitly labeled template-variable fields or internal template metadata.
- Require approval gates before implementation that changes app code, public contracts, state flow, config, packages, DB schema, or external process execution.
