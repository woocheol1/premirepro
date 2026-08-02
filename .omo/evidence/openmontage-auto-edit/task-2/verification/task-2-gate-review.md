# AdversarialVerify

verdict: needs-fix
recommendation: REJECT
confidence: high (0.98)

## originalIntent

Todo 2 was intended to add a dependency-free ES5/CEP-safe UMD/CommonJS pure model that strictly parses the active-sequence host boundary, creates collision-safe strong occurrence identities and frame-snapped normalized data, derives text-free timeline/audio/scene/visual features, and emits deterministic keep/remove/split/move/place candidates with trustworthy hashes, Korean reasons, confidence, and provenance. Malformed, non-finite, truncated, unsupported, or identity-ambiguous input must fail closed with a typed error and no partial model; locked/offline inputs must remain visible but must not receive structural candidates.

## desiredOutcome

A caller can pass the Todo 4 identity-rich snapshot to `analyze` and receive a deterministic, immutable candidate model whose IDs do not merge distinct candidates, whose feature provenance is bound to the same snapshot, and whose public parsing/frame helpers cannot silently turn malformed input into an empty or non-finite model.

## userOutcomeReview

The normal path is substantially present and reproducible: the focused suite passes 14/14, both files parse, the browser/CommonJS surfaces match, the Todo 4 fixture normalizes, manual output contains all five candidate kinds with Korean reasons, supported frame rates snap, linked A/V is kept together, and locked/offline groups are keep-only. The artifact is not safe to accept yet because adversarial inputs reproduce three criterion-level integrity failures: candidate-ID collision drops a valid candidate, stale cross-snapshot features are accepted as current provenance, and malformed/non-finite boundary values can be silently accepted or returned by the public API.

## blockers

### B1 — distinct candidates collapse under a stable-hash collision

- violatedCriterion: `Todo2.What/AC — strong occurrence identity; deterministic stable hashes/candidate IDs; overlapping multi-track candidate coverage and provenance` (`.omo/plans/premiere-openmontage-auto-edit.md:85,88`)
- observation: Two distinct, strong occurrences on separate video tracks deterministically produce the same `cand-keep-51a0f61e`. `generateCandidates` deduplicates solely by that 32-bit ID, so the result has two occurrences but only one keep candidate; one target is silently dropped.
- evidencePointer: `client/auto-edit-model.js:73`, `client/auto-edit-model.js:216`, `client/auto-edit-model.js:220`; reproduced console output `MULTITRACK_CANDIDATE_COLLISION ...`, `LIVE_OCCURRENCES 2 LIVE_KEEP 1`, process exit `3`.
- exactRepro:

  ```powershell
  @'
  const m=require("./client/auto-edit-model.js");
  function c(d,n){return {name:n,clipNodeId:n,projectItemNodeId:"item",occurrenceDiscriminator:d,timelineStart:0,timelineEnd:1,sourceIn:0,sourceOut:1,speed:1,linkGroupId:""};}
  const r=m.analyze({version:1,sequence:{key:"seq",frameRate:24,duration:1},tracks:{video:[
    {index:0,clips:[c("multitrack-17ogj5e-1b28","one")]},
    {index:1,clips:[c("multitrack-1pk45tx-144d","two")]}
  ],audio:[]},signals:[]});
  console.log(r.snapshot.occurrences.map(x=>x.key));
  console.log(r.candidates.filter(x=>x.kind==="keep").map(x=>[x.id,x.targetOccurrenceKeys]));
  process.exit(r.snapshot.occurrences.length===2 && r.candidates.filter(x=>x.kind==="keep").length===1 ? 3 : 0);
  '@ | node -
  ```

- expected: two distinct keep candidates or collision-safe disambiguation; no valid candidate may be discarded.
- actual: occurrences `occ-92321a35` and `occ-ea62c21f`; one keep candidate `cand-keep-51a0f61e`; exit `3`.

### B2 — stale features from another snapshot are accepted as current provenance

- violatedCriterion: `Todo2.AC — stable hash determinism and candidate provenance` (`.omo/plans/premiere-openmontage-auto-edit.md:88`) and the claimed normalized snapshot/features boundary.
- observation: `generateCandidates(snapshot, features)` never checks `features.snapshotHash === snapshot.hash` or validates the feature object. Features derived from a structurally different snapshot generate a remove candidate against the current snapshot carrying `analysis:silence:foreign`. `deriveFeatures` also accepts a shallow object with an arbitrary stale `hash`.
- evidencePointer: `client/auto-edit-model.js:194-205`, `client/auto-edit-model.js:218-233`; reproduced console output `STALE_FEATURES_ACCEPTED true true` and `STALE_SNAPSHOT_HASH_ACCEPTED ae1-stale`, exit `0`.
- exactRepro:

  ```powershell
  @'
  const m=require("./client/auto-edit-model.js");
  const clip=(item,disc)=>({clipNodeId:disc,projectItemNodeId:item,occurrenceDiscriminator:disc,timelineStart:0,timelineEnd:5,sourceIn:0,sourceOut:5,speed:1,linkGroupId:""});
  const raw=(item,disc,signals)=>({version:1,sequence:{key:"seq",frameRate:24,duration:10},tracks:{video:[{index:0,clips:[clip(item,disc)]}],audio:[]},signals});
  const current=m.normalizeSnapshot(raw("item","take",[]));
  const foreign=m.normalizeSnapshot(raw("other","other",[{id:"foreign",type:"silence",start:1,end:2,confidence:1}]));
  const features=m.deriveFeatures(foreign);
  const candidates=m.generateCandidates(current,features);
  console.log(features.snapshotHash!==current.hash,candidates.some(x=>x.sourceSignals.includes("analysis:silence:foreign")));
  '@ | node -
  ```

- expected: typed stale-hash/snapshot-mismatch failure and no candidates.
- actual: `true true`; a foreign-signal candidate is returned.

### B3 — the public boundary is not strict for malformed containers or a non-finite rational frame rate

- violatedCriterion: `Todo2.What/QA — do not accept NaN/Infinity; malformed/non-finite input fails with a typed code and no partial model` (`.omo/plans/premiere-openmontage-auto-edit.md:85,89`) plus the verifier brief's typed malformed/non-finite requirement.
- observation: `tracks.video: "not-an-array"`, `tracks.audio: 42`, and `signals: "not-an-array"` are silently coerced to empty arrays and return a successful empty model. Separately, `snapToFrame(1,{numerator:0,denominator:0})` returns `NaN` instead of throwing `AUTO_EDIT_INVALID_FRAME_RATE`. `analyze` with the same rational eventually throws `AUTO_EDIT_INVALID_INPUT` only when hashing the propagated non-finite sequence value.
- evidencePointer: `client/auto-edit-model.js:78-88`, `client/auto-edit-model.js:132-135`, `client/auto-edit-model.js:180`; reproduced `MALFORMED_CONTAINERS {"ok":true,...}`, `BAD_RATIONAL_ANALYZE ... AUTO_EDIT_INVALID_INPUT`, `BAD_RATIONAL_SNAP {"ok":true,"value":null}` (JSON encodes returned `NaN` as `null`), exit `0`.
- expected: malformed containers and zero denominators fail immediately with a typed boundary/frame-rate error; no model/NaN result.
- actual: successful empty model and a public `NaN` return.

## confirmedEvidence

- Exact focused test: `node --test tests/auto-edit-model.test.js` -> exit `0`; 14 pass, 0 fail/cancel/skip.
- Syntax: `node --check client/auto-edit-model.js` -> exit `0`; `node --check tests/auto-edit-model.test.js` -> exit `0`.
- UMD/CommonJS: `node .omo/evidence/openmontage-auto-edit/task-2/browser-umd-qa.js` -> exit `0`; `SURFACE_EQUAL true`.
- Manual CLI: `node .omo/evidence/openmontage-auto-edit/task-2/manual-qa-cli.js` -> deliberate exit `17`; stdout contained keep/remove/split/move/place and Korean reasons; stderr contained typed `AUTO_EDIT_INVALID_CLIP`. The nonzero outcome is intentional and correctly declared in `manual-qa-command.txt`, not a false success.
- Todo 4 interoperability fixture: `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` -> exit `0`; schema 1, one video/one audio linked group, empty fixture accepted, caption metadata not consumed.
- Reorder determinism: reordered object keys, tracks, and signals produced equal sequence/feature/candidate hashes (`REORDER_STABLE true true true`).
- Bounds/errors: zero, sub-frame, negative, non-finite, inverted/out-of-sequence clips; non-finite/inverted signals; root/track truncation; unsupported version/reverse; and ambiguous duplicate identity all failed with `TFAutoEditModelError` in the covered paths.
- Linked/locked/offline: linked A/V targets use complete occurrence-key groups; staggered one-sided signals emit no link-breaking mutations; locked/offline fixture emitted `keep` only with `structuralEligible=false`. This matches Todo 2; throwing locked/offline target errors belongs to later plan/apply layers.
- Prompt-injection-shaped strings in allowed name/label values remained inert and never became reasons or index-only targets. Transcript/caption/prompt-shaped field names failed closed; text-free caption fingerprints were ignored.
- Candidate kinds/reasons/confidence: exact suite and manual CLI reproduced keep/remove/split/move/place, Hangul reasons, confidence within `0..1`, and strong-looking `occ-xxxxxxxx` targets rather than generic numeric indices.
- Flake/timeout: ten consecutive focused runs exited `0` (202-292 ms); source/test scan found no timers, promises, random/wall-clock dependency, async work, or cancellation surface. Timeout/cancel is N/A for this synchronous Todo 2 module and belongs to Todo 6.
- Pure LOC/dependencies: production model is 241 physical / 238 pure LOC; no `require`/imports, DOM, host/Codex bridge, network, filesystem, or mutation API. Syntax uses ES5 function/`var` style. Production SHA-256 `2D0A8FDDFD6177DEEEE7AF0BECA0085C355ED49B9B0989D34172F3DE21321FA3`; test SHA-256 `8D18072EC60128476A5C4AD03804651B584406302B4E72E1A22D451C57773E6E`.
- Dirty attribution: scoped status contains only the assigned untracked task paths. Unrelated dirty work was not reset, staged, committed, or edited during verification.

## remove-ai-slops / programming direct pass

- No deletion-only/removal-verification tests, prose snapshot pins, mocks, sleeps, filesystem/network coupling, or tautological expected-values-derived-from-output were found.
- The 14 tests generally assert observable behavior, and adversarial boundary tests are meaningful. The UMD equality check exercises the actual source in a VM.
- Coverage gaps that caused blockers: no collision regression, no stale feature/snapshot mismatch regression, no malformed track/signal container regression, and no zero-denominator rational frame-rate regression.
- Maintenance NOTE (not independently blocking): `tests/auto-edit-model.test.js` is 268 pure LOC, above the programming skill's general 250-LOC ceiling. The production model is within the explicit Todo limit, but its maximum line length is 752 characters and several multi-stage functions are compressed into single lines; this is excessive-complexity/slop risk and makes the 238-pure-LOC result less reviewable.
- Maintenance NOTE (not independently blocking): the all-kinds test combines many outcomes (kinds, gaps, shots, silences, determinism, provenance, confidence, Korean reasons, linked target coverage) in one fixture; narrower behavior tests would localize failures.
- No separate code-review report/manual-QA matrix in the task-2 evidence folder demonstrates its own `remove-ai-slops`/`programming` perspective. This is an evidence gap, not an additional blocker, because this direct pass was completed.

## checkedArtifactPaths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` (exact Todo 2)
- `.omo/boulder.json` (active work identity; `omo ulw-loop status --json` unavailable because `omo` is not installed/on PATH)
- `client/auto-edit-model.js`
- `tests/auto-edit-model.test.js`
- `tests/auto-edit-host-snapshot.test.js` only as the permitted Todo 4 interoperability fixture
- `.omo/evidence/openmontage-auto-edit/task-4/manual-host-snapshot.json` only through the permitted compatibility driver
- `.omo/evidence/openmontage-auto-edit/task-2/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-2/evidence-manifest.md`
- `.omo/evidence/openmontage-auto-edit/task-2/{green-auto-edit-model.log,syntax-check.log,source-audit.log,evidence-validation.log,manual-qa-command.txt,manual-qa.stdout.log,manual-qa.stderr.log,browser-umd-qa.js,browser-umd-qa.log,manual-qa-cli.js,host-boundary-compat-qa.js,host-boundary-compat-qa.log,scoped-git-status.log}`

## exactEvidenceGaps

1. No artifact or test demonstrates collision-safe occurrence/candidate IDs; the independent live collision repro proves the opposite.
2. No artifact or test rejects a feature set whose `snapshotHash` differs from the supplied snapshot; independent repro proves foreign provenance is accepted.
3. No artifact or test rejects malformed non-array track/signal containers or a zero rational denominator at the public helper boundary; independent repro proves silent empty coercion/`NaN`.
4. The worker receipts do not include an independent code-review report with overfit/slop coverage; direct review found the above missing adversarial classes.

## terminalConclusion

The normal-path implementation is real, deterministic, and broadly aligned, so this is not a wholesale false positive. It is `needs-fix`: B1-B3 violate explicit Todo 2 identity/provenance/strict-boundary criteria and are reproducible from the shipped artifact. Stop after fixing those failures and adding narrow regressions that fail on the current implementation.
