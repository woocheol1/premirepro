AdversarialVerify
=================

## Verdict

`confirmed`

Confidence: high (`0.94`). The prior blocker is absent from the current distributable client artifact. The current provenance remains complete and accurate against the frozen OpenMontage commit. The exact targeted test command is green. The validator has several nonblocking portability-coverage gaps, documented below, but an independent recursive scan found no non-portable checkout path in the artifact that the packaging script would ship.

Evidence path: `.omo/evidence/openmontage-auto-edit/task-1/verification-r2/todo-1-adversarial-verification-r2.md`

## Original intent and desired outcome

Todo 1 requires a portable machine-readable provenance/runtime contract for all 13 authoritative OpenMontage pipeline manifests at source SHA `8fd96c8357923ad8edac74da6fd690bae16ad7c9`. Each row must accurately classify source stability, capability, inputs/outputs, runtime/reuse disposition, AGPL boundary, relevance, target mapping, and exclusion risk. The target must not copy or distribute OpenMontage code, prompts, assets, generated media, secrets, speech/subtitle runtimes, or renderers. Source and target tree/dirty-state receipts must be preserved without mutating the source checkout, `dist`, staging, or unrelated work.

The portability correction specifically had to replace the previously shipped local checkout paths with logical identifiers and prevent machine-specific absolute/profile/UNC/rooted checkout state from entering the client payload.

## User-outcome review

The expected user-visible result is satisfied:

- `client/auto-edit-provenance.json:9` now uses logical `OpenMontage` rather than a local checkout path.
- `client/auto-edit-provenance.json:27` now uses repository-relative `OpenMontage/LICENSE`.
- `package-premiere-agent.ps1:22` includes the whole `client` directory, so the client contract is the task artifact eligible to ship. `package-premiere-agent.ps1:45` excludes `tests`; the synthetic negative path fixtures are therefore not distributable payload.
- An independent recursive scan of every string value in the client contract found zero drive-absolute, drive-relative, UNC, Windows-rooted, POSIX-rooted, tilde-home, environment-rooted, or profile-segment values. URLs were separately recognized and not misclassified as filesystem paths.
- No exact local source checkout, target checkout, current-user profile, UNC, or profile-variable leak was found in the client contract or integration documentation. The test contains only synthetic negative fixtures.

The prior blocker is therefore gone from the artifact that would enter the installer payload.

## Independent 13-manifest, hash, license, and source summary

The independent summary read frozen Git blobs at the recorded source commit, rather than trusting the contract or prior evidence:

- Source HEAD: `8fd96c8357923ad8edac74da6fd690bae16ad7c9`.
- Frozen source tree: `f829b27825ea951e8502cafe156446a3ad73a5bd`.
- Contract top-level and nested source SHA: both exact matches.
- Contract tree SHA: exact match.
- Frozen `pipeline_defs/**/*.yaml` count: `13`.
- Contract rows / unique names: `13 / 13`.
- Missing paths / extra paths: `[] / []`.
- Per-row frozen blob SHA-256 or `name`/`version`/`stability` mismatches: `[]`.
- Stability counts: `production=6`, `beta=7`.
- Reuse counts: `clean-room-reimplement=6`, `exclude=7`.
- Rows with one actionable `target_capability.id`: `13`.
- Rows explicitly excluding renderers: `13`.
- Speech/subtitle runtime dependency hits: `[]`.
- Unsafe AGPL reuse rows: `[]`.
- Secret-like key/value hits: `[]`.
- Frozen license SHA-256: `0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0`; both contract fields match. The frozen file identifies GNU Affero General Public License version 3.
- Frozen edit-decision schema SHA-256: `409893222369bcce2f1341aaebfbca6c339bf8021a4ab70a63771bcaeaaf5097`; contract matches.

The matrix is actionable: every row has a nonempty capability, inputs, outputs, target-owned runtime contract, one target capability, relevance, and risk/exclusion reason. The row paths are repository-relative and resolve at the frozen commit.

## Adversarial portability reproduction

The real exported `validateProvenance` boundary was exercised by cloning the current contract and replacing `source.path` with each variant.

Rejected as non-portable:

- drive-rooted backslash: `D:\\work\\OpenMontage`
- drive-rooted forward slash: `D:/work/OpenMontage`
- UNC backslash and forward-slash forms
- device UNC form
- POSIX-rooted form
- `~/...` and `~\\...`
- `%USERPROFILE%\\...` and `%HOME%/...`
- `$HOME/...` and `${HOME}/...`
- explicit `C:/Users/...` and `/home/...` profile paths

Accepted as intended:

- `OpenMontage`
- `OpenMontage/LICENSE`

Accepted by the validator even though non-portable or machine-resolved:

- drive-relative `D:work\\OpenMontage`
- single-backslash Windows-rooted `\\work\\OpenMontage`
- named-tilde `~builder/work/OpenMontage`
- `$env:USERPROFILE\\OpenMontage`
- `${env:USERPROFILE}\\OpenMontage`
- `$USERPROFILE\\OpenMontage`
- `file:///D:/work/OpenMontage`

This is a coverage weakness in `tests/auto-edit-provenance.test.js:39,72-85,186-198`, not a current-artifact failure: none of these accepted values occurs anywhere in the distributable client contract. Todo 1 and the release policy require the shipped artifact to be clean; the current artifact satisfies that criterion. A later hardening change should validate all path-bearing string values recursively or allowlist logical repository-relative path fields, and should add these accepted hostile forms as fixtures.

## Secrets, AGPL copying, source, dist, and dirty attribution

- Independent recursive secret-key/value scan of the client contract: zero hits.
- Exact normalized source-line comparison (minimum 80 characters) across frozen `AGENTS.md`, `AGENT_GUIDE.md`, `LICENSE`, the edit-decision schema, and all 13 manifests versus all three task files: zero matches.
- Rolling 20-word source sequence comparison over the same scope: zero matches. This is evidence against copied long source/license/prompt prose; it is not a legal originality determination.
- Every current row has `source_code_copied=false`, `code_copy=false`, `prompts_copied=false`, `assets_copied=false`, `generated_media_copied=false`, and `distributable=false`.
- The frozen manifest, license, and schema working-tree blobs match the frozen commit. No consulted pipeline/license/schema file is dirty.
- Source HEAD/tree are unchanged. The source repository remains independently dirty in unrelated shopping-shorts/intake work. Its current status differs from `source-status-portability-after.txt` by 12 later unrelated paths; this prevents claiming the whole source status is byte-for-byte frozen now, but does not indicate Todo 1 mutation. `AGENTS.md` was already dirty in the task baseline.
- Target HEAD/tree remain `c59af74ce42f46dbabcccff83267e93f4dbbe6ca` / `04b4954cbd86021528c7b4d6ec6643302247b14b`, matching the task receipt. The three task-owned paths remain exactly the three untracked files recorded by the DoneClaim.
- `git status --short -- dist` is empty. The only current dist file is `dist/release/TF-agent-0.1.9-setup.exe`, last written `2026-07-31T06:01:31Z`, before Todo 1. This verifier did not generate or mutate `dist`.
- No stage, commit, reset, checkout, clean, or product edit was performed.

## Programming and remove-ai-slops direct pass

- `tests/auto-edit-provenance.test.js` is `192` pure LOC, below the 250 LOC ceiling.
- The three tests are deterministic, fast, criterion-linked behavior tests. They use no sleeps, mocks, prose snapshots, deletion-only assertions, or assertions that merely prove a requested deletion.
- The missing-manifest, unsafe-copy, subtitle-runtime, secret-like, and path fixtures exercise real boundary rejection and are not tautological.
- No unnecessary production parser, normalizer, wrapper, dependency, or speculative abstraction was added; the large JSON is required provenance data.
- Nonblocking false-confidence notes: the test validates manifest/tree/license hashes mainly for shape rather than frozen values; arbitrary unknown reuse modes can pass unless they match the disallowlist; `generated_media_copied=false` is not asserted by `validateProvenance`; and portability checking is limited to two fields and misses the accepted forms listed above. The current values were independently verified correct, so these gaps do not violate the present artifact criteria.
- The DoneClaim does not contain a separate programming/remove-ai-slops report, but this direct pass covers both required perspectives. The prior verifier report also contains an explicit slop/overfit section; report coverage was not trusted as a substitute for this pass.

## Commands and exits

1. `node --test tests/auto-edit-provenance.test.js tests/install-scripts.test.js`
   - Exit: `0`
   - Result: `23` tests, `23` passed, `0` failed/cancelled/skipped.

2. `node --check tests/auto-edit-provenance.test.js`
   - Exit: `0`.

3. `node -` with an independent frozen-blob inventory script using `git show <source-sha>:<path>`, `git ls-tree`, `crypto.createHash('sha256')`, and direct YAML metadata extraction.
   - Exit: `0`.
   - Result: 13/13 exact inventory; no path, digest, metadata, source/tree/license/schema, reuse, target-mapping, secret, or runtime mismatch.

4. `node -` with the exported `validateProvenance` adversarial path matrix.
   - Exit: `0`.
   - Result: common drive/UNC/rooted/tilde/profile variants rejected; seven additional non-portable forms accepted as documented above; logical values accepted.

5. `node -` recursive shipped-contract portability and source-copy scan.
   - Exit: `0`.
   - Result: zero shipped path hits; zero copied exact source lines >=80 characters; zero shared 20-word source sequences.

6. `git -C C:/CursorDevelop2/OpenMontage rev-parse HEAD`, `git -C C:/CursorDevelop2/OpenMontage rev-parse HEAD^{tree}`, `git -C C:/CursorDevelop2/OpenMontage status --short`, and frozen/worktree blob comparisons.
   - Exit: `0`.
   - Result: HEAD/tree exact; consulted manifest/license/schema blobs unchanged; unrelated source status has advanced since the task receipt.

7. `git status --short -- client/auto-edit-provenance.json tests/auto-edit-provenance.test.js docs/AUTO_EDIT_OPENMONTAGE_INTEGRATION.md` and `git status --short -- dist`.
   - Exit: `0`.
   - Result: exactly three task-owned untracked files; no dist status.

## Repro

From the target repository root:

```powershell
node --test tests/auto-edit-provenance.test.js tests/install-scripts.test.js
node --check tests/auto-edit-provenance.test.js
git status --short -- client/auto-edit-provenance.json tests/auto-edit-provenance.test.js docs/AUTO_EDIT_OPENMONTAGE_INTEGRATION.md
git status --short -- dist
git -C C:/CursorDevelop2/OpenMontage rev-parse HEAD
git -C C:/CursorDevelop2/OpenMontage rev-parse 'HEAD^{tree}'
git -C C:/CursorDevelop2/OpenMontage status --short -- AGENTS.md AGENT_GUIDE.md LICENSE pipeline_defs schemas/artifacts/edit_decisions.schema.json
```

To reproduce the remaining path-boundary gap, import `validateProvenance`, clone the current contract, set `source.path` in turn to `\\work\\OpenMontage`, `$env:USERPROFILE\\OpenMontage`, `${env:USERPROFILE}\\OpenMontage`, `$USERPROFILE\\OpenMontage`, and `file:///D:/work/OpenMontage`, then observe `validateProvenance(fixture)` return `[]` for each. Independently scan the actual current client JSON to confirm none is present.

## Checked artifact paths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` (exact Todo 1)
- `client/auto-edit-provenance.json`
- `tests/auto-edit-provenance.test.js`
- `docs/AUTO_EDIT_OPENMONTAGE_INTEGRATION.md`
- `package-premiere-agent.ps1`
- `.omo/evidence/openmontage-auto-edit/task-1/done-claim.json`
- `.omo/evidence/openmontage-auto-edit/task-1/verification/todo-1-adversarial-verification.md`
- baseline/status/tree/test/manual/adversarial/source-receipt evidence under `.omo/evidence/openmontage-auto-edit/task-1/`
- frozen source `AGENTS.md`, `AGENT_GUIDE.md`, `LICENSE`, `schemas/artifacts/edit_decisions.schema.json`, and all 13 `pipeline_defs/*.yaml` blobs
- `omo:programming` and `omo:remove-ai-slops` skill instructions

## Exact evidence gaps

1. The current validator is not an exhaustive path boundary and accepts seven non-portable variants listed above. The actual shipped contract is independently clean, so this is a hardening note rather than a Todo 1 blocker.
2. The source worktree has received unrelated changes after the task receipt, so the current full source status cannot reproduce byte-for-byte. Frozen commit/tree and every consulted manifest/license/schema blob still reproduce, and the delta is confined to unrelated shopping-shorts/intake paths.
3. The tests do not prove current manifest/license/schema hash values against source blobs; this verifier did so independently. Strengthening the boundary would reduce future false confidence.

## Final recommendation

`confirmed` — stop Todo 1 verification. The portability blocker is gone and the current artifact satisfies the stated provenance, source, license, clean-room, secret, runtime, source-mutation, dist, and dirty-attribution outcomes. Carry the validator coverage gaps as nonblocking hardening notes rather than reopening the completed artifact.
