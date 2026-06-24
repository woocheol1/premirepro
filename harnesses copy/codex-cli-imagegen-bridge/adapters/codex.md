# Codex Adapter

This adapter is product-specific. Keep these details out of core harness files.

## Boundary

Codex CLI is a local CLI execution provider. It is not a replacement for existing cloud API, API-key, or image generation providers.

Codex auth must not be treated as a general OpenAI API credential. For direct OpenAI API calls, use the app's existing API-key path or a separately approved credential flow.

## Source Notes

Use `adapters/codex-cli.md` as the detailed project-local adapter notes for:
- auth status
- binary discovery
- Windows `.CMD` handling
- stdin prompt passing
- JSONL stream parsing
- stdout preservation before parsing
- stderr diagnostic redaction
- timeout/cancel/process cleanup

## Required Regression

Every Codex JSONL implementation must include a fake-runner regression where:
- assistant content appears before a large trailing `usage` or lifecycle event
- stdout remains available in full to the parser
- metadata events are not accepted as generated content
- raw generated text and raw CLI output are not pasted into reports
