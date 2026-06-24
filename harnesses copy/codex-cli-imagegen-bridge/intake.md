# Intake

## Required Task Inputs

Capture these before a run:
- Requested mode: diagnosis-only, implementation-plan, verification-plan, or implementation-ready review.
- Whether application code changes are approved. Default: not approved.
- Whether 3 or more files may be changed. Default: not approved.
- Whether public API contracts may change. Default: not approved.
- Whether new env/config fields may be introduced. Default: not approved.
- Whether package or lockfile changes are allowed. Default: not allowed.
- Local CLI execution target: host daemon, backend bridge, desktop bridge, or undecided.
- Image model selection requirement: tiers `2`, `1.5`, `1`, or project-confirmed model IDs.
- Required output language and level of detail.

## Default Assumptions

- Existing cloud API and API-key provider flows remain untouched.
- Existing direct API-key settings remain separate from local CLI auth.
- Local CLI auth is used only by the local CLI adapter.
- Image generation uses the image provider/model selector, not local CLI auth.
- Model tiers `2`, `1.5`, and `1` are aliases until confirmed against official or project-local source of truth.
- No app code, DB schema, package, or lockfile changes happen during diagnosis/design runs.

## Source-Of-Truth Files

Always inspect when relevant:
- `AGENTS.md`
- local bridge reference documents named by the user
- `backend/app/models/settings.py`
- `backend/app/api/controllers/settings_controller.py`
- `backend/app/services/google_auth_service.py`
- `backend/app/utils/google_sdk.py`
- `backend/app/api/controllers/ai_controller.py`
- `backend/app/services/ai/provider_factory.py`
- `frontend/src/store/useSettingsStore.ts`
- `frontend/src/pages/Settings.tsx`
- `frontend/src/lib/aiApi.ts`
- `backend/requirements.txt`
- `frontend/package.json`

Search patterns:
- Provider/auth/image generation terms across `backend/app` and `frontend/src`.
- Settings keys for API keys, auth mode, model selection, provider selection, and image generation.
- Existing service factory, title/synopsis generation, image generation, thumbnail, and batch generation paths.

## Blocking Questions

Ask only when the answer changes approval or safety boundaries:
- Should the local CLI run from a separate local daemon, the Flask backend, or a desktop bridge?
- Is process execution from the app approved for this implementation phase?
- Should image tier selection be global, per project, per run, or per asset type?
- Are new public API endpoints approved for local CLI runs and event streaming?
- Are new config/env fields approved for CLI binary path, model/profile, or image tier?
- Is any existing provider flow intentionally allowed to change?
