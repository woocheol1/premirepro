# Cutout precision pipeline — code-quality review

Date: 2026-08-24  
Reviewed snapshot: working tree on `dd49c42a6cd279d315df57dcb7811614bc4569ef`  
Review scope: the cutout files and matching tests named in `docs/superpowers/plans/2026-08-23-cutout-precision-pipeline.md`, plus the directly related model-lock/installer boundary changed in the final fixes.

## Terminal verdict

- PASS
- `codeQualityStatus`: **WATCH**
- `recommendation`: **APPROVE**
- `blockers`: **none**

There are no remaining CRITICAL or HIGH findings in the reviewed snapshot. The four mode combinations, adaptive crop helpers, max-alpha composition, brush-v2 regions, progress/error/cancel UI contracts, opaque managed paths, and lock-pinned model verification are present and exercised. Approval is for the cutout code change only; it is not a public-installer release pass because the offline release harness still lists build/install release gates as pending.

## Review inputs and limitations

- No executor report, full-diff artifact, or matching ULW notepad was supplied. I treated the existing reports as untrusted and inspected the current files, plan, Git diff, tests, and evidence directly.
- `omo ulw-loop status --json` could not run because `omo` is not installed/on PATH. No cutout ULW attempt directory could therefore be resolved, so this report uses the required fallback path `.omo/evidence/cutout-precision-code-review.md`.
- The worktree contains unrelated dirty files and evidence owned by other work. They were not changed or used to broaden this review.

## Findings by severity

### CRITICAL

None.

### HIGH

None.

### MEDIUM

#### M1 — Named stages and duration telemetry do not correspond to where the work happens

`client/cutout_engine.py:144-166` performs SAM/BiRefNet intersection and conditional matting, and `client/cutout_engine.py:298-334` performs the per-region refinement and max-alpha composition, all while the reported stage is `objectSegmentation`. The later `edgeRefinement` and `alphaComposition` stages only emit progress and record literal zero durations at `client/cutout_engine.py:337-342`. This makes the UI and report look more granular than the execution actually is and weakens stage-specific error/performance diagnosis.

Remediation: start/finish the named timers around the real work, or collapse/rename the stages to match the actual orchestration. Add a behavioral test proving that long-running refinement/composition is attributed to the correct stage and that successful nontrivial work does not always report both durations as zero.

#### M2 — The Python type gate is error-free but not clean at the external-data boundaries

The current BasedPyright artifact reports 0 errors and 80 warnings: 47 in `client/cutout-worker.py`, 21 in `client/cutout_selection.py`, 11 in `client/cutout_engine.py`, and 1 in `client/cutout_pipeline.py`. The dominant warnings are Unknown/Any propagation. Concrete boundaries include raw lock JSON in `client/cutout-worker.py:86-101` and raw brush-v2 JSON in `client/cutout_selection.py:92-146`; `CutoutReport` and stage durations are also declared `total=False` in `client/cutout_engine.py:53-79`, so required success fields are not statically guaranteed.

Remediation: parse each external JSON document once into a strict typed schema/value object, narrow third-party interfaces with small protocols/stubs, and make required report fields total. Reduce the warning baseline to zero or to an explicit, narrowly documented third-party-only allowance.

#### M3 — `cutout-worker.py` is not the small CLI boundary required by the plan

Although production dispatch delegates at `client/cutout-worker.py:365-387`, the file retains a second, unused implementation of JSON writing, alpha reporting, crop extraction, brush metadata parsing, and component selection at `client/cutout-worker.py:165-362`. Repository search finds no call sites for those worker copies; the live equivalents are in `cutout_selection.py` and `cutout_engine.py`. The worker is roughly 420 nonblank/noncomment lines, while `client/cutout_engine.py:219-382` also contains a ten-argument orchestration function. This duplication can silently diverge and is already reflected in unused-import/type warnings.

Remediation: delete the unreachable worker copies and keep the worker to typed CLI, model lifecycle, and engine invocation. Replace the ten positional engine inputs with one typed job/request value only if it simplifies the existing boundary; do not introduce a speculative framework.

#### M4 — A substantial part of the suite mirrors source text instead of proving behavior

`tests/cutout-worker-contract.test.js:8-75` and `tests/cutout-worker-contract.test.js:155-182` mostly read source files and regex-match implementation tokens. `tests/test_cutout_precision_pipeline.py:44-46` only proves two files exist, while `tests/test_cutout_precision_pipeline.py:254-295` mainly proves report keys exist. These tests can pass when the corresponding code is unreachable or behavior is wrong, and they discourage safe refactors. The browser harness also waits fixed delays at `tests/cutout_ui_harness.py:304-307`, which is timing-sensitive.

Important improvement in the final snapshot: the three natural-language Codex-prompt assertions were removed. The remaining path/flag/mode assertions are machine-consumed contract checks rather than prompt-prose locks.

Remediation: replace source-grep and field-presence checks with executable black-box tests around worker CLI/status/install, controller dependencies, and generated reports. Add end-to-end cases for an adaptive retry reaching full image, SAM/BiRefNet non-overlap, corrupt/missing post-download models, and real stage attribution. Wait on observable browser state rather than fixed sleeps.

#### M5 — Forced Windows cancellation cannot guarantee the worker's cleanup contract

The worker removes its partial PNG in `finally` at `client/cutout_engine.py:374-382`, but the active Windows cancellation path uses forced `taskkill /t /f` at `client/codex-adapter.js:267-284`. A force-killed Python process cannot be relied on to run `finally`, and the controller's cancellation branch at `client/cutout-controller.js:254-264` does not clean the known partial/report/progress paths after termination. The corrected UI no longer replays stale progress, but a narrow cancel-during-save window can leave `.partial.png` or stale sidecars in the unique run directory, contrary to the plan's “remove partial PNGs in every non-success path” criterion.

Remediation: use a cooperative cancellation sentinel/soft-stop before forced termination, or have the controller clean only the known run-owned partial and incomplete sidecars after confirmed process termination. Add a cancel-during-write test asserting no final PNG, partial PNG, or success report survives.

#### M6 — Standalone and installed runtime contracts pin different ONNX Runtime variants/versions

The worker's script metadata pins CPU `onnxruntime==1.29.0` at `client/cutout-worker.py:3-9`, while the installer pins `onnxruntime-gpu==1.26.0` through `install-background-removal.ps1:53-58` and `runtime-lock.json:29,34`. The managed environment used for this review contains CPU 1.29.0 and no GPU package, so the successful diagnostics do not validate the installer's GPU contract. Maintaining two version/provider contracts increases reproducibility risk.

Remediation: define one supported shared-runtime contract and align worker metadata, runtime lock, installer, and provider tests. If GPU is opportunistic, test and document the CPU fallback; if GPU is mandatory for the packaged component, run the same verified GPU version in CI/release QA.

#### M7 — “Transparent pixels” accepts a nearly opaque image

`client/cutout_engine.py:187-207` defines every alpha value below 255 as transparent and only requires that count to be nonzero. An image with alpha 254 everywhere and one alpha-255 pixel passes even though it has no meaningfully removed background. The regex contract at `tests/cutout-worker-contract.test.js:23-24` does not catch this false positive.

Remediation: require at least one fully transparent pixel (`histogram[0]`) or a documented low-alpha threshold/ratio appropriate for the product, keep semi-transparent edge counts separate, and add a regression test for the all-254 case.

### LOW

#### L1 — Existing real-image evidence is not a complete current-tree four-path matrix

The evidence directory contains fresh hashed fast-brush and precision-automatic outputs, but not a current-tree real-image artifact for all four quality/selection combinations. Some earlier artifacts were produced before final metadata and integrity fixes. This is sufficient for code review when combined with the executable test matrix, but not for a release claim about every visual path.

Remediation: before release, regenerate all four real-image runs against a recorded tree fingerprint and preserve PNG, progress JSON, verification sidecar, command/log, and model hashes for each.

## Resolved and revalidated during review

- Cancellation no longer replays a stale final progress sidecar; the cancel transition now marks the process pending and verifies that cancellation was actually issued (`client/cutout-controller.js:111-116`, `client/cutout-controller.js:254-264`, `client/cutout-controller.js:299-300`).
- Worker `errorDetail` is surfaced exactly in progress, stage, and status UI (`client/cutout-controller.js:75-85`, `client/cutout-controller.js:322-329`).
- Status, session creation, and downloads verify all four runtime-lock SHA-256 values (`client/cutout-worker.py:86-136`, `client/cutout-worker.py:390-434`; `runtime-lock.json:39-47`).
- Source filenames no longer cross the Codex prompt/write boundary: the controller copies to opaque managed input/output names and grants no additional directories (`client/cutout-controller.js:281-295`; `client/cutout-model.js:39-55`).
- Run-directory stamps now include milliseconds (`client/cutout-controller.js:214,281`).
- Timeline insertion uses the quality-neutral `utility-cutout` source.
- Prompt-prose tests were removed; focused tests still cover machine-consumed paths, flags, and modes.

## Verification evidence

| Check | Result |
|---|---|
| `node --test tests/cutout-model.test.js tests/cutout-runtime.test.js tests/cutout-worker-contract.test.js tests/install-scripts.test.js` | PASS — 47/47 |
| Managed cutout Python: `python -m unittest -v tests.test_cutout_worker_selection tests.test_cutout_precision_pipeline` | PASS — 21/21 |
| `node --check` for cutout controller/model/runtime/editor files | PASS |
| PowerShell parser for changed installer scripts | PASS |
| Scoped `git diff --check` | PASS; CRLF conversion warnings only |
| Worker `--status --quality all` against managed model home | PASS; all four lock-pinned artifacts ready |
| BasedPyright on the four Python modules | 0 errors, 80 warnings; WATCH finding M2 |
| Initialized real-browser cancellation and exact-error scenarios | PASS after final controller fixes |

Inspected artifacts include:

- `.omo/evidence/cutout-precision-20260824/basedpyright-final.json`
- `.omo/evidence/cutout-precision-20260824/manual-qa-managed-python-suites.log`
- `.omo/evidence/cutout-precision-20260824/manual-qa-ui-initialized-harness.log`
- `.omo/evidence/cutout-precision-20260824/fast-brush-final.png.json`
- `.omo/evidence/cutout-precision-20260824/precision-automatic-final.png.json`
- `harnesses/offline-installer-release/runs/latest-status.md`

## Required skill-perspective check

The `omo:programming` and `omo:remove-ai-slops` skills were loaded and applied, including the Python type/data/error references required by the programming skill.

- `programming`: no remaining HIGH violation. It identified the loose JSON/type boundaries (M2), oversized/duplicated worker boundary (M3), implementation-mirroring tests (M4), and split dependency contract (M6).
- `remove-ai-slops`: no remaining HIGH violation. It identified dead duplicate production helpers (M3), source-text/file-existence/field-presence tests (M4), and avoidable false confidence from those tests. The previously brittle prompt-prose assertions were removed in the final snapshot.

These are real maintenance/regression risks, so they are not waived, but none presently demonstrates a CRITICAL/HIGH functional failure in the reviewed goal.
