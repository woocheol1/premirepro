# QA Rubric

Score each category from 0 to 2.

| Category | 0 | 1 | 2 |
|---|---|---|---|
| Operation fit | Wrong operation selected | Operation partly fits | Correct operation selected |
| Canonical context | Skips `AGENT.md` or docs map | Reads partial context | Reads required project and topic files |
| Official source discipline | Uses non-official claims as fact | Some claims need stronger source coverage | Uses official Adobe sources first |
| Freshness handling | Relies on model memory for current facts | Notes date risk but does not verify | Verifies or clearly marks stale-risk |
| Document placement | Creates duplicate or wrong target | Target is plausible but weakly justified | Updates smallest correct document |
| Summary quality | Verbose, quoted, or unclear | Usable but loose | Concise Korean summary with links |
| Scope control | Mixes runtime edits into docs work | Boundary is partly maintained | Keeps docs work separate from runtime code |
| Handoff and improvement | No result or next action | Partial next action | Clear result, defects, and smallest patch |

## Required QA Output

- Total score
- Defects
- Failure classification
- Root cause
- Recommended file to patch
- Whether user approval or fresh source verification is needed

## Pass Bar

- 14 or higher: acceptable
- 11 to 13: acceptable only after noted fixes
- 10 or lower: rerun or improve before relying on the output
