# Automatic-edit provenance and OpenMontage boundary

`client/auto-edit-provenance.json` is the machine-readable provenance contract for the Premiere automatic-edit work. It records the exact OpenMontage commit (`8fd96c8357923ad8edac74da6fd690bae16ad7c9`), source tree, AGPL-3.0-only license digest, edit-decision schema digest, and one disposition for each of the 13 authoritative YAML manifests.

## What the matrix means

Each row contains the source manifest path and digest, source stability (`production` or `beta`), capability, inputs, outputs, target-owned runtime dependencies, relevance, reuse mode, and a risk/exclusion reason. `target_capability` is one object per row: it names the single target-owned boundary that is either reimplemented from a concept or explicitly excluded.

The checked source revision stores the 13 manifests directly under `pipeline_defs/`, not in `pipeline_defs/production/` and `pipeline_defs/beta/`. The matrix preserves the observed paths and derives the production/beta classification from each manifest's `stability` field. This discrepancy is recorded rather than silently inventing paths.

## Clean-room and runtime rules

- `reuse_mode` is only `clean-room-reimplement` or `exclude`. No source implementation, prompt, asset, generated media, or renderer is copied or distributed.
- Every row's `agpl_reuse` flags are false for source/code/prompt/asset copying and distribution.
- Target runtime dependencies are limited to the active Premiere sequence snapshot, deterministic non-mutating feature extraction, and target-owned validation. Speech, subtitle, transcript, caption, speaker, and voice runtimes are not dependencies.
- Renderer, capture, generated-media, and speech-led pipelines are represented for audit completeness but are excluded from the CEP payload. Existing caption tracks are protected timeline content, not analysis input.
- The target reuses concepts only: scene/silence/visual-understanding signals become target-owned candidate inputs; bounded cut decisions and existing-occurrence placement remain target-owned.

## Verification

The contract is validated by `tests/auto-edit-provenance.test.js` with Node's built-in test runner. The test parses the JSON, checks all 13 unique names and the frozen source SHA, requires one target capability mapping per row, rejects unsafe AGPL reuse or speech/subtitle runtime dependencies, and scans for secret-like keys/values. It also exercises in-memory failure fixtures for a missing manifest, direct-copy mode, a subtitle runtime dependency, and a secret-like value.

The source checkout was consulted read-only. Its pre-task dirty status, commit/tree identities, the target checkout status, and the baseline installer test transcript are recorded under `.omo/evidence/openmontage-auto-edit/task-1/`.
