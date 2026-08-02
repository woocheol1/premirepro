# Todo 4 final verification receipt (caption-item reconciliation)

Frozen current identities:

```text
HEAD c59af74ce42f46dbabcccff83267e93f4dbbe6ca
host/index.jsx c52c8bf2ba171aa4fee62dbef770e4fd9a519609
client/index.js 5bd5ea67357faf10c8e65df908abc81b0735ddd1
tests/auto-edit-host-snapshot.test.js 601964f1fffe77f93094fe74cacd48785df7c291
tests/ai-edit-panel.test.js e58d71826eef8ae0e02ad31d78d9999d6bbfe2a6
client/auto-edit-model.js c254259e41e4fb3b28519b4d1093fe5bd92f9343
manual-host-snapshot.json SHA-256 45bc528bbf8d09a7e286feb71cb94734b3090522effd453a4ff42798bea05c63
```

| Exact scenario | Invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Independent caption item/track matrix | `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js` | exit 0; 17/17; all text/transcript/scene counters 0; all responses secret-free | `item-reconciliation-verification.md` |
| Owned item conflicts plus agreement/sparse controls | focused five-test caption-item pattern | exit 0; 5/5 | test source + `item-reconciliation-verification.md` |
| Full owned host boundary | `node --test tests/auto-edit-host-snapshot.test.js` | exit 0; 23/23 | `item-reconciliation-verification.md` |
| Combined host + legacy/client contract | `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | exit 0; 102/102 | `item-reconciliation-verification.md` |
| Multi-track, linked A/V, gaps | `node --test --test-name-pattern='multi-track\|linked A/V\|gaps' tests/auto-edit-host-snapshot.test.js` | exit 0; 3/3 | test source + manual JSON |
| Failure/adversarial matrix | `node --test --test-name-pattern='empty\|identity\|offline\|locked\|overflow\|unsupported\|scene mutation\|unavailable caption\|caption accessor\|conflicting non-empty\|caption track\|sparse\|caption item count\|numeric and getItemAt' tests/auto-edit-host-snapshot.test.js` | exit 0; 21/21 | `item-reconciliation-verification.md` |
| Complete caption item/track matrix | `node --test --test-name-pattern='caption' tests/auto-edit-host-snapshot.test.js` | exit 0; 14/14 | test source |
| Opaque containing-project identity | public fixture with document/root IDs and path/name traps | fingerprint present and sequence-scoped; path/name absent | `manual-host-snapshot.json` |
| Dedicated client bridge | focused source contract inside the combined suite | helper calls only `getAutoEditSnapshot` with host timeout and parses result | test source |
| Host encoding/syntax | `node --test --test-name-pattern='Premiere host script' tests/panel-regressions.test.js` | exit 0; 2/2 | `item-reconciliation-verification.md` |
| Changed-JS/verifier syntax | five `node --check` invocations | exit 0 | `item-reconciliation-verification.md` |
| Public deterministic fixture | evidence-mode manual-fixture invocation | exit 0; 1/1; JSON 17,343 bytes | `manual-host-snapshot.json` |
| Independent full public boundary | `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-boundary-probe.js` | exit 0; PASS; complete identity/range/link/gap/caption observables; typed failure cases; text/scene 0 | `item-reconciliation-verification.md` |
| Host-to-model public shape | corrected live `normalizeSnapshot` driver | exit 0; host project fingerprints equal; normalized 1 V + 1 A, 2 occurrences, equal link ID, stable hash | `host-model-integration.json` |
| Todo 2 model + host suites | `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js` | exit 0; 61/61 | `host-model-integration.json` |
| Todo 2 compatibility | `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | exit 0; schema/link/empty boundary accepted; caption metadata not consumed | `host-model-integration.json` |
| Repeat stability | combined suite repeated five times | `FINAL_RUN_1..5=0`; every run 102/102 | `item-reconciliation-verification.md` |
| Patch/release boundary | scoped `git diff --check` plus `git status --short -- dist` | exit 0; no `dist` status | `diff-attribution.md` |
| Static mutation/text audit | bounded snapshot-region regex audit | scene/transcript/caption-text/QE/apply call counts all 0 | `diff-attribution.md` |

Manual JSON observables remain deterministic: empty `ok=true`, `completeSnapshot=true`, `truncated=false`; multi-track `ok=true` with equal A/V link group; overflow `SNAPSHOT_OVERFLOW`; malformed timing `INVALID_CLIP_TIME`; mutation counters `0,0,0,0`; caption/transcript fixture text and project path/name absent.

No commit, staging, reset, checkout, package generation, cleanup deletion, source-repository write, or `dist` write occurred.
