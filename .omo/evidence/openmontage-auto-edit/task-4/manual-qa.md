# Todo 4 manual host-boundary QA

## Matching surface

No executable repository fixture existed for this new automatic-edit read boundary. `tests/auto-edit-host-snapshot.test.js` therefore supplies the smallest non-production Premiere DOM fixture and loads the real `host/index.jsx` with Node `vm`. It calls the real public `PremiereAgent.getAutoEditSnapshot("{}")` method, not an extracted copy of the implementation.

Real Premiere/CEP remains a final-QA boundary: this child session has no connected Premiere computer-use/CEP application surface, so it cannot claim an observed Adobe Premiere DOM run. The deterministic fixture exercises the actual ExtendScript public boundary with Premiere-shaped collections, Time values, track items, ProjectItems, caption-track metadata, file states, and mutation traps.

## Invocation

```powershell
$env:AUTO_EDIT_SNAPSHOT_EVIDENCE_DIR = '.omo\evidence\openmontage-auto-edit\task-4'
node --test --test-name-pattern="manual fixture" tests/auto-edit-host-snapshot.test.js
```

Binary observable: exit `0`; tests `1`; pass `1`; fail `0`.

Primary captured artifact: `manual-host-snapshot.json` (17,343 bytes; SHA-256 `45bc528bbf8d09a7e286feb71cb94734b3090522effd453a4ff42798bea05c63`).

## Binary scenarios

| Scenario | Observable |
| --- | --- |
| Empty active sequence | `ok=true`, `completeSnapshot=true`, `truncated=false`, zero video/audio clips, strong opaque project document/root fingerprint, text-free protected-track fingerprint present |
| Multi-track linked A/V | `ok=true`, one video and one audio track/clip, equal nonempty link-group fingerprints, matching project/sequence project fingerprints, complete ranges/identity/gaps |
| Caption accessor precedence | independent real-public-boundary VM repro exposes one item behind the later accessor and returns exactly one item fingerprint, `completeSnapshot=true`, `truncated=false`, text/scene calls zero |
| Caption enumeration unavailable | `ok=true`, `completeSnapshot=false`, `truncated=true`, protected fingerprint capability false with reason `captionFingerprintIncomplete`, structural eligibility false |
| Caption accessor conflict | `ok=false`, `stage=snapshot.captions`, `code=CAPTION_FINGERPRINT_INCOMPLETE`, no partial `data`, text/scene calls zero |
| Caption item accessor conflict | numeric item A versus structurally different `getItemAt(0)` item B typed-fails `CAPTION_FINGERPRINT_INCOMPLETE` without `data`; matching node/timing signatures remain complete |
| Caption item count underreport | `numItems=0` versus readable `getItemAt(0)`, and `numItems=1` versus `length=2`/readable index 1, both typed-fail without text reads or partial `data` |
| Sparse caption item sources | a declared-but-unreadable item typed-fails even when another accessor throws; no partial complete snapshot is emitted |
| Caption track count conflicts | method `0`/property `1`, method `1`/property `2`, and count `0`/method-accessible track each return typed `CAPTION_FINGERPRINT_INCOMPLETE` with no `data` |
| Caption track identity conflict | different method/property same-index track node/item/timing signatures return typed `CAPTION_FINGERPRINT_INCOMPLETE` without text reads |
| Sparse/throwing track sources | a declared-but-missing track typed-fails; throwing method count/accessor safely uses one complete property track and remains complete |
| Overflow | `ok=false`, `stage=snapshot.videoTracks`, `code=SNAPSHOT_OVERFLOW`, nonempty reason, no partial `data` |
| Malformed time | `ok=false`, `stage=snapshot.videoTracks.clip`, `code=INVALID_CLIP_TIME`, nonempty reason, no partial `data` |
| Mutation/read/path traps | scene-mutation counters `0,0,0,0`; caption-text reads `0`; transcript reads `0`; no secret fixture text or project path in returned JSON |

The empty fixture also sends inert `instruction` and `caption` keys. The returned fingerprint is unchanged, neither value is echoed, and the scene-mutation counter remains zero. Repeated multi-track reads return the same snapshot fingerprint, so interrupted callers may safely discard and retry this atomic, state-free read.

## Cancel/resume and timeout applicability

This boundary is synchronous and read-only: it creates no run record and has no mutation to roll back. CEP cancellation can only discard a late response; resume is a fresh call whose stable snapshot fingerprint identifies unchanged state. Hard limits of 128 tracks per media type, 2,048 clips per track, 8,192 total clips, 128 protected tracks, 4,096 protected items per track, and 8,192 protected items total prevent silent truncation and constrain hostile/abnormally large host collections. The protected item descriptor additionally probes the declared upper boundary and reconciles all readable count/accessor sources.

## Prompt-injection applicability

The host method does not evaluate prompt/instruction/caption/transcript content and does not call Codex. Unknown request fields are inert. Downstream model parsing independently rejects instruction/caption/transcript-shaped boundary fields. Therefore prompt injection cannot select media, widen the action allowlist, or trigger scene/timeline mutation at this boundary.
