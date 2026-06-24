# Codex CLI Adapter Notes

These notes are runtime-specific. Keep core harness files tool-agnostic.

## Boundary

Codex CLI is a local CLI execution provider authenticated by the user's Codex CLI login session. It is not a replacement for Google API, Vertex AI, or direct OpenAI API key providers.

Codex auth must not be treated as a general OpenAI API credential. For Codex CLI imagegen bridge work, the app must not call direct OpenAI image APIs; it must execute the local Codex CLI/app-server process and use the CLI-authenticated artifact stream.

## Auth Modes

Expected modes:
- `existing-session`: check with `codex login status`.
- `browser-login`: user runs or triggers `codex login`.
- `device-login`: user runs or triggers `codex login --device-auth`.
- `api-key`: only when explicitly approved for Codex CLI login flow.
- `access-token`: only for trusted/private automation when explicitly approved.

TFstudio Codex imagegen bridge default:
- Supported auth source is the existing Codex CLI login session.
- Do not add or require OpenAI API keys, Google API keys, Vertex credentials, or app-managed Codex tokens for image generation.

## Detection

Discovery order:
1. App config binary override.
2. Process `PATH`.
3. Windows `PATHEXT`.
4. `%APPDATA%\npm\codex.CMD` and related npm shim candidates.
5. `codex --version` or equivalent version probe.

Keep binary override allowlisted and explicit.

## Run Contract

Preferred MVP contract:
- Create run with provider `codex`.
- Resolve workspace root and `cwd` inside workspace.
- Build args in the adapter.
- Send prompt through stdin.
- Stream stdout/stderr through normalized events.
- Support cancel, timeout, inactivity handling, and cleanup.

Keep these statuses separate:
- `available`: CLI detected.
- `authStatus`: Codex session/auth status.
- `runStatus`: queued/running/succeeded/failed/cancelled/timed_out.

## Endpoint Routing Diagnostics

When a UI reports `Codex CLI local provider is selected.` with HTTP 400, do not start by relogging Codex. First classify which boundary emitted the error:

1. Check Codex discovery separately: `available` and `authStatus` only prove the local CLI can be found and the session is usable.
2. Trace the failing endpoint from frontend call to controller/service and classify the operation as text, imagegen, or Google-only.
3. If the selected path is Codex text or Codex imagegen, confirm the controller branches on `google_auth_mode == codex_cli` before any unnecessary `get_google_api_key_or_runtime_token()` call.
4. If the operation is image generation, confirm the selected path calls `generate_codex_image_bytes` or another approved Codex imagegen bridge before Google/Vertex key validation.
5. If the operation is Google-only, keep the Google credential requirement and explain that Codex CLI auth is not a substitute.

Failure pattern to prevent:

```text
Codex CLI status is ok
-> endpoint still calls get_google_api_key_or_runtime_token()
-> helper returns no key because google_auth_mode=codex_cli
-> UI shows 400 "Codex CLI local provider is selected."
-> root cause is provider-routing order, not Codex login
```

Regression coverage required for routed endpoints:
- In Codex auth mode, a fake Google key lookup must fail the test if it is called before the Codex route.
- A text endpoint test must prove the Codex text service is called.
- An image endpoint test must prove `generate_codex_image_bytes` or the approved imagegen bridge is called.
- A normal Google/Vertex mode test must prove the existing credential path still runs when selected.
- User-facing Codex bridge failures must preserve `provider`, `runStatus`, safe stdout/stderr tails, and managed `outputPath` or `outputDir` diagnostics when available.

## Reasoning Effort Policy

Do not rely on the shared runner default as the product policy for every task. Each approved generation service must pass its own explicit `model_reasoning_effort` value:

- Title generation: `low`.
- Synopsis generation: `low`.
- Script generation and script-tab text analysis/expansion: `medium`.
- Image generation/imagegen, only if an approved Codex/CAI image path exists: `high`.

Imagegen reasoning policy is separate from Codex CLI auth. Do not route image generation through Codex CLI text-provider settings just to satisfy the `high` policy. If the app has no approved Codex/CAI image generation runner, record that as boundary evidence and leave existing image provider/model selection intact.

## Timeout And Slow Machine Budget

Do not tune Codex CLI execution only against a fast development machine. The adapter must tolerate slow Windows process startup, npm shim startup, first-run Codex initialization, and slower model response time.

Minimum runtime acceptance criteria:
- Version probe default is at least 15 seconds and can be extended by configuration or environment.
- Auth/status probe default is at least 30 seconds and can be extended by configuration or environment.
- Text generation run default is a task budget, not an interactive probe budget. Use at least 300 seconds unless the feature has a stronger task-specific budget.
- Title generation must not keep a 60 second fast-machine default when other Codex text generation paths use longer budgets.
- Timeout diagnostics must report Codex CLI timeout/runStatus and must not be reclassified as missing Google API key.
- A slow-machine fake-runner regression must verify the effective timeout passed to `communicate`.
- Windows `.cmd` or `.bat` wrapper timeouts must clean up the process tree, not only the wrapper process.
- Parser source stdout and user-facing diagnostic tails remain separate; timeout/log diagnostics may be trimmed only after parser input is preserved.

## Stream

If using `codex exec --json`, parse line-delimited JSON in the adapter and normalize to app events. If JSON is unavailable or incompatible, treat stdout as text events and record the limitation.

## Built-In imagegen Artifact Contract

When an approved product path uses Codex CLI to run built-in image generation, do not assume `codex exec --json --enable image_generation` will expose a readable image file. In non-interactive runs it can return an inline image artifact or assistant text while creating no fresh file under `~/.codex/generated_images`.

Preferred contract:
- Use `codex app-server --stdio --enable image_generation` for built-in image generation.
- Rely on the existing Codex CLI login session; do not pass API keys or provider credentials.
- Send JSON-RPC `initialize`, `initialized`, `thread/start`, then `turn/start`.
- Include the imagegen skill input if available, plus a text prompt that requests exactly one image and forbids shell/API fallbacks.
- Include the selected image style contract when the app has style template/category data. The bridge prompt must operationalize that contract into rendering medium, line quality, texture, color palette, lighting, composition, camera/framing, and realism level while preserving the scene content.
- Watch `item/completed` messages with `item.type == "imageGeneration"`.
- Prefer a safe `savedPath` only when it is inside an allowed output root.
- If `savedPath` is absent, decode `item.result` as base64 image data and write it to the app-managed output path.
- Treat `turn/completed` without an imageGeneration result as bridge failure, not as Google/Vertex fallback.

Compatibility fallback:
- Keep a defensive `codex exec --json` parser only as a fallback or legacy path.
- It may scan only safe roots: the app-managed output directory and `~/.codex/generated_images`.
- It may parse stdout JSONL for artifact paths, markdown image links, file URIs, and generated image containers.
- It must reject paths outside safe roots.
- It must surface diagnostics such as `runStatus`, selected path source, stdout/stderr tails, and app-server event tail without exposing secrets.

Failure pattern to prevent:

```text
codex exec image_generation returns inline artifact
-> no readable local path or fresh ~/.codex/generated_images file exists
-> bridge reports OUTPUT_CONTRACT_FAILED
-> UI shows 502 even though built-in image generation produced image bytes
```

Durable rule:
- For new Codex CLI image connections, verify app-server `imageGeneration.result` or `savedPath` before shipping.
- Never "fix" this by routing Codex CLI image mode to Google API key, Vertex AI, OpenAI API key, or tier aliases such as `standard`, `nanobanana2`, or `pro`.

### Style Contract Preservation

For Codex CLI imagegen runs, style selection is part of the image request contract, not a Google/Vertex-only enhancement.

Durable rule:
- Preserve style template id, style prompt/template text, and visual category from UI payload to backend service.
- Convert style template/category into a Codex imagegen style contract before calling the bridge.
- Put the style contract before the final image prompt in both `codex app-server` and `codex exec` prompts.
- State that the selected style controls rendering medium, line quality, texture, color palette, lighting, composition, camera/framing, and realism level.
- State that the style contract must not replace the scene subject/action/layout from the image prompt.
- Do not normalize `imagegen-*` to Google/Vertex aliases or route style handling through Google/Vertex provider code.

Verification required for future style work:
- Unit test Codex bridge prompt includes the style contract.
- Unit test service calls pass style contract to `generate_codex_image_bytes` / `generate_codex_inline_image_part`.
- Frontend test selected style fields survive Codex CLI direct, batch, regenerate, and soften-regenerate flows.

### JSONL Parsing Rules

- Preserve the complete stdout stream for parser input. Do not tail-trim stdout before JSONL parsing.
- Apply secret redaction to stdout, but only truncate copies used for logs, UI diagnostics, run notes, or reports after parsing.
- Treat only assistant message/content events as final generated output candidates.
- Ignore lifecycle and metadata events such as `thread.started`, `turn.completed`, `usage`, status, and progress events when selecting generated content.
- Trailing usage or metadata events must not be allowed to displace or erase the assistant message.
- Keep stderr redacted and size-limited for user-facing diagnostics; stderr tails are not parser source-of-truth.
- Add a regression test with long JSONL stdout where a large trailing usage/meta event follows the assistant message.

Failure pattern to prevent:

```text
assistant message appears earlier in JSONL stdout
-> runner tail-trims stdout
-> only trailing usage/meta JSON remains
-> parser reads metadata as payload
-> endpoint returns parse failure even though Codex succeeded
```

## Windows

If the detected binary is `.CMD` or `.BAT`, normalize invocation through `cmd.exe /d /s /c` and handle quoting carefully. Prompt must go through stdin to avoid Windows command line length and quoting issues.

## Security

- Bind local daemon/bridge to `127.0.0.1`.
- Apply Origin/Host checks.
- Validate workspace paths.
- Redact secrets from stderr/stdout tails.
- Do not expose arbitrary shell command execution.
- Do not store Codex auth file contents in run artifacts.
