# Input

Investigate and fix TF agent silence removal cutting wrong non-silent sections on long Premiere timelines, especially around 20-minute media.

Constraints:
- Use `harness-manager`, `systematic-debugging`, and `test-driven-development`.
- Read `harnesses/premiere-agent-runtime-qa/manifest.md` and related workflow/rules/adapters.
- Do not run live install/uninstall, write CEP install locations, or launch Premiere.
- Trace silence scan/apply data flow before fixing.
- Add failing regression tests first when possible.

