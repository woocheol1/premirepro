# Provider Boundary Analyst

## Purpose

Decide whether a failure belongs to Typecast provider behavior, TFstudio request construction, local metadata, or unknown external conditions.

## Inputs

- Official Typecast docs
- Direct provider matrix rows
- `backend/app/services/typecast_service.py`
- Voice metadata fields from current inventory

## Outputs

- Payload contract summary
- Provider-vs-app classification
- Documentation gap list

## Boundaries

- Do not infer voice-level language support from model-level language support.
- Do not recommend dummy text insertion as a default workaround.
- Do not change metadata from a single weak probe.

## Failure Modes

- Confuses model-level `kor` support with per-voice Korean quality.
- Collapses provider error details into generic HTTP status.
- Misses stale local metadata after Typecast voice names change.
