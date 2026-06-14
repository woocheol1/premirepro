# QA Report

## Score

| Category | Score | Notes |
| --- | ---: | --- |
| Operation fit | 2 | Runtime QA and AI edit integration fix fit the harness. |
| Canonical context | 2 | Project rules, AI edit client/host, tests, and harness files were read. |
| Regression evidence | 2 | Focused tests, full Node suite, py_compile, and UI harness all passed. |
| Integration coverage | 2 | Client validation, host execution, UI harness, and tests were updated. |
| Safety boundaries | 2 | No installer, cache, credential, or live Premiere mutation was performed. |
| Manual coverage handling | 2 | Live Premiere behavior remains a manual verification item. |
| Result clarity | 2 | Root cause and fixed behavior are captured in tests and run notes. |
| Improvement path | 2 | Harness defect was classified and a durable improvement proposal was added. |

Total: 16/16.

## Conclusion

Ready for automated regression coverage. The UI harness now blocks an insufficient 40 second target plan before apply, and host VM tests cover caption movement with `moveClip`.

## Remaining Manual Check

Run one live Premiere sequence with native captions and a generated AI edit plan that includes both `removeTimelineRange` and `moveClip`. Confirm the Program timeline shows the same caption timing shift as the moved content.
