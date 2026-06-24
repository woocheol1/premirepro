# Workflow

## Phase 1: Recon

Owner: Recon Analyst

Output artifact:
- Current structure evidence with `path:line` references.

Actions:
- Locate existing cloud API, API-key, auth, and image generation call paths.
- For text-provider bridge work, trace frontend entrypoint -> API wrapper/fetch -> controller -> service for every in-scope text generation endpoint.
- Classify each path as reference-only, possible reuse, or do-not-touch.
- Identify frontend settings/state surfaces that might need additive UI.
- Confirm current dependency and env/config surfaces.

Handoff to Architecture:
- Evidence includes file paths, symbols, and coupling notes.
- Existing flows that must remain untouched are named.

## Phase 2: Boundary Architecture

Owner: Bridge Architect

Output artifact:
- Local CLI bridge boundary decision.

Actions:
- Define the local CLI as an additive provider, not as a replacement for existing AI providers.
- When existing frontend payloads intentionally keep a legacy provider value, define the backend settings-based routing point and confirm it runs before cloud API key validation.
- Choose target execution shape: local daemon, Flask bridge, or desktop bridge.
- Define statuses: `available`, `authStatus`, `runStatus`.
- Define run contract: prompt via stdin, event stream, cancel, timeout, stderr tail redaction.
- Identify where provider-specific args and stream parser belong.

Handoff to Image Selector:
- Local CLI bridge contract explicitly excludes using local CLI auth as image API credentials. If image generation is in scope, it must be defined as a separate approved imagegen bridge contract that runs the local Codex CLI/app-server with the existing CLI login session.

## Phase 3: Image Selector Architecture

Owner: Image Selector Architect

Output artifact:
- Image model selector decision.

Actions:
- Define image generation as a separate provider/model selection.
- Represent user-facing model choice as tier alias `2`, `1.5`, or `1`.
- Require confirmation of exact model IDs before implementation.
- Decide whether selection is global, per project, per run, or per image task.
- Define request/response impact and storage location for generated assets.

Handoff to Approval:
- Image model tier contract is separate from local CLI auth and existing providers.

## Phase 4: Approval Gates

Owner: Risk Reviewer

Output artifact:
- Approval gate list.

Actions:
- Mark all approval gates:
  - 3 or more files changed.
  - New files or directories.
  - Public API endpoint or payload changes.
  - State management/data flow changes.
  - Config/env changes.
  - DB schema or migration impact.
  - Package/lockfile changes.
  - External process execution.
  - Secret storage or credential handling.
- Stop before implementation if any unapproved gate is required.

Handoff to Implementation Plan:
- Each gate is labeled approved, needs approval, or not applicable.

## Phase 5: Implementation Plan

Owner: Bridge Architect

Output artifact:
- Backend/frontend/config/test change plan.

Actions:
- Propose minimal files/modules for the local CLI bridge.
- Propose minimal files/modules for image model selection.
- Name existing helpers to reuse.
- Keep unrelated refactors separate as additional findings.
- Define rollout order: health/detect first, run stream second, image selector third.

Handoff to Verification:
- Plan includes exact verification targets for each behavior.

## Phase 6: Verification Plan

Owner: Risk Reviewer

Output artifact:
- Verification plan.

Actions:
- Define checks for CLI binary discovery and auth status.
- Define shell shim and PATH/PATHEXT checks.
- Define stdin prompt and JSON/SSE stream checks.
- Define JSONL parser checks that preserve full stdout before parsing, ignore trailing usage/meta events, and use only assistant content as generated output.
- Define endpoint/proxy smoke checks for approved text generation paths; unit parser tests alone are not sufficient for readiness.
- Define one routing regression per in-scope text endpoint: local CLI setting requires no Google API key, while normal Google mode still uses the existing Google path.
- Define cancel, timeout, process cleanup, and redaction checks.
- Define image tier selection checks.
- Define regression checks for existing provider behavior.

## Phase 7: QA

Owner: Risk Reviewer

Output artifact:
- QA summary against `qa/rubric.md`.

Actions:
- Score evidence, boundaries, approval gates, adapter isolation, and verification completeness.
- Classify failures as output defect, harness defect, or scope defect.
- Propose durable improvements under `improvements/` when a repeated miss appears.

## Handoff Contracts

### Provider Boundary Evidence

Producer: Recon Analyst

Consumer: Bridge Architect

Artifact path:
- `runs/<timestamp>/diagnosis.md`

Required fields:
- Existing provider/auth files.
- Existing image generation paths.
- Coupling notes.
- Do-not-touch list.

Validation:
- Each claim cites `path:line` or a symbol name.

Retry:
- If evidence is missing, rerun recon before architecture.

### Local CLI Bridge Decision

Producer: Bridge Architect

Consumer: Risk Reviewer

Artifact path:
- `runs/<timestamp>/cli-bridge-plan.md`

Required fields:
- Execution boundary.
- Auth status method.
- Binary discovery method.
- Run/event/cancel contract.
- Security controls.

Validation:
- No step depends on reusing local CLI auth as direct API auth.
- Parser source streams are preserved until generated content is extracted.

Retry:
- If local CLI details leak into core UI/API without adapter boundary, revise architecture.

### Image Selector Decision

Producer: Image Selector Architect

Consumer: Risk Reviewer

Artifact path:
- `runs/<timestamp>/image-selector-plan.md`

Required fields:
- Tier aliases.
- Confirmation step for exact model IDs.
- Selection scope.
- Request/response impact.
- Asset storage impact.

Validation:
- Selection does not route through local CLI auth.

Retry:
- If final model IDs are asserted without source confirmation, downgrade to tier aliases and mark confirmation needed.

## Regression Lessons

### stdout truncation before JSONL parsing

When a local CLI run returns long JSON event output, lifecycle or usage metadata may appear after the assistant message. A runner must not tail-trim stdout before the adapter/parser extracts assistant content. Truncating parser input can make a successful run look like a malformed or incomplete generation.

Durable rule:
- Preserve complete stdout for parser input.
- Redact stdout before storing or reporting.
- Truncate only diagnostic/reporting copies after parsing.
- Keep stderr tails redacted and size-limited for UI errors.
- Add fake-runner regression coverage with long JSONL stdout plus trailing usage/meta events.
- For approved manual verification, check both backend direct and frontend proxy endpoint shapes.

### fast-machine timeout defaults

Codex CLI startup and auth probes can be materially slower on some Windows machines, especially through npm shims or first-run initialization. A local CLI bridge is not ready if it only passes on the implementer's fast machine.

Durable rule:
- Keep short probe budgets separate from text generation budgets.
- Use configurable timeout budgets for version probe, auth probe, and text generation execution.
- Default text generation budget must match real generation work, not an interactive status check.
- Add fake-runner coverage proving the effective timeout sent to `communicate`.
- On Windows `.cmd`/`.bat` execution, timeout cleanup must terminate the process tree.
- Timeout failures must stay classified as Codex CLI timeout, with no Google API fallback or Google API key error.

### task-specific reasoning effort

Codex reasoning effort is a product-level routing decision, not a shared runner default. A local CLI bridge can pass all smoke tests while still charging the wrong latency/cost/quality tradeoff to every generation type.

Durable rule:
- Title generation passes `low`.
- Synopsis generation passes `low`.
- Script generation and script-tab text analysis/expansion pass `medium`.
- Image generation/imagegen passes `high` only through an approved Codex/CAI image generation path.
- Imagegen provider/model selection stays separate from Codex CLI auth and text-provider settings.
- Do not change the common runner default as a substitute for explicit per-service policy.

### Codex built-in imagegen artifact export

Codex built-in image generation can succeed while `codex exec --json --enable image_generation` exposes only an inline artifact or assistant message. In that mode, no readable local image path may be returned and no fresh file may appear under `~/.codex/generated_images`. Treating that as a final output contract failure causes the app to return 502 even though image bytes were produced upstream.

Durable rule:
- For approved Codex CLI image generation, prefer `codex app-server --stdio --enable image_generation` as the primary artifact contract.
- Use the existing Codex CLI login session only; do not add app API keys or direct image API calls.
- Listen for `item.type == "imageGeneration"` events.
- Accept a safe `savedPath` only inside allowed roots.
- If `savedPath` is absent, decode `imageGeneration.result` base64 and write it into the app-managed output path.
- Keep `codex exec --json` image path parsing as a defensive fallback, not the primary artifact contract.
- Scan only safe roots: the app-managed output dir and `~/.codex/generated_images`.
- Reject artifact paths outside safe roots even if they appear in stdout JSONL.
- If no artifact is recoverable, report a Codex CLI imagegen bridge/auth/capability failure with non-sensitive diagnostics.
- Do not recover by routing Codex CLI image mode to Google API key, Vertex AI, OpenAI API key, or Google image tier aliases.

Verification required for future image connections:
- Unit test app-server `imageGeneration.result` base64 without `savedPath`.
- Unit test safe `savedPath` acceptance and unsafe path rejection.
- Unit test `codex exec` stdout artifact path recovery from safe roots.
- Unit test `OUTPUT_CONTRACT_FAILED` plus app-server recovery.
- Integration/smoke test `generate_codex_image_bytes` returns PNG/WebP bytes without Google/Vertex credentials.

### Codex imagegen style contract dropped at bridge boundary

Codex CLI image generation can produce valid images while ignoring the user's selected style if the bridge only receives a generic final scene prompt. In TFstudio, Google/Vertex image paths may apply extra style anchor logic after the shared prompt is built; an early `imagegen-*` return to the Codex bridge can bypass that style anchor unless the selected style is converted into a Codex imagegen style contract.

Durable rule:
- Treat selected style template/category as first-class image request input for Codex CLI imagegen.
- Preserve style fields from frontend payload through backend controller/service.
- Build a Codex style contract from style template text and visual category before calling the bridge.
- Include that contract in both `codex app-server` and `codex exec` prompts before the image prompt.
- Operationalize style into rendering medium, line quality, texture, color palette, lighting, composition, camera/framing, and realism level.
- Make the contract preserve scene content; style must not replace subject, action, character identity, layout, or text policy.
- Do not fix style loss by routing to Google/Vertex/OpenAI API key providers or by converting `imagegen-*` aliases to unrelated cloud tier aliases.

Verification required for future style connections:
- Frontend payload test for direct, batch, regenerate, and soften-regenerate style preservation under Codex CLI mode.
- Backend service test proving `style_contract` reaches `generate_codex_image_bytes`.
- Bridge prompt test proving selected style contract appears in Codex imagegen prompt.
- Boundary test proving `imagegen-*` still avoids Google client calls.

## Sample Task

Task:
> Add a selected local CLI text provider beside the existing provider modes, keep image generation separate through tier aliases `2`, `1.5`, and `1`, and produce an implementation-ready plan with evidence, approval gates, and verification targets before patching application code.

Expected run:
- Current structure evidence with `path:line`.
- Local CLI bridge boundary.
- Image selector boundary.
- Approval gate table.
- Backend/frontend/config/test plan.
- Verification plan.
- Risk review summary.
