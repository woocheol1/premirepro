# Harness Manifest

## Identity

- Name: typecast-tts-matrix
- Version: 0.1.0
- Harness Contract Version: 0.3.0
- Created: 2026-06-18
- Status: draft

## Purpose

Classify Typecast TTS behavior by voice, model, language, text shape, and application path so TFstudio can tell the difference between provider failures, frontend loading-state bugs, backend SSE failures, STT delays, and stale voice metadata.

## Portable Contract

The core harness files are tool-agnostic. Product-specific execution behavior belongs only in `adapters/`.

## Supported Execution Model

V1 is executed by the active AI agent reading these files in order. The harness may run bounded local commands and bounded Typecast API probes, but it must not create persistent scripts, print secrets, or mutate app behavior unless a later user request explicitly approves implementation.

## Quality Gates

- Gate: Structure and semantic validation
  - Trigger: before first sample QA and after harness changes
  - Pass signal: all required harness sections exist and every workflow phase has owner/input/output/validation/retry
  - Failure signal: failing file, failing check, and next action
- Gate: Output format check
  - Trigger: before final output is accepted
  - Pass signal: report contains the 12 requested sections and a matrix table
  - Failure signal: exact missing or malformed section
- Gate: Secret redaction
  - Trigger: before saving run artifacts or final output
  - Pass signal: no API key, bearer token, cookie, or full credential value appears in output
  - Failure signal: stop, redact, and rerun the affected output
- Gate: Matrix coverage
  - Trigger: before diagnosis
  - Pass signal: at least 5 Korean-verified voices, 3 unverified voices, v30, language `kor`, auto language, and at least one app SSE probe are covered unless unavailable
  - Failure signal: explain missing coverage and classify the report as incomplete
- Gate: Boundary classification
  - Trigger: before recommendations
  - Pass signal: every failure is classified as provider_error, frontend_state_error, backend_timeout_risk, backend_postprocess_error, metadata_gap, or unknown
  - Failure signal: gather one more targeted probe or mark uncertainty explicitly

## Capability Boundary

### Required Capabilities

- Read the relevant TFstudio Typecast frontend/backend files.
- Run bounded local commands such as `rg`, Python inline probes, Flask test client requests, and py_compile/lint checks.
- Make direct Typecast API calls only when the user has requested real provider verification and the probe is credit-bounded.
- Read current Typecast official docs when payload, model, language, or voice response behavior is being judged.
- Produce QA-reviewed diagnosis and implementation options.

### Optional External Skills Or Tools

- Flask test client for `/api/tts/generate-typecast-tts-stream`.
- Python `requests` for direct `/v1/text-to-speech` and `/v2/voices` probes.
- Frontend ESLint and backend `py_compile` for touched-path verification.
- Official Typecast docs for `/v1/text-to-speech`, `/v1/text-to-speech/stream`, and `/v2/voices`.

### Protected Areas

- Do not modify global or project skill folders during a harness run unless the user explicitly asks for skill work.
- Do not copy external skill instructions into this harness.
- Follow system, developer, project, and explicitly invoked skill instructions before harness suggestions.
- Do not write API keys, full headers, cookies, or credential-like values into `runs/`.
- Do not update DB schema, API contracts, dependencies, or bulk voice metadata from a matrix run without a separate approval gate.
- Do not infer voice language support from text detection alone. Official voice metadata or measured generation evidence is required.

## Success Criterion

The harness succeeds when a fresh run can explain which Typecast failures are provider-side, app-side, metadata-side, or unknown, with enough evidence to decide whether to patch UI/backend behavior, update verified voice metadata, or escalate to Typecast support.
