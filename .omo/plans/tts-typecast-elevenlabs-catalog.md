# tts-typecast-elevenlabs-catalog - Work Plan

## TL;DR (For humans)
<!-- Fill this LAST, after the detailed plan below is written, so it summarizes the REAL plan. -->
<!-- Plain English for a non-engineer: NO file paths, NO todo numbers, NO wave/agent/tool names. -->

**What you'll get:** The TTS tab will keep Supertonic 3 intact while adding real Typecast and ElevenLabs catalogs with provider switching, search and classification filters, favorites, responsive paging, preview playback, provider options, and generated audio that can still be imported into Premiere.

**Why this approach:** Provider credentials and network calls stay inside a cancellable local worker, while catalog behavior stays in small testable modules instead of expanding the already very large panel controller. Current official provider contracts override stale examples in the porting guide.

**What it will NOT do:** It will not migrate the panel to React, revive the excluded legacy bridge, store API keys in browser storage, silently save shared ElevenLabs voices, consume provider credits during automated tests, or build a public release artifact.

**Effort:** XL
**Risk:** High - two authenticated provider contracts, binary audio formats, cancellation, persisted-state migration, and a dirty monolithic CEP controller must all change without regressing Supertonic.
**Decisions to sanity-check:** Keys come only from `TYPECAST_API_KEY` and `ELEVENLABS_API_KEY`; ElevenLabs saving is an explicit user action only after a provider response proves it is needed; Typecast language verification uses a versioned 106-entry local snapshot and treats unmatched active voices as unknown.

Your next move: start execution with `$start-work`, or request the optional dual high-accuracy plan review first. Full execution detail follows below.

---

> TL;DR (machine): XL/high-risk buildless CEP feature; add a strict Python provider worker, a pure JS catalog model, provider-scoped UI/orchestration, runtime wiring, TDD, and browser/visual QA without touching unrelated dirty-worktree changes.

## Scope
### Must have
- Preserve the current buildless CEP stack and load new browser modules through `client/index.html`; do not introduce React, TypeScript, a bundler, or `package.json`.
- Keep Supertonic's ten voices, GPU-only detection/install path, fixed speed 1.00/quality 8, generated WAV validation, sample cache, stored result history, and Premiere Bin/timeline behavior unchanged.
- Ship a dedicated worker under `client/tts-provider-worker/`, invoked with the existing managed Python discovery. The panel sends a versioned JSON command; the worker alone reads provider keys from inherited environment variables and performs authenticated HTTPS.
- Define worker commands `status`, `catalog`, `preview`, `generate`, and `save_shared`; return one discriminated JSON success/error envelope on stdout and sanitized diagnostics only on stderr.
- Parse provider data at the worker boundary into an allowlisted unified voice shape. Never send raw provider objects, sharing emails, API keys, arbitrary preview URLs, or provider response bodies to the panel.
- Merge the approved Typecast snapshot from `C:/CursorDevelopment/app/auto_movie2/backend/data/voice_metadata.json` into a new repository-owned, versioned data file containing only required provenance and voice fields: 106 unique IDs, 105 Korean, one unknown. API voices absent from the snapshot are unknown; snapshot entries absent from the live API are not displayed.
- Implement current official Typecast list filters/fields and nested TTS prompt contract; implement current ElevenLabs saved-token and shared-page pagination, saved-over-shared dedupe, preview URL priority, direct generation, and explicit save-after-required state.
- Provide provider cards, provider-scoped selection, search, language/gender/age/use-case/favorite filters, Korean labels over canonical IDs, counts, loading/empty/error states, accessible cards, and responsive 3-row paging: 3 below 640px, 6 at 640px+, 9 at 1024px+.
- Use exact favorite storage keys `typecast-favorites`, `typecast-favorites-hidden`, `elevenlabs-favorites`, and `elevenlabs-favorites-hidden`; namespace effective IDs by provider internally and synchronize same-origin tabs with the `storage` event.
- Pause current audio, kill the active provider worker child, advance an operation generation token, and ignore stale completion whenever sample is toggled, provider changes, or a new operation supersedes the old one. User cancellation maps to `REQUEST_CANCELLED`, not an error banner.
- Add conditional provider options and strict worker-side validation. Typecast: supported model, preset emotion/intensity, speed 0.5-2, pitch -12..12, punctuation splitting/max chars. ElevenLabs: `eleven_multilingual_v2` default, stability/similarity/style 0..1 where documented/verified, speed 0.7-1.2, speaker boost, text normalization; omit deprecated streaming-latency options.
- Record provider, model/source/options, extension/MIME, cache identity, and created time on new generated results. Load old result records as `supertonic` without rewriting or deleting them.
- Validate binary output by provider: retain strict RIFF/WAVE checks for Supertonic/Typecast WAV, validate MP3 ID3/frame signatures for ElevenLabs, reject JSON/HTML error bodies, enforce size caps, write temp files, then atomically move to final managed paths.
- Update setup/install/package source manifests so the worker, metadata, and cloud-worker dependencies ship in installer-first builds; do not run a public release build in this task.
- Use TDD plus local wire fakes only. Automated verification must spend no provider credits and perform no ElevenLabs account mutation.

### Must NOT have (guardrails, anti-slop, scope boundaries)
- Do not call Typecast or ElevenLabs from browser `fetch`, read provider keys in `client/index.js`, put secrets in argv/request JSON/localStorage/cache keys/logs, or expose arbitrary URL fetching.
- Do not revive or package `bridge/server.js`; it remains excluded and unrelated to TTS.
- Do not silently fall back between providers, silently select F1 for an unknown remote voice, automatically save shared voices, or retry account mutation on a generic 4xx/5xx.
- Do not trust client model/source/public-owner/output-format/range values; the worker resolves catalog identity and revalidates every option.
- Do not display snapshot-only Typecast voices, classify unmatched Typecast voices as multilingual, or treat model capability as verified per-voice language metadata.
- Do not weaken Supertonic's WAV/GPU tests to accommodate remote providers.
- Do not copy the screenshots' palette literally; they are structural references and `DESIGN.md` remains the visual source of truth.
- Do not restore the currently deleted `install-premiere-agent.cmd`, rewrite whole dirty files, touch unrelated features, secrets, lockfiles, `dist`, or user-owned untracked artifacts.
- Do not commit, push, create a PR, package a public installer, or clean release artifacts.

## Verification strategy
> Zero human intervention - all verification is agent-executed.
- Test decision: TDD. Node's built-in test runner for CommonJS/UMD/browser orchestration, pytest through `uv` for the Python worker, local loopback wire fakes for provider HTTP, and Playwright via the existing Python harness style for end-to-end UI behavior.
- Every production behavior begins with a failing Given/When/Then test, the failure is captured, then the minimal implementation makes it green. No live provider requests are part of the automated suite.
- Baseline gate before edits: `node --test --test-name-pattern="TTS|tts" tests/panel-regressions.test.js tests/tts-engine-install.test.js tests/tts-text-model.test.js` must remain 26/26; save output under `.omo/evidence/baseline-tts-typecast-elevenlabs-catalog.txt`.
- JS syntax gates: `node --check` for every changed/new `.js`; pure model and provider-client tests run independently before panel regressions.
- Python gates: `uv run --with pytest --with pydantic --with "httpx2[http2,brotli,zstd]" pytest -q tests/tts_provider_worker`; then the programming skill's no-excuse checker and pure-LOC measurement on changed `.py` files.
- Full regression: enumerate explicit `tests/*.test.js` paths in PowerShell and pass them to `node --test`; never use `node --test tests` on Windows.
- Browser gate: dedicated `tests/tts_voice_ui_harness.py` serves the current client, injects a fake worker boundary, drives both providers, and captures 375/768/1280 screenshots plus state screenshots.
- Visual QA gate: run the bundled `visual-qa` image-diff on app before/after baselines at matching viewports, then two read-only oracle passes. The supplied screenshots are qualitative structure references, not pixel-perfect targets.
- Evidence: each todo writes `.omo/evidence/task-{todo-number}-tts-typecast-elevenlabs-catalog.{txt,json,png,md}`; no evidence artifact may contain environment values, raw provider responses, or secrets.

## Execution strategy
### Parallel execution waves
> Target 5-8 todos per wave. Fewer than 3 (except the final) means you under-split.
- Wave 1 — contracts and pure foundations: Todos 1-4. Snapshot, catalog domain, worker protocol/transport, and process client are isolated and test-first.
- Wave 2 — provider and UI surfaces: Todos 5-8. Typecast, ElevenLabs, runtime distribution, and static UI/design-system work proceed against Wave 1 contracts.
- Wave 3 — integration and proof: Todos 9-11. Controller orchestration, generation/result migration, and browser/visual verification converge after providers and UI exist.
- Dirty-worktree rule: immediately before each todo, re-read `git status --short` and the exact target diff; patch narrow regions only. If a target hunk changed since planning, preserve it and rebase the small edit manually rather than replacing the file.
- File-size rule: new JS/Python modules stay at or below 250 pure LOC. Do not add normalization, provider transport, or cache logic to the 24k-line `client/index.js`; controller edits are thin orchestration only.

### Dependency matrix
| Todo | Depends on | Blocks | Can parallelize with |
| --- | --- | --- | --- |
| 1 | none | 5 | 2, 3 |
| 2 | none | 8, 9 | 1, 3 |
| 3 | none | 4, 5, 6, 7 | 1, 2 |
| 4 | 3 | 9, 10 | 5, 6, 7, 8 |
| 5 | 1, 3 | 9, 10 | 4, 6, 7, 8 |
| 6 | 3 | 9, 10 | 4, 5, 7, 8 |
| 7 | 3 | 11 | 4, 5, 6, 8 |
| 8 | 2 | 9, 10, 11 | 4, 5, 6, 7 |
| 9 | 2, 4, 5, 6, 8 | 10, 11 | none |
| 10 | 4, 5, 6, 8, 9 | 11 | none |
| 11 | 7, 8, 9, 10 | final verification | none |

## Todos
> Implementation + Test = ONE todo. Never separate.
<!-- APPEND TASK BATCHES BELOW THIS LINE WITH edit/apply_patch - never rewrite the headers above. -->
- [x] 1. Port a minimal, versioned Typecast verification snapshot
  What to do / Must NOT do: RED tests first, then create `client/tts-provider-worker/data/typecast-voice-metadata.json` from `C:/CursorDevelopment/app/auto_movie2/backend/data/voice_metadata.json`. Keep only schema/provenance plus fields needed for verification and Korean display metadata; record a portable source label/date/checksum, never the machine path. Assert 106 unique IDs, 105 `kor`, one `unknown`. Merge semantics must be ID-based, API-first for current demographic/use-case fields, and never surface snapshot-only voices. Do not copy stale sample URLs, API keys, absolute paths, popularity, or fields unsupported by the new contract.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 5
  References (executor has NO interview context - be exhaustive): `C:/CursorDevelopment/app/auto_movie2/backend/data/voice_metadata.json`; `C:/CursorDevelopment/app/auto_movie2/backend/app/services/typecast_service.py:660-738`; `C:/CursorDevelopment/app/auto_movie2/frontend/src/features/shorts-project/utils/shortsTtsVoiceUtils.ts:145-156`; draft approved decision 3; official Typecast list contract `https://typecast.ai/docs/api-reference/voices/list-voices`.
  Acceptance criteria (agent-executable): a deterministic snapshot test proves schema version/provenance/checksum format, counts 106/105/1, unique `voice_id`, no `sample_audio_url`, no absolute path, and merge of `[live known, live unknown, snapshot-only]` returns only two live voices with known=`korean`, unknown=`unknown`.
  QA scenarios (name the exact tool + invocation): happy — `node --test tests/tts-typecast-metadata.test.js`; failure — feed duplicate ID, missing provenance, wrong count, and snapshot-only entries and confirm each named Given/When/Then test fails; Evidence `.omo/evidence/task-1-tts-typecast-elevenlabs-catalog.txt` and `.json`.
  Commit: N | User explicitly prohibited commits.

- [x] 2. Build the pure catalog, filters, favorites, and pagination domain
  What to do / Must NOT do: RED tests first, then add `client/tts-voice-catalog-model.js` as UMD/CommonJS following `tts-text-model.js`. Define provider/unified-voice/filter constants, boundary guards for sanitized worker responses, canonical language/gender/age/use-case mappings, search, language-first facets, invalid-filter reset, stable Korean labels/order/counts, effective local/server/hidden favorites, provider-namespaced identity, and clamped 3-row page math. Exact storage serialization helpers must tolerate corrupt JSON and retain harmless missing-voice IDs. Do not use `any`-style unchecked property chains, mutate inputs, or put DOM/network logic in this module.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 8, 9
  References (executor has NO interview context - be exhaustive): `client/tts-text-model.js:1-109`; guide sections 3-13; `C:/CursorDevelopment/app/auto_movie2/frontend/src/features/utility/utils/utilityVoiceNormalization.ts:18-242`; `C:/CursorDevelopment/app/auto_movie2/frontend/src/features/utility/tts/UtilityVoiceBrowser.tsx:51-146`; approved breakpoint override.
  Acceptance criteria (agent-executable): tests cover malformed envelopes/missing IDs; `ko|kor|ko-KR|한국어`, `en|eng|en-US|English`, multilingual, unknown; verified-language locale; canonical age/use-case aliases; combined filters/search; language-scoped facets; selection reset; four exact storage keys; local add/remove; hidden server favorite; corrupt JSON; storage-event reload reducer; page sizes 3/6/9 and resize clamp. Reversing any behavior fails a targeted test.
  QA scenarios (name the exact tool + invocation): happy — `node --check client/tts-voice-catalog-model.js; node --test tests/tts-voice-catalog-model.test.js`; failure — fixtures with invalid payloads, corrupt storage, no matches, removed selected voice, and page overflow; Evidence `.omo/evidence/task-2-tts-typecast-elevenlabs-catalog.txt`.
  Commit: N | User explicitly prohibited commits.

- [x] 3. Establish the strict Python worker protocol, transport, cache, and error boundary
  What to do / Must NOT do: RED tests first, then create small modules under `client/tts-provider-worker/`: `main.py` (CLI only), `contracts.py` (frozen Pydantic v2 command/response models and enums), `http_client.py` (configured httpx2 factory), `cache.py` (atomic bounded cache), `errors.py` (typed provider errors). Protocol version 1 accepts only `status|catalog|preview|generate|save_shared`; request JSON comes from a managed temp file/stdin without secrets, stdout is exactly one JSON envelope, and keys are read only inside the worker from inherited env. Hardcode HTTPS provider hosts in production; test injection is constructor-only. Enforce redirect host policy, connect/read/write/pool timeouts, response/body/output caps, managed output roots, atomic temp-to-final writes, and redacted errors. Do not accept arbitrary URLs or output paths and do not print raw bodies/headers/env.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 4, 5, 6, 7
  References (executor has NO interview context - be exhaustive): `client/index.js:18051-18186` unsafe current inline payload pattern; `client/index.js:19715-19819` process behavior; programming Python README plus `references/python/data-modeling.md`, `error-handling.md`, `httpx2-optimization.md`, and `async-anyio.md` must be read before code; official auth docs `https://elevenlabs.io/docs/api-reference/authentication`.
  Acceptance criteria (agent-executable): worker subprocess tests prove malformed JSON/unknown command/out-of-range option/arbitrary path/non-HTTPS host/cross-host redirect/oversized response/timeout return typed sanitized errors; missing keys return provider-scoped `API_KEY_MISSING`; dummy secret exists only in child env and never appears in stdout/stderr/cache/request files. Every new Python file is <=250 pure LOC and passes the programming skill checker.
  QA scenarios (name the exact tool + invocation): happy — run status/catalog against a local wire fake using dummy env through `uv run --with pytest --with pydantic --with "httpx2[http2,brotli,zstd]" pytest -q tests/tts_provider_worker/test_protocol.py tests/tts_provider_worker/test_http_boundary.py`; failure — redirect, HTML body, huge body, timeout, 401, 429, quota, malformed payload; Evidence `.omo/evidence/task-3-tts-typecast-elevenlabs-catalog.txt` and `.json`.
  Commit: N | User explicitly prohibited commits.

- [x] 4. Add a cancellable CEP provider-process client
  What to do / Must NOT do: RED tests first, then add `client/tts-provider-api.js` as UMD/CommonJS. Discover the existing managed Python, write bounded request files under the managed TTS temp directory, spawn the worker without key argv/payload fields, retain the child handle, parse the versioned envelope, clean request files, and expose provider-scoped `status/catalog/preview/generate/saveShared`. Add an operation generation token: new sample/provider switch/reclick kills the previous child tree, pauses/removes/reloads audio, and ignores late stdout. `REQUEST_CANCELLED` resolves as a non-error cancellation result. Do not use browser fetch or revive the bridge.
  Parallelization: Wave 1 | Blocked by: 3 | Blocks: 9, 10
  References (executor has NO interview context - be exhaustive): `client/index.js:413-428`; `client/index.js:17652-17690`; `client/index.js:19715-19819`; `client/codex-adapter.js:197-216` Windows tree-kill pattern; `client/tts-text-model.js:1-11` module pattern.
  Acceptance criteria (agent-executable): fake-child tests assert exact command/version envelope, inherited dummy env without serialized keys, request cleanup, child tree kill, audio cleanup callback, stale completion suppression, timeout mapping, typed provider errors, and no `fetch(` or bridge path in the new module.
  QA scenarios (name the exact tool + invocation): happy — `node --check client/tts-provider-api.js; node --test tests/tts-provider-api.test.js`; failure — child exits nonzero, writes invalid/multiple stdout JSON, hangs, is cancelled, or completes after a newer token; Evidence `.omo/evidence/task-4-tts-typecast-elevenlabs-catalog.txt`.
  Commit: N | User explicitly prohibited commits.

- [x] 5. Implement the Typecast adapter and WAV pipeline
  What to do / Must NOT do: RED wire tests first, then add `typecast.py` behind the worker contract. GET `/v2/voices` as a bare array using only documented filters; parse voice ID/name/models/emotions/gender/age/use_cases/voice_type, merge Task 1 snapshot, and return sanitized voices. For preview/generation POST `/v1/text-to-speech` with `X-API-KEY`, `voice_id`, text, supported model, nested `prompt.emotion_type/emotion_preset/emotion_intensity`, tempo/pitch, and WAV format. Split long text deterministically at punctuation/max chars, validate every WAV, concatenate compatible PCM chunks (or use the repository's detected FFmpeg with explicit args if formats differ), then atomically publish. Cache preview by provider+voice+model+language+prompt/options version. Do not send undocumented flat emotion/language list filters or log key prefixes/raw response bodies.
  Parallelization: Wave 2 | Blocked by: 1, 3 | Blocks: 9, 10
  References (executor has NO interview context - be exhaustive): official list `https://typecast.ai/docs/api-reference/voices/list-voices`; official TTS `https://typecast.ai/docs/api-reference/text-to-speech/text-to-speech`; `C:/CursorDevelopment/app/auto_movie2/backend/app/services/typecast_service.py:630-749` for metadata merge shape only, explicitly excluding its key-prefix/raw-body logging at 643-753; guide sections 7, 14-18.
  Acceptance criteria (agent-executable): local wire tests assert bare-array parsing, documented query allowlist, snapshot known/unknown behavior, models/emotions, nested prompt, speed/pitch bounds, deterministic chunk order, cache reuse, valid concatenated RIFF/WAVE, invalid JSON/HTML/error audio rejection, 400/401/402/404/422/429/500 typed mapping, and cancellation cleanup with no partial final file.
  QA scenarios (name the exact tool + invocation): happy — `uv run ... pytest -q tests/tts_provider_worker/test_typecast.py`; failure — missing ID, malformed array, unsupported model/emotion, incompatible chunk WAV, provider JSON error returned with audio status, quota/rate limit; Evidence `.omo/evidence/task-5-tts-typecast-elevenlabs-catalog.txt` plus sample header JSON, never provider audio from a paid call.
  Commit: N | User explicitly prohibited commits.

- [x] 6. Implement the ElevenLabs adapter and explicit shared-voice save state
  What to do / Must NOT do: RED wire tests first, then add `elevenlabs.py`. Fetch saved `/v2/voices` with token pagination and shared `/v1/shared-voices` with zero-based page+`has_more`; cap pages/items, detect repeated tokens/pages/empty perpetual pages, dedupe by voice ID preferring saved records while safely merging shared `public_owner_id`/language metadata. Normalize documented labels, `verified_languages`, nested `sharing.public_owner_id`, bookmark/favorite state, source, models, and preview URL internally. Preview resolves cached audio then worker-owned catalog preview URL then generation; enforce HTTPS/host redirects without accepting a client URL. Direct generation uses `/v1/text-to-speech/{voice_id}`, validated snake_case settings, model/output allowlists, and MP3. Only an explicit provider error meaning unavailable/not-added may return `SHARED_VOICE_SAVE_REQUIRED`; only a later user-triggered `save_shared` calls add-shared with sanitized `new_name`, then retries once using returned voice ID. Never auto-save or retry save for generic errors.
  Parallelization: Wave 2 | Blocked by: 3 | Blocks: 9, 10
  References (executor has NO interview context - be exhaustive): official saved voices `https://elevenlabs.io/docs/api-reference/voices/search`; shared list `https://elevenlabs.io/docs/api-reference/voices/voice-library/get-shared`; add shared `https://elevenlabs.io/docs/api-reference/voices/voice-library/share`; TTS `https://elevenlabs.io/docs/api-reference/text-to-speech/convert`; errors `https://elevenlabs.io/docs/eleven-api/resources/errors`; guide sections 8, 14-18 with official-contract corrections.
  Acceptance criteria (agent-executable): wire tests cover next-token cycle, perpetual `has_more`, page/item caps, saved/shared duplicate priority, nested/top-level owner mapping, verified locale, bookmark overlay, preview cache/URL/generation priority, MP3 signature/size validation, HTML/JSON rejection, 401/402/404/429 rate-vs-concurrency mapping, deprecated option absence, direct shared generation, required-save state, no save call before explicit command, sanitized required `new_name`, returned voice ID use, one retry only.
  QA scenarios (name the exact tool + invocation): happy — `uv run ... pytest -q tests/tts_provider_worker/test_elevenlabs.py`; failure — cyclic token, invalid redirect, missing preview, generic 500, save rejection, malformed MP3, quota/concurrency/rate limit; Evidence `.omo/evidence/task-6-tts-typecast-elevenlabs-catalog.txt`.
  Commit: N | User explicitly prohibited commits.

- [x] 7. Wire cloud-worker dependencies into state-driven setup and installer source manifests
  What to do / Must NOT do: RED source-contract tests first. Add `install-cloud-tts.ps1` that discovers/creates the existing shared managed venv, uses `uv` (not raw pip) to install pinned-compatible Pydantic v2 and `httpx2[http2,brotli,zstd]`, verifies imports and worker `status`, skips ready state, and reports the exact failing step. Extend `setup-tf-agent.ps1` with uv/cloud-TTS status/install actions and final status reprint. Add the worker entry/data and installer script to `install-premiere-agent.ps1` required files, `package-premiere-agent.ps1` required entries, `verify-premiere-agent-package.ps1`, setup tests, and relevant docs. Keep `bridge` excluded. Do not run packaging because `install-premiere-agent.cmd` is user-deleted and public packaging is out of scope; do not restore it.
  Parallelization: Wave 2 | Blocked by: 3 | Blocks: 11
  References (executor has NO interview context - be exhaustive): `setup-tf-agent.ps1:301-328, 449-456, 541-547`; `install-supertone3-tts.ps1:231-245` shared-venv precedent but not its pip invocation; `install-premiere-agent.ps1:29-58, 252-289`; `package-premiere-agent.ps1:19-45,154-158`; `verify-premiere-agent-package.ps1:43-52`; AGENTS.md Release Distribution Policy.
  Acceptance criteria (agent-executable): tests prove ready items skip, missing uv/cloud deps show exact status/install command, keys are never requested/stored, final status reprints, new worker/data/script are required by install/package verification, bridge stays excluded, and no release/dist artifact is created. Changed PowerShell remains BOM-safe where current tests require it.
  QA scenarios (name the exact tool + invocation): happy — `node --test tests/install-scripts.test.js tests/tts-engine-install.test.js tests/tts-cloud-runtime-install.test.js` plus PowerShell parser checks; failure — simulate missing uv, failed dependency install, failed worker import/status, absent packaged worker, and assert precise error; Evidence `.omo/evidence/task-7-tts-typecast-elevenlabs-catalog.txt`.
  Commit: N | User explicitly prohibited commits.

- [x] 8. Build the provider/catalog/options interface with existing design tokens
  What to do / Must NOT do: RED panel source/DOM tests first. Load the new JS modules before `index.js`; replace the static remote-agnostic voice area with three provider cards, conditional Supertonic engine strip, remote catalog toolbar, search, language/gender/age/use-case/favorite filters, counts/status live region, accessible listbox/options, cards, pager, and conditional provider option controls. Keep Supertonic quick select and fixed settings behavior when active. Extend `DESIGN.md` Section 5/7 for provider cards/filter rows/voice cards/pager and add token-based CSS only. Match supplied screenshot structure while keeping TF Agent palette. No emoji icons; use existing text/SVG/icon conventions. Cards and inner play/favorite buttons must not double-select.
  Parallelization: Wave 2 | Blocked by: 2 | Blocks: 9, 10, 11
  References (executor has NO interview context - be exhaustive): `client/index.html:1233-1362`; `client/styles.css:1-20,2710-3145,3683-3784`; `DESIGN.md:1-41`; supplied Image #1/#2 structure; guide sections 9-13; frontend `design/README.md`, `redesign-skill.md`, `perfection/README.md` already routed for this task.
  Acceptance criteria (agent-executable): DOM/source tests prove all IDs/script order/roles/aria labels/live regions/provider controls exist; Supertonic has no favorite control; remote filters expose required five language choices; cards show name/badge/meta/play/favorite/selected check; pager has aria label; CSS yields 1/2/3 columns at required breakpoints with three rows/page and no foreign raw palette values outside DESIGN tokens; keyboard focus is visible.
  QA scenarios (name the exact tool + invocation): happy — `node --check client/index.js client/tts-voice-catalog-model.js client/tts-provider-api.js; node --test tests/tts-panel-provider-ui.test.js tests/panel-regressions.test.js --test-name-pattern="TTS|tts"`; failure — static fixture missing module, key UI, role/aria, overflow guard, or provider option; Evidence `.omo/evidence/task-8-tts-typecast-elevenlabs-catalog.txt`.
  Commit: N | User explicitly prohibited commits.

- [x] 9. Integrate provider-scoped catalog state, filters, favorites, selection, and preview cancellation
  What to do / Must NOT do: RED integration tests first, then make narrow orchestration edits in `client/index.js`. Add provider-scoped catalogs/status/errors/selection/options/filter/page/favorite sets and one active preview operation. On provider select: cancel old worker/audio, restore that provider's state, load cached/fresh catalog, never mix fallback voices, rebuild quick select, and render provider-specific status. Apply language first for facets, reset invalid downstream choices/page deterministically, persist exact favorite keys, overlay server+hidden state, and listen for storage events. Sample toggles stop same voice or kill/supersede another; stale results cannot update state. Display `API_KEY_MISSING`, list failure, rate/quota/concurrency, empty, and cancellation distinctly. Do not put normalization or transport logic in this file.
  Parallelization: Wave 3 | Blocked by: 2, 4, 5, 6, 8 | Blocks: 10, 11
  References (executor has NO interview context - be exhaustive): `client/index.js:321-328,1198-1209,1686-1705,15494-15572,17242-17355,18264-18327`; library favorite/pager patterns `client/index.js:7894-7954,8295-8471,9250-9274,9457-9467`; approved storage/import decisions; Task 2/4 APIs.
  Acceptance criteria (agent-executable): integration tests drive Supertonic→Typecast→ElevenLabs switching, independent selections/options/catalogs, missing-key and independent provider failure, combined filters, facet reset, page reset/clamp, favorite persistence/hidden/storage sync/corrupt JSON, no Supertonic favorite, play→stop, play A→B kill, provider-switch kill, stale completion ignored, `REQUEST_CANCELLED` non-error, and preview cache priority. Existing Supertonic TTS tests remain green.
  QA scenarios (name the exact tool + invocation): happy — `node --test tests/tts-panel-orchestration.test.js tests/tts-voice-catalog-model.test.js tests/tts-provider-api.test.js`; failure — old child completes late, provider list fails, key missing, corrupt cache/storage, filtered selected voice disappears, shared voice requires save; Evidence `.omo/evidence/task-9-tts-typecast-elevenlabs-catalog.txt`.
  Commit: N | User explicitly prohibited commits.

- [x] 10. Integrate provider generation options, binary validation, result migration, and Premiere import
  What to do / Must NOT do: RED end-to-end contract tests first. Replace Supertonic-only payload building with an exhaustive provider dispatcher while leaving its payload unchanged. Remote payloads contain only approved voice ID and UI options; worker resolves source/owner/model/output. Typecast uses validated split/options and returns WAV; ElevenLabs returns MP3. Add format-specific magic/MIME/size validation without weakening `isUsableTtsOutputFile` for Supertonic, atomic output handling, provider-aware sample/result cache identity, and provider/model/options/extension metadata. Load legacy result JSON as `provider: supertonic`; do not rewrite it until a normal save. Make `ttsPremierePayload` derive safe extension from validated result and preserve Bin/timeline rules. When Eleven returns required-save, show an inline explicit `저장 후 사용` action; click calls save once and retries generation with returned ID.
  Parallelization: Wave 3 | Blocked by: 4, 5, 6, 8, 9 | Blocks: 11
  References (executor has NO interview context - be exhaustive): `client/index.js:17422-17649,18013-18344`; `host/index.jsx:4238-4456`; `tests/panel-regressions.test.js:4008-4229`; official provider TTS/add-shared contracts; Metis MP3/WAV and migration findings.
  Acceptance criteria (agent-executable): tests prove exhaustive provider dispatch, exact Supertonic payload unchanged, Typecast nested emotion/split contract, Eleven snake_case/defaults/deprecated-field absence, invalid range/source/model/voice rejection, WAV and MP3 validation, HTML/JSON rejection, temp cleanup, result provider provenance, legacy migration, dynamic Premiere extension, direct shared generation, explicit-save-only one retry, and unchanged host insert/Bin behavior.
  QA scenarios (name the exact tool + invocation): happy — targeted Node + Python worker suites plus `node --test --test-name-pattern="TTS|tts" tests/panel-regressions.test.js tests/tts-engine-install.test.js tests/tts-text-model.test.js`; failure — unknown voice/provider mismatch, corrupt audio, partial file, save declined/fails, invalid options, legacy record; Evidence `.omo/evidence/task-10-tts-typecast-elevenlabs-catalog.txt`.
  Commit: N | User explicitly prohibited commits.

- [x] 11. Execute full browser, responsive, regression, security, and visual QA
  What to do / Must NOT do: RED harness scenarios first, then add `tests/tts_voice_ui_harness.py` following existing Playwright harnesses. Serve `client/index.html`, stub CEP/host and the provider-process module with sanitized deterministic fixtures, and drive provider select → catalog → filters → card selection → favorite persistence/storage event → preview stop/supersede → generation options → result. Capture 375/768/1280 populated screens and loading, empty, missing-key, 429/quota, focus, playing, and explicit-save states. Run the full explicit Node suite, Python worker suite, syntax/type/lint/no-excuse/LOC checks, secret scan, and visual-qa image-diff against matching pre-change app baselines. Dispatch both mandatory read-only visual QA oracle passes and fix/re-run until both pass. Do not compare the foreign screenshots pixel-for-pixel and do not make live provider calls.
  Parallelization: Wave 3 | Blocked by: 7, 8, 9, 10 | Blocks: final verification
  References (executor has NO interview context - be exhaustive): `tests/subtitle_frame_ai_ui_harness.py:12-32,192-243`; `harnesses/premiere-agent-runtime-qa/adapters/cli.md:18-27`; visual-qa SKILL.md steps 1-4; frontend design QA 375/768/1280 rule; supplied screenshots as qualitative reference; dirty-worktree status.
  Acceptance criteria (agent-executable): every automated suite passes; screenshots show no clipped Korean, horizontal overflow, unstable card rows, missing focus, mixed-provider state, or broken loading/error/empty layouts; secret scan finds no provider key values/key access in browser modules/localStorage/log fixtures; both visual QA passes return PASS; no `dist`/package/commit artifact exists; changed-file list is scope-only.
  QA scenarios (name the exact tool + invocation): happy — run `python tests/tts_voice_ui_harness.py`, explicit full Node file list, `uv run ... pytest -q tests/tts_provider_worker`, syntax/checker commands, visual-qa diff/oracles; failure — 375px overflow, Korean wrap/clipping, stale preview, missing-key/429 state, forced worker error, secret sentinel scan; Evidence `.omo/evidence/task-11-tts-typecast-elevenlabs-catalog/` with TXT/JSON/PNG/MD outputs.
  Commit: N | User explicitly prohibited commits.

## Final verification wave
> Runs in parallel after ALL todos. ALL must APPROVE. Surface results and wait for the user's explicit okay before declaring complete.
- [x] F1. Plan compliance audit — read the final diff and every task evidence artifact; verify all Must haves, Must NOT haves, approved owner decisions, official-contract corrections, and test commands. Reject self-reported success without artifacts. Evidence `.omo/evidence/final-f1-plan-compliance.md`.
- [x] F2. Code quality review — inspect trust boundaries, provider state machine, typed errors, cache/redirect/output safety, cancellation races, legacy migration, module responsibilities, <=250 pure LOC for new Python/JS, and dirty-hunk preservation. Run all relevant static checks independently. Evidence `.omo/evidence/final-f2-code-quality.md`.
- [x] F3. Real manual QA — in the browser harness, independently repeat Typecast and ElevenLabs provider select/filter/favorite/preview/generate flows and all required error/responsive states at 375/768/1280; inspect screenshots directly for CJK and overflow. No paid/live calls. Evidence `.omo/evidence/final-f3-manual-qa.md` plus screenshots.
- [x] F4. Scope fidelity — compare `git status --short` and diff against the pre-work dirty baseline; prove no unrelated user changes were overwritten, no key/secret/dist/release/commit artifact was created, bridge stayed excluded, and deleted `install-premiere-agent.cmd` stayed untouched. Evidence `.omo/evidence/final-f4-scope-fidelity.md`.
- Completion rule: all four reviewers must return APPROVE on the same revision. Surface their reports and wait for the user's explicit final okay before declaring the implementation complete.

## Commit strategy
- No commits, pushes, PRs, rebases, or branch operations. The user explicitly prohibited them.
- Keep changes reviewable by todo and record the exact changed paths in each evidence artifact.
- If later authorized to commit, use small conventional commits aligned to contract/model, providers, UI integration, runtime setup, and QA; that authorization is not present now.

## Success criteria
- Provider cards switch independently among Supertonic 3, Typecast, and ElevenLabs without silent fallback or state leakage.
- Typecast and ElevenLabs sanitized catalogs load through the worker with current documented pagination/fields and provider-scoped missing-key/error states.
- Search, language, gender, age, use case, favorite-only, language-scoped facets, counts, invalid-filter reset, and 3/6/9 paging work together and remain accessible.
- Typecast snapshot provenance/counts are exact; 105 active matching voices can be Korean-verified, unmatched live voices are unknown, and stale snapshot-only voices never appear.
- Favorites persist/reload/synchronize using the four exact keys; server favorites can be locally hidden; Supertonic shows no unsupported favorite control.
- Preview never overlaps: old audio and worker processes stop, stale completions are ignored, cancellation is non-error, cache priority is deterministic, and arbitrary preview URLs cannot be fetched.
- Typecast and ElevenLabs generation payloads/options are revalidated worker-side, paid/account-mutating actions never occur in automated QA, and shared voice saving requires an explicit user click only after a specific required-save response.
- Valid provider WAV/MP3 outputs are accepted atomically; JSON/HTML/partial/oversized audio is rejected; Supertonic RIFF/WAVE validation remains strict.
- New results retain provider/model/options/format provenance, old results load as Supertonic without destructive migration, and Premiere Bin/timeline import continues to work with safe dynamic extensions.
- API keys remain worker-only environment values and never appear in browser code paths, argv, payloads, localStorage, caches, stdout/stderr, tests, screenshots, or release artifacts.
- Setup/install/package source manifests include the worker/runtime state checks while bridge remains excluded; no public release/package build is run.
- Targeted baseline, new JS/Python/wire/integration tests, full Node regression, browser harness, security scan, and dual-oracle visual QA all pass on the same final revision.
- Diff is limited to planned files and preserves all pre-existing user modifications/untracked files and the deleted installer CMD state.
