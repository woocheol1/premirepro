# Verification Plan

## Local CLI Detection

- Binary discovery command/check:
- Version probe:
- Version probe timeout budget and override:
- Windows `.CMD` path handling:
- PATH/PATHEXT behavior:

## Local CLI Auth Status

- auth status check:
- Auth/status probe timeout budget and override:
- Missing/expired/unknown behavior:
- No secret exposure check:

## Local CLI Run Stream

- Prompt via stdin:
- Text generation timeout budget and override:
- Slow-machine fake-runner timeout propagation:
- JSON/stdout parser:
- Full stdout preserved before parser:
- Assistant message/content selected as generated output:
- Trailing usage/meta events ignored:
- Long JSONL stdout plus trailing usage/meta regression:
- SSE or event envelope:
- stderr redaction:
- stdout diagnostic redaction/truncation after parsing:
- empty response handling:

## Local CLI Endpoint Smoke Checks

- Backend direct endpoint:
- Frontend dev proxy endpoint:
- Expected response shape:
- Actual status/runStatus/provider/model:
- Generated item count and lengths only:
- Raw output body not logged:

## Settings-Based Text Routing

- In-scope text endpoints:
- Legacy frontend payload provider value:
- Local CLI setting checked before Google API key validation:
- Google API key absent in local CLI mode:
- Response shape preserved for existing UI consumers:
- Existing Google mode still exercises the Google path:
- Reference/direct-analysis endpoints classified as text generation or external data retrieval:

## Reasoning Effort Routing

- Title generation passes `model_reasoning_effort=low`:
- Synopsis generation passes `model_reasoning_effort=low`:
- Script generation passes `model_reasoning_effort=medium`:
- Script-tab text analysis/expansion endpoints pass `model_reasoning_effort=medium`:
- Imagegen passes `model_reasoning_effort=high` only when an approved Codex/CAI image path exists:
- Imagegen remains separate from Codex CLI auth/text-provider settings:
- Shared runner default was not changed to mask missing per-service policy:

## Process Lifecycle

- timeout:
- first-run latency:
- inactivity:
- cancel:
- child process cleanup:
- Windows `.cmd` process-tree cleanup:
- repeated run behavior:

## Workspace And Artifact Safety

- cwd inside workspace:
- attachment path validation:
- artifact path validation:
- artifact preview sandbox:

## imagegen Selector

- Tier `2` selected:
- Tier `1.5` selected:
- Tier `1` selected:
- Codex/CAI imagegen path, if present, uses reasoning effort `high`:
- No Codex CLI auth fallback is used for image generation:
- exact model ID confirmation:
- request payload/response shape:
- generated asset storage:

## Existing Provider Regression

- Google API key mode:
- Vertex AI mode:
- OpenAI API key settings:
- Existing image generation paths:

## Final Readiness Statement

- Ready / not ready:
- Evidence:
- Remaining risk:
