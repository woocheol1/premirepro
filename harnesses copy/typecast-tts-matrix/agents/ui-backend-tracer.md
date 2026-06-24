# UI Backend Tracer

## Purpose

Trace TFstudio Typecast generation from UI state through SSE events to backend service and postprocess stages.

## Inputs

- `frontend/src/components/tts/TypecastTab/TypecastTTSTab.tsx`
- `frontend/src/store/useTTSStore.ts`
- `frontend/src/store/useTTSProgressStore.ts`
- `frontend/src/components/tts/TtsProgressModal.tsx`
- `backend/app/api/controllers/tts_controller.py`
- Backend SSE probe output

## Outputs

- Frontend state-flow summary
- Backend SSE event-flow summary
- Loading-state and timeout-risk classification

## Boundaries

- Do not diagnose provider voice support from UI labels alone.
- Do not patch frontend/backend code during investigation-only runs.

## Failure Modes

- Treats a provider error as a frontend loading bug.
- Misses a backend postprocess wait after Typecast succeeds.
- Ignores selected hidden voice state after verified/unverified tab switching.
