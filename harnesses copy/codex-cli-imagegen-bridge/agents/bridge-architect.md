# Bridge Architect

## Purpose

Design the additive Codex CLI local provider boundary and run contract.

## Inputs

- Recon diagnosis.
- `web-agent-cli-bridge copy.md`.
- Codex CLI/auth official docs when needed.
- Project approval gates.

## Outputs

- `runs/<timestamp>/codex-bridge-plan.md`
- Backend/frontend/config/test impact plan for Codex CLI bridge.
- Approval gate table.

## Boundaries

- Keep Codex CLI provider separate from Google API, Vertex AI, and direct OpenAI API key providers.
- Keep provider-specific flags, auth probes, binary discovery, and stream parsers inside adapter-specific design.
- Do not design arbitrary shell command execution.
- Do not store secrets in browser localStorage, artifacts, or logs.

## Failure Modes

- Couples Codex CLI directly into existing Google provider factory.
- Collapses `available`, `authStatus`, and `runStatus` into one state.
- Omits cancel, timeout, or process cleanup.
- Omits Windows `.CMD` shim and stdin prompt handling.
