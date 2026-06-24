# Claude Code Adapter

This harness is portable source. Do not create `.claude/` files unless the user explicitly asks for a Claude Code export.

## Mapping

- Use the current conversation as the orchestrator.
- Store run artifacts under `runs/`.
- Keep Rednote-specific browser evidence in run notes, not in global instructions.

## Boundary

Authenticated browsing, cookie use, package installation, and runtime exports require explicit user approval.
