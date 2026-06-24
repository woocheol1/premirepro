# Workflow

## Phase 1: Scope And Safety

Owner: Matrix Operator
Input: user request, `intake.md`, current repo state
Output: run scope and credit budget
Validation: matrix size, external API usage, and approval gates are explicit
Retry: if the user asks for broad metadata or schema changes, stop and request approval

Check whether the task is investigation-only or implementation. Do not edit app code during matrix discovery.

## Phase 2: Voice Inventory

Owner: Matrix Operator
Input: `/api/tts/voices` path, `backend/app/services/typecast_service.py`, optional `backend/data/voice_metadata.json`
Output: Korean-verified and unverified voice candidate lists
Validation: voice IDs, names, models, emotions, and local language metadata are recorded without secrets
Retry: if `/v2/voices` is unavailable, classify the run as incomplete and use cached/local metadata only with a warning

Select at least 5 Korean-verified and 3 unverified voices unless the inventory cannot supply them.

## Phase 3: Documentation Check

Owner: Provider Boundary Analyst
Input: official Typecast docs
Output: payload contract summary
Validation: claims about `voice_id`, `model`, `language`, `models`, `emotions`, and voice language metadata cite official docs
Retry: if docs do not expose voice-level language support, write "official docs: not confirmed" instead of guessing

## Phase 4: Direct Provider Matrix

Owner: Matrix Operator
Input: selected voices, bounded text cases, Typecast API key from app settings
Output: provider matrix rows
Validation: rows include voice_id, model, language, text_kind, HTTP status, error_code, message, outcome, and elapsed time
Retry: if every case times out or fails at network/auth level, stop and classify as environment or account risk

Use shortest useful text. Do not print the API key or full headers.

## Phase 5: Application SSE Probe

Owner: UI Backend Tracer
Input: one provider-fail case and one provider-success case
Output: SSE event sequence and frontend/backend state mapping
Validation: sequence shows progress, error, complete, or timeout behavior with timestamps
Retry: if the app path differs from direct provider behavior, trace controller/service/postprocess boundary before recommending a fix

Probe `/api/tts/generate-typecast-tts-stream` with Flask test client when possible.

## Phase 6: Classification And Root Cause

Owner: Provider Boundary Analyst
Input: provider matrix, SSE probe, code trace
Output: classified voice/model/text matrix and root cause hypothesis
Validation: every failure has one classification from `qa/failure-taxonomy.md`
Retry: if a row is unknown, add one targeted probe or leave it unknown with a reason

Separate text-shape failures from voice/model failures. A voice that succeeds only when dummy digits or Latin letters are inserted is not Korean-verified by that success alone.

## Phase 7: Recommendations

Owner: UI Backend Tracer
Input: classification and project approval rules
Output: minimum fix options, recommended structure, approval gates, and verification plan
Validation: no recommendation crosses DB/schema/API/dependency/bulk metadata gates without explicit approval
Retry: if a workaround changes spoken output, mark it risky and do not recommend it as default

## Phase 8: QA Review

Owner: QA Reviewer
Input: run artifact, `qa/rubric.md`, `qa/failure-taxonomy.md`
Output: QA score and defect list
Validation: report has required sections, evidence, classifications, and residual uncertainty
Retry: if QA finds missing coverage, rerun only the smallest missing probe.

## Approval Gates

- Ask before modifying app code.
- Ask before creating or updating bulk voice metadata.
- Ask before DB schema, API contract, dependency, environment, or packaging changes.
- Ask before running a large matrix that can consume meaningful Typecast credits.

## Stop Conditions

- API key is unavailable.
- Provider or network errors prevent any meaningful matrix result.
- The user asks to stop or narrows scope.
- Secret redaction fails.
