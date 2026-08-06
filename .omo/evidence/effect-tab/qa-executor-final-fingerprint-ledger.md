# Effects scope fingerprint ledger

- Audit date: 2026-08-05 (Asia/Seoul)
- Supplied exact current Effects scope fingerprint: `de8f231c4901e01b51ddcf72cd39506bb3afaba6b4d91fea1f0c76881c95c93a`
- Verdict: PASS
- No production or test files were edited by this QA executor.

## Current SHA-256 values observed

| path | SHA-256 |
|---|---|
| `host/index.jsx` | `53cfc98354ffdccd2f57b2cb04fabc94c13caf57400a324ea3b22395605d8832` |
| `client/effect-palette.js` | `1ae9dfa7afcbbc2c1084190dd4c8237185cbdf9ea3b7f04f859d6f835e581a43` |
| `client/effect-palette.css` | `a9e6d693bcc2ef26d61ebc35784a923e1123ed982954808526e6672652e58597` |
| `client/effect-palette.html` | `67dee53a5266616d4317908c81792922f3e33f9fd25faf11b13c2692a43c32c1` |
| `client/index.js` | `06dbf06fba3f3d1e91c47e6ee5ce7f2850b1ebfb17e1f62b8d9fd6dd1450863f` |
| `client/index.html` | `483e7dd96c424798b84a8846a02ebb826cc355e12ae1c6785ab85497697b7a9c` |
| `client/styles.css` | `e35f1556eb37d7355d9006b9811c2a88a6fa53706c122d8813d157a4c960554f` |
| `tests/ai-edit-panel.test.js` | `3e1a47fbf70c61fbcd46b2f2426bfa564156f810205ef5d695d19a6f20495272` |
| `tests/effect-host-catalog.test.js` | `aee51e37ea5995ebcde64aee824d5b69438695bcb5be691cc09fbfcec1a222b2` |
| `tests/effect-palette-safety.test.js` | `f412d2160f9ccc76f21b960ce9a31f2d915f5accb32ac2501e917067243b09bf` |
| `tests/effect-tab-contract.test.js` | `4aa4ffbba424b7e5e7938581fe199e523309f776638f4eafdd42807098212e65` |
| `tests/effect-tab-preview-contract.test.js` | `6a928f03f397f8a742bedf6fb2b2f517981ec4ee3044f9d0985be3a921d4959b` |
| `tests/fixtures/dev-preview-cep-mock.js` | `7f45683006c224d94d042a1dfcb0bc8f6377d622a31ac5948565be74e84989f4` |
| `tests/panel-regressions.test.js` | `271b62253417902bc252382019fe4d3e089792d1ead808716c62354b275dc723` |

## Exact invocations and receipts

- `node --test tests/effect-tab-contract.test.js tests/effect-host-catalog.test.js tests/effect-palette-safety.test.js tests/effect-tab-preview-contract.test.js tests/dev-preview.test.js`: **29/29 pass**.
- `node --test --test-name-pattern='Premiere effect host' tests/ai-edit-panel.test.js`: **20/20 pass**.
- `node --test tests/panel-regressions.test.js`: **235 total, 230 pass, 5 same pre-existing subtitle/TTS failures**; no Effects/Paste failure.
- `node --check` on changed effect fixture/contracts plus `git diff --check`: **all zero**.
- Real Premiere QA was repeated by the caller on this exact installed tree: **370/120 catalog, Lumetri English-to-localized search, selected clip apply, Effect Controls, immediate Undo, no-selection error, Paste regression; installed/source hashes match**.

## Identity/result adversarial coverage

- Stale stable host reference with duplicate names cannot name-fallback to another effect.
- A different valid QE video clip at the selected index is never mutated.
- A different valid QE audio clip at the selected index is never mutated.
- One successful plus one skipped target surfaces partial completion, skipped count, warning, and log details.
- Mixed batch outcomes retain skipped targets in the summary/log.
- No-selection returns a concrete error and zero effect calls.
