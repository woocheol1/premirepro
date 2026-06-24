# Claude Code Adapter

Runtime-specific notes only.

Use the same core workflow from `workflow.md`.

Expected behavior:
- Keep durable rules in core harness files, not Claude-specific folders.
- Do not modify `.claude/agents`, `.claude/skills`, `.claude/commands`, or project skill folders during a run.
- Store one-time run notes under `runs/<timestamp>/`.
