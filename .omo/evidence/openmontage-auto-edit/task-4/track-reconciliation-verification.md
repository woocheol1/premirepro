# Todo 4 caption-track reconciliation verification

Captured 2026-08-02 against the real `PremiereAgent.getAutoEditSnapshot` export loaded from `host/index.jsx` with the deterministic Node VM Premiere fixture.

## RED

Invocation:

`node --test --test-name-pattern='caption track method count|nonzero caption track count|conflicting caption track method|sparse caption track|throwing caption track' tests/auto-edit-host-snapshot.test.js`

Binary observable before the host repair: exit `1`; 5 tests, 1 pass, 4 fail. Count `0` versus one property track, count `1` versus two property tracks, and method/property track conflicts all returned misleading success; the sparse case returned the wrong generic code. The throwing-method/complete-property fallback already passed.

Additional boundary RED:

`node --test --test-name-pattern='count zero cannot hide a method-accessible' tests/auto-edit-host-snapshot.test.js`

Binary observable: exit `1`; 1 test, 0 pass, 1 fail because a method-accessible track beyond declared count returned complete success.

## GREEN behavior

Every readable `getCaptionTrackCount()`, `captionTracks`, `textTracks`, and `captions` count must agree. Every readable same-index `getCaptionTrack()`/property track must agree on track node identity, exact item count, and text-free item node/timing signature. Sparse indices, conflicting signatures, and tracks exposed beyond the declared boundary return `ok=false`, `stage=snapshot.captions`, `code=CAPTION_FINGERPRINT_INCOMPLETE`, and no partial `data`. A throwing method may fall back only to a single complete readable property source.

| Exact scenario | Invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Expanded host + panel suite | `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | exit 0, 97/97 | this file |
| Exact happy pattern | `node --test --test-name-pattern='multi-track\|linked A/V\|gaps' tests/auto-edit-host-snapshot.test.js` | exit 0, 3/3 | this file |
| Expanded failure pattern | `node --test --test-name-pattern='empty\|identity\|offline\|locked\|overflow\|unsupported\|scene mutation\|unavailable caption\|caption accessor\|conflicting non-empty\|caption track\|sparse' tests/auto-edit-host-snapshot.test.js` | exit 0, 16/16 | this file |
| Complete caption matrix | `node --test --test-name-pattern='caption' tests/auto-edit-host-snapshot.test.js` | exit 0, 9/9 | test source |
| Host encoding and VM parse | `node --test --test-name-pattern='Premiere host script' tests/panel-regressions.test.js` | exit 0, 2/2 | this file |
| Deterministic public fixture | evidence-mode manual fixture | exit 0, 1/1 | `manual-host-snapshot.json` |
| Live Todo 2 model + host suites | `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js` | exit 0, 36/36 | `host-model-integration.json` |
| Todo 2 compatibility driver | `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | exit 0; schema 1, 1 video, 1 audio, shared link, empty accepted, caption metadata not consumed | `host-model-integration.json` |
| Repeat stability | combined suite in a five-iteration loop | `FINAL_RUN_1..5=0` | this file |
| Changed JS syntax | `node --check` on client and both changed tests | exit 0 | this file |
| Scoped whitespace/release boundary | `git diff --check` plus `git status --short -- dist` | exit 0; no `dist` output | `diff-attribution.md` |

Frozen identities:

```text
HEAD c59af74ce42f46dbabcccff83267e93f4dbbe6ca
host/index.jsx 8995ab0b8e9c7fb790e200a4cfde27a4d0a29739
client/index.js 5bd5ea67357faf10c8e65df908abc81b0735ddd1
tests/auto-edit-host-snapshot.test.js 37a2cd642495e9bfa8a75980cb63286c9a712cb2
tests/ai-edit-panel.test.js e58d71826eef8ae0e02ad31d78d9999d6bbfe2a6
client/auto-edit-model.js c254259e41e4fb3b28519b4d1093fe5bd92f9343
manual-host-snapshot.json SHA-256 45bc528bbf8d09a7e286feb71cb94734b3090522effd453a4ff42798bea05c63
```

The final snapshot region contains zero scene-detection, transcript, caption-text helper, or timeline-apply calls. Manual mutation counters remain `0,0,0,0`; caption/transcript secrets and the project path are absent. Real Premiere/CEP observation remains final integration QA and is not claimed here.
