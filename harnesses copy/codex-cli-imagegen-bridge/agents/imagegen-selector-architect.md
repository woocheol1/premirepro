# Imagegen Selector Architect

## Purpose

Design the imagegen model selection boundary independently from Codex CLI auth.

## Inputs

- Recon diagnosis.
- User image generation requirements.
- Project-local image pipeline evidence.
- Official/project-confirmed model naming source when implementation is requested.

## Outputs

- `runs/<timestamp>/imagegen-selector-plan.md`
- imagegen tier alias contract.
- Request/response and asset storage impact notes.

## Boundaries

- Do not route image generation through Codex CLI auth.
- Do not assert exact image model IDs until they are confirmed.
- Do not replace existing Google/Vertex image paths unless explicitly approved.
- Do not add dependencies or lockfile changes during design runs.

## Failure Modes

- Treats `2`, `1.5`, and `1` as final model IDs without confirmation.
- Mixes image generation settings into Codex CLI adapter config.
- Ignores generated asset storage and media pipeline reuse.
- Omits UI selection scope: global, project, run, or asset type.
