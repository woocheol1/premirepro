# Todo 4 caption-item reconciliation verification

Captured 2026-08-02 against the real `PremiereAgent.getAutoEditSnapshot` export loaded from the current `host/index.jsx`.

## RED

Independent verifier invocation:

`node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js`

Before the production repair this exited `1`: 17 scenarios, 14 passed, 3 failed. The failures were `item-numeric-getItemAt-disagreement`, `item-count-zero-vs-readable-getItemAt`, and `item-count-underreported-array-like`; each returned misleading complete success while all text/transcript/mutation counters remained zero.

Owned regression invocation:

`node --test --test-name-pattern='conflicting numeric and getItemAt|caption item count zero|caption item count sources|matching numeric and getItemAt|sparse caption item sources' tests/auto-edit-host-snapshot.test.js`

Before the production repair this exited `1`: 5 tests, 2 passed, 3 failed. The accessor-agreement and sparse controls passed; the same three conflict/underreport scenarios failed.

## Repair boundary

`autoEditSnapshotCaptionCollectionDescriptor` now reconciles every readable `numItems`, `length`, and `numTracks` count, every readable numeric/`getItemAt`/`getEffectAt`/`item` source at each declared index, and every source at the declared upper boundary. Sources must agree on an exact text-free node/timing signature. Count disagreement, accessor disagreement, a missing declared item, or an extra boundary item returns `CAPTION_FINGERPRINT_INCOMPLETE` without partial `data`; overflow remains `SNAPSHOT_OVERFLOW`. Only the reconciled canonical item array is handed downstream.

## GREEN receipts

| Exact scenario | Invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Independent item/track collection matrix | `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js` | exit 0; 17/17; all conflict/underreport cases typed-fail; all text/transcript/scene counters 0; every response secret-free | this file + verifier script |
| Owned item reconciliation regressions | focused five-test pattern above | exit 0; 5/5 | `tests/auto-edit-host-snapshot.test.js` |
| Full owned public host boundary | `node --test tests/auto-edit-host-snapshot.test.js` | exit 0; 23/23 | this file |
| Combined host + panel contract | `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | exit 0; 102/102 | this file |
| Happy multi-track/link/gap pattern | `node --test --test-name-pattern='multi-track\|linked A/V\|gaps' tests/auto-edit-host-snapshot.test.js` | exit 0; 3/3 | this file + `manual-host-snapshot.json` |
| Expanded failure/adversarial pattern | focused pattern recorded in `final-verification.md` | exit 0; 21/21 | this file |
| Complete owned caption matrix | `node --test --test-name-pattern='caption' tests/auto-edit-host-snapshot.test.js` | exit 0; 14/14 | test source |
| Host encoding and VM parse | `node --test --test-name-pattern='Premiere host script' tests/panel-regressions.test.js` | exit 0; 2/2 | this file |
| Deterministic public fixture | `AUTO_EDIT_SNAPSHOT_EVIDENCE_DIR='.omo/evidence/openmontage-auto-edit/task-4' node --test --test-name-pattern='manual fixture' tests/auto-edit-host-snapshot.test.js` | exit 0; 1/1; JSON 17,343 bytes | `manual-host-snapshot.json` |
| Model + host integration suites | `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js` | exit 0; 61/61 | `host-model-integration.json` |
| Todo 2 compatibility driver | `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | exit 0; schema 1, one V, one A, equal `ae1-45937da8` links, empty accepted, caption metadata not consumed | `host-model-integration.json` |
| Independent full boundary | `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-boundary-probe.js` | exit 0; PASS; 2 V tracks, 1 A track, 5 clips, 1 caption item, 7 gaps; typed invalid/stale/non-finite failures; text/scene 0 | verifier script + this file |
| Live public host to normalized model | corrected one-line driver documented in `host-model-integration.json` | exit 0; project fingerprints equal at host boundary; normalized 1 V, 1 A, 2 occurrences, equal link group; hash `ae2-384925c8354f8337390e338301e948fd10da28e037a679df8a8bf91ffa0d9f7d` | `host-model-integration.json` |
| Repeat stability | combined suite in a five-iteration loop | `FINAL_RUN_1..5=0`; every run 102/102 | this file |
| Changed JavaScript and verifier syntax | `node --check` on client, both changed tests, and both verifier scripts | exit 0 | this file |
| Scoped whitespace/release boundary | scoped `git diff --check`; `git status --short -- dist` | exit 0; no `dist` output | `diff-attribution.md` |
| Static read-only boundary audit | bounded snapshot-region call regex audit | scene detection 0, transcript 0, caption-text 0, QE 0, apply/remove/move 0 | `diff-attribution.md` |

One copied integration assertion initially exited `1` because it referenced the obsolete/nonexistent `normalized.project` and `linkGroupFingerprint` fields. Inspection confirmed that project identity is intentionally host-boundary metadata and the current normalized fields are `linkGroupId` and `key`. The corrected host-scope plus normalized-identity scenario was rerun in full and exited `0`; no production change was required.

## Frozen identities

```text
HEAD c59af74ce42f46dbabcccff83267e93f4dbbe6ca
host/index.jsx c52c8bf2ba171aa4fee62dbef770e4fd9a519609
client/index.js 5bd5ea67357faf10c8e65df908abc81b0735ddd1
tests/auto-edit-host-snapshot.test.js 601964f1fffe77f93094fe74cacd48785df7c291
tests/ai-edit-panel.test.js e58d71826eef8ae0e02ad31d78d9999d6bbfe2a6
client/auto-edit-model.js c254259e41e4fb3b28519b4d1093fe5bd92f9343
manual-host-snapshot.json SHA-256 45bc528bbf8d09a7e286feb71cb94734b3090522effd453a4ff42798bea05c63
OpenMontage HEAD (read-only) 8fd96c8357923ad8edac74da6fd690bae16ad7c9
```

No commit, staging, reset, checkout, package generation, cleanup deletion, source-repository write, or `dist` write occurred. Real Adobe Premiere DOM observation remains final integration QA and is not claimed by this deterministic VM fixture.
