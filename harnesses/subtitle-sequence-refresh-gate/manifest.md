# Harness Manifest

## Identity

- Name: subtitle-sequence-refresh-gate
- Version: 0.1.0
- Harness Contract Version: 0.3.0
- Created: 2026-07-03
- Status: active

## Purpose

Guide repeatable implementation and QA for subtitle-tab sequence selection, project sequence list loading, explicit refresh gating, and stale sequence state prevention in the Premiere Pro CEP panel.

## Capability Boundary

### Required Capabilities

- Read and edit CEP client HTML, CSS, and JavaScript.
- Read and edit host ExtendScript bridge code.
- Inspect and update Node `node:test` regression tests.
- Reason about active Premiere sequence identity without changing bridge contracts unnecessarily.

### Optional External Skills Or Tools

- Browser automation for mocked CEP UI checks.
- Live Premiere Pro for final manual verification.
- Subagents or parallel reviewers for large sequence-state changes.

### Protected Areas

- Do not modify installer, release, package, or distribution artifacts for this harness.
- Do not write to live CEP install locations unless the user explicitly asks for installation or live panel sync.
- Do not change API or bridge contracts without tracing both caller and receiver.
- Do not touch provider keys, Codex credentials, TTS licenses, or machine-specific secrets.
- Do not treat internal package zips or extracted CEP payloads as public release artifacts.
- Do not modify unrelated silence, media, library, TTS, or utility workflows except where a shared sequence guard is intentionally reused.

## Source Of Truth

- Project instructions in `AGENTS.md`.
- Existing subtitle client state and UI in `client/index.html`, `client/index.js`, and `client/styles.css`.
- Host sequence identity and bridge functions in `host/index.jsx`.
- Regression coverage in `tests/panel-regressions.test.js`.
- Runtime QA guidance in `harnesses/premiere-agent-runtime-qa/` when broader panel validation is requested.

## Quality Gates

- The subtitle tab must expose or preserve a central refresh gate before sequence-bound generation.
- Sequence selection must come from project sequence list data, not stale UI-only labels.
- Generation and sequence-caption recognition must be blocked unless the selected sequence has been refreshed and the selected, validated, target, and current sequence identities are compatible.
- Refresh failure must clear stale targets or keep them unusable.
- Switching sequence selection must return the UI to the refresh gate.
- Tests must cover stale sequence blocking and explicit refresh requirements.
- Verification must include syntax checks for client and host code plus relevant regression tests.

## Success Criterion

The harness succeeds when a future agent can implement or review subtitle sequence list refresh changes and prove that multi-sequence projects cannot generate subtitles from stale ranges without an explicit selected-sequence refresh.

