# Codex Adapter

Use this adapter when running the harness from Codex in the TFstudio repo.

## Startup

1. Read `manifest.md`, `intake.md`, `workflow.md`, `rules/core.md`, and `qa/rubric.md`.
2. Check the worktree and avoid reverting unrelated changes.
3. Search existing tests and harnesses before writing anything.
4. If the run is investigation-only, do not edit app code.

## Recommended Commands

Use `rg` for discovery:

```powershell
rg -n "typecast|generate-typecast-tts-stream|TTS_PRE_PROCESS|voice_metadata|ssfm-v30|ssfm-v21" backend frontend harnesses
```

Use Python inline probes instead of persistent scripts unless the user approves executable harness code. When reading the Typecast API key, read it through app settings or environment and never print it.

For app-path verification, prefer Flask test client against:

```text
/api/tts/generate-typecast-tts-stream
```

For direct provider verification, use short requests to:

```text
https://api.typecast.ai/v1/text-to-speech
https://api.typecast.ai/v1/text-to-speech/stream
https://api.typecast.ai/v2/voices
```

## Verification

After any app code changes related to this harness, run the narrowest relevant checks:

```powershell
cd frontend; npx eslint src/components/tts/TypecastTab/TypecastTTSTab.tsx
python -m py_compile backend/app/services/typecast_service.py backend/app/api/controllers/tts_controller.py
```

Run broader tests only when the changed files or project instructions require them.

## Reporting

Report in Korean. Use `path:line` evidence for code, official Typecast links for API claims, and the classifications from `qa/failure-taxonomy.md`.
