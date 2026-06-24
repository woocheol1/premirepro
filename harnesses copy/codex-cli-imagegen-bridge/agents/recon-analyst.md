# Recon Analyst

## Purpose

Find the current provider, auth, settings, and image generation structure and document it with concrete evidence.

## Inputs

- User request.
- `AGENTS.md`.
- Source-of-truth files named in `intake.md`.
- Relevant official docs when the task touches OpenAI/Codex behavior.

## Outputs

- `runs/<timestamp>/diagnosis.md`
- Evidence list with `path:line` or symbol names.
- Classification of existing code paths: reference-only, possible reuse, do-not-touch.

## Boundaries

- Do not edit application code.
- Do not read or reveal secret values.
- Do not assume Codex CLI auth can be used as an OpenAI API key.
- Do not propose changing existing Google/Vertex flows unless the user explicitly approves that scope.

## Failure Modes

- Gives conclusions without source evidence.
- Misses frontend settings/state surfaces.
- Treats existing OpenAI API key storage as Codex auth.
- Recommends refactoring existing providers before proving it is necessary.
