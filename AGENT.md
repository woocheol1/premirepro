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

## Premiere Pro SDK Policy

- Use the Premiere Pro 26.0 C++ SDK as the primary native SDK for this
  repository.
- Resolve the SDK root from the explicit `-PremiereSdkPath` build argument or
  the portable `PREMIERE_SDK_ROOT` environment variable. Never commit a
  developer-specific absolute SDK path.
- Read and follow the headers, resources, samples, and documentation included
  with the selected Premiere Pro SDK before implementing native behavior.
- Build the native zoom effect with
  `./build-native-zoom-effect.ps1 -PremiereSdkPath <sdk-root>`.
- Install QA builds only under Adobe's scanned common MediaCore directory,
  `%ProgramFiles%\Adobe\Common\Plug-ins\7.0\MediaCore`. Keep the hyphen in
  `Plug-ins`.
- End-user installers may contain only the compiled `.prm`. Never distribute
  the Adobe SDK, Visual Studio, native source, or raw native build folders.
- Keep this project Premiere-first. Do not introduce the After Effects SDK
  unless the user explicitly approves that separate implementation route.
- Do not claim exact built-in Transform keyframe-graph support unless the
  Position and Scale interpolation and tangent result has been observed in
  Premiere Pro's Effect Controls. Setting an interpolation mode alone is not
  proof that temporal Bezier tangent handles were controlled.

## Documentation Conventions

- Keep Markdown concise and source-linked.
- Prefer Korean summaries when adding end-user-facing notes, because the
  existing research request and output are Korean-facing.
- Do not paste long verbatim sections from Adobe docs. Summarize and link.
- Preserve the split-document structure in
  `docs/premiere-pro-extension-plugin-official-docs/`.
- Add new files only when a topic is large enough to justify separation.

## Current Research Map

- [README.md](docs/premiere-pro-extension-plugin-official-docs/README.md):
  overview and file map
- [01-platform-map.md](docs/premiere-pro-extension-plugin-official-docs/01-platform-map.md):
  UXP, Hybrid, CEP, and C++ SDK comparison
- [02-uxp-plugin-development.md](docs/premiere-pro-extension-plugin-official-docs/02-uxp-plugin-development.md):
  UXP development workflow
- [03-uxp-api-surface.md](docs/premiere-pro-extension-plugin-official-docs/03-uxp-api-surface.md):
  UXP Core and Premiere DOM API surface
- [04-distribution-marketplace.md](docs/premiere-pro-extension-plugin-official-docs/04-distribution-marketplace.md):
  packaging, Marketplace, review
- [05-hybrid-plugins.md](docs/premiere-pro-extension-plugin-official-docs/05-hybrid-plugins.md):
  `.uxpaddon` and native C++ hybrid plugins
- [06-cep-legacy-panels.md](docs/premiere-pro-extension-plugin-official-docs/06-cep-legacy-panels.md):
  legacy CEP and PProPanel
- [07-cpp-sdk-native-plugins.md](docs/premiere-pro-extension-plugin-official-docs/07-cpp-sdk-native-plugins.md):
  C++ SDK access path and caveats
- [08-official-source-catalog.md](docs/premiere-pro-extension-plugin-official-docs/08-official-source-catalog.md):
  official link catalog
- [09-implementation-checklists.md](docs/premiere-pro-extension-plugin-official-docs/09-implementation-checklists.md):
  implementation checklists
- [10-uxp-tutorial-implementation-methods.md](docs/premiere-pro-extension-plugin-official-docs/10-uxp-tutorial-implementation-methods.md):
  official UXP tutorial implementation methods
- [11-uxp-recipes-reference-tips.md](docs/premiere-pro-extension-plugin-official-docs/11-uxp-recipes-reference-tips.md):
  official UXP recipes and implementation tips
- [12-premiere-dom-api-reference-map.md](docs/premiere-pro-extension-plugin-official-docs/12-premiere-dom-api-reference-map.md):
  Premiere DOM API reference map
- [13-official-samples-reference.md](docs/premiere-pro-extension-plugin-official-docs/13-official-samples-reference.md):
  official Adobe sample projects reference
- [14-cep-implementation-methods.md](docs/premiere-pro-extension-plugin-official-docs/14-cep-implementation-methods.md):
  CEP implementation methods and migration notes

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
