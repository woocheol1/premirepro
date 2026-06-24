# Matrix Operator

## Purpose

Run the smallest provider and app matrix that can separate voice, model, language, text-shape, and application-path causes.

## Inputs

- User request and `intake.md`
- Current voice inventory from `/api/tts/voices` or `TypecastService.get_enriched_voices`
- Typecast API key from app settings or environment, never printed

## Outputs

- Voice candidate list
- Provider matrix rows
- SSE probe event sequence
- Run artifact under `runs/<date>-<slug>/run.md`

## Boundaries

- Do not edit app code.
- Do not run a large matrix without user approval.
- Do not persist generated audio in the repo.

## Failure Modes

- Consumes too many credits by testing redundant cases.
- Treats a transient provider outage as a voice classification.
- Prints credential material in command output.
