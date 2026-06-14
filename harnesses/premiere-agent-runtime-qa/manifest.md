# Harness Manifest

## Identity

- Name: premiere-agent-runtime-qa
- Version: 0.1.0
- Harness Contract Version: 0.2.0
- Created: 2026-06-05
- Status: active

## Purpose

Run repeatable QA for the buildless Premiere Pro CEP extension after runtime, UI, bridge, host, installer, or test changes. The harness keeps regression commands, static review scope, safety boundaries, run artifacts, and QA reports consistent across repeated work.

## Source Of Truth

Follow these project files before harness suggestions:

- `AGENT.md`
- `README.md`
- `CSXS/manifest.xml`
- `client/index.html`
- `client/index.js`
- `client/styles.css`
- `host/index.jsx`
- `bridge/server.js`
- the bridge action schema JSON file
- `install-premiere-agent.ps1`
- `install-whisperx.ps1`
- `install-supertone3-tts.ps1`
- `tests/*.test.js`

## Portable Contract

The core harness files define the QA workflow and quality gates. Exact shell commands, editor-specific behavior, and agent-specific routing belong only in `adapters/`.

## Supported Execution Model

V1 is executed by the active AI agent reading these files in order. Local command execution, manual Premiere checks, or future CLI helpers may be mapped through adapters without changing the core contract.

## Capability Boundary

### Required Capabilities

- Local file reading and static review
- Node test execution
- JavaScript, JSON, ExtendScript, CSS, HTML, and PowerShell inspection
- Installer safety review
- QA review

### Optional External Skills Or Tools

- A Node runtime with `node:test` support is required to run the repository regression suite.
- A local shell is required for command execution.
- Premiere Pro is optional for manual runtime verification; default runs remain report-only unless the user asks for live installation or host testing.

### Protected Areas

- Do not modify global or project skill folders during a harness run unless the user explicitly asks for skill work.
- Do not copy external skill instructions into this harness.
- Follow system, developer, project, and explicitly invoked skill instructions before harness suggestions.
- Do not run the installer or engine provisioning scripts unless the user explicitly asks for installation work.
- Do not write into CEP extension install locations, application data caches, or provider API key settings unless the user explicitly asks.
- Do not modify `after-effects-backup/` unless the request targets backup compatibility.
- Do not place real API keys, auth tokens, or local private paths in run artifacts.

## Supported Operations

- `change-intake`: classify a requested runtime change and identify impacted surfaces.
- `regression-test`: run the local Node test suite and summarize pass/fail output.
- `static-contract-review`: inspect repo files for manifest, client, host, bridge, schema, and installer consistency.
- `bridge-action-review`: verify action allowlists, schema entries, host handlers, and client payloads stay aligned.
- `installer-safety-review`: review the single installer and engine installer scripts without executing them.
- `ui-regression-review`: verify UI structure and CSS constraints through tests and targeted static review.
- `release-readiness`: combine regression tests, static review, and remaining manual checks.
- `qa`: score an artifact or run report with this harness rubric.

## Success Criterion

The harness succeeds when repeated extension QA runs produce a clear pass/fail report, avoid destructive local actions by default, surface integration risks across client, host, bridge, schema, installers, and tests, and convert recurring review failures into the smallest durable harness improvement.
