# Codex Agent Instructions

This file is for Codex-style agents working in this workspace.

## Project Context

This workspace contains a Premiere Pro extension/plugin project plus a research
folder for official Adobe documentation:

- `docs/premiere-pro-extension-plugin-official-docs/`

That folder summarizes official Adobe documentation for Premiere Pro
extensibility, including UXP plugins, UXP Hybrid plugins, legacy CEP panels,
distribution, and C++ SDK access.

## Source Policy

When updating Premiere Pro extension/plugin documentation, use official sources
first:

- Adobe Developer: `developer.adobe.com`
- AdobeDocs GitHub: `github.com/AdobeDocs`
- Adobe CEP GitHub: `github.com/Adobe-CEP`
- Adobe Developer Distribution docs

Do not treat community mirrors, Reddit, StackOverflow, or personal blogs as
authoritative. They may be useful for discovery only, and any claim from them
must be verified against Adobe official documentation before being written as
fact.

For current Adobe platform facts, browse and verify instead of relying on model
memory. Premiere Pro extensibility is actively changing.

## Documentation Conventions

- Keep Markdown concise and source-linked.
- Prefer Korean summaries when adding end-user-facing notes, because the
  existing research request and output are Korean-facing.
- Do not paste long verbatim sections from Adobe docs. Summarize and link.
- Preserve the split-document structure in
  `docs/premiere-pro-extension-plugin-official-docs/`.
- Add new files only when a topic is large enough to justify separation.

## Current Research Map

- `README.md`: overview and file map
- `01-platform-map.md`: UXP, Hybrid, CEP, and C++ SDK comparison
- `02-uxp-plugin-development.md`: UXP development workflow
- `03-uxp-api-surface.md`: UXP Core and Premiere DOM API surface
- `04-distribution-marketplace.md`: packaging, Marketplace, review
- `05-hybrid-plugins.md`: `.uxpaddon` and native C++ hybrid plugins
- `06-cep-legacy-panels.md`: legacy CEP and PProPanel
- `07-cpp-sdk-native-plugins.md`: C++ SDK access path and caveats
- `08-official-source-catalog.md`: official link catalog
- `09-implementation-checklists.md`: implementation checklists

## Editing Rules

- Do not modify unrelated project files while updating documentation.
- Use `apply_patch` for manual file edits.
- If a generated documentation update depends on a changing Adobe version,
  include the date checked.
- Keep local paths portable in documentation; avoid hard-coding user profile
  paths unless documenting the actual current workspace path.

## Codex Filename Note

This file was requested as `AGENT.md`. Some Codex setups discover `AGENTS.md`
instead. If automatic discovery is required in another environment, mirror this
content to `AGENTS.md`.

