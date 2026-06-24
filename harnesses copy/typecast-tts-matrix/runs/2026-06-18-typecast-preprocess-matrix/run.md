# Typecast TTS Matrix Run

## Request

- User request: investigate why some Typecast voice/model combinations generate while others fail or appear stuck.
- Date: 2026-06-18
- Operator: Codex
- Investigation-only or implementation-approved: investigation first; no app code edits in this run.

## Scope

- Voice groups: 5 Korean-verified voices, 4 unverified voices.
- Models: `ssfm-v30`; `ssfm-v21` for model fallback/control.
- Language modes: `kor`, omitted language, `eng` control.
- Text cases: pure Korean, Korean plus digits, Korean plus Latin, English control.
- Credit guard: short text only; stopped after the pattern repeated across all selected voices.

## Sources

- App files read:
  - `frontend/src/components/tts/TypecastTab/TypecastTTSTab.tsx`
  - `frontend/src/store/useTTSStore.ts`
  - `frontend/src/store/useTTSProgressStore.ts`
  - `frontend/src/components/tts/TtsProgressModal.tsx`
  - `backend/app/api/controllers/tts_controller.py`
  - `backend/app/services/typecast_service.py`
  - `backend/app/services/speaker_tts_service.py`
- Tests/harnesses read:
  - `backend/tests/integration/controllers/test_tts_controller_regressions.py`
  - existing `harnesses/` folder; no Typecast-specific harness existed before this one.
- Official docs checked:
  - `https://typecast.ai/docs/api-reference/text-to-speech/text-to-speech`
  - `https://typecast.ai/docs/api-reference/text-to-speech/streaming-text-to-speech`
  - `https://typecast.ai/docs/api-reference/voices/list-voices`
  - `https://typecast.ai/docs/api-reference/voices/get-voice-details`

## Voice Inventory

| bucket | count | selection rule |
|---|---:|---|
| Korean verified | 36 | local `recommended_languages/default_language` includes `kor`, excluding known unverified IDs |
| Unverified | 562 | current Typecast `/v2/voices` entries without local Korean verification |

## Matrix Results

| bucket | voice | voice_id | model | language | text_case | status | outcome | error_code | message | classification |
|---|---|---|---|---|---|---:|---|---|---|---|
| korean_verified | Dabin | tc_67ad583c7848a19031f798f7 | ssfm-v30 | kor | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| korean_verified | Dabin | tc_67ad583c7848a19031f798f7 | ssfm-v30 | auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| korean_verified | Dabin | tc_67ad583c7848a19031f798f7 | ssfm-v30 | kor | kr_digit `2026년!` | 200 | success |  |  | success |
| korean_verified | Dabin | tc_67ad583c7848a19031f798f7 | ssfm-v30 | eng | en `Hi` | 200 | success |  |  | success |
| korean_verified | Dabin | tc_67ad583c7848a19031f798f7 | ssfm-v21 | kor | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| korean_verified | Rowoon | tc_67a447d3c983ca8cea9a78ed | ssfm-v30/v21 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| korean_verified | Rowoon | tc_67a447d3c983ca8cea9a78ed | ssfm-v30 | kor/eng | digit or English control | 200 | success |  |  | success |
| korean_verified | Miso | tc_677f2ac4934cbfb52bee8a9c | ssfm-v30/v21 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| korean_verified | Miso | tc_677f2ac4934cbfb52bee8a9c | ssfm-v30 | kor/eng | digit or English control | 200 | success |  |  | success |
| korean_verified | Hwimin | tc_6747f7d2398a837cb27616a1 | ssfm-v30/v21 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| korean_verified | Minsang | tc_5c3c52ca5827e00008dd7f38 | ssfm-v30/v21 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| unverified | Jeff | tc_67512e5af2b6dbabce63f92a | ssfm-v30/v21 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| unverified | Chungah | tc_67513c5a498d6471f99d48fc | ssfm-v30/v21 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| unverified | Sanghyun | tc_69fc0cff784968297fb45daa | ssfm-v30 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| unverified | Sanghyun | tc_69fc0cff784968297fb45daa | ssfm-v21 | kor | pure_kr `안녕` | 422 | provider_error | VOICE_MODEL_NOT_SUPPORTED | voice does not support model | provider_error |
| unverified | Silas | tc_69ce0c7958c6e79cc692db32 | ssfm-v30 | kor/auto | pure_kr `안녕` | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | provider_error |
| unverified | Silas | tc_69ce0c7958c6e79cc692db32 | ssfm-v21 | kor | pure_kr `안녕` | 422 | provider_error | VOICE_MODEL_NOT_SUPPORTED | voice does not support model | provider_error |

## Text Isolation

| text case | result |
|---|---|
| `안녕`, `안녕.`, `안녕하세요.`, `테스트입니다.`, `하나 둘`, `오늘은 한국어 음성 테스트입니다.` | 500 `TTS_PRE_PROCESS_ERROR` |
| `2026`, `2026년!`, `안녕 2026`, `안녕 1`, `a안녕`, `안녕a` | success |
| `안녕!`, `안녕 #`, `안녕 (테스트)` | 500 `TTS_PRE_PROCESS_ERROR` |

## SSE Probe

| case | event sequence | elapsed | classification |
|---|---|---:|---|
| provider fail | progress -> error `음성 생성 실패 (500): TTS_PRE_PROCESS_ERROR: Pre-processing failed` | 0.1s | provider_error |
| provider success | progress -> merge progress -> STT progress -> complete -> keepalive | 2.1s | success with STT fallback |

## Diagnosis

- Symptom: Some Typecast voices look like they generate while others fail or appear stuck.
- Root cause hypothesis: Typecast currently fails provider-side on pure Korean-only text across tested voices and models. This is not primarily a selected voice, UI bucket, or v30/v21 fallback problem.
- Evidence: All tested voices failed on pure Korean-only text and succeeded when digits or Latin letters were included.
- Impact: Korean narration can fail even for locally Korean-verified voices; UI metadata alone cannot guarantee generation success.
- Risk if fixed incorrectly: Adding dummy digits/Latin text may create audible artifacts, and bulk-promoting voices without measured evidence will mislead users.

## Recommendations

- Minimum fix: surface provider error details clearly and avoid presenting untested voices as Korean-safe.
- Recommended structure: maintain measured `ko_generation_status` metadata through a separate approved metadata workflow.
- Approval gates: app code edits, DB/schema/API contract, dependencies, bulk metadata changes, large credit-consuming matrix.
- Verification plan: rerun this harness before changing Korean verified voice lists or fallback logic.

## Gate Results

- Secret redaction: pass; no API keys recorded.
- Matrix coverage: pass for investigation scope.
- Boundary classification: pass; provider-side failure pattern is separated from app SSE state.
- Output format: pass for run artifact.

## QA Result

- Score: 9/10.
- Defects: no persistent executable harness runner yet; this is a documentation harness with inline execution guidance.
- Classification: harness gap, not investigation defect.
- Required follow-up: add a dedicated script only if repeated runs become frequent and user approves executable harness code.

## Improvement Decision

- Patch harness? yes.
- Rationale: this first run exposed durable matrix dimensions and failure classifications that should become repeatable.
