# Core Rules

- A subtitle generation action may only run for a selected sequence that was explicitly refreshed.
- Treat selected, current, target, and validated sequence identity as separate state until code proves they match.
- Prefer `sequenceID` when available; otherwise use the strongest existing local identity pattern and document the fallback.
- Sequence name alone is not enough for safety when stronger identity fields exist.
- Changing the selected sequence must clear or disable previously refreshed subtitle targets.
- Refresh failure must fail closed: no stale generation, no previous-sequence result reuse, no duplicate busy action.
- Host bridge additions must be covered on both caller and receiver sides.
- UI gating is not sufficient by itself; generation and caption-recognition functions must enforce the same guard.
- History restore must not revive a result from a different current project or sequence.
- Keep live install sync separate from source implementation unless the user explicitly asks for it.

