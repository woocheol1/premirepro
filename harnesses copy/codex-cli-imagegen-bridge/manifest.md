# Local CLI Image Model Bridge

Harness Contract Version: 0.3.0

## Goal

Guide scoped investigation, architecture planning, implementation-readiness, QA, and durable improvement for adding a local CLI text provider and a separate image model selector to TFstudio without replacing or mutating existing cloud API, API-key, or credential-based provider flows.

## Scope

In scope:
- Additive local CLI provider design.
- Additive backend routing for approved text generation endpoints when settings select local CLI execution, including legacy frontend payloads that still send the existing provider value.
- Local CLI auth status discovery, binary discovery, run streaming, cancellation, timeout, and shell shim handling.
- Image provider/model selector design for image model tiers `2`, `1.5`, and `1`.
- Approved Codex app-server imagegen bridge design when the product explicitly routes a Codex CLI image mode through built-in image generation with the existing Codex CLI login session, while keeping imagegen model selection separate from text auth.
- Approval gate discovery before implementation.
- Backend, frontend, config, and test impact planning.
- Verification planning for local CLI run flow, image selector behavior, and existing provider regression safety.

Out of scope unless explicitly approved:
- Replacing existing cloud API or API-key provider flows.
- Treating local CLI session tokens as general API credentials.
- Treating local CLI auth as an OpenAI API key replacement for image APIs.
- Calling direct OpenAI image APIs from the Codex CLI imagegen bridge.
- Routing image generation through local CLI auth without an approved imagegen bridge contract.
- Adding dependencies, changing package/lockfiles, changing DB schema, or editing app code.
- Exposing secrets or reading `.env` secret values.
- Public network exposure of local CLI execution.

## Capability Boundary

Required capabilities:
- Read and trace Flask, SQLAlchemy, React, Vite, Zustand, and config code.
- Identify provider/auth/image call paths with `path:line` evidence.
- Design additive local bridge boundaries.
- Classify approval gates and security risks.
- Produce implementation and verification plans without hidden assumptions.

Optional execution aids:
- Official provider and CLI reference docs when current behavior matters.
- Project reference documents for local CLI bridge behavior.
- Shell commands for `rg`, `Get-Content`, `git status`, and targeted validation commands.
- Browser or API checks only when implementation is explicitly approved.

This harness does not own global skills, project skill folders, project-level agent instructions, existing credential storage, or existing AI generation controllers.

## Architecture

Pattern: pipeline plus producer-reviewer.

Roles:
- Recon Analyst: gathers current provider/auth/image evidence.
- Bridge Architect: defines the local CLI bridge boundary.
- Image Selector Architect: defines image model selector and storage/request boundaries.
- Risk Reviewer: checks existing provider isolation, security, compatibility, and verification gaps.

## Quality Gates

Required for each run:
- Existing cloud API and API-key flows are treated as reference-only unless implementation scope explicitly approves changes.
- Local CLI auth is described only as local CLI execution auth, not as a general API credential.
- If legacy frontend payloads keep `provider="google"`, backend routing must prove the local CLI setting is checked before Google API key validation for each approved text generation endpoint.
- Image generation selection is separate from local CLI auth.
- If Codex CLI image mode is approved, the image path must use an imagegen bridge contract backed by the existing CLI login session, not Google/Vertex/OpenAI API-key fallback and not Codex auth as API credentials.
- Image tier aliases `2`, `1.5`, and `1` are not converted to final model IDs without a confirmation step.
- Selected style options must be preserved as a separate imagegen style contract through frontend payload, backend service routing, and Codex CLI bridge prompt construction. Do not rely on generic scene prompt text alone when style template/category data is available.
- Parser source output is not truncated before generated content is extracted.
- For Codex built-in image generation, `codex app-server` imageGeneration items are the preferred artifact contract. `codex exec --json` may return inline artifacts without readable local files.
- All approval gates are listed before any patch proposal.
- Every readiness claim has a concrete verification target.

## Durable Constraints

- Keep provider-specific CLI details inside adapter notes or implementation-local adapter modules.
- Keep UI-visible statuses separate: `available`, `authStatus`, and `runStatus`.
- Preserve existing response shapes for routed text generation endpoints; local CLI-specific metadata may be additive but must not replace fields consumed by the UI.
- Keep browser code away from direct process execution and secrets.
- Bind local daemon or bridge endpoints to `127.0.0.1` by default.
- Validate workspace paths before process execution or artifact handling.
- Redact secrets from logs, stdout/stderr diagnostic copies, artifacts, and reports.
- Preserve complete parser source streams until parsing is complete; truncate only post-parse diagnostics.
