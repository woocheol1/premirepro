# Typecast TTS Matrix Harness

This harness makes Typecast TTS failures repeatable instead of anecdotal. It is for TFstudio cases where some Typecast voices, models, languages, or text shapes appear to work while others fail or look stuck.

## Use When

- A Typecast voice/model generates audio for one text but fails for another.
- Korean verified and unverified voice buckets need evidence-based classification.
- A frontend loading symptom must be separated from provider, backend SSE, STT, or metadata issues.
- The team needs a fresh matrix before editing voice metadata or generation logic.

## Output

Each run must produce:

1. A voice inventory summary.
2. A bounded test matrix with status, error code, and final classification.
3. A provider-vs-app diagnosis.
4. A safe recommendation with approval gates.
5. A QA result using `qa/rubric.md`.

## How To Run

1. Read `manifest.md`.
2. Fill the run scope from `intake.md`.
3. Follow `workflow.md`.
4. Use `templates/run-artifact.md` for `runs/<date>-<slug>/run.md`.
5. Validate the final report with `qa/rubric.md`.

Do not print, store, or commit API keys. Matrix probes must use the shortest useful text and stop when the pattern is proven.
