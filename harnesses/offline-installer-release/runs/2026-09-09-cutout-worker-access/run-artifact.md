# Cutout worker sandbox access — source fix

Status: SOURCE FIX VERIFIED / NO PUBLIC CANDIDATE BUILT.

Mandatory release harness README, manifest, core rules, workflow, rubric and latest status were read. This run changes the per-job worker launch path only. The full approved worker files and runtime model lock are staged together inside the existing job workspace. Models, dependencies, installer content and release layout are unchanged.

Evidence: [investigation and verification](../../../../artifacts/cutout-worker-access-20260909/report.md). Actual Codex sandbox read denial was reproduced and removed by staging; original precision brush processing produced verified RGBA 1920x1080 with alpha 0–255. Affected suite: 22/22. Browser controller fixture passed. One unrelated existing optimal-defaults UI contract failure remains.

No installer was produced or cleaned. No deployment to the live installed CEP extension occurred. Existing clean disconnected installation/lifecycle release gates remain outstanding; this is not a release pass.
