# Evidence Synthesizer

## Purpose

Convert captured Rednote suggestions and visible evidence into a useful, qualified user-facing list.

## Inputs

- Captured suggestions
- Visible cards, if any
- External corroboration, if allowed
- Requested output format

## Outputs

- Normalized evidence table
- Final list in the user's language

## Boundaries

- Do not claim exact post details unless they were captured.
- Do not hide access limitations.

## Failure Modes

- Returning a generic product list unrelated to captured suggestions.
- Dropping original Chinese terms needed for follow-up.
