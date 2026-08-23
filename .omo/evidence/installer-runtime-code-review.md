# Installer/runtime code quality review

- `codeQualityStatus`: **BLOCK**
- `recommendation`: **REQUEST_CHANGES**
- Scope: `install-whisperx.ps1`, `install-supertone3-tts.ps1`, `setup-tf-agent.ps1`, `verify-premiere-agent-package.ps1`, `tests/install-scripts.test.js`, `README.md`, and `docs/DISTRIBUTION_GUIDE.md`, with adjacent runtime/package helpers consulted only where needed.
- Goal reviewed: one public setup EXE; no manual per-venv installation; state-driven, non-mutating full health checks; complete verified payload; then actual install QA.

## Required skill-perspective check

The `omo:programming` and `omo:remove-ai-slops` skills were loaded and consulted before judging maintainability and test relevance.

- `programming` perspective: **violated** by implementation-mirroring tests, status logic that does not prove the observable engine contract, unchecked native-process semantics in the repair path, and substantial additions to already oversized scripts.
- `remove-ai-slops` perspective: **violated** by tautological/source-grep tests, a deletion-only documentation test, false-confidence “without mutation” coverage, and avoidable status-path mutation/duplication.

## Findings

### CRITICAL

None.

### HIGH

#### H1. TTS `Status` is mutating and race-prone, contrary to the feature contract

`Test-TtsEngineReady` writes a fixed `test-tts-engine-ready.py` under the managed component root and deletes it afterward (`install-supertone3-tts.ps1:63-80`, invoked at `install-supertone3-tts.ps1:146-147`). A successful status probe then rewrites the shared component state manifest (`install-supertone3-tts.ps1:206-215`, specifically line 210). If NVIDIA discovery throws before the status branch, the top-level trap also writes a failed state (`install-supertone3-tts.ps1:36-43` and `install-supertone3-tts.ps1:190-193`). Two concurrent status checks can collide on the same temporary filename, and a read-only probe can fail because it lacks write access.

This directly falsifies the executor artifact's claim that status is non-mutating. Status must not create/delete probe scripts or update readiness state; use a non-writing invocation and leave state persistence to install/repair boundaries.

#### H2. WhisperX can be reported ready without loading the actual ASR/alignment engines

The new model check accepts non-empty named files in one cache snapshot (`install-whisperx.ps1:375-415`). The runtime check then verifies Python imports, `torch.cuda.is_available()`, FFmpeg, runner `--help`, and those file names before returning ready (`install-whisperx.ps1:418-458`). It never performs the operations the worker actually needs: `whisperx.load_model(..., device="cuda", compute_type="float16")` and `whisperx.load_align_model(...)` (`client/whisperx-worker.py:73-110`).

A truncated-but-nonempty model, an unusable CTranslate2 CUDA runtime, or an incompatible model/dependency set can therefore pass status and be skipped by SetupAll, then fail on first transcription. The requested “full health” contract requires an offline/no-download engine-load probe, not file-name and import proxies.

#### H3. The new unhealthy status does not reliably converge through the existing repair path

Status requires `import torch, torchaudio, whisperx` (`install-whisperx.ps1:175-185`), but the installer's early branch decides the environment is installed using only `importlib.util.find_spec('whisperx')` (`install-whisperx.ps1:163-173`, used at `install-whisperx.ps1:490`). It repairs Torch only when `torch.cuda.is_available()` is false, then follows the “already installed” path (`install-whisperx.ps1:490-507`). The direct `import whisperx` native command at line 499 has no explicit exit-code check before later native commands can overwrite `$LASTEXITCODE`.

For a partial/corrupt environment that satisfies `find_spec` but fails the new import predicate, SetupAll detects unhealthy, invokes install, and can either fail without reinstalling the broken package set or mark component state ready before the parent status still rejects it. Repair must use the same health predicate as status, reinstall pinned dependencies when that predicate fails, and explicitly check every native exit.

#### H4. The package verifier can approve a payload that cannot install WhisperX

`install-whisperx.ps1` hard-requires `client\whisperx-worker.py` for model preparation (`install-whisperx.ps1:364-371`). The verifier's exhaustive `$requiredFiles` list does not include that worker (`verify-premiere-agent-package.ps1:9-60`), even though it now adds the cloud-TTS requirements file. `Assert-RequiredFiles` validates only entries in that list (`verify-premiere-agent-package.ps1:171-180`).

A package missing the WhisperX worker therefore passes verification and later fails installation. Add the worker to required payload coverage and prove the verifier rejects a negative package fixture with that file removed.

### MEDIUM

#### M1. TTS status discards the exact engine/session failure

`Test-TtsEngineReady` catches every probe failure and returns only `$false` (`install-supertone3-tts.ps1:146-151`); the status branch emits a generic aggregate message (`install-supertone3-tts.ps1:206-215`). Setup Center then keeps only the last non-empty child-output line (`setup-tf-agent.ps1:415-418`). Users cannot distinguish missing model assets, import failure, ONNX version mismatch, unavailable CUDA provider, or a specific session binding failure. Return structured readiness detail or preserve a sanitized underlying diagnostic.

#### M2. New tests mirror implementation text and provide false confidence

The TTS and WhisperX tests assert function names, exact calls, private session field names, and regex fragments rather than executing observable status behavior (`tests/install-scripts.test.js:361-420`). The test named “without mutation” only compares the status branch against one `New-Item` string (`tests/install-scripts.test.js:394-408`), so it misses the fixed-file writes and state-manifest writes in H1. The package test merely verifies that the newly requested literal appears in the list (`tests/install-scripts.test.js:422-430`), and the clean-PC documentation test pins prose/removal (`tests/install-scripts.test.js:516-523`).

Replace these with behavior-level process fixtures: isolated `LOCALAPPDATA` before/after snapshots, controlled executable exit cases, a corrupt/partial environment scenario, and a verifier-negative package fixture. Documentation wording should stay review-only.

#### M3. SetupAll repeats expensive full probes multiple times in one run

SetupAll calls a full status table before work, probes each optional component again inside `Invoke-RequiredSetupStep`, then calls the full table again (`setup-tf-agent.ps1:747-784`). Each healthy TTS probe constructs four ONNX sessions (`install-supertone3-tts.ps1:130-143`); each WhisperX probe starts multiple Python processes and the CLI runner (`install-whisperx.ps1:163-197`, `install-whisperx.ps1:418-455`). A healthy upgrade therefore pays the heavyweight checks about three times. Reuse a per-run status result where safe, or separate a cheap inventory pass from the one authoritative full probe.

#### M4. The diff materially increases already oversized, multi-responsibility scripts

Measured nonblank/noncomment LOC: `install-whisperx.ps1` 376 -> 493 (+117), `install-supertone3-tts.ps1` 300 -> 327 (+27), `setup-tf-agent.ps1` 754 -> 793 (+39), and `tests/install-scripts.test.js` 470 -> 542 (+72). The new status, model-cache parsing, install, logging, platform detection, and repair responsibilities remain combined. This violates both skill perspectives' size/single-responsibility guidance and makes the status/install contract drift seen in H3 more likely.

### LOW

#### L1. Distribution guidance still implies an external Python prerequisite

The updated guide correctly says no preinstalled Python is required (`docs/DISTRIBUTION_GUIDE.md:350` and `:364`), but the smoke checklist still requires “the required Python” (`docs/DISTRIBUTION_GUIDE.md:430`) and troubleshooting says to verify Python (`docs/DISTRIBUTION_GUIDE.md:443`). Clarify that TF agent's managed Python bootstrap is the item being checked.

## Independent verification

- `node --test tests/install-scripts.test.js tests/tts-engine-install.test.js tests/subtitle-engine-install.test.js tests/runtime-layout-install.test.js tests/tts-cloud-runtime-install.test.js`: **PASS, 46/46**.
- Windows PowerShell parser over the four changed `.ps1` files: **PASS**.
- `git diff --check` over the seven scoped files: **PASS**; only Git's LF/CRLF warnings were emitted.
- Inspected executor artifacts `.omo/evidence/installer-single-exe-audit-20260823/report.md` and `validation-output.txt`; the non-mutating/full-health claims are not supported by the implementation or behavior-level artifacts.
- No setup EXE build/run or fresh-machine end-to-end install artifact was provided. Actual installer QA remains a separate release gate after the code blockers are fixed.

## Blockers before approval

1. Make all status paths genuinely non-mutating and concurrency-safe.
2. Make WhisperX readiness load the actual cached ASR/alignment engines offline and verify the CUDA execution path.
3. Make repair converge from every state the new status labels unhealthy, using explicit native exit checks.
4. Require `client\whisperx-worker.py` in package verification and add behavior-level negative-package coverage.

Final recommendation: **REQUEST_CHANGES**.
