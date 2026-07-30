# Sequence State Mapper

## Purpose

Trace how the subtitle tab discovers, caches, validates, and reuses Premiere sequence state.

## Inputs

- User request.
- `client/index.html`
- `client/index.js`
- `host/index.jsx`
- Relevant tests under `tests/`

## Outputs

- `runs/<run-id>/sequence-state-map.md`

## Required Findings

- Current active sequence source.
- Project sequence list source.
- Sequence identity fields and fallback order.
- UI selection state.
- Last refreshed or validated sequence state.
- Subtitle target sequence state.
- Generation and sequence-caption recognition guards.
- Busy, failure, and retry paths.

## Boundaries

- Do not edit files.
- Do not infer host behavior without a code reference or documented manual check.
- Do not collapse current, selected, target, and validated sequence into one concept.

## Failure Modes

- Missing a hidden auto-refresh path that bypasses the gate.
- Treating sequence name as unique when stronger identity exists.
- Ignoring history restore or prior result reuse.

