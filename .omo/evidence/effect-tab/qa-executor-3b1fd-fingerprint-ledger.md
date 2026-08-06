# Effects QA executor - exact `3b1fd` fingerprint ledger

- Audit date: 2026-08-05 (Asia/Seoul)
- Verdict: **PASS**
- Exact current Effects scope fingerprint: `3b1fdad4a07a51176172fdf13ff67888893a5805d86cd0e164a554be39a81002`
- Fingerprint recipe: ordered 15 paths below; Git Bash `sha256sum` output (`<sha256> *<path>`, one line per file, final newline) piped to `sha256sum`.
- No production or test files were edited by this QA executor.

## Ordered 15-file SHA-256 manifest

| # | path | SHA-256 |
|---:|---|---|
| 1 | `client/effect-palette.css` | `a9e6d693bcc2ef26d61ebc35784a923e1123ed982954808526e6672652e58597` |
| 2 | `client/effect-palette.html` | `67dee53a5266616d4317908c81792922f3e33f9fd25faf11b13c2692a43c32c1` |
| 3 | `client/effect-palette.js` | `1ae9dfa7afcbbc2c1084190dd4c8237185cbdf9ea3b7f04f859d6f835e581a43` |
| 4 | `client/i18n.js` | `d41946308838396db11926a91cd92bf73e0e9639f92d4b5be39cb558def493ec` |
| 5 | `client/index.html` | `483e7dd96c424798b84a8846a02ebb826cc355e12ae1c6785ab85497697b7a9c` |
| 6 | `client/index.js` | `06dbf06fba3f3d1e91c47e6ee5ce7f2850b1ebfb17e1f62b8d9fd6dd1450863f` |
| 7 | `client/styles.css` | `e35f1556eb37d7355d9006b9811c2a88a6fa53706c122d8813d157a4c960554f` |
| 8 | `host/index.jsx` | `8e61f9cb4cde8407a438ec276203bd510abecb875a8390b4451fb7eeaaca42dc` |
| 9 | `tests/ai-edit-panel.test.js` | `3e1a47fbf70c61fbcd46b2f2426bfa564156f810205ef5d695d19a6f20495272` |
| 10 | `tests/effect-host-catalog.test.js` | `5b9e2bbebbe7c982f85ea64010c5a722f674d1c0da3420bd05bb697ea18f8366` |
| 11 | `tests/effect-palette-safety.test.js` | `f412d2160f9ccc76f21b960ce9a31f2d915f5accb32ac2501e917067243b09bf` |
| 12 | `tests/effect-tab-contract.test.js` | `4aa4ffbba424b7e5e7938581fe199e523309f776638f4eafdd42807098212e65` |
| 13 | `tests/effect-tab-preview-contract.test.js` | `6a928f03f397f8a742bedf6fb2b2f517981ec4ee3044f9d0985be3a921d4959b` |
| 14 | `tests/fixtures/dev-preview-cep-mock.js` | `7f45683006c224d94d042a1dfcb0bc8f6377d622a31ac5948565be74e84989f4` |
| 15 | `tests/panel-regressions.test.js` | `271b62253417902bc252382019fe4d3e089792d1ead808716c62354b275dc723` |

Independent recomputation receipt is non-empty at `.omo/evidence/effect-tab/qa-executor-3b1fd-manifest-rerun.txt` and equals the supplied fingerprint.

## Test receipts

- Focused invocation: `node --test tests/effect-tab-contract.test.js tests/effect-host-catalog.test.js tests/effect-palette-safety.test.js tests/effect-tab-preview-contract.test.js tests/dev-preview.test.js` - **32/32 pass, 0 fail, 0 skipped** (`qa-executor-3b1fd-focused-rerun.txt`).
- Host invocation: `node --test --test-name-pattern='Premiere effect host' tests/ai-edit-panel.test.js` - **20/20 pass** (`qa-executor-3b1fd-host-rerun.txt`).
- Adversarial invocation: `node --test --test-name-pattern='stale stable hostRef|index-backed video catalog|index-backed audio catalog|overlapping or untimed QE clip|no-selection|different valid QE' tests/effect-host-catalog.test.js tests/effect-palette-safety.test.js tests/ai-edit-panel.test.js` - **7/7 pass**; stale references, catalog reorder, mismatched/untimed video/audio QE clips, and no-selection all fail closed (`qa-executor-3b1fd-adversarial-rerun.txt`).
- Static invocation: four `node --check` commands plus `git diff --check -- <15-file scope>` - **exit zero**; only CRLF normalization warnings (`qa-executor-3b1fd-static-rerun.txt`).

## Installed/source and real-Premiere evidence

- `host/index.jsx` source SHA-256 and installed CEP SHA-256 both equal `8e61f9cb4cde8407a438ec276203bd510abecb875a8390b4451fb7eeaaca42dc`.
- Audited action-log entry 18 at `.omo/evidence/effect-tab/c001-premiere-happy/action-log.md:36`: after a full TF Agent close/reopen, Premiere showed 370 ready effects / 120 presets; `Lumetri Color` found localized Lumetri; selected `20260703_1654360037.mp4`; Apply succeeded; Effect Controls showed component/groups; immediate Ctrl+Z removed it; no-selection produced concrete error; Paste showed six populated recent screenshots; project stayed unsaved.
- Re-inspected non-empty JPEG/JFIF artifacts: catalog (`325413` bytes), search (`242415`), apply (`244623`), Effect Controls (`252253`), undo (`244543`), no-selection (`249181`), Paste (`270737`); all begin `FF D8 FF E0`.

## Terminal verdict

**PASS.** Current exact fingerprint, focused/adversarial suites, host identity match, and real-Premiere entry-18 evidence all agree. The previous H1/H2 identity concerns are covered by current fail-closed tests and the current host hash.
