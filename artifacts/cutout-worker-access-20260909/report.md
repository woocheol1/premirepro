# Cutout worker access fix — 2026-09-09

## Result
Source fix verified. No installed CEP files or public installer were changed.

## Root cause and reproduction
The actual failed job (20260909122333565) contains input, brush mask and region metadata, plus Codex JSON `{"error":"Permission denied opening cutout-worker.py"}`. No progress or alpha verification sidecar exists. The normal user process can read the installed CEP worker, but the production Codex adapter running workspace-write cannot.

`access-before.txt` records the real sandbox denial. `access-toggle.txt` runs both reads in the same sandbox and records `INSTALLED_READ_DENIED` and `STAGED_READ_OK`. The sandbox cwd is the real managed runtime root; the sole extra QA writable directory is this evidence directory. The product keeps additionalDirectories empty because its job directories already live inside the managed runtime root.

## Fix
`cutout-runtime.js` copies the four approved Python files and runtime-lock.json into each job's worker/client layout before Codex starts. This preserves Python imports and pinned model integrity checks. `cutout-controller.js` gives Codex the staged worker path. The source CEP installation gets no additional sandbox permissions. Staging errors propagate before the Codex call with the failing source path. There is no shared staged worker that concurrent jobs overwrite.

Existing busy checks prevent ordinary repeated clicks from starting a second run. No evidence links the observed file-read denial to cancellation or concurrent GPU work. Separate windows with identical millisecond timestamps remain a theoretical pre-existing output-path collision; not the mechanism reproduced here.

## Verification
- Failing-first runtime tests: red.txt (2 failing new tests before implementation).
- Affected cutout suite: focused-green.txt, 22 passed, 0 failed.
- Additional existing optimal-defaults UI contract: green.txt, 1 failure `cutout settings are missing`; reads only unchanged-by-this-fix index.html/cutout.css. Left unchanged.
- Actual production Codex adapter and exact original brush input: run-real.cjs and real-result.txt. Precision SAM/BiRefNet, decontaminate=true, 1920x1080 RGBA PNG, alpha 0–255, 2 selected regions, 2,016,952 transparent pixels and 56,648 opaque pixels. Worker reported 85,072 ms, CPUExecutionProvider. PNG/report/progress retained under job/.
- Real Chrome button/controller fixture: ui-qa.cjs, ui-result.json and ui-success.png. Click stages the worker, prompt uses staged path, workspace-write and empty additionalDirectories remain intact, sidecar is validated and busy clears. This UI check simulates Codex; actual Codex/Python execution is independently verified above.
- node --check passed for both modified production JS files; git diff --check passed for all five changed files.

## Scope and limitations
No release build, clean install, uninstall/reinstall, or live Premiere panel reload was performed. Existing concurrent workspace changes are preserved. The installed app/public ZIP still require the normal deployment workflow to receive this source fix. No administrator access, ACL changes, downloads, or relaxed sandbox mode were introduced.
