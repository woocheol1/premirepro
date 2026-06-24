# imagegen Adapter Notes

These notes are runtime-specific. Keep core harness files tool-agnostic.

## Boundary

imagegen is the image generation provider path. It is separate from Codex CLI text-provider auth and must not use Codex CLI credentials as API credentials.

When the product explicitly selects Codex CLI for image generation, the allowed interpretation is "run the approved Codex built-in imagegen bridge locally with the existing Codex CLI login session." It is not permission to call OpenAI image APIs directly, use Codex auth as an OpenAI API key, or reroute to Google API key, Vertex AI, or other existing cloud image providers.

## Model Tier Contract

User-facing selection:
- `2`
- `1.5`
- `1`

Internal alias candidates:
- `imagegen-2`
- `imagegen-1.5`
- `imagegen-1`

Do not treat these aliases as final model IDs until official or project-local source of truth confirms exact names.

Codex CLI image mode must preserve imagegen aliases such as `imagegen-2` and `imagegen-1.5`. Do not normalize them to unrelated Google/Vertex tier aliases such as `standard`, `nanobanana2`, or `pro`.

## Selection Scope

Each run must decide one scope:
- Global app default.
- Project default.
- Per generation run.
- Per asset type.

The scope must be explicit in the plan before implementation.

## Request Contract

Implementation plans should define:
- Where the selected tier is stored.
- How the selected tier reaches the backend or image generation service.
- How exact model ID resolution happens.
- How generated image assets are saved and exposed to the existing media pipeline.
- How failures, quota/cost messages, and unsupported model access are surfaced.

For Codex built-in imagegen bridge requests, also define:
- Whether the primary runner is `codex app-server` or `codex exec`.
- How selected style template text and visual category are preserved as a style contract, separate from model alias resolution and separate from cloud-provider prompt handling.
- How `imageGeneration.savedPath` is validated against safe roots.
- How `imageGeneration.result` base64 is decoded and stored when `savedPath` is absent.
- Which safe roots, if any, may be scanned for generated files.
- Which diagnostics are returned when no image artifact is recoverable.

Recommended runtime contract:
- Primary: `codex app-server --stdio --enable image_generation`.
- Auth: existing Codex CLI login session only.
- Style: pass a selected style contract when available; operationalize it into rendering medium, line quality, texture, color palette, lighting, composition, camera/framing, and realism level without replacing scene content.
- Recovery: decode `item.type == "imageGeneration"` and `item.result` base64 into the app-managed output path.
- Legacy fallback: parse `codex exec --json` stdout and scan only the managed output dir plus `~/.codex/generated_images`.
- Error: if no artifact is recoverable, return a user-facing Codex CLI imagegen/auth/capability error with non-sensitive diagnostics.

## Verification

Required checks:
- Tier `2` selects the expected configured imagegen model after confirmation.
- Tier `1.5` selects the expected configured imagegen model after confirmation.
- Tier `1` selects the expected configured imagegen model after confirmation.
- No path treats Codex CLI auth as an image API credential.
- Any Codex CLI image path uses an approved app-server/imagegen bridge contract.
- Any Codex CLI image path uses CLI auth only and requires no app API key.
- Codex CLI image paths preserve style template/category data and include it in the bridge prompt for app-server and exec fallback runs.
- Existing Google/Vertex image generation remains unchanged unless explicitly approved.
- If Codex CLI image mode is in scope, test that app-server `imageGeneration.result` base64 is accepted when `savedPath` is absent.
- Test that unsafe `savedPath` or stdout artifact paths outside safe roots are rejected.
- Test that `codex exec` inline artifact / `OUTPUT_CONTRACT_FAILED` is recovered through app-server or reported as a Codex imagegen bridge failure, not a Google provider error.
