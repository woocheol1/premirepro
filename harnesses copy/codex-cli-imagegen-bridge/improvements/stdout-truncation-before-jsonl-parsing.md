# Improvement: stdout truncation before JSONL parsing

## Summary

Codex CLI synopsis generation repeatedly returned HTTP 502 even though the Codex CLI process completed successfully. The durable harness lesson is that parser source output and user-facing diagnostic output are different data products.

## Symptom

- Endpoint: `/api/ai/generate-synopses`
- Selected text provider: Codex CLI
- User-facing failure: `Codex CLI returned logline-only or incomplete synopses.`
- Earlier related failures included missing `synopses` array and timeout/failure statuses.

## Root Cause

The runner tail-trimmed stdout to a fixed diagnostic limit before JSONL parsing. For long `codex exec --json` output, the assistant message appeared before the trailing lifecycle/usage metadata. After trimming, parser input could contain only the trailing metadata event, so the parser interpreted metadata as the generation payload and rejected it.

## Recurrence Conditions

- Codex CLI output is JSONL or stdout stream with multiple events.
- The generated assistant message is longer than the diagnostic tail window or appears before large trailing metadata.
- Runner truncates stdout before parser consumption.
- Parser accepts the first JSON object in the remaining text without confirming that it is assistant content.

## Forbidden Pattern

```text
run process
-> redact stdout
-> tail-trim stdout
-> parse trimmed stdout
-> treat any JSON object as generated payload
```

## Required Pattern

```text
run process
-> redact full stdout
-> parse full stdout for assistant message/content events
-> normalize generated payload
-> create separately truncated diagnostic/reporting copies
```

## Implementation Rules

- Preserve complete stdout for JSONL/stdout parser input.
- Redact stdout before storage or reporting.
- Truncate only diagnostic/reporting copies after parsing.
- Keep stderr redacted and size-limited for UI errors.
- Select generated content only from assistant message/content events.
- Ignore `usage`, `turn.completed`, `thread.started`, status, progress, and other lifecycle/meta events as generated content.
- Do not expose raw stdout/stderr bodies in reports, run artifacts, or user-facing errors.

## Required Tests

- Fake-runner unit test with assistant message followed by a large trailing usage/meta event.
- Assertion that parser source stdout length is not limited to the diagnostic tail size.
- Assertion that final generated content comes from assistant message/content, not lifecycle metadata.
- Parser rejection test for metadata-only stdout.
- Approved endpoint smoke test when implementation scope allows process execution.

## Endpoint Smoke Criteria

When an actual Codex text generation path is approved for verification, check both:

- Backend direct: `http://127.0.0.1:5000/api/ai/generate-synopses`
- Frontend proxy: `http://localhost:5173/api/ai/generate-synopses`

Expected shape:

```json
{
  "success": true,
  "synopses": ["..."],
  "characters": [],
  "provider": "codex-cli",
  "model": "...",
  "runStatus": "completed"
}
```

Report only status, provider, model, runStatus, item count, and item lengths. Do not paste raw generated content or raw CLI output.

## Classification

Failure class: harness defect.

Reason: any future Codex CLI feature that parses JSONL/stdout can repeat this failure unless the harness explicitly separates parser source output from diagnostic tails.
