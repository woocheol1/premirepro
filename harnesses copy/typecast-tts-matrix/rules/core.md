# Core Rules

## Evidence Rules

- Treat Typecast API responses as provider evidence, not guesses.
- Distinguish direct provider behavior from TFstudio SSE behavior.
- Distinguish frontend loading-state symptoms from backend/provider failures.
- Record official docs gaps as "official docs: not confirmed".
- Do not classify voice language support from text language detection alone.

## Matrix Rules

- Keep successful provider calls short to reduce credit use.
- Cover pure Korean text, Korean plus digit, Korean plus Latin, and English control text when possible.
- Test only models listed in each voice's `/v2/voices` metadata unless the task is specifically model-fallback investigation.
- Capture `error_code` and top-level/nested `message`; do not collapse provider failures to `HTTP 500`.
- A voice that succeeds only with dummy digits or Latin letters is still not proven safe for Korean narration.

## Safety Rules

- Never print or persist API keys, full request headers, cookies, or credentials.
- Do not write generated audio into the repo.
- Do not update voice metadata, DB schema, API contracts, dependencies, or packaging from a matrix run without approval.

## Classification Rules

- `success`: audio bytes or app `complete` event was produced.
- `provider_error`: Typecast returned a non-2xx error or broken stream before usable audio.
- `frontend_state_error`: backend emitted `error` or `complete`, but UI would remain loading or hide the result.
- `backend_timeout_risk`: backend is waiting on postprocess/STT/concat/DB longer than provider generation.
- `metadata_gap`: official or local metadata is missing or stale enough to prevent confident classification.
- `unknown`: evidence is insufficient after one targeted follow-up probe.
