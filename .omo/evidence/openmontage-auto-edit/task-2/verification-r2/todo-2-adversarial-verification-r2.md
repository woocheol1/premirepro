# AdversarialVerify

verdict: confirmed
recommendation: APPROVE
confidence: high (0.99)
reviewed tree: `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`
evidence path: `.omo/evidence/openmontage-auto-edit/task-2/verification-r2/todo-2-adversarial-verification-r2.md`

## originalIntent

Todo 2 requires a dependency-free UMD/CommonJS pure model that strictly parses the active-sequence host boundary into versioned, immutable, frame-snapped sequence/track/clip identities; derives gaps, shots, silence/audio-energy, media-scene, and optional visual features without captions/transcripts; and emits deterministic keep/remove/split/move/place candidates with collision-safe occurrence identity, confidence, Korean reasons, and provenance. Malformed identity, inverted/out-of-sequence/non-finite ranges, unknown signals, and transcript/prompt-shaped boundary fields must fail closed with typed errors and no partial model. The model must not call the host, DOM, Codex, or mutation surfaces.

## desiredOutcome

A caller can feed the current Todo 4 identity-rich host fixture to `analyze` and receive a deterministic immutable model. Distinct occurrences cannot be silently merged, feature provenance must belong to the supplied snapshot, malformed containers and invalid rational rates cannot turn into an empty success or `NaN`, and CommonJS/browser consumers must observe the same API and behavior.

## userOutcomeReview

The repaired artifact satisfies the user-visible Todo 2 outcome. I reproduced all four prior blocker classes against the current module, not its receipts: the exact legacy 32-bit collision fixture now yields two occurrences and two distinct keep candidates; cross-snapshot features throw `AUTO_EDIT_STALE_FEATURES`; present non-array track/signal containers throw typed track/signal errors; and zero, negative, `NaN`, and infinite rational components throw `AUTO_EDIT_INVALID_FRAME_RATE` from both `snapToFrame` and `analyze`. The refreshed Todo 4 fixture normalizes directly, all five candidate kinds are emitted with Hangul reasons, and independent crypto/canonicalization checks agree with Node's SHA-256.

## blockers

None.

## Prior blocker re-verification

| Prior blocker | Independent live observation | Verdict |
| --- | --- | --- |
| 32-bit collision silently dropped a candidate | Exact discriminators `multitrack-17ogj5e-1b28` and `multitrack-1pk45tx-144d` produced 2 occurrences, 2 keep candidates, distinct 256-bit `cand-keep-*` IDs, and 2 unique target keys. | FIXED |
| Foreign features were accepted | Features derived from a structurally different snapshot threw `TFAutoEditModelError` / `AUTO_EDIT_STALE_FEATURES`; a forged normalized snapshot hash threw `AUTO_EDIT_INVALID_INPUT`. | FIXED |
| Non-array tracks/signals became empty success | String/number video, audio, root tracks, and signals containers threw three `AUTO_EDIT_INVALID_TRACK` and one `AUTO_EDIT_INVALID_SIGNAL`. | FIXED |
| Invalid rational frame rate returned/propagated `NaN` | Nine zero/non-finite rational variants, including object and string forms, threw `AUTO_EDIT_INVALID_FRAME_RATE` through both public paths. | FIXED |

The checked-in replay driver was read before execution and was then run only as a supplemental reproduction: `node .omo/evidence/openmontage-auto-edit/task-2/verifier-regression-qa.js` exited `0` with `VERIFIER_BLOCKERS_FIXED true` and the same typed codes. It was not used as a substitute for the independent inline assertions.

## Commands and exits reproduced in this pass

| Command / probe | Exit | Observable |
| --- | ---: | --- |
| `omo ulw-loop status --json` | unavailable | `omo` is not installed/on `PATH`; the explicitly assigned `verification-r2/` evidence path was used. |
| `node --check client/auto-edit-model.js` | 0 | Production syntax valid. |
| `node --check tests/auto-edit-model.test.js` | 0 | Test syntax valid. |
| `node --test tests/auto-edit-model.test.js` | 0 | 18 pass; 0 fail/cancel/skip. |
| Independent inline Node assertions for the exact four blocker classes | 0 | 2 collision occurrences/2 keeps; stale typed; 4 malformed containers typed; 9 invalid rational variants typed. |
| `node .omo/evidence/openmontage-auto-edit/task-2/verifier-regression-qa.js` | 0 | `VERIFIER_BLOCKERS_FIXED true`. |
| `node .omo/evidence/openmontage-auto-edit/task-2/browser-umd-qa.js` | 0 | CommonJS/browser global surface equal. |
| Independent VM/CommonJS behavioral equality probe | 0 | Same sequence, feature, candidate hashes and byte-equal serialized candidates. |
| `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | 0 | Schema 1, linked video/audio, empty fixture, caption metadata not consumed. |
| `node --test tests/auto-edit-host-snapshot.test.js` | 0 | Refreshed Todo 4 host suite: 12 pass, 0 fail. |
| `node .omo/evidence/openmontage-auto-edit/task-2/manual-qa-cli.js` | 17 (intentional) | Printed all five kinds with Korean reasons, then deliberately proved typed `AUTO_EDIT_INVALID_CLIP`; this is not false success. |
| Independent Korean/all-five-kinds scenario | 0 | Exact kind set `keep/move/place/remove/split`; every reason contains U+AC00-U+D7A3 Hangul; Korean input name preserved. |
| Independent crypto/canonicalization/ordering probe | 0 | 9 vectors matched `node:crypto` SHA-256; object-key, track, clip, signal, label order stable; Korean/emoji UTF-8 stable. |
| In-memory forced-candidate-ID collision probe | 0 | Production source loaded in a VM with only candidate ID construction forced equal; distinct candidate payloads threw `AUTO_EDIT_HASH_COLLISION`. No file was modified. |
| Extended adversarial matrix | 0 | Zero/empty valid; overlap valid; zero/inverted/non-finite/sub-frame ranges typed; exactly-one-frame range valid; duplicate identity/stale/tampered/prompt cases typed; prompt-shaped values inert; input unchanged. |
| Full Todo 2 suite repeated 10 times | 0 | 10/10 green, 176-208 ms, no flake. |
| SHA-256/LOC/status audit | 0 | Production `990B...23C9`; tests `5A27...AFB3`; 253 physical/250 pure production lines; only assigned paths untracked in scoped status; `dist` scoped status empty. |

## Hash, canonicalization, and determinism review

- An independent canonical JSON implementation with recursively sorted object keys was hashed through Node's standard `crypto.createHash("sha256")`. All nine vectors matched `stableHash`, including empty/ASCII strings, nested objects/arrays, `-0`, 55/56/64/1000-character boundary lengths, and `한글 UTF-8 😀`.
- `{b:2,a:1}` and `{a:1,b:2}` hash equally. Reordered object properties, tracks, clips, signals, and visual labels produced identical sequence, feature, and candidate hashes.
- The repaired IDs are full 256-bit `ae2-` digests. The exact known legacy-FNV collision no longer collides.
- `generateCandidates` compares canonical candidate payloads when an ID repeats. The in-memory forced-ID probe reached the defensive branch and reproduced typed `AUTO_EDIT_HASH_COLLISION`, proving it fails loudly rather than silently dropping a distinct candidate.

## Adversarial applicability matrix

| Class | Result |
| --- | --- |
| Duplicate occurrence | Applicable; identical strong occurrence identity throws `AUTO_EDIT_AMBIGUOUS_IDENTITY`. |
| Overlapping multi-track | Applicable and required; 2 overlapping occurrences remained distinct and received 2 keep candidates. |
| Zero/empty | Zero-duration empty sequence is a valid empty capability. Zero-length clip is rejected. |
| Inverted/negative/non-finite | All tested clip/signal/rational variants fail typed with no returned partial model. |
| Tiny frame | Sub-frame clip collapses are rejected; an exactly one-frame clip is accepted with `endFrame === 1`. |
| Stale/tampered | Foreign feature snapshot, forged snapshot hash, and mutated feature payload fail typed. |
| Collision | Known old collision remains distinct; forced same-ID/different-payload path throws typed collision. |
| Prompt/transcript shaped | Forbidden field names fail `AUTO_EDIT_FORBIDDEN_INPUT`; injection-shaped allowed names/labels are inert, not echoed into reasons, and never become index-only targets. |
| Misleading success | The four former silent-success paths now fail typed or return both valid candidates. Manual exit 17 is explicit and intentional. |
| Dirty worktree | Applicable. Shared tree is dirty, but task-scoped status contains only the three assigned untracked paths. No reset/checkout/clean/stage/commit or `dist` operation occurred in this pass. |
| Flake | Applicable; 10 consecutive full focused-suite executions passed. |
| Timeout/cancel | N/A for this synchronous pure module. Source has no timers, promises, async work, clock/random dependence, I/O, or cancellation surface; workflow cancellation belongs to Todo 6. |
| Unknown plan operation | N/A to Todo 2's candidate generator; plan-operation parsing belongs to Todo 3. Unknown analysis signal remains covered and typed. |

## ES5/CEP, purity, and boundary review

- Production is ES5-style `var`/function UMD code: no `let`, `const`, class, arrow, template literal, async/await, Promise, Map/Set, import, or dependency `require()` call. `globalThis` is only a guarded non-browser fallback; CEP takes the `window` branch.
- Browser-global and CommonJS APIs expose the same nine keys, and an independent same-fixture comparison produced identical behavior and hashes.
- There are no DOM, network, filesystem, Codex, CSInterface, `evalScript`, QE, or Premiere mutation calls. The only `activeSequence` mentions are accepted raw boundary property names, not host access.
- No direct caption/transcript/subtitle value access exists. The forbidden-key regex rejects those shapes, while the two text-free caption preservation metadata keys are explicitly ignored after validation, matching the refreshed Todo 4 contract.
- Input remained byte-equivalent after analysis; returned public objects are recursively frozen by the covered behavior.
- Production is exactly 250 nonblank/non-comment lines, meeting the explicit ceiling.

## remove-ai-slops / programming direct pass

- I directly reviewed the full production and test contents. The four added regressions distinguish behaviors that failed on the prior artifact and now pass; they are not deletion-only, removal-verification, tautological, mock-driven, output-derived, or implementation-mirroring tests.
- The SHA assertion uses a published cryptographic result independently rechecked with Node crypto. The collision fixture proves observable candidate preservation. Stale/container/rational tests assert typed public-boundary outcomes.
- No prose snapshot or exact natural-language reason is pinned. The Hangul-category assertion is narrowly justified by the explicit Korean-reason criterion.
- No mocks, sleeps, wall clock, random source, filesystem/network fixture, debug logging, vague TODO, dead export, pass-through wrapper, speculative dependency, or new production abstraction was found.
- Boundary validation is load-bearing rather than over-defensive: adversarial removal would reintroduce silent empty/NaN/stale/collision failures.
- Non-blocking maintenance note: `tests/auto-edit-model.test.js` is 345 pure lines and the production maximum line length is 814 characters because several operations are compressed to hold the explicit 250-pure-line ceiling. This increases review cost, but it does not violate a stated Todo 2 success criterion and is therefore a NOTE, not a blocker.
- The prior verifier report contains an explicit `remove-ai-slops / programming direct pass`, but it predates the repairs and correctly identified the four then-missing regressions. The current DoneClaim has no separate post-repair code-review report. This fresh direct pass independently covers the required slop/overfit criteria; report prose was not treated as proof.

## checkedArtifactPaths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` (exact Todo 2)
- `client/auto-edit-model.js` (full current content)
- `tests/auto-edit-model.test.js` (full current content)
- `tests/auto-edit-host-snapshot.test.js` and `.omo/evidence/openmontage-auto-edit/task-4/manual-host-snapshot.json` only for refreshed Todo 4 compatibility
- `.omo/evidence/openmontage-auto-edit/task-2/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-2/evidence-manifest.md`
- `.omo/evidence/openmontage-auto-edit/task-2/debug-journal-verifier-fixes.md`
- `.omo/evidence/openmontage-auto-edit/task-2/verification/task-2-gate-review.md` (prior verifier report)
- `.omo/evidence/openmontage-auto-edit/task-2/{browser-umd-qa.js,manual-qa-cli.js,host-boundary-compat-qa.js,verifier-regression-qa.js}`
- `.omo/evidence/openmontage-auto-edit/task-2/verification-fix/{green-verifier-regressions.log,green-auto-edit-model.log,syntax-check.log,manual-qa.log,browser-umd-qa.log,host-boundary-refresh-qa.log,source-audit.log,scoped-diff-audit.log,evidence-validation-final.log}`

## exactEvidenceGaps

1. `omo ulw-loop status --json` cannot be obtained because `omo` is unavailable. This does not block the explicitly assigned Todo 2 verification path or any Todo 2 success criterion.
2. There is no separate current post-repair code-review report/manual-QA document with its own programming/slop checklist. The evidence manifest provides the QA matrix, and this direct pass supplies the missing independent coverage; no criterion remains unverified.
3. A genuine SHA-256 collision is not practically constructible. Collision preservation is proven by the former 32-bit fixture; the fail-loud guard is proven through an in-memory forced-ID branch probe. This is sufficient for the stated collision-safety criterion.
4. JavaScript LSP diagnostics are unavailable because this workspace has no TypeScript installation. Executable syntax, CommonJS load, browser VM load, behavioral equality, focused tests, host compatibility, and independent adversarial runs all passed.

## terminalConclusion

The prior `needs-fix` verdict is resolved. Every cited blocker is independently non-reproducible on the repaired current artifact, and the positive outcome is reproduced across unit, host-boundary, UMD/CommonJS, crypto, Korean/all-kinds, mutation, determinism, and adversarial probes. APPROVE Todo 2.
