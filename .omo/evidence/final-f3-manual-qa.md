# F3 Manual Browser QA Receipt

Date: 2026-07-11 (Asia/Seoul)

Verdict: **FAIL (8/9 passed)**

## Command

```powershell
$env:NODE_PATH='C:\tmp\tts-visual-qa-run\node_modules'
C:\tmp\tts-visual-qa-run\node_modules\.bin\playwright.cmd test --config .omo\evidence\final-visual-qa\playwright.config.js --workers=1
```

## Current-revision result

- Responsive catalog 375px: PASS — 1 column, 3 cards, document/list/card X/Y overflow all 0.
- Responsive catalog 768px: PASS — 2 columns, 6 cards, document/list/card X/Y overflow all 0.
- Responsive catalog 1280px: PASS — 3 columns, 9 cards, document/list/card X/Y overflow all 0.
- Independent catalogs, compound facets, paging, favorites reload/storage synchronization: PASS.
- Selection, preview single-flight/provider cancellation, Supertonic regression: PASS.
- API-key/rate/quota/list error states: PASS.
- Empty catalog and preview failure isolation: PASS.
- ARIA, keyboard focus, Korean rendering and clipping: PASS.
- ElevenLabs explicit shared-save retry: **FAIL** — first generate was correctly sent with `source=shared`, and the save action became visible, but clicking it did not produce the expected second generate call within 5 seconds (`expected 2`, `received 1`).

## Visual evidence

- `.omo/evidence/final-visual-qa/tts-375.png`
- `.omo/evidence/final-visual-qa/tts-768.png`
- `.omo/evidence/final-visual-qa/tts-1280.png`
- `.omo/evidence/final-visual-qa/tts-cards-375.png`
- `.omo/evidence/final-visual-qa/tts-cards-768.png`
- `.omo/evidence/final-visual-qa/tts-cards-1280.png`
- `.omo/evidence/final-visual-qa/tts-focus-selected-768.png`

The refreshed captures show localized Korean metadata badges, visible gender badges, full 1/2/3-column page contents without clipping, and selected border/check/focus states.

## Oracle references

- `.omo/evidence/final-visual-qa/oracle-a.md`
- `.omo/evidence/final-visual-qa/oracle-b.md`
- `.omo/evidence/final-oracle-b-ui-card-localization.txt`
- `.omo/evidence/final-oracle-b-ui-card-localization.json`

No live provider API or paid credits were used. The deterministic harness injected the CEP/provider boundary before application initialization.

## Latest targeted shared-save rerun

Command:

```powershell
$env:NODE_PATH='C:\tmp\tts-visual-qa-run\node_modules'
C:\tmp\tts-visual-qa-run\node_modules\.bin\playwright.cmd test --config .omo\evidence\final-visual-qa\playwright.config.js --workers=1 -g "explicit shared save once"
```

Result: **FAIL (0/1)**.

- The action was visible and enabled only after the normal Generate button was enabled (busy=false proxy).
- Immediate click reached `saveShared` and the provider returned the saved voice ID.
- The retry stopped before its second generate call because the normalized catalog voice is frozen: `Cannot assign to read only property 'id' of object '#<Object>'`.
- Expected total generate calls within five seconds: 2. Actual: 1.
- Required correction: do not mutate `pending.voice`; create a new saved-voice/payload value or retry directly with a copied payload containing the saved voice ID.

## Immutable-copy fix verification

The exact targeted command above was rerun after replacing frozen voice mutation with immutable voice/payload copies.

Result: **PASS (1/1, 1.7s)**.

- Save action visible and enabled after busy state cleared.
- Immediate click accepted.
- `saveShared` calls: exactly 1.
- Generate calls: exactly 2 within five seconds.
- Retry used the saved voice ID without mutating the normalized catalog voice.

This targeted PASS supersedes the two earlier shared-save failure observations. Combined with the preceding 8/9 suite, all nine deterministic browser scenarios now have current passing evidence.
