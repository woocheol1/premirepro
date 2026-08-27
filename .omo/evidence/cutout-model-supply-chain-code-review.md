# Cutout model supply-chain code review

## Review result

- Goal: independently verify whether cutout model acquisition has a concrete supply-chain vulnerability, limited to `client/cutout-worker.py:345-360`, `install-background-removal.ps1:61-91`, and the directly relevant pinned `rembg 2.0.81` acquisition code/offline-pack path.
- `codeQualityStatus`: **BLOCK**
- `recommendation`: **REQUEST_CHANGES**
- Security disposition: **VERIFIED — HIGH — 8/10**
- Blocker: the application has no immutable, application-owned SHA-256/signature anchors for the four accepted cutout model artifacts. SAM is downloaded with no checksum at all, and every existing/pre-seeded model is accepted by existence and loaded without revalidation. The offline manifest provides consistency after packaging, but its hashes are generated from the builder's current cache rather than compared with approved model hashes.
- `omo ulw-loop status --json` was attempted but `omo` is not installed/on PATH, so this report uses the required fallback under `.omo/evidence/`.
- No input notepad or executor evidence path was supplied for this bounded sub-review. All conclusions below come from direct source inspection and local probes.

## Skill-perspective check

The check ran. I read the full `programming` and `remove-ai-slops` skills, plus the Python README and its mandatory network-code reference (`httpx2-optimization.md`), before judging maintainability or test relevance.

- `remove-ai-slops` perspective: **violated by the tests**, not by unnecessary acquisition parsing in the candidate production lines. `tests/cutout-worker-contract.test.js:32-38` mirrors model path literals, and `tests/cutout-worker-contract.test.js:41-62` largely asserts source-string presence. These tests stay green while all model bytes can be accepted without an application-owned digest.
- `programming` perspective: **violated by implementation-mirroring tests and module size**. `tests/test_cutout_precision_pipeline.py:296-310` only proves that `install_models` forwards two model-name constants to an injected factory; it does not exercise download, pre-seeded-file, or hash-mismatch behavior. `client/cutout-worker.py` is 354 pure LOC (415 total), above the skill's 250-LOC ceiling. The reviewed acquisition loop itself is simple and does not introduce needless validation/parsing, an untyped escape hatch, or abstraction.

## Findings

### CRITICAL

None.

### HIGH

#### H1 — Model provenance is not anchored before native ONNX loading (VERIFIED, 8/10)

Motivating application lines:

- `client/cutout-worker.py:358-360`: `factory = session_factory or create_session` followed by `factory(name)` delegates acquisition and loading to `rembg` without an application-side digest check.
- `install-background-removal.ps1:74-80`: offline-pack candidates are copied when the file merely exists; there is no approved digest comparison in this path.
- `install-background-removal.ps1:83-88`: a legacy `~/.u2net/u2net.onnx` is also copied solely based on existence.
- `install-background-removal.ps1:90-91`: the worker immediately constructs all sessions, and the error text claims “download and verification” even though the application has not verified model provenance.

Pinned local `rembg 2.0.81` behavior (the installed files match the locally cached PyPI wheel byte-for-byte):

- `C:/Users/PC/AppData/Local/TFAgent/runtime/shared-python/Lib/site-packages/rembg/sessions/base.py:149-165`: `resolve_existing` returns the first existing path with no hash check.
- `.../rembg/sessions/sam.py:323-337`: if both SAM files exist, they are returned without validation.
- `.../rembg/sessions/sam.py:341-355`: both official HTTPS SAM downloads pass `None` as `pooch.retrieve`'s `known_hash`.
- `.../rembg/sessions/u2net.py:61-64` and `.../birefnet_general_lite.py:25-28`: existing files bypass downloader verification.
- Fresh U2Net and BiRefNet downloads do pass fixed MD5 values (`u2net.py:66-75`, `birefnet_general_lite.py:30-39`). MD5 is not a suitable new integrity anchor, but a fixed-file second-preimage attack is not the main verified path here; the decisive gaps are SAM's `None` hashes and the unconditional existing-file bypass.

Offline-pack qualification:

- `install-bundled-runtime.ps1:35-44` correctly verifies each bundled file's SHA-256 against `manifest.json`; this is real corruption detection and lowers likelihood for a legitimately built pack.
- However, `build-offline-runtime-pack.ps1:164-166` copies the current installed rembg model cache, and `build-offline-runtime-pack.ps1:92-116` then computes and records hashes from whatever bytes were copied. It does not compare those bytes with independent approved model hashes. A poisoned cache is therefore blessed into the manifest and then distributed consistently.
- The currently installed four models match the current internal pack manifest's SHA-256 entries. This shows no present compromise in the inspected machine; it does not repair the missing provenance anchor.

Reachable exploit scenario:

1. An attacker replaces the mutable upstream GitHub release asset for either SAM file (for example through upstream release-account compromise), or gets a poisoned model into a release builder's existing model cache before an offline pack is built.
2. An online install accepts the SAM bytes because `known_hash=None`. In an offline build, the pack builder computes a new manifest hash over the poisoned bytes, so later pack verification succeeds.
3. `install_models` calls `new_session`, and `rembg` passes the accepted path to `onnxruntime.InferenceSession`.
4. Confirmed impact is model-integrity and availability compromise: attacker-controlled segmentation behavior, crashes, or resource exhaustion. Native code execution would additionally require an ONNX Runtime parser/kernel vulnerability; this review does **not** claim that unproven impact.

Why this reaches 8 despite official HTTPS: TLS authenticates the GitHub endpoint in transit but does not pin the intended artifact bytes. The application and offline release builder both have a direct, automatically reached path from unanchored model bytes to native ONNX parsing. The prerequisite is a supply-chain/build-cache compromise rather than ordinary remote network position, which is why the score is 8 rather than 9-10.

Required remediation:

1. Store immutable SHA-256 values for U2Net, SAM encoder, SAM decoder, and BiRefNet General Lite in `runtime-lock.json` or a dedicated reviewed model lock.
2. Verify every source against that lock: fresh online downloads, existing cache files, the legacy U2Net migration, optional pack copies, and offline-pack build inputs. Hash a temporary file before atomic promotion; reject and clearly name mismatches.
3. Make model readiness mean “present and digest-valid,” not just `Path.is_file()`.
4. Keep the pack manifest verification, but also compare required model entries against the independent model lock. Authenticate the final distribution (for example, Authenticode-sign the public setup) so a replaced manifest and payload cannot be accepted together.
5. Add behavioral tests that corrupt one byte in each model source and prove install/status/load rejects it. Avoid source-regex tests for this contract.

### MEDIUM

#### M1 — Existing tests provide false confidence about model installation

`tests/cutout-worker-contract.test.js:32-62` and `tests/test_cutout_precision_pipeline.py:296-310` mirror implementation strings/constants rather than exercising the artifact-integrity boundary. The relevant suites pass even though H1 remains reachable. This violates both required skill perspectives and should be replaced/supplemented with temp-directory acquisition tests that assert mismatch rejection and valid-digest acceptance.

#### M2 — The Python CLI module exceeds the reviewability ceiling

`client/cutout-worker.py` contains 354 pure LOC (415 total), exceeding the `programming`/`remove-ai-slops` 250-LOC ceiling. This is not the cause of H1, but it increases maintenance risk around a security-sensitive boundary that currently combines CLI orchestration, image/selection helpers, model status, and model installation.

### LOW

None.

## False-positive controls applied

- No shell-injection finding: the reviewed model names are fixed constants, PowerShell invokes executables with argument arrays, and file copies use `-LiteralPath`; no concrete untrusted string-to-shell path was found.
- No separate “unpinned dependency” finding: `rembg` is version-pinned and obtained through the package installer. The absence of package hashes is hardening worth considering, but this review did not establish a distinct compromised-package path.
- No finding for `MODEL_CHECKSUM_DISABLED`: the application does not set that environment variable, so treating it as attacker-controlled here would be speculative.
- Official HTTPS reduces ordinary network-tampering likelihood; it is not end-to-end artifact integrity and therefore does not negate H1.

## Verification performed

- Direct probe of the pinned local wheel implementation intercepted `pooch.retrieve`: SAM encoder/decoder reported `known_hash: null`; U2Net reported `md5:60024c5c889badc19c04ad937298a77b`; BiRefNet General Lite reported `md5:4fab47adc4ff364be1713e97b7e66334`.
- Direct existing-model probe returned all four installed paths with zero `pooch.retrieve` calls, confirming the hash bypass for pre-seeded files.
- Local installed `rembg` version is `2.0.81`; the four inspected session files match the local uv-cached PyPI wheel by SHA-256.
- Current installed U2Net, SAM encoder/decoder, and BiRefNet hashes all match `dist/internal/self-contained-runtime-pack/manifest.json`.
- `node --test tests/cutout-worker-contract.test.js tests/self-contained-installer.test.js tests/runtime-layout-install.test.js`: 19/19 passed.
- `python -m unittest tests.test_cutout_precision_pipeline.CutoutPrecisionModuleTests.test_worker_status_and_install_are_individual_model_aware`: passed. An initial invocation used the wrong class name and failed test discovery; the corrected exact test passed.

## Blockers before approval

1. Add and enforce independent approved SHA-256 anchors for every accepted cutout model across online, existing-cache, legacy-migration, offline-build, and load/status paths.
2. Add behavior-level tamper-rejection coverage; passing source-string/constant-forwarding tests are not sufficient evidence for this boundary.

