# Todo 3 dirty/source/dist/commit safety receipt

## Target repository

- HEAD stayed `c59af74ce42f46dbabcccff83267e93f4dbbe6ca` from takeover through final verification.
- HEAD tree stayed `04b4954cbd86021528c7b4d6ec6643302247b14b`.
- `git diff --cached --quiet` exited 0: nothing is staged.
- No commit, checkout, reset, clean, package, installer, or distribution command was run.
- Final dirty status is captured verbatim in `current-target-status.txt`. Unrelated user/agent changes were preserved.

## Todo 3 guards

- `client/index.html` stayed byte-identical at SHA-256 `746dc8e24069f5a544fa7cedafbf3b10342fc93500ffceccd22d6d55e6263a42`.
- `client/index.js` stayed byte-identical at SHA-256 `2b62ee475e3574ca83542b502ef9d41bad32f696c31be206d3fb159828105676`.
- `client/auto-edit-model.js` stayed byte-identical during takeover finishing at SHA-256 `990b5a031e9ad6198a302fe2793c86ee3434899ff3209e36afb502bd307b23c9`.
- Final repaired production nonblank LOC: model 250, planner 198; both are within the 250-line ceiling. Planner SHA-256 is `66f6c1b49193fe4ca845894a3f5b9c6fa3de4d8ee90e5f9f69506ae1d7c85ad8`.

## Distribution

- `dist` contained only `release\TF-agent-0.1.9-setup.exe` before and after this run.
- Size stayed 2,561,722 bytes and SHA-256 stayed `20212d2f5baed9b183792642d767f882c00b38f557dce0b31a3bb918ea893729`.
- Final manifest is `current-dist-manifest.txt`; no release artifact was generated or overwritten.

## OpenMontage source

- Source HEAD stayed `8fd96c8357923ad8edac74da6fd690bae16ad7c9`; HEAD tree stayed `f829b27825ea951e8502cafe156446a3ad73a5bd`.
- Only read-only `git`, `Get-Content`, and `Get-FileHash` commands were issued against the source repository.
- The behavior-reference schema SHA-256 was `409893222369bcce2f1341aaebfbca6c339bf8021a4ab70a63771bcaeaaf5097`.
- Source was already dirty with unrelated work and was left untouched; final state is captured in `current-source-status.txt`.

## Generated QA artifacts

- Reproducible scripts/logs and one Chromium screenshot were written only under this task-3 evidence directory.
- `uv` resolved Playwright in its user cache; no repository dependency, lockfile, runtime payload, or release artifact changed.
