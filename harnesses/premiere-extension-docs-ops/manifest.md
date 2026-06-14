# Harness Manifest

## Identity

- Name: premiere-extension-docs-ops
- Version: 0.1.0
- Harness Contract Version: 0.2.0
- Created: 2026-06-05
- Status: active

## Purpose

Operate repeatable documentation work for the Premiere Pro extension/plugin research folder. The harness keeps Adobe-source verification, split-document structure, Korean summaries, QA, and improvement records consistent across repeated updates.

## Source Of Truth

Follow these project files before harness suggestions:

- `AGENT.md`
- `README.md`
- `docs/premiere-pro-extension-plugin-official-docs/README.md`
- `docs/premiere-pro-extension-plugin-official-docs/08-official-source-catalog.md`
- `docs/premiere-pro-extension-plugin-official-docs/09-implementation-checklists.md`

## Portable Contract

Core harness files describe the documentation workflow and quality gates. Product-specific execution details belong only in `adapters/`.

## Supported Execution Model

V1 is executed by the active AI agent reading these files in order. Browser, web search, local file tools, or future CLI helpers may be mapped through adapters without changing the core contract.

## Capability Boundary

### Required Capabilities

- Local Markdown reading and editing
- Official-source research and citation checking
- Documentation structure review
- QA review and failure classification

### Optional External Skills Or Tools

- Web browsing or search is required when updating current Adobe platform facts.
- Documentation or browser skills may be used as execution aids when available.
- Treat external skills as optional helpers, not as copied instructions or hidden dependencies.

### Protected Areas

- Do not modify global or project skill folders during a harness run unless the user explicitly asks for skill work.
- Do not copy external skill instructions into this harness.
- Do not rewrite `AGENT.md`, installers, extension runtime code, or Adobe research documents from a maintenance scan without a separate explicit request.
- Do not rely on model memory for current Adobe platform facts.

## Supported Operations

- `docs-update`: update or add a concise source-linked research note.
- `source-check`: verify whether a documentation claim is backed by official Adobe sources.
- `structure-review`: check split-document structure, index coverage, and duplicate topic placement.
- `migration-note`: compare CEP, UXP, UXP Hybrid, or C++ SDK guidance and record an implementation decision candidate.
- `qa`: evaluate a documentation update before it is relied on.

## Success Criterion

The harness succeeds when repeated documentation tasks preserve official-source accuracy, keep the document map navigable, avoid stale Adobe facts, and convert recurring review failures into the smallest durable harness or documentation improvement.
