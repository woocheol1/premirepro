# DoneClaim: Todo 2 pure auto-edit model

Status: DONE

## Changed files

- `client/auto-edit-model.js`
- `tests/auto-edit-model.test.js`
- `.omo/evidence/openmontage-auto-edit/task-2/`

No existing client controller/HTML/CSS, host source, unrelated tests, release output, package, or OpenMontage source was edited. Nothing was staged or committed.

## Delivered contract

- Dependency-free UMD/CommonJS API exposed as both `require()` and `window.TFAutoEditModel`.
- One strict parse boundary creates a versioned, immutable snapshot. `analyze` calls it once, then passes only normalized data through feature and candidate derivation.
- Occurrence identity is recomputed from sequence key, media type, track index, ProjectItem node ID, frame-snapped timeline and source ranges, and occurrence discriminator. Index-only, incomplete, duplicate, non-finite, inverted, sub-frame, and out-of-sequence inputs throw `TFAutoEditModelError` codes before a model is returned.
- Canonical SHA-256 `ae2-*` content hashes replace the collision-prone 32-bit IDs. The exact reported legacy collision now yields two unique keep candidates, and an explicit collision guard throws instead of silently discarding distinct candidates.
- Feature provenance is bound to the normalized snapshot: cross-snapshot features throw `AUTO_EDIT_STALE_FEATURES`, forged normalized snapshot hashes throw `AUTO_EDIT_INVALID_INPUT`, and changed feature payloads throw `AUTO_EDIT_INVALID_FEATURES`.
- Present malformed track/clip/signal containers fail closed with typed track/signal codes, while zero or negative rational frame rates fail at both `snapToFrame` and `analyze` with `AUTO_EDIT_INVALID_FRAME_RATE` rather than returning or propagating `NaN`.
- Features include frame-snapped per-track gaps, contiguous video shots, explicit/low-energy silence ranges, media-scene boundaries, and optional visual signals. Missing visual input is the empty capability.
- Candidates cover keep/remove/split/move/place with stable IDs, confidence, source-signal provenance, Korean reasons, and a deterministic set hash. Linked A/V candidates target the complete link group, require a common editable range, and become keep-only when any member is locked, offline, unsupported, or lock-unknown.
- The live Todo 4 host fixture normalizes without an adapter: schema version 1, flat strong identity/timing fields, structural eligibility, linked video/audio, empty sequence, and ignored text-free caption preservation metadata all passed.

## Post-write architecture answers

1. Boundary ownership: `normalizeSnapshot` alone accepts untrusted host JSON; `deriveFeatures` requires its normalized result, and `generateCandidates` requires normalized snapshot/features.
2. Determinism: canonical key sorting plus dependency-free SHA-256-derived `ae2-*` hashes; tracks, clips, signals, candidates, and provenance are sorted before hashing.
3. Timeline precision: 23.976 and 29.97 canonicalize to 24000/1001 and 30000/1001; every timeline/source/signal range becomes integer frame bounds.
4. Link safety: `linkGroupId` groups A/V occurrences; structural candidates include all group keys, use common overlap, and fail closed on any ineligible member.
5. Side effects: none. The module has no dependencies, DOM, host/Codex bridge, timers, network, filesystem, or timeline mutation calls.
6. Failure behavior: known typed codes are thrown immediately; unknown signals are rejected and no unknown operation input is accepted by this Todo 2 surface. Plan-operation parsing remains Todo 3 ownership.
7. Optional capability behavior: absent visual analysis yields `features.visual = []`; supplied visual signals contribute explicit keep-candidate provenance.
8. Consumer compatibility: CommonJS/browser surfaces are equal, and the independent host-boundary driver consumes the real Todo 4 fixture successfully.

## Verification and adversarial disposition

- Baseline/RED/GREEN, direct verifier replay, syntax, manual CLI, browser UMD, host-boundary, scope/LOC, and source identity receipts are indexed in `evidence-manifest.md`; `verification-fix/` is the authoritative final receipt set.
- Malformed, transcript/caption-shaped, prompt-injection-shaped, unknown-signal, non-finite, inverted, out-of-range, ambiguous identity, stale-hash, linked-range, locked/offline, and missing-destination cases are executable tests.
- Dirty worktree: existing changes were preserved; scoped status shows only the assigned new paths.
- Misleading success: two initial capture mistakes and one pre-fix replay attempt were retained with `-invalid` names and excluded from the claim; corrected receipts carry real process exit codes.
- Flaky timing: model behavior is synchronous and clock-free; IDs/hashes are content-only and repeat identically across reordered fixtures and repeated runs.
- Repeated interruptions: final production/test SHA-256 values are `990B5A031E9AD6198A302FE2793C86EE3434899FF3209E36AFB502BD307B23C9` and `5A27052438ED72D4FFC86FB4780E7A67CAD0DBDD2024D1E58C366214B07EAFB3`, matching the post-repair source audit.
- Long-run/cancel class: this pure synchronous Todo 2 module intentionally has no long-running or cancelable operation. Run cancellation belongs to Todo 6; no cancellation claim is made here.

## Cleanup and residual risks

- No temporary package, runtime, distribution, staging, cache, or generated media was created. Reproducible QA drivers remain only in the assigned evidence directory.
- JavaScript LSP initialization was unavailable because the workspace has no TypeScript installation; both changed JavaScript files pass executable `node --check` instead.
- Production remains dependency-free UMD/CommonJS at exactly 250 nonblank lines, satisfying the explicit Todo 2 source ceiling.
- Real Premiere mutation is outside this pure-model task. The model/host boundary is proven with Todo 4's generated real-host fixture, while transaction safety remains Todos 5/8 ownership.
- The browser proof is an isolated VM browser-global load, not a rendered CEP surface; UI rendering is outside Todo 2.

Commit-ready grouping (no commit authorization): `feat(auto-edit): model timeline cut candidates` with the two new product/test files; evidence stays uncommitted.
