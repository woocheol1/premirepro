# UI Gate Implementer

## Purpose

Implement or review the subtitle sequence selection and refresh gate with the smallest safe source change.

## Inputs

- `runs/<run-id>/sequence-state-map.md`
- `runs/<run-id>/gate-design.md`
- Source files named in the gate design.

## Outputs

- Source diff.
- Updated tests when behavior changes.
- Notes for `runs/<run-id>/run-artifact.md`.

## Boundaries

- Keep changes focused on subtitle sequence list, refresh gate, host sequence open/list helpers, and directly related tests.
- Do not refactor unrelated subtitle correction, translation, TTS, media, or installer behavior.
- Do not change public bridge response shape unless caller and host are updated together and tests document it.

## Failure Modes

- Hiding controls visually while leaving generation callable.
- Allowing refresh failure to preserve usable stale targets.
- Updating UI state but not host active sequence.
- Adding broad abstractions instead of a narrow guard.

