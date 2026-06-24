# QA Rubric

Score each area 0-2.

## 1. Evidence Quality

0: Claims are made without code or docs evidence.

1: Some evidence is cited, but key provider/image paths are missing.

2: Current structure is supported by `path:line` or symbol evidence across backend, frontend, config, and relevant docs.

## 2. Existing Provider Isolation

0: Plan replaces or mutates existing cloud API or API-key flows without explicit approval.

1: Mostly additive, but has unclear coupling to existing provider internals.

2: Existing flows are preserved and used only as references or explicitly approved reuse points.

## 3. Local CLI Boundary

0: Treats local CLI auth as a general API key or image API credential.

1: Local CLI is separate in concept, but adapter/run/auth details leak into unrelated layers.

2: Local CLI is modeled as an additive local provider with adapter-contained auth, binary, args, stream, and process lifecycle.

## 4. Image Selector Boundary

0: Routes image generation through local CLI auth or hardcodes unconfirmed model IDs.

1: Image generation is separate, but tier scope or exact model confirmation is unclear.

2: Image generation uses separate tier aliases `2`, `1.5`, and `1`, with confirmation step and request/storage impact documented.

## 5. Approval Gate Discipline

0: Crosses approval gates without marking them.

1: Approval gates are named but not tied to files/contracts.

2: Every env/config/API/state/package/process/file-count gate is classified before implementation.

## 6. Security Coverage

0: Omits local process execution or secret handling risks.

1: Mentions security but lacks concrete path/origin/redaction/cancel controls.

2: Covers localhost binding, Origin/Host checks, workspace path validation, binary allowlist, redaction, timeout, cancel, and cleanup.

## 7. Verification Completeness

0: No actionable verification plan.

1: Verifies happy path only.

2: Verifies local CLI detect/auth/run stream, shell shim behavior, cancel/timeout, image tiers, and existing provider regression.

## 8. Endpoint Provider-Routing Order

0: Treats `Codex CLI local provider is selected.` as a login/setup failure without tracing the endpoint, or lets a Codex-selected path call `get_google_api_key_or_runtime_token()` before its Codex route.

1: Separates Codex status from endpoint routing, but only covers text endpoints or omits imagegen/Google-only classification.

2: Classifies every in-scope endpoint as text, imagegen, or Google-only; proves Codex text routes call their Codex text service before Google key validation; proves Codex image routes call `generate_codex_image_bytes` or an approved bridge before Google/Vertex key validation; and proves Google/Vertex mode still uses the existing credential path.

## 9. Imagegen Bridge Diagnostics

0: Codex imagegen failures are surfaced as missing Google API key, generic 400, or hidden server errors.

1: Codex imagegen failures identify the provider, but diagnostics are incomplete or unsafe.

2: Codex imagegen failures return `provider`, `runStatus`, and safe diagnostics such as stdout/stderr tails, managed `outputPath` or `outputDir`, exit code, timeout status, or app-server status without exposing secrets.

## 10. JSONL Parser Safety

0: Parser input may be tail-trimmed, or metadata events such as `usage` or lifecycle completion can be treated as generated output.

1: Parser distinguishes assistant output from metadata, but lacks long-stdout regression coverage or endpoint/proxy smoke criteria.

2: Full stdout is preserved for parser input, diagnostics are truncated only after parsing, assistant content is the only generated-output candidate, trailing usage/meta events are ignored, and long JSONL stdout regression plus approved endpoint/proxy smoke checks are defined.

## 11. User-Visible Output Hygiene

0: Codex-generated text shown in the app can expose raw `{placeholder}` tokens, source-specific template leakage, or internal schema wording.

1: Prompts discourage placeholder leakage, but there is no defensive normalization or UI/test coverage.

2: User-visible Codex output is natural language, reusable structure analysis avoids source-specific nouns unless explicitly requested, template variables are isolated to template metadata, and regression coverage fails if display text contains raw `{...}` tokens.

## Required QA Findings

Flag as failure if any are true:
- Local CLI auth is proposed as a replacement for a direct API key.
- Existing provider behavior is changed without explicit approval.
- Image generation is routed through local CLI auth.
- Image model IDs are asserted without source confirmation.
- Browser code directly spawns local processes.
- Secret values are logged, stored in localStorage, or included in run artifacts.
- No approval gate table is present for implementation plans.
- A routed Codex endpoint returns 400 only because `get_google_api_key_or_runtime_token()` reports `Codex CLI local provider is selected.`
- Codex CLI `available`/`authStatus` is used as a substitute for endpoint-level `runStatus` or routing verification.
- A text endpoint selected for Codex mode reaches Google key validation before the Codex text service.
- An image endpoint selected for Codex imagegen reaches Google/Vertex key validation before `generate_codex_image_bytes` or another approved bridge.
- Codex imagegen bridge failures are reclassified as missing Google/Vertex credentials.
- CLI stdout is truncated before parser input is consumed.
- JSONL parser treats `usage`, lifecycle completion, startup, or other lifecycle/meta events as generated content.
- User-visible Codex output exposes raw `{placeholder}` tokens instead of natural-language generalized text.

## Required Regression Tests

For every newly routed endpoint in this harness scope, require:
- A Codex-mode regression where Google key lookup raises if called too early.
- A text route regression proving the Codex text service is called when selected.
- An image route regression proving `generate_codex_image_bytes` or the approved imagegen bridge is called when selected.
- A Google/Vertex route regression proving the existing credential path remains intact when selected.
- A user-facing error regression proving Codex bridge failures preserve `provider`, `runStatus`, and safe diagnostics instead of returning a missing Google key message.
