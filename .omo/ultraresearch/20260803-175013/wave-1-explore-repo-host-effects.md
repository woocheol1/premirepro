# Wave 1: Repository Host Effects

## Findings

- Selected audio flow: `selectedAudioClipTargets` -> `qeAudioClipForTarget` -> `ensurePitchEffect` -> `findPitchComponentAfterAdd` -> `findPitchParameter` -> `setValue`.
- Generic effect flow includes component-count delta verification and structured failures.
- Selection uses documented DOM selection plus track-scan fallback; QE clips are resolved separately by track/index/timing/name heuristics.
- Pitch locale matching is heuristic and contains a mojibake token; tests cover effect insertion but not direct Pitch property `setValue` behavior.

## Sources

- `host/index.jsx:7833-8170,8861-9243,9849-10035,14091-14298`
- `tests/ai-edit-panel.test.js:272-409,1508-1680`
- Git commit `580633d` from `git log -S`.

## EXPAND

- LEAD: Direct `setValue` behavior has no test — WHY: the action can report success without proving correct Pitch parameter encoding — ANGLE: executable sandbox verification.
- LEAD: Locale handling is heuristic and fragile — WHY: English/Korean compatibility is a user requirement — ANGLE: inspect runtime matchName and localized parameter discovery.
- LEAD: QE index drift is mitigated by timing/name refresh scans — WHY: ambiguity can target the wrong clip — ANGLE: audit matching safeguards.

