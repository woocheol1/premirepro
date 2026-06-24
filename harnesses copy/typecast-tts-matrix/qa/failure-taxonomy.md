# Failure Taxonomy

Use this taxonomy for every failed or suspicious matrix row.

## provider_error

Typecast itself returned a non-2xx response, a provider error code, or a broken audio stream before usable audio was available.

Examples:

- `TTS_PRE_PROCESS_ERROR: Pre-processing failed`
- `VOICE_MODEL_NOT_SUPPORTED`
- 429 quota/rate limit
- Streaming endpoint returns 200 but ends with zero usable bytes

## frontend_state_error

The backend produced a terminal `error` or `complete` event, but the UI would keep showing a loading state, hide the error, or leave the selected voice in an invalid hidden state.

## backend_postprocess_error

Typecast succeeded, but TFstudio failed during concat, loudness normalization, duration probing, silence detection, subtitle building, DB save, or project refresh.

## backend_timeout_risk

Typecast succeeded, but a backend postprocess step can make the app look stuck because the request waits too long before `complete` or `error`.

Examples:

- Google STT request waits for a long timeout.
- FFmpeg process hangs before emitting a terminal SSE event.

## metadata_gap

The voice list or local metadata cannot justify the UI classification.

Examples:

- `/v2/voices` has models/emotions but no voice-level supported language.
- Local `recommended_languages` is missing, stale, or conflicts with the current Typecast voice name.

## unknown

Evidence is insufficient after one targeted follow-up probe. The report must say which probe is missing.
