# Todo 1 adversarial verification

## Verdict

`needs-fix`

Confidence: high (0.96). The required tests and independent source/hash inventory were reproduced against the live target and frozen OpenMontage SHA. The sole blocking defect is directly observable in the shipped client artifact and conflicts with the repository's release policy.

## Original intent and desired outcome

Todo 1 asks for a complete, machine-readable provenance/runtime contract for every authoritative OpenMontage pipeline manifest at source SHA `8fd96c8357923ad8edac74da6fd690bae16ad7c9`, with accurate production/beta classification, capability/input/output/runtime/reuse decisions, AGPL clean-room boundaries, no speech/subtitle dependency, no secrets or copied source, and baseline/post-task source/tree/dirty-worktree evidence without touching the source checkout, `dist`, staging, or unrelated user work.

The user-visible outcome should be a portable client-side contract and supporting documentation/tests that can enter the normal installer-first distribution path without leaking developer-machine state.

## Blocking finding

### AV-1 — machine-specific absolute paths are embedded in the distributable client payload

- Violated criterion: target `AGENTS.md` Release Distribution Policy, line 36: public installer/runtime content must never include machine-specific absolute paths; Todo 1 also requires source/tree/dist safety.
- Observation: `client/auto-edit-provenance.json` contains `C:/CursorDevelop2/OpenMontage` at `source.path` (line 9) and `C:/CursorDevelop2/OpenMontage/LICENSE` at `license.source_path` (line 27).
- Distribution evidence: `package-premiere-agent.ps1` line 22 includes the entire `client` directory as a required package entry, so both values are eligible to ship in the installer payload. The existing package verifier only recognizes a narrower `C:\Users\...` pattern and would not catch `C:/CursorDevelop2/...`.
- Repro: the independent Node summary reported exactly two `machine_specific_paths`, at `root.source.path` and `root.license.source_path`.
- Exact fix request: replace both values with portable repository-relative identifiers (for example, repository `OpenMontage`, `license_path: LICENSE`, and the already-relative per-manifest paths). Add a task-owned assertion rejecting drive-rooted Windows paths and other absolute checkout paths anywhere in the client contract. Rerun the exact targeted tests and the manual summary after the edit.

## Inventory, provenance, license, and classification review

- Frozen source HEAD: `8fd96c8357923ad8edac74da6fd690bae16ad7c9` — matches both contract SHA fields.
- Frozen source tree: `f829b27825ea951e8502cafe156446a3ad73a5bd` — matches the contract.
- `git ls-tree -r --name-only <SHA> -- pipeline_defs` contains exactly 13 YAML manifests; the matrix contains the same 13 relative paths, with no missing/extra rows and 13 unique names.
- Relevant YAML count is 14 when root `config.yaml` is included. `config.yaml` is global configuration, not a pipeline manifest, so excluding it from the 13-row pipeline matrix is correct. The exact frozen tree has 13 pipeline YAML files total, of which `framework-smoke.yaml` is explicitly a test/smoke pipeline; thus a prior phrase of “13 non-test manifests” should not be repeated literally. The product requirement of 13 total pipeline rows is satisfied.
- Every row's working-tree manifest SHA-256 matches both hash fields in the row. Each row's `name`, `version`, and `stability` matches the corresponding YAML metadata. None of the pipeline manifests are dirty in the source checkout.
- License SHA-256 `0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0` matches both contract fields. The source license is GNU Affero General Public License version 3; `AGPL-3.0-only` is consistent with the supplied license file.
- Schema SHA-256 `409893222369bcce2f1341aaebfbca6c339bf8021a4ab70a63771bcaeaaf5097` matches the consulted `schemas/artifacts/edit_decisions.schema.json`.
- Reuse classifications are `clean-room-reimplement: 6` and `exclude: 7`; all rows deny code/prompt/asset/generated-media copying and distribution. Renderer and speech-led capabilities are excluded; target dependencies are target-owned.
- Independent recursive secret scan found zero secret-like keys/values. An exact-line comparison against all 13 manifests, `AGENTS.md`, `AGENT_GUIDE.md`, `LICENSE`, and the source schema found zero copied source lines of 80 or more characters. This is evidence against copied AGPL prose/source, though it is not a legal originality determination.

## Commands reproduced

1. `node --test tests/auto-edit-provenance.test.js tests/install-scripts.test.js`
   - Exit: `0`
   - Result: 22 tests, 22 passed, 0 failed/cancelled/skipped.

2. Independent `node` stdin summary parser over the client contract plus `git ls-tree`, source files, and SHA-256 hashes.
   - Exit: `0`
   - Result: `pipeline_rows=13`, `unique_names=13`, `frozen_pipeline_yaml_count=13`, `relevant_yaml_with_root_config_count=14`, no missing/extra rows, no row hash or metadata mismatches, all commit/tree/license/schema checks true, no secrets, no copied exact source lines >=80 characters, two machine-specific paths.

3. Independent adversarial Node probe importing the real `validateProvenance` boundary.
   - First attempt exit: `1`; plain `JSON.parse` of `source-read-only-receipt.json` failed on a UTF-8 BOM. This was preserved as a malformed-evidence observation, not hidden.
   - Retried with BOM-tolerant evidence parsing; exit: `0`, and the registered provenance tests also passed 2/2.
   - Malformed JSON: rejected.
   - Stale primary source SHA: rejected.
   - Stale tree SHA, manifest digest, and license digest: accepted by `validateProvenance` (coverage gap; current shipped values were independently verified accurate).
   - Target-level `whisper runtime` dependency: accepted by `validateProvenance` (coverage gap; current shipped target dependencies contain no such value).
   - Unknown reuse mode `banana`: accepted by `validateProvenance` (coverage gap; current artifact uses only the intended two modes).
   - Prompt-injection-shaped relevance text: accepted as inert data. This field has no executable consumer in Todo 1, so rejection is not applicable; it must not be treated as an instruction downstream.
   - Misleading `SUCCESS` subprocess exited `7`; nonzero was correctly observable.
   - Timeout subprocess produced `ETIMEDOUT`.

4. Source and target safety checks:
   - `git -C C:\CursorDevelop2\OpenMontage status --short`, `rev-parse HEAD`, and `rev-parse HEAD^{tree}`: exit `0`; HEAD/tree unchanged. Current source status is line-for-line identical to `source-status-after.txt`; no task target path appears in it.
   - `git status --short` in target: task-owned product files are exactly the three untracked files named in `done-claim.json`; numerous other dirty/untracked paths predate or belong to parallel user work and were not modified by this verifier.
   - `dist` inspection: only `dist/release/TF-agent-0.1.9-setup.exe`, last written 2026-07-31 15:01:31, predating Todo 1 files written on 2026-08-02. No `dist` write was performed.

## Slop/overfit and programming review

- `tests/auto-edit-provenance.test.js` is 171 pure LOC, below the 250 LOC ceiling. The two tests are criterion-linked, deterministic, and fast. There are no sleeps, mocks, deletion-only assertions, prose snapshots, or tests that merely verify a requested deletion.
- The four negative fixtures (missing manifest, direct copy, subtitle dependency, secret-like field) are explicitly required by Todo 1 and are not useless removal tests.
- Coverage weakness: the expected manifest set is duplicated in the test rather than independently derived, and hash checks mostly validate shape. The worker's `stale_source_sha_rejected` probe only compared a mutated value to a constant; it did not call `validateProvenance`. The real boundary accepts stale tree/manifest/license hashes, target-level speech dependencies, and unknown reuse modes. These create false confidence but do not make the current independently verified artifact inaccurate. Strengthening these checks is recommended with the portability fix.
- `source_manifest` plus mirror fields `manifest_path`/`source_manifest_sha256`, and top-level `source_sha` plus nested `source.commit_sha`, duplicate data without enforcing equality. This is a maintenance note, not a stated-criterion blocker.
- No unnecessary production parsing/extraction or new dependency was introduced. The JSON data file is large because it carries the required 13-row matrix, not because of executable complexity.

## Evidence artifacts checked

- `.omo/plans/premiere-openmontage-auto-edit.md` (Todo 1 at lines 76-82)
- `client/auto-edit-provenance.json`
- `tests/auto-edit-provenance.test.js`
- `docs/AUTO_EDIT_OPENMONTAGE_INTEGRATION.md`
- `.omo/evidence/openmontage-auto-edit/task-1/done-claim.json`
- `.omo/evidence/openmontage-auto-edit/task-1/baseline-tree.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/baseline-install-scripts.stdout.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/red-provenance.stdout.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/green-targeted.stdout.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/manual-summary.command.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/manual-summary.stdout.json`
- `.omo/evidence/openmontage-auto-edit/task-1/adversarial-applicability.json`
- `.omo/evidence/openmontage-auto-edit/task-1/adversarial-probes.command.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/adversarial-probes.stdout.json`
- `.omo/evidence/openmontage-auto-edit/task-1/source-consulted-files.json`
- `.omo/evidence/openmontage-auto-edit/task-1/source-read-only-receipt.json`
- `.omo/evidence/openmontage-auto-edit/task-1/source-status-after.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/target-status-after.txt`
- `.omo/evidence/openmontage-auto-edit/task-1/task-owned-status-after.txt`
- three flake logs and all recorded exit-code/stderr companions
- source `AGENTS.md`, `AGENT_GUIDE.md`, `LICENSE`, `config.yaml`, all 13 `pipeline_defs/*.yaml`, and `schemas/artifacts/edit_decisions.schema.json`

## Evidence gaps and nonblocking notes

- Four evidence JSON files (`done-claim.json`, `source-read-only-receipt.json`, `source-consulted-files.json`, and `adversarial-applicability.json`) contain UTF-8 BOMs and fail plain Node `JSON.parse(fs.readFileSync(..., "utf8"))`. Regenerate them without BOM if they are intended as Node-consumable machine evidence.
- The receipt's stored source-status hash was created with a different serialization than raw current `git status` stdout. Direct line comparison is identical, so no source mutation is inferred.
- No separate code-review report was supplied for this bounded verifier input. The direct programming and remove-ai-slops pass above covers the requested perspective; this absence is not itself a Todo 1 criterion failure.

## Reverification condition

After removing the two absolute checkout paths and adding a portable-path rejection, rerun the exact two-file Node test command and independent summary. Approval requires zero machine-specific paths while preserving the 13/13 manifest/hash/classification checks and source/dist safety.
