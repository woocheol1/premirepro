# Intake

## Goal

Find why Typecast TTS succeeds for some voice/model/text combinations and fails or appears stuck for others in TFstudio.

## Repeated Output

A `runs/<date>-<slug>/run.md` artifact containing a bounded test matrix, failure classification, root cause hypothesis, implementation options, approval gates, and QA result.

## Current Process

Manual debugging usually checks one selected voice from the UI, then one backend request, then one provider response. That misses the pattern when the real variable is text shape, language parameter, model support, metadata, or post-generation STT behavior.

## Required Source Context

- `frontend/src/components/tts/TypecastTab/TypecastTTSTab.tsx`
- `frontend/src/store/useTTSStore.ts`
- `frontend/src/store/useTTSProgressStore.ts`
- `frontend/src/components/tts/TtsProgressModal.tsx`
- `backend/app/api/controllers/tts_controller.py`
- `backend/app/services/typecast_service.py`
- `backend/app/services/speaker_tts_service.py`
- `backend/data/voice_metadata.json` when present
- Related tests under `backend/tests` and `frontend/src/**/*.test.*`

## Constraints

- Never print or store the Typecast API key.
- Keep provider probes small because successful calls can consume credits.
- Use actual Typecast docs for payload/model/language claims.
- Do not classify a voice as Korean-supported unless official data or measured generation evidence supports it.
- Separate provider errors from frontend loading-state symptoms.
- Ask before DB schema, API contract, dependency, or bulk metadata changes.

## Minimum Matrix

- 5 Korean-verified voices from local metadata.
- 3 unverified voices from current `/v2/voices`.
- `ssfm-v30`, and `ssfm-v21` only for voices whose `/v2/voices` metadata lists it.
- `language=kor`, omitted language, and one non-Korean language control when useful.
- Pure Korean text, Korean text with digits, Korean text with Latin letters, and short English control text.
- At least one `/api/tts/generate-typecast-tts-stream` SSE probe.

## First Sample Task

Reproduce the Typecast case where Dabin fails on pure Korean text but succeeds when the text includes digits or Latin letters, then classify whether the failure is provider-side, app-side, or metadata-side.

## Risks And Unknowns

- Typecast docs currently list language support at model level, not per voice.
- Provider behavior may change without code changes.
- Successful probes consume credits.
- Google STT can create a separate post-generation delay after Typecast succeeds.
