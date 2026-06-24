# Frontend Shorts Workflow

Harness Contract Version: 0.3.0

## Goal

Guide small, test-driven frontend changes for TFstudio shorts project detail and management flows while preserving existing direct/longform behavior.

## Scope

In scope:
- UI and local state changes under `/projects/shorts/:id`.
- Shorts project list/card/sidebar routing checks when a task touches project entry points.
- Local draft data shared between `영상 리스트`, `SRT 자막`, `장면 선택/분할`, and `내보내기`.
- Tests and verification for shorts-specific routing and direct workflow non-exposure.

Out of scope unless explicitly approved:
- DB schema changes.
- Backend API additions or changes.
- Dependency or lockfile changes.
- Real upload, persistence, subtitle extraction, video conversion, scene splitting, rendering, or export execution.
- Changes to existing `/project/:id/direct/...` behavior.

## Capability Boundary

Required capabilities:
- Read and trace React/Vite/Zustand frontend code.
- Write failing unit tests before implementation.
- Patch scoped React UI/local state.
- Run related vitest, eslint, `rg` call-site checks, and practical browser QA.
- Distinguish existing global build failures from current-task regressions.

Optional execution aids:
- Browser automation for local `/projects/shorts/:id` QA.
- Project shell commands for `rg`, `npm run test:unit`, `npx eslint`, and `npm run build:check`.

This harness does not own or modify global skills, project skill folders, DB schemas, backend services, package manifests, or lockfiles.

## Architecture

Pattern: single orchestrator, phase-gated workflow.

Roles:
- Orchestrator: one engineer/agent owns recon, TDD, implementation, verification, and final report.
- QA reviewer: a logical review phase, not a separate required agent. It scores the run against `qa/rubric.md`.

## Quality Gates

Required for each run:
- Failing test observed before production patch for new behavior.
- Related unit tests pass.
- Touched frontend files pass eslint.
- `rg` confirms shorts detail does not import or render direct workflow tabs.
- No package, lockfile, DB schema, or backend API changes unless the task explicitly approves them.
- Browser/manual QA is attempted when a dev server is available or practical.

Build gate:
- Run `npm run build:check` when practical.
- If it fails, record whether failures involve touched files or known unrelated global errors.

## Durable Constraints

- Keep shorts detail independent from direct workflow sidebars/tabs.
- Keep imported video/SRT/scene/export state browser-local until a task explicitly approves persistence/API work.
- Preserve existing longform/direct route behavior.
- Keep UI dark-theme and work-tool oriented.
- Prefer existing components, symbols, stores, and helpers before adding new abstractions.
