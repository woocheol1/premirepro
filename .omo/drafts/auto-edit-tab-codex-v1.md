---
slug: auto-edit-tab-codex-v1
status: drafting
intent: clear
pending-action: write .omo/plans/auto-edit-tab-codex-v1.md
approach: Add a minimal first-class Auto Edit tool tab to the existing CEP panel, reusing current host sequence/caption collection and Codex CLI execution patterns. Keep v1 review-first: scan sequence, generate a JSON edit proposal with Codex, preview it, then apply only after an explicit button press through existing host allowlist-style validation.
---

# Draft: auto-edit-tab-codex-v1

## Components (topology ledger)
<!-- Lock the SHAPE before depth. One row per top-level component that can succeed or fail independently. -->
<!-- id | outcome (one line) | status: active|deferred | evidence path -->
- C1 | UI tab and simple workflow surface exists without restoring generic chat/bridge UI | active | client/index.html, client/index.js, client/styles.css, DESIGN.md
- C2 | Sequence/caption/clip snapshot is collected from Premiere safely | active | host/index.jsx projectContext/readSequenceCaptions/listMulticamSequence
- C3 | Codex CLI proposal generation returns validated JSON and clear ready/error states | active | client/codex-adapter.js, client/index.js utility chapter Codex pattern
- C4 | Review-first application applies only approved/supported actions and rejects stale sequence data | active | host/index.jsx applyActions/applyMulticamCutPlan patterns
- C5 | Regression, browser UI, visual QA, and manual Premiere verification are defined | active | tests/*.test.js, harnesses/premiere-agent-runtime-qa
- C6 | XML package bridge from shorts harness remains analyzed but not the v1 default in this CEP repo | deferred | harness workflow content read earlier; file disappeared from working tree during planning

## Open assumptions (announced defaults)
<!-- Record any default you adopt instead of asking, so the user can veto it at the gate. -->
<!-- assumption | adopted default | rationale | reversible? -->
- Auto Edit tab location | Add as a first-class sidebar tool near Frame AI / Silence, not inside Utility | User asked for a tab; existing tool navigation supports this directly | reversible
- UI complexity | Three primary controls: Analyze sequence, Generate proposal, Apply proposal; one compact mode select and one compact status/result area | User explicitly requested minimal inputs and buttons | reversible
- Codex route | Reuse local panel Codex CLI adapter first, not the HTTP bridge/EventSource chat UI | Tests explicitly prevent restoring generic bridge UI; adapter already handles discovery, redaction, soft/hard timeout | reversible
- Data source priority | Prefer existing generated subtitle result when available, then native sequence captions through readSequenceCaptions; include visible clip/track context from host | AI editing research says generated WhisperX subtitles are more reliable than native caption introspection alone | reversible
- Application safety | Generate/preview and apply are separate; v1 must not auto-apply after Codex returns | User asked for safe separation; current destructive edit patterns require review | reversible
- Edit operations | v1 proposal supports a narrow allowlist: create markers, set in/out/work area, select/disable/remove/move clips only if existing host validation supports them; broader XML/package export is deferred | Current host can validate concrete timeline actions; shorts XML bridge is not present as runnable code in this repo | reversible
- Test strategy | tests-after with focused Node regression first where practical, plus UI harness and manual Premiere checklist | Existing repo test style is Node static/VM regression plus optional Playwright harness | reversible

## Findings (cited - path:lines)
- Repo rules: release output is installer-first and generated release artifacts under dist must not be touched for this feature. AGENTS.md lines 5-45.
- Design system exists and describes this as a dense Premiere CEP panel with compact tool surfaces, dark tokens, .silence-block, .primary-action, and responsive constraints. DESIGN.md lines 3-40.
- The target harness initially read as a single workflow.md, not implementation code. It specified a safe Shorts auto-edit to Premiere XML/SRT bridge, source-of-truth files from a different TFstudio frontend/backend, non-destructive package generation, and direct Premiere mutation out of scope unless approved. That file was readable during exploration but is no longer present in the working tree; executor must re-check before implementation.
- Current repo is a buildless CEP panel: client/index.html, client/index.js, client/styles.css, host/index.jsx, bridge/server.js. README.md lines 1-31.
- Current UI is vanilla HTML/CSS/JS, not React. Tool state starts at state.activeTool = "silence"; cacheElements lists tool buttons/details; wireEvents wires buttons; setToolDetail toggles active buttons/details. client/index.js lines 139-314, 851-900, 1242-1265, 6335-6353.
- Host context already exposes active sequence metadata, video/audio tracks, and project items through projectContext(). host/index.jsx lines 248-271.
- Host can read native sequence captions when APIs are available through readSequenceCaptions(). host/index.jsx lines 5920-6006.
- Host exposes PremiereAgent.getContext, applyActions, readSequenceCaptions, listMulticamSequence, analyzeMulticamSpeakers, and applyMulticamCutPlan through evalScript-callable methods. host/index.jsx lines 8982-9161.
- Multicam implementation shows a review-first destructive apply pattern with sequence-key validation and disabled-clip application after reviewed segments. host/index.jsx lines 8312-8344 and 8825-8870.
- client/index.js already uses hostJsonCall() as the CEP boundary. client/index.js lines 6633-6635.
- Utility chapter markers are the closest existing Codex-driven review workflow: scan captions, build JSON-only prompt, validate returned chapters, store review state, preview, then apply reviewed markers. client/index.js lines 9753-9920; tests/panel-regressions.test.js lines 649-698.
- client/codex-adapter.js already handles Windows batch shim safety, Codex exec args, runner discovery, output redaction, failure messages, and runCodexCli(). client/codex-adapter.js lines 20-35, 219-247, 505-548, 1059-1173.
- AI editing research says model output should stay client-side, validated as data, and only allowlisted host actions should reach ExtendScript. It also says generated WhisperX subtitles should be preferred over unreliable native caption introspection, QE should not be a v1 dependency, and destructive edits should use review/sequence validation. docs/AI_EDITING_RESEARCH.md lines 3-14 and 81-91.
- Existing tests explicitly assert that the old AI edit tab/detail and ai-edit model files are removed. tests/ai-edit-panel.test.js lines 517-532. New work must update this contract rather than accidentally reintroduce old code.
- Existing tests also assert generic Codex chat/bridge UI is not restored for AI edit, including no EventSource or /api/runs UI in client/index.js. tests/ai-edit-panel.test.js lines 1969-1975.
- Test command guidance: this Windows repo should pass explicit .test.js file paths to node --test; do not rely on node --test tests. harnesses/premiere-agent-runtime-qa/adapters/cli.md lines 17-27.
- Dirty worktree exists before planning: client/index.html, client/index.js, client/silence-ui-model.js, client/styles.css, host/index.jsx, tests/panel-regressions.test.js, tests/silence-ui-model.test.js modified; DESIGN.md and docs/silent-edit-workflow-reference.md untracked. Treat as user work.

## Decisions (with rationale)
- Plan the implementation as a minimal v1 Auto Edit tool inside the existing CEP panel, not as a full TFstudio Shorts XML bridge. Rationale: the harness references files not present in this repo, while the Premiere CEP repo already has live sequence/caption/Codex/action boundaries.
- Reuse existing client-side Codex CLI execution and validation style instead of adding bridge HTTP chat UI. Rationale: tests prohibit generic bridge UI, and codex-adapter already handles safe local execution.
- Keep all Codex output as untrusted JSON data. Rationale: existing research and schema/action validation require allowlists and host-side revalidation.
- Separate "Analyze sequence", "Generate proposal", and "Apply proposal". Rationale: user requested simple controls, and destructive timeline mutation needs explicit confirmation.
- Do not add dependencies, package.json, installer changes, release artifacts, or runtime packs. Rationale: AGENTS.md release policy and user scope.
- Include tests-after plus visual/browser QA in the plan. Rationale: existing repo uses static/VM Node tests and local HTTP Playwright harnesses for CEP UI surfaces.

## Scope IN
- Add an Auto Edit sidebar tab and detail panel to client/index.html.
- Add compact CSS using existing DESIGN.md tokens and existing tool/silence utility component patterns.
- Add state, cached elements, event wiring, render helpers, and action handlers in client/index.js.
- Add or reuse a small browser global model file only if it materially reduces complexity; otherwise keep focused helpers near the related client workflow.
- Collect current active sequence/clip/track context via hostJsonCall("getContext") and captions via readSequenceCaptions plus existing subtitle result fallback.
- Build a compact Codex prompt for auto-edit proposals that includes only concrete sequence, clip, and caption data.
- Validate Codex JSON proposal before previewing or applying.
- Apply only user-reviewed and supported actions through hostJsonCall("applyActions") or focused host helpers if existing applyActions cannot enforce needed stale-sequence constraints.
- Update tests that currently assert AI edit removal into tests for the new minimal Auto Edit v1 contract.
- Run syntax, focused Node, full Node file-list, browser UI harness if feasible, visual QA screenshots if feasible, and list manual Premiere checks.

## Scope OUT (Must NOT have)
- Must not restore generic chatView/messages/promptInput/sendButton/bridgeStatus/conversationSelect UI.
- Must not add EventSource, /api/runs, /api/conversations, or generic bridge chat wiring to client/index.js for this feature.
- Must not resurrect removed ai-edit-model.js or ai-edit-plan.schema.json wholesale unless the executor proves a focused model/schema file is smaller and updates tests intentionally.
- Must not auto-apply a Codex proposal immediately after generation.
- Must not mutate active Premiere sequence without explicit Apply.
- Must not rely on QE DOM for v1 analysis or application.
- Must not edit installers, dist/release, packaging scripts, release artifacts, secrets, login state, API keys, Codex auth files, or runtime pack files.
- Must not hard-code machine-specific gstack paths or Codex auth paths.
- Must not overwrite unrelated dirty worktree changes; read current modified files before patching.

## Open questions
- None blocking. Recommended defaults are recorded above. User can veto any default at approval.

## Approval gate
status: awaiting-approval
pending action: write/fill .omo/plans/auto-edit-tab-codex-v1.md
approval requested: approve the defaults and approach above so the full decision-complete work plan can be written. Approval authorizes the plan only, not product-code implementation.
<!-- When exploration is exhausted and unknowns are answered, set status: awaiting-approval. -->
<!-- That durable record is the loop guard: on a later turn read it and resume at the gate instead of re-running exploration. -->
