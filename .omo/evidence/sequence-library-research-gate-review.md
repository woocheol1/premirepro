# Sequence Library Research Gate Review

## recommendation

REJECT

## originalIntent

Determine whether TF-agent can save the currently selected Premiere sequence as a reusable folder-library item that preserves the sequence's video/audio track structure, optionally carries its used media and special dependencies, displays a thumbnail captured at a user-chosen timeline time, and imports the sequence into the current Premiere project. The answer must distinguish proven API capability from behavior that still requires live Premiere testing and must ground implementation recommendations in this repository.

## desiredOutcome

A factual, evidence-linked feasibility answer and implementation boundary that identifies a workable save primitive, a workable restore primitive, a credible thumbnail path, repository reuse points, unsupported dependency classes, and the exact empirical gates needed before claiming a portable package.

## userOutcomeReview

The synthesis correctly establishes that `Sequence.exportAsProject(outputPath)` and `Project.importSequences(path, sequenceIDs)` exist, and it correctly refuses to equate a `.prproj` subset with a byte-complete portable media archive. It also identifies useful repository surfaces for sequence identity, timeline inventory, filesystem-backed library UI, and existing frame capture.

The proposed V1 is nevertheless not implementation-ready because it assumes that a GUID captured before `exportAsProject` can be stored and passed to `importSequences` for the newly exported project. None of the cited contracts proves that the exported project preserves that sequence ID, and the research journal itself previously identified exported-sequence-ID discovery as open. The synthesis also says Project Manager has no documented end-to-end CEP/UXP automation API; Adobe's pinned CEP sample directly configures `app.projectManager.options` and invokes `app.projectManager.process(app.project)`. That API may be unreliable and must be test-gated, but saying it is not exposed removes a material implementation option from the feasibility analysis.

## blockers

### B1 — exported sequence ID handoff is not proven

- `violatedCriterion`: UR-C2 — export/import claims must be correctly bounded and the proposed restore path must be supported by evidence.
- Observation: `SYNTHESIS.md:28-30` directs the implementation to call `importSequences` with stored GUIDs, but no journal artifact or live verification establishes that the source sequence's pre-export `sequenceID` remains the ID inside the `.prproj` created by `exportAsProject`. `wave-2-librarian-legacy-export-import.md` explicitly left “exported sequence-ID discovery” open; `wave-3-librarian-import-semantics.md` documents only the import method and post-import identity change, not pre-export-to-exported-project GUID preservation. The official CEP sample places export and import examples next to each other but does not demonstrate the ID handoff.
- `evidencePointer`: `.omo/ultraresearch/20260813-sequence-library/SYNTHESIS.md:28-30`; `.omo/ultraresearch/20260813-sequence-library/wave-2-librarian-legacy-export-import.md` under `## EXPAND`; `.omo/ultraresearch/20260813-sequence-library/wave-3-librarian-import-semantics.md`; Adobe pinned sample `Adobe-CEP/Samples@e4946b73.../TypeScript/PProPanel-vscode/dom_app/src/Premiere.jsx:87-116`; `.omo/ultraresearch/20260813-sequence-library/verify-local-runtime.md` (`Live behavioral verdict: NOT RUN`).
- Exact gap: prove GUID preservation with a disposable Premiere fixture, or change the recommendation to make exported-project sequence-ID discovery/validation an explicit prerequisite and abstain from prescribing the stored source GUID.

### B2 — Project Manager automation is incorrectly characterized as absent

- `violatedCriterion`: UR-C1 — material feasibility claims must be factually supported; UR-C3 — implementation recommendations must follow available repo/official sample evidence.
- Observation: `SYNTHESIS.md:9`, `claim-ledger.md`, and `wave-1-librarian-project-manager.md` say Project Manager has no documented end-to-end automation API. Adobe's pinned CEP sample implements `consolidateProject`, configures `app.projectManager.options` including `affectedSequences` and `destinationPath`, then calls `app.projectManager.process(app.project)`. The community-maintained scripting reference also exposes Project Manager options. Reliability is empirically uncertain and current Adobe guidance indicates ExtendScript bugs are deprioritized, but that supports “available, legacy, and test-gated,” not “not exposed/refuted.”
- `evidencePointer`: `.omo/ultraresearch/20260813-sequence-library/SYNTHESIS.md:7-9`; `.omo/ultraresearch/20260813-sequence-library/claim-ledger.md` row `Project Manager can be automated...`; `.omo/ultraresearch/20260813-sequence-library/wave-1-librarian-project-manager.md`; Adobe pinned sample `https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L1800-L1847`; scripting reference `https://ppro-scripting.docsforadobe.dev/general/projectmanager/`.
- Exact gap: revise the research to distinguish CEP Project Manager's exposed sample API from the lack of UXP parity and from its known reliability gaps; evaluate it as an optional tested collector rather than refuting its existence.

## notes

- The portability boundary around `exportAsProject` is otherwise appropriately cautious: the Adobe scripting contract says the new project contains the sequence and constituent media items, but it does not promise physical media copying or closure over proxies, MOGRTs, Dynamic Link, fonts, LUTs, or plug-ins.
- The repository already has a current-playhead frame capture path using unsupported QE (`host/index.jsx:7265-7322`) plus timeline seeking (`host/index.jsx:574-586`). The synthesis's supported CEP encoder recommendation is defensible as a production boundary, but it should explicitly acknowledge the existing QE implementation and the missing `.epr`/completion integration. This is a NOTE because the synthesis already flags live thumbnail fidelity testing and does not claim the QE path is supported.
- Direct remove-ai-slops/programming pass: no production code or tests were changed by this research. No excessive, tautological, deletion-only, implementation-mirroring, or removal-only tests exist in the research artifact. The main maintenance/false-confidence risk is the unproved GUID handoff, captured as B1; no separate slop blocker applies.
- No research-specific executor report, code-review report, manual QA matrix execution artifact, or notepad was supplied. The journal includes the intended live QA fixture but explicitly reports it was not run. These missing artifacts are not independently blocking because this assignment's stated deliverable is research, and the two blockers above are proven directly from the synthesis/journal and official sample.

## checkedArtifactPaths

- `.omo/ultraresearch/20260813-sequence-library/SYNTHESIS.md`
- `.omo/ultraresearch/20260813-sequence-library/research-scope.md`
- `.omo/ultraresearch/20260813-sequence-library/expansion-log.md`
- `.omo/ultraresearch/20260813-sequence-library/claim-ledger.md`
- `.omo/ultraresearch/20260813-sequence-library/verified-claims.md`
- `.omo/ultraresearch/20260813-sequence-library/verify-local-runtime.md`
- All `wave-1-*`, `wave-2-*`, and `wave-3-*` journal files in the session directory
- `host/index.jsx:94-180, 574-586, 1289-1447, 5921-6485, 7265-7322, 10885-12397, 14833-14870, 15029-15035`
- `client/index.html:709-833`
- `client/index.js:10745-15365`
- `client/timeline-inventory-model.js:1-184`
- Adobe scripting reference pages for `Sequence.exportAsProject`, `Project.importSequences`, and `ProjectManager`
- Pinned Adobe CEP sample at `Adobe-CEP/Samples@e4946b73ac1e566dced8e95dba10811c31036927`
- Pinned Adobe UXP sample at `AdobeDocs/uxp-premiere-pro-samples@f924f04d0983e06b8126c2486d6c37bb8e52fb42`

## exactEvidenceGaps

1. No live or documentary proof that the original sequence GUID is preserved inside the `.prproj` emitted by `exportAsProject`.
2. No corrected assessment of the exposed CEP `app.projectManager.process` path, its supported options, target-version behavior, and reliability boundary.
3. Live Premiere fidelity remains intentionally deferred for media copying, special dependency closure, invalid IDs, collisions, post-import discovery, and exact thumbnail/color behavior; this is acceptable only if the synthesis does not convert those unknowns into a guaranteed implementation contract.
