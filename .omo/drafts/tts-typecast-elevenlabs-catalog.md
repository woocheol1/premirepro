---
slug: tts-typecast-elevenlabs-catalog
status: approved
intent: clear
pending-action: write .omo/plans/tts-typecast-elevenlabs-catalog.md
approach: Preserve the buildless CEP UI and Supertonic adapter; add a shipped backend worker boundary for authenticated provider calls, a pure catalog model, provider-scoped UI/orchestration, and TDD plus real-browser visual QA.
---

# Draft: tts-typecast-elevenlabs-catalog

## Components (topology ledger)
<!-- Lock the SHAPE before depth. One row per top-level component that can succeed or fail independently. -->
<!-- id | outcome (one line) | status: active|deferred | evidence path -->
1. provider-boundary | Typecast/ElevenLabs catalog, preview, and generation run outside the browser with server-only keys and typed errors | active | client/index.js:413-428, 18051-18226; bridge/server.js:113-137
2. catalog-domain | Untrusted provider payloads normalize into one catalog model with verification provenance, facets, filters, favorites, and pagination | active | TYPECAST_ELEVENLABS_VOICE_CATALOG_PORTING_GUIDE.md:70-547
3. cep-interface | Provider cards, filters, accessible voice cards, paging, status states, and provider options fit the existing dense CEP design system | active | client/index.html:1233-1362; client/styles.css:2710-3145; DESIGN.md:1-41
4. preview-generation | Provider-scoped selection, cancellation, sample caching, generated-result identity, and Premiere import preserve Supertonic behavior | active | client/index.js:17242-18344; host/index.jsx:4238-4456
5. runtime-config | Required worker files/dependencies and key-presence status are available to source and installer-first deployments without shipping secrets | active | setup-tf-agent.ps1:301-328, 449-456; package-premiere-agent.ps1:19-45; AGENTS.md:8-47
6. verification | Unit, wire-fake, regression, browser interaction, screenshot-diff, and dual-oracle QA prove behavior and visual integrity | active | tests/panel-regressions.test.js:3832-4229; visual-qa skill

## Open assumptions (announced defaults)
<!-- Record any default you adopt instead of asking, so the user can veto it at the gate. -->
<!-- assumption | adopted default | rationale | reversible? -->
- framework | Keep buildless vanilla HTML/CSS/JS and UMD/CommonJS model modules; do not introduce React/TypeScript | The shipped panel has no package.json/build step and follows direct script loading | yes
- provider runtime | Use a dedicated one-shot Python backend worker invoked by the existing shared Python runner; do not revive the excluded legacy bridge | Keeps authenticated network work out of the browser and gives process-level cancellation without a long-lived service lifecycle | yes
- breakpoints | Use 1x3 below 640, 2x3 at 640+, 3x3 at 1024+; omit the guide's 1280/5-column rule | The latest user request explicitly stops at 1024/3 columns | yes
- tests | TDD for every domain/worker/UI behavior; no live credit-consuming provider tests by default | programming skill and user acceptance criteria require deterministic automated proof | yes
- provider contracts | Prefer current official contracts over stale guide examples; retain guide behavior only when verified | Provider docs changed fields, pagination, options, and shared-voice behavior | yes
- dirty worktree | Patch target files surgically and preserve all unrelated user edits/deletion/untracked files | Required files already contain large user changes | yes

## Findings (cited - path:lines)
- Repository is a buildless CEP panel with Node mixed context, not the guide's React/TypeScript + Python HTTP application (CSXS/manifest.xml:25-30; client/index.html:7-18).
- Supertonic is ten hard-coded voices and a GPU-only inline Python adapter; there is no provider discriminator, catalog state, search/filter/favorite/page state, or remote-provider option validation (client/index.js:112-129, 321-328, 17242-17355, 18013-18226).
- The legacy loopback bridge has origin/token checks but is not called by the panel and is excluded from installed/package payloads (bridge/server.js:113-137; install-premiere-agent.ps1:51-58; package-premiere-agent.ps1:38-45; tests/panel-regressions.test.js:937-948).
- Existing TTS sample playback only swaps one audio src and uses ttsBusy as a coarse lock; it has no provider switch cancellation or request/process abort (client/index.js:18264-18327).
- Existing TTS targeted baseline is green: 26/26 via node --test --test-name-pattern="TTS|tts" tests/panel-regressions.test.js tests/tts-engine-install.test.js tests/tts-text-model.test.js.
- Current official Typecast /v2/voices is a bare array with documented model/gender/age/use_cases/voice_type filters; it does not document per-voice language, favorite, tags, description, or preview fields. Typecast TTS uses nested prompt emotion fields, not the guide's flat emotion value.
- Current official ElevenLabs saved voices use next_page_token; shared voices use zero-based page + has_more. Saved public owner metadata is nested under sharing; shared records expose public_owner_id at top level. optimize_streaming_latency is deprecated.
- ElevenLabs shared voice saving is optional in official docs; unconditional automatic import would be an account-mutating undocumented side effect. preview_url should be preferred and URL resolution must remain worker-side to avoid SSRF.
- Local TFstudio reference source exists at C:/CursorDevelopment/app/auto_movie2. Its backend/data/voice_metadata.json contains 106 Typecast metadata entries: 105 kor and one unclassified. It is a local verification overlay merged by typecast_service.py:660-738, not data returned by the provider.
- The existing untracked DESIGN.md defines the dense CEP palette, 4px rhythm, .silence-block/.primary-action patterns, and 980/760/620 stacking rules; new controls must extend these tokens rather than copy the screenshots' foreign palette (DESIGN.md:1-41).
- Primary implementation targets client/index.html, client/index.js, client/styles.css, and tests/panel-regressions.test.js are already user-modified; install-premiere-agent.cmd is deleted and must not be restored.

## Decisions (with rationale)
- Owner approval received: use environment variables only; use explicit ElevenLabs save-after-required action; port the versioned 106-entry Typecast metadata snapshot with unmatched active voices unknown.
- Treat provider responses as untrusted and return only whitelisted normalized fields across the worker boundary; never return raw provider JSON or key values.
- Add a pure catalog model module rather than placing normalization/filter/favorite/page logic into the 24k-line controller.
- Keep Supertonic's current ten voices, GPU-only readiness, fixed speed/quality, sample cache, result import, and tests as an independent provider adapter.
- Store sample/catalog cache keys with provider + voice + model/language/options; never use client-supplied preview URLs.
- Use inline status/error states instead of silent cross-provider fallback.
- Run visual QA at 375/768/1280 widths and include loading, empty, missing-key, rate-limit, selected, favorite, playing, and focus states.

## Scope IN
- Typecast and ElevenLabs provider selection, sanitized catalog load, normalization, verification provenance, search/facets, local/server favorite overlay, paging, selection, sample playback, generation options/payload, typed errors, cancellation, caching, and result provenance.
- Backend-only environment key handling and key-presence status; no key values in browser payloads, localStorage, logs, output, or artifacts.
- Runtime/setup/package source changes required to ship the worker and state-check its dependencies; do not build a public release artifact.
- Automated tests and real-browser visual QA evidence.

## Scope OUT (Must NOT have)
- No React/TypeScript migration, no legacy bridge revival, no provider calls from browser fetch, and no secrets UI unless explicitly selected.
- No live provider-credit matrix or shared-voice account mutation during automated tests.
- No commits, pushes, public release build, raw payload zip, or dist cleanup.
- No unrelated file rewrites, lockfile changes, secret reads/prints, or restoration of install-premiere-agent.cmd.

## Open questions
1. Secret configuration surface: recommended = environment variables only for this feature; alternative = add an encrypted credential UI/store.
2. ElevenLabs shared voices: recommended = direct preview/generate first, then expose an explicit save action only when provider response proves it is required; alternative = automatic account import on generation.
3. Typecast verification: recommended = port the local 106-entry TFstudio snapshot as versioned provenance (105 Korean, one unclassified) and classify active unmatched voices unknown; alternatives = no snapshot/all unknown, or model-capability multilingual labels.

## Approval gate
status: approved
approved-action: write and review .omo/plans/tts-typecast-elevenlabs-catalog.md only. Product-code implementation remains gated behind explicit $start-work.
<!-- When exploration is exhausted and unknowns are answered, set status: awaiting-approval. -->
<!-- That durable record is the loop guard: on a later turn read it and resume at the gate instead of re-running exploration. -->
