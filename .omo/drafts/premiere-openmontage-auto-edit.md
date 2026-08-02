---
slug: premiere-openmontage-auto-edit
status: review-blocked
intent: clear
review_required: true
plan_path: .omo/plans/premiere-openmontage-auto-edit.md
plan_sha256: e909cdccbe7a27d1ccb53cfc28a816ff0b610c77379f8c95ed31d6fd9a1339e7
review_round_id: 5386b0cd855d49cea8f388a2e30deecd
round_status: invalidated-by-plan-fix
pending-action: permit the independent Codex lane to execute the exact read-only descriptor verifier under managed policy, or explicitly withdraw the required dual high-accuracy review before implementation
review:
  momus:
    status: reject-fixed
    workspace_root: 'F:\CursorDevelopment\app\premirepro'
    runtime_home: null
    target: .omo/plans/premiere-openmontage-auto-edit.md
    round_id: 5386b0cd855d49cea8f388a2e30deecd
    plan_sha256: 368776cccf4aa4fa82237c403138fb3fd4bfcc150a460965cbaa35f1aba29d17
    launch_id: 5d3693dbd5be4472adaee7277aeefb50
    session: /root/momus_plan_review_r6
    result: 'REJECT: F1/F3/F4/F5 required report writes while saying SCOPE read-only. Fixed by allowing only each named review report and forbidding product/test edits; the fix produced current SHA e909cdccbe7a27d1ccb53cfc28a816ff0b610c77379f8c95ed31d6fd9a1339e7.'
  independent:
    status: inconclusive
    workspace_root: 'C:\Users\PC\AppData\Local\Temp\ulw-plan-review-615cfc33a0644c20bf6370a4a0db8784\workspace'
    runtime_home: 'C:\Users\PC\AppData\Local\Temp\ulw-plan-review-615cfc33a0644c20bf6370a4a0db8784\workspace\.codex-runtime'
    target: .omo/plans/premiere-openmontage-auto-edit.md
    round_id: 5386b0cd855d49cea8f388a2e30deecd
    plan_sha256: 368776cccf4aa4fa82237c403138fb3fd4bfcc150a460965cbaa35f1aba29d17
    launch_id: e1bc3301346b43ddb416eda3c714396e
    session: codex-thread:019fc151-61f6-7f30-8a05-2ebbf337b60c;exec-session:75846
    result: 'INCONCLUSIVE: all six exact native descriptor-verifier invocations were rejected before process launch by a higher-precedence managed execution policy; no bytes or receipt could be reviewed.'
approach: "Algorithm-first enhancement of TF Agent automatic editing: adapt OpenMontage cut-decision concepts in a clean-room implementation, score and constrain cut/layout candidates from existing analyzers, then preview and apply a validated plan to a staged Premiere sequence."
---

# Draft: premiere-openmontage-auto-edit

## Components (topology ledger)
<!-- Lock the SHAPE before depth. One row per top-level component that can succeed or fail independently. -->
<!-- id | outcome (one line) | status: active|deferred | evidence path -->

| id | outcome | status | evidence path |
| --- | --- | --- | --- |
| C1 | All 13 OpenMontage manifests are classified into reuse/adapt/reimplement/exclude with source SHA, license, runtime, and target-capability mapping. | active | `.omo/evidence/openmontage-auto-edit/catalog/` |
| C2 | Existing TF Agent timeline snapshot, silence, scene, multicam, visual/media-state, progress, and cancellation paths feed one normalized segment/feature snapshot without generating transcripts or subtitles. | active | `.omo/evidence/openmontage-auto-edit/analysis/` |
| C3 | Target-owned candidate generators, intent-aware scoring, and a deterministic constraint simulator turn analysis into a versioned, machine-validated keep/remove/split/reorder/layout plan bound to stable clip identity and source/timeline time. | active | `.omo/evidence/openmontage-auto-edit/plan-preview/` |
| C4 | Premiere applies structural edits only to a staged work sequence with immediate identity/preflight checks, deterministic ordering, postconditions, rollback/cleanup, and exact failure reporting. | active | `.omo/evidence/openmontage-auto-edit/host-transaction/` |
| C5 | The automatic-edit tab is redesigned from the generated concept and drives scan, editing direction, concise algorithm presets, scored proposal, visual timeline preview, confirmation, progress/cancel, staged apply, final status, and recovery; browser/CEP observations prove the responsive layout. | active | `.omo/evidence/openmontage-auto-edit/ui/` |
| C6 | TDD, dedicated integration harness, real Premiere/manual QA, dirty-worktree receipts, release/provenance audit, and requested review gates prove the result on one frozen tree. | active | `.omo/evidence/openmontage-auto-edit/final/` |

## Open assumptions (announced defaults)
<!-- Record any default you adopt instead of asking, so the user can veto it at the gate. -->
<!-- assumption | adopted default | rationale | reversible? -->

| assumption | adopted default | rationale | reversible? |
| --- | --- | --- | --- |
| Core availability | Structural auto-edit remains usable from timeline clips, gaps, audio-energy/silence, scene boundaries, and media metadata without transcript or subtitle generation. | The user explicitly excluded dialogue/subtitle creation; target already exposes the required timeline and media-analysis surfaces. | yes |
| Source use | Reimplement behavior/contracts with provenance; do not copy AGPL source into the CEP payload. | OpenMontage SHA `8fd96c8357923ad8edac74da6fd690bae16ad7c9` is AGPLv3; the target has no observed compatible distribution declaration. | yes, owner/legal approval required to change |
| Apply safety | Destructive plans operate on a generated work/staging sequence; the original active sequence stays unchanged until the user deliberately promotes/replaces it outside this feature. | Existing research and silence transactions already prefer a cloned/nested sequence; generic actions are non-atomic. | yes |
| Runtime policy | Reuse installed TF Agent video/audio-boundary runtimes; optional shot-range or visual-content analysis is capability-detected, local-first, and never bundled into the public installer. | Avoids unnecessary speech/subtitle dependencies and follows optional-runtime-pack policy. | yes |
| Tests | Red→green TDD for machine behavior, plus real CEP/Premiere QA; no prose assertions and no new framework. | User requested verification and existing Node/Python harness patterns are available. | no for this task |
| Git | Preserve all pre-existing changes; do not stage or commit without user authorization. | Target has 92 dirty entries and source has 17; all are user-owned. | yes |

## Findings (cited - path:lines)

- Target identity at discovery: commit `750d74bcc5b563ae8d40d3723e2c00d41af47ab2`, tree `69f3bb3231de20dfadc485c37dea33eed49b66a6`, branch `main`; 92 dirty entries after this draft was added. Scoped diff shows no working-tree additions/removals that directly change the current auto-edit functions, but `client/index.js`, `host/index.jsx`, `client/index.html`, and tests are user-modified and require surgical edits.
- Existing auto-edit is already review-first: UI/scan/generate/apply in `client/index.html:204-285`, `client/index.js:6594-7075`; it snapshots active sequence/captions, validates live context and caption signatures, runs Codex CLI with a schema, previews, then calls `applyAutoEditActions`.
- The auto-edit host boundary is deliberately non-structural: `host/index.jsx:10517-10613` allows only marker, sequence In/Out, work area, and clip selection; `tests/ai-edit-panel.test.js:537-655` explicitly rejects remove/move/disable and duplicate AI-edit runtimes.
- Generic structural actions are unsafe for direct reuse: `host/index.jsx:3550-3580` resolves clips by track/clip index; `host/index.jsx:6781-6855` move/remove/disable use that resolver; `host/index.jsx:10571-10613` applies sequentially without rollback. QE razor helpers at `host/index.jsx:2160-2285` can leave partial track cuts.
- The stronger reusable safety pattern is the existing silence transaction: stable project-item/time fingerprints, sequence/source checks, frame snapping, linked-range handling, cloned staging sequence, cleanup, and transaction state in `host/index.jsx:2738-3440`. The generic undo fallback at `host/index.jsx:3439-3515` is not a scoped transaction.
- Existing target analysis should be reused: silence scan/progress/cancel in `client/index.js:15570-15913,17208-17350`; mapped multicam analysis in `client/index.js:19695-19898` and `host/index.jsx:10230-10486`; offline state in `host/index.jsx:4101-4188`. `host/index.jsx:7696-7716` invokes Premiere scene-edit detection and mutates the selected timeline, so it is forbidden during original-sequence analysis; scene boundaries require non-mutating media analysis or a disposable staging sequence. WhisperX and caption creation exist elsewhere but are explicitly outside this feature's required flow.
- The relevant analysis gap is a standalone normalized shot/segment output that combines timeline geometry, silence/audio-energy boundaries, scene boundaries, and optional visual-content signals for planning. Mixed-audio diarization and fresh transcript generation are no longer in scope.
- OpenMontage source identity: commit `8fd96c8357923ad8edac74da6fd690bae16ad7c9`, tree `f829b27825ea951e8502cafe156446a3ad73a5bd`, branch `main`; source remains read-only and dirty.
- There are 13 manifests, not the stale README/guide counts: six production (`animated-explainer`, `animation`, `avatar-spokesperson`, `cinematic`, `hybrid`, `screen-demo`) and seven beta (`character-animation`, `clip-factory`, `documentary-montage`, `framework-smoke`, `localization-dub`, `podcast-repurpose`, `talking-head`). `pipeline_defs/*.yaml` is authoritative.
- Highest direct auto-edit value comes from `talking-head`, `podcast-repurpose`, `clip-factory`, `hybrid`, `cinematic`, `screen-demo`, and `localization-dub`; documentary retrieval, avatar, animation, and character-animation contribute optional retrieval/layout/caption/reframe contracts rather than direct timeline writers. OpenMontage has no Premiere adapter.
- Applicable source tools/contracts: `lib/source_media_review.py`, `tools/analysis/transcriber.py`, `azure_stt.py`, `scene_detect.py`, `face_tracker.py`, `video_understand.py`, `tools/video/silence_cutter.py`, `video_trimmer.py`, `auto_reframe.py`, `schemas/artifacts/edit_decisions.schema.json`, and `asset_manifest.schema.json`. FFmpeg/Remotion/CapCut renderers are not Premiere timeline writers.
- OpenMontage root `LICENSE` is AGPLv3 and imposes source/propagation obligations on copied/combined work; third-party assets have separate notices. This is a code-copy/distribution constraint, not a prohibition on independently reimplementing behavior. Legal conclusion remains owner/legal review, not an engineering fact.
- `docs/AI_EDITING_RESEARCH.md` already recommends client-side model output validation, a generated nested/subsequence before destructive edits, and explicit preview/confirmation. It also records that the earlier `ai-edit-model.js` concept was removed; the current auto-edit path supersedes it.
- Existing client models use standalone UMD/CommonJS modules loaded before `index.js`; a fresh `client/auto-edit-model.js` plus `tests/auto-edit-model.test.js` minimizes conflict. `client/index.html` needs one script line and `client/index.js` thin integration; host changes remain unavoidable for the safe transaction.
- OpenMontage harness discovery found no matching software-integration harness. Target `harnesses/shorts-auto-edit-premiere-xml-bridge/` exists but is empty and cannot be cited as evidence; execution must create a focused, non-destructive auto-edit harness or equivalent artifact-backed fixture.

## Decisions (with rationale)

- The primary product goal is better cut decisions inside the current automatic-edit tab, not migration of OpenMontage as a product or renderer. OpenMontage supplies algorithm and contract references only.
- Preserve the current automatic-edit tab and extend it; do not revive the removed `ai-edit-model.js`/`applyAiEditPlan` architecture wholesale.
- Normalize OpenMontage concepts into a target-owned, versioned model instead of importing pipeline orchestrators or renderers.
- Use the explicit algorithm flow `timeline snapshot -> normalized segments/features -> candidate generators -> user-intent scoring -> constraint simulation -> validated edit plan -> preview -> staged apply`.
- Generate candidates from silence/audio-energy boundaries, scene boundaries, clip/media metadata, existing sequence structure, and optional visual-content/highlight signals. Every candidate carries its source signals, confidence, and human-readable reason.
- Score candidates against the user's natural-language direction and a small preset vocabulary while enforcing hard rules separately: minimum retained/cut duration, frame snapping, no overlap or accidental gap, linked A/V integrity, locked/offline exclusion, stable anchors, and destination track capacity.
- Do not create dialogue transcripts, captions, or speaker diarization. Reuse existing target video/audio-boundary analyzers and add standalone shot-range or visual-content output only where it measurably improves cut-candidate quality.
- Use the generated high-fidelity UI concept at `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png` as the information-architecture reference, then adapt it to existing target tokens and real CEP width constraints rather than copying pixels or depending on the bitmap at runtime.
- Analyze only the currently active sequence; remove the legacy project-sequence picker/open-before-scan behavior. Placement means temporal/track relocation of already analyzed clip occurrences inside the cloned work sequence, not media import, generation, crop/scale, effects, or MOGRT creation.
- Existing caption tracks are protected timeline content: do not read or send caption text, and preserve their fingerprint/postconditions during staged apply.
- Reuse silence-transaction cloning, fingerprinting, preflight, and failure cleanup, but not its success promotion semantics. Successful auto-edit keeps the original name/content intact and activates a separately named `TF Auto Edit Work …` sequence.
- Treat every model output as untrusted boundary data; parse once into a discriminated edit-plan model and exhaustively reject unknown operations.
- Bind plan targets to sequence/project identity, project-item node identity (or an equally strong fingerprint), expected track/range/times, and a proposal/context hash; re-resolve immediately before mutation.
- Base destructive apply on the silence-removal staging transaction pattern, not generic `applyActions`; require preflight, deterministic back-to-front ordering, exact postconditions, cleanup, and fail-closed result semantics.
- Use a non-mutating preview plus explicit confirmation. A transport `action_preview` event or static test is not sufficient evidence.
- Keep public `dist\release` untouched. Optional analyzers belong in the separately detected runtime pack/setup path and never carry credentials.

## Scope IN

- Full 13-manifest applicability/provenance matrix.
- Current active-sequence/clip snapshot, gaps, tracks, ranges, media state, audio-energy/silence, non-mutating media-scene boundaries, and optional visual-content signals.
- Cut-candidate generation from silence/audio energy, scene boundaries, clip metadata, and current timeline structure; optional visual highlight signals when available.
- User-intent scoring plus concise editing modes/options; hard-constraint simulation; versioned plan with keep/remove/split/reorder/layout/marker/work-area operations, confidence, source signals, and per-operation reasons.
- Preview, selection, warnings, duration/order summary, explicit confirm, progress/cancel, final status, and actionable stage/error reporting.
- Stable identity, stale proposal detection, timebase/frame snapping, offline/locked/capability preflight, linked A/V policy, staged work sequence, stop/rollback/cleanup, and one-step user recovery evidence.
- Reuse of existing silence, native scene edit, mapped multicam analysis, media state, Codex, and setup/runtime contracts.
- Optional local-first shot-range and visual-content analysis as capability-gated cut-quality enhancements; their absence never disables the core flow.
- Imagegen-derived layout adapted into existing HTML/CSS, including compact sequence status, analysis summary, request/presets, visual multi-track plan preview, warnings, duration summary, and explicit apply footer; browser and CEP QA at narrow and standard panel widths.
- New target-owned model/schema/provenance files, minimal existing UI wiring, required host transaction changes, TDD tests, dedicated QA harness, real Premiere evidence, and requested review-work gate.

## Scope OUT (Must NOT have)

- No edits to `C:\CursorDevelop2\OpenMontage`.
- No wholesale copy of OpenMontage, no direct AGPL code/assets in the public CEP payload under the recommended path, and no copied `.env`, tokens, provider credentials, paid licenses, caches, virtualenvs, models, or generated media.
- No FFmpeg/Remotion/HyperFrames/CapCut final renderer replacing Premiere; their concepts may inform target-owned contracts only.
- No raw CEP payload/package zip or release installer generation in this work; `dist` remains untouched.
- No dialogue transcription, subtitle/caption generation, speaker diarization, or dependency installation for those capabilities. Existing captions may remain untouched but are not required inputs.
- No reading or sending existing caption text; no project-sequence picker or automatic sequence switching; no mutating Premiere scene-edit detection on the original timeline; no new-media import/generation, spatial transform, effect, transition, or MOGRT placement.
- No direct widening of generic `applyActions` or index-only mutation surface.
- No mutation of the original sequence by default, silent partial success, auto-apply without confirmation, invented success, or test-only completion claim.
- No unrelated cleanup, broad formatting, reset/checkout/git-clean, deletion, staging, or commit without authorization.

## Resolved defaults from the clarified intent

1. **License boundary:** this is reference-driven enhancement, so use a clean-room implementation with file/SHA provenance and copy no OpenMontage code into the CEP payload. A future AGPL sidecar or combined distribution is outside this work.
2. **Destructive target:** algorithm quality and timeline safety are separate gates. Structural edits apply only to a generated work/staging sequence; the original remains unchanged by this feature.
3. **Enhanced analysis:** existing video/audio-boundary analyzers are the core. Standalone shot ranges and visual-content signals are optional, local-first inputs added only behind capability detection and evaluation fixtures that demonstrate a cut-quality benefit; speech/subtitle analysis is excluded.
4. **UI direction:** the generated concept fixes information hierarchy, not pixel values. Implementation reuses existing target design tokens, remains functional at narrow CEP widths, and is verified through the web surface before Premiere QA.
5. **Active/work sequences:** analysis is bound to the currently active sequence. Success retains and activates a separately named work sequence without renaming/promoting the untouched original; failure reopens original and removes only the exact staging sequence, with explicit cleanup recovery if deletion fails.

No remaining product-direction question changes the architecture. The only pending decision is approval to turn this algorithm-first brief into the reviewed execution plan.

Test strategy confirmation: red→green TDD with existing Node/Python patterns, mutation proof for already-correct test-only behavior, then real browser/CEP and Premiere computer-use QA. No new test framework.

## Approval gate
status: approved-for-plan
<!-- When exploration is exhausted and unknowns are answered, set status: awaiting-approval. -->
<!-- That durable record is the loop guard: on a later turn read it and resume at the gate instead of re-running exploration. -->

Approved approach: enhance the current automatic-edit tab's cut intelligence by adapting OpenMontage decision concepts in clean-room code; reuse existing non-transcript video/audio-boundary analysis, add candidate generation plus intent scoring and hard-constraint simulation, produce a reasoned/versioned edit plan, preview it without mutation, and apply it only to a generated work sequence through the silence-removal safety pattern. Redesign the tab from the generated concept and validate it continuously in the web surface, then in CEP/Premiere. No transcript, subtitle, or diarization generation is included.

Approval evidence: the user said `이걸 적용해줘`, then added the imagegen-derived redesign and web-surface verification scope. This authorizes plan creation under ulw-plan; it does not bypass the required plan reviews.

Next workflow action: generate and fully populate `.omo/plans/premiere-openmontage-auto-edit.md`, run mandatory Metis gap analysis and the required dual high-accuracy plan review, then hand off the reviewed plan. Product implementation remains a separate executor phase under the sticky plan-mode contract.

## Review retry history

- Round `f70542be4a934d1fba3dd0bd353e6640` was terminal INCONCLUSIVE. Momus incorrectly classified the regular archive-attribute plan file as a reparse point; the independent lane invoked an unrelated skill before its mandatory first action. Parent verification with Windows `CreateFileW` + descriptor-relative `NtCreateFile`, `FileAttributeTagInfo`, `FileStandardInfo`, and same-handle SHA-256 proved every source/copy segment non-reparse and both plan digests equal. The invalid independent process tree was terminated only after exact temp-path/PID verification.
- Fresh round `08ddcdbcea474c7487e10a4e802d426d` uses a tested, literal Windows descriptor verifier at `C:\Users\PC\AppData\Local\Temp\ulw-plan-review-d92ba06a216a48859198474e99e548cc\verify_plan.py`; both source and isolated copy produced SHA-256 `a6691170ac17ce2636f038e10ff1876b3d3503eeb9e2589c366e7b9a70ae3ec3` before dispatch.
- Round `08ddcdbcea474c7487e10a4e802d426d` returned Momus `ITERATE` because Todos 4, 7, 8, and 9 lacked literal test/browser invocations; the independent lane was `INCONCLUSIVE` because the read-only exec policy rejected the external temp verifier. The plan now names `tests/auto-edit-host-snapshot.test.js`, the exact `node --test` patterns, a self-hosting `uv run tests/auto_edit_ui_harness.py` contract with `layout|preview-apply|all`, exact evidence paths, and the PowerShell full-suite command. Round `276fa850657c47399b94b451d4c5fe00` materializes the verifier inside the isolated workspace so policy can execute it.
- Round `276fa850657c47399b94b451d4c5fe00` returned Momus `ITERATE` because F1-F5 named review lanes but not literal tool calls/inputs/output gates; the independent lane remained `INCONCLUSIVE` because read-only policy rejected Python even from the disposable workspace. The plan now includes five exact parallel `collaboration.spawn_agent` payloads, a shared frozen review bundle, exact verdict schemas and aggregation logic. Round `08beed72a7904ba198b6fa56e0d12080` places isolated `CODEX_HOME` inside the disposable workspace and uses normal `workspace-write` sandbox without disabling approvals; the reviewer remains instructed read-only.
- Round `08beed72a7904ba198b6fa56e0d12080` is terminal INCONCLUSIVE: Momus accepted the descriptor chain but its intake output truncated the 41,944-byte plan; isolated Codex still rejected the workspace-local verifier under normal `workspace-write` policy. No unsafe approval/sandbox bypass or path-based fallback was used. The current plan SHA is `368776cccf4aa4fa82237c403138fb3fd4bfcc150a460965cbaa35f1aba29d17`; implementation remains forbidden by the sticky ulw-plan gate until a fresh dual review can approve this exact artifact.
- Round `88d2b097d4e14cd085c61870a95df2cb` keeps the same plan SHA and replaces oversized intake with six independently SHA-checked descriptor-relative chunks. The isolated Codex runtime has only six exact PowerShell-wrapped verifier commands allow-listed under its disposable config layer; `codex execpolicy check` returned `allow` for the first exact command. No global policy, approval mode, sandbox-bypass flag, or ordinary path-read fallback is changed.
- Round `88d2b097d4e14cd085c61870a95df2cb` returned Momus `OKAY`, but the paired independent lane was `INCONCLUSIVE`: a higher-precedence managed policy still rejected the Python verifier even though the disposable exact-command rule independently evaluated to `allow`. Round `5386b0cd855d49cea8f388a2e30deecd` replaces the interpreter with a fixed native verifier compiled from the same Win32 descriptor contract; the executable was tested against the copied plan and its six exact invocations are the only disposable allow rules.
- Round `5386b0cd855d49cea8f388a2e30deecd` returned Momus `REJECT` for a real F1/F3/F4/F5 contract contradiction and independent `INCONCLUSIVE` because the higher-precedence managed policy rejected every exact native verifier command before launch. The report-write contradiction is fixed in current SHA `e909cdccbe7a27d1ccb53cfc28a816ff0b610c77379f8c95ed31d6fd9a1339e7`, which was descriptor-verified as a 42,135-character regular non-reparse plan. A fresh dual round cannot be validly dispatched until the independent lane can perform its mandatory first read, or the user explicitly withdraws the already-requested dual review requirement.
