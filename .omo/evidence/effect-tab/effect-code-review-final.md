# Effects Tab Final Code-Quality Review

- Review date: 2026-08-05 (Asia/Seoul)
- Scope: exact current uncommitted Effects implementation, directly related tests, and evidence
- Independently verified scope fingerprint: `3b1fdad4a07a51176172fdf13ff67888893a5805d86cd0e164a554be39a81002`
- Fingerprint method: SHA-256 of the `sha256sum` output for the ordered 15-file manifest listed below
- Goal: persistent Effects tab above Paste; live installed-effect search; stable effect identity; selected-clip-only application; honest limitations/result feedback; no Paste or adjacent-tab regression
- `codeQualityStatus`: **WATCH**
- `recommendation`: **APPROVE**
- Terminal verdict: **APPROVE**
- `reportPath`: `.omo/evidence/effect-tab/effect-code-review-final.md`
- `blockers`: **None**

## Outcome

The two prior correctness blockers are cleared on the exact reviewed fingerprint. Mutating QE clip resolution now requires finite start/end agreement and fails closed for overlapping-but-different or untimed clips. Synthetic list-index effect references now validate the current candidate, reject catalog reorder, and disable duplicate identity-less rows. The new video/audio adversarial tests exercise the real host boundary and assert that the wrong clip/effect receives no mutation.

No CRITICAL or HIGH finding remains. The remaining findings are maintainability and test-shape debt that should be cleaned up but do not invalidate the requested Effects behavior.

## Ordered manifest receipt

Command shape:

```bash
files=(client/effect-palette.css client/effect-palette.html client/effect-palette.js client/i18n.js client/index.html client/index.js client/styles.css host/index.jsx tests/ai-edit-panel.test.js tests/effect-host-catalog.test.js tests/effect-palette-safety.test.js tests/effect-tab-contract.test.js tests/effect-tab-preview-contract.test.js tests/fixtures/dev-preview-cep-mock.js tests/panel-regressions.test.js)
sha256sum "${files[@]}" | sha256sum
```

Observed result: `3b1fdad4a07a51176172fdf13ff67888893a5805d86cd0e164a554be39a81002`.

Ordered file hashes:

1. `client/effect-palette.css` — `a9e6d693bcc2ef26d61ebc35784a923e1123ed982954808526e6672652e58597`
2. `client/effect-palette.html` — `67dee53a5266616d4317908c81792922f3e33f9fd25faf11b13c2692a43c32c1`
3. `client/effect-palette.js` — `1ae9dfa7afcbbc2c1084190dd4c8237185cbdf9ea3b7f04f859d6f835e581a43`
4. `client/i18n.js` — `d41946308838396db11926a91cd92bf73e0e9639f92d4b5be39cb558def493ec`
5. `client/index.html` — `483e7dd96c424798b84a8846a02ebb826cc355e12ae1c6785ab85497697b7a9c`
6. `client/index.js` — `06dbf06fba3f3d1e91c47e6ee5ce7f2850b1ebfb17e1f62b8d9fd6dd1450863f`
7. `client/styles.css` — `e35f1556eb37d7355d9006b9811c2a88a6fa53706c122d8813d157a4c960554f`
8. `host/index.jsx` — `8e61f9cb4cde8407a438ec276203bd510abecb875a8390b4451fb7eeaaca42dc`
9. `tests/ai-edit-panel.test.js` — `3e1a47fbf70c61fbcd46b2f2426bfa564156f810205ef5d695d19a6f20495272`
10. `tests/effect-host-catalog.test.js` — `5b9e2bbebbe7c982f85ea64010c5a722f674d1c0da3420bd05bb697ea18f8366`
11. `tests/effect-palette-safety.test.js` — `f412d2160f9ccc76f21b960ce9a31f2d915f5accb32ac2501e917067243b09bf`
12. `tests/effect-tab-contract.test.js` — `4aa4ffbba424b7e5e7938581fe199e523309f776638f4eafdd42807098212e65`
13. `tests/effect-tab-preview-contract.test.js` — `6a928f03f397f8a742bedf6fb2b2f517981ec4ee3044f9d0985be3a921d4959b`
14. `tests/fixtures/dev-preview-cep-mock.js` — `7f45683006c224d94d042a1dfcb0bc8f6377d622a31ac5948565be74e84989f4`
15. `tests/panel-regressions.test.js` — `271b62253417902bc252382019fe4d3e089792d1ead808716c62354b275dc723`

## Findings by severity

### CRITICAL

None.

### HIGH

None.

### MEDIUM

#### M1 — Source-inspection coverage and a production regex marker remain misleading

- `tests/effect-host-catalog.test.js:41-46` is deletion-only coverage for removed function/phrase text; observable empty-runtime behavior is already tested.
- `tests/effect-palette-safety.test.js:286-302` asserts CSS source fragments rather than computed layout or interaction.
- `client/effect-palette.css:305` retains a `Legacy source-inspection marker` solely to satisfy the obsolete regex at `tests/ai-edit-panel.test.js:1231`, while the actual grid declaration differs.
- These tests are not release blockers because real host/browser evidence and behavioral tests cover the requested outcomes, but they violate the `remove-ai-slops` and `programming` perspectives and create false confidence.

#### M2 — The touched Effects modules remain oversized

Current pure-LOC measurements:

- `client/effect-palette.js`: 1,372
- `host/index.jsx`: 14,256
- `client/effect-palette.css`: 546
- `tests/effect-host-catalog.test.js`: 501
- `tests/effect-palette-safety.test.js`: 275
- `tests/fixtures/dev-preview-cep-mock.js`: 261

This is material maintainability debt under the programming perspective. It is not raised to HIGH because the current change is a localized safety repair with direct adversarial coverage, and no remaining correctness failure was found.

#### M3 — Partial popup feedback is less durable than persistent-tab feedback

- `client/effect-palette.js:1356` correctly prevents auto-close on a partial single-effect result.
- In popup mode, `renderEffectPalette` can overwrite the live partial error status at `client/effect-palette.js:1370-1374`; the warning remains visible in the apply log.
- `tests/effect-palette-safety.test.js:210-260` exercises partial outcomes only with `?tab=1`, while `tests/ai-edit-panel.test.js:1390` pins the auto-close condition as source text. Add a popup behavioral regression that asserts zero close calls and the intended durable status/log behavior.

#### M4 — Advertised keyboard navigation remains incomplete

- Rows remain outside the focus order at `client/effect-palette.js:1097`, and `moveSelection` does not focus or scroll the selected row into view (`client/effect-palette.js:1240-1248`).
- The footer advertises Escape as Close (`client/effect-palette.html:99-104`), but Escape is a no-op in persistent tab mode through `client/effect-palette.js:433-436`.
- `tests/effect-palette-safety.test.js:262-283` covers native Tab/Enter on controls, not the advertised Up/Down visibility, Space, Ctrl+Enter, Enter-from-search, or tab-mode Escape behavior.

### LOW

#### L1 — Minor slop remains in the new boundary tests/helper

- `syntheticEffectCandidateMatches` accepts an unused `effectType` parameter (`host/index.jsx:9199`, caller at `host/index.jsx:9259`). It can be removed without changing behavior.
- Each overlapping/untimed regression combines two separate apply actions in one test (`tests/effect-host-catalog.test.js:435-543`). The cases are valuable, but splitting them would better preserve one When/Then per test.

#### L2 — Search normalization extends beyond demonstrated aliases

- `client/effect-palette.js:515-557` carries fourteen hard-coded English/Korean synonym groups, while only the localized Lumetri Color case is demonstrated behaviorally. Keep future mappings evidence-driven or move them to an owned localization-data boundary.

## Prior blocker verification

### Exact QE clip mapping — PASS

- `qeTrackItemMatchesTarget` now returns true only when both QE and selected-target timing are finite and start/end agree within the existing tolerance (`host/index.jsx:8149-8164`). It has no duration-only overlap or name-only fallback.
- The mutating video and audio paths share this matcher (`host/index.jsx:8237-8284`, `9097-9196`).
- Video and audio tests use selected `10-20s` clips against different `5-15s` QE clips, then remove QE timing entirely. All four applications fail and mutation counters remain zero (`tests/effect-host-catalog.test.js:435-543`).

### Synthetic index reorder and duplicate ambiguity — PASS

- Index-backed resolution validates apply-time name/category/identity and requires a unique identity-less candidate (`host/index.jsx:9199-9236`). A mismatched or ambiguous candidate returns null and the stable-reference path fails closed (`host/index.jsx:9239-9296`).
- Duplicate synthetic rows with the same media type/category/name are explicitly marked non-applyable with a limitation (`host/index.jsx:8532-8555`, invoked at `host/index.jsx:9001`).
- Behavioral tests cover duplicate identity-less rows plus video and audio list reorder, asserting no different effect reaches the selected clip (`tests/effect-host-catalog.test.js:104-121`, `336-433`).
- Existing tests continue to prove unchanged unique index rows and intrinsic matchName rows apply successfully.

## Verification receipts

- Ordered manifest fingerprint: **PASS**, exact match to `3b1fdad4a07a51176172fdf13ff67888893a5805d86cd0e164a554be39a81002`.
- Focused Effects/Paste/dev-preview suite: **34/34 passed**.
- `tests/ai-edit-panel.test.js`: **80/80 passed**.
- `tests/panel-regressions.test.js`: **235 total / 230 passed / 5 failed**. The five failures are the established unrelated subtitle/TTS baseline; no Effects or Paste regression failed.
- JavaScript syntax: **PASS** for all changed JS/test files in the manifest.
- `host/index.jsx` parse through `new Function(...)`: **PASS**.
- `git diff --check`: **PASS**; line-ending warnings only.
- Lint/typecheck/build: **N/A** — this buildless CEP JavaScript/ExtendScript workspace has no `package.json` or configured repository command.
- Static/security scan: **N/A** — no repository scanner is configured for this bounded change.

## Skill-perspective check

Ran: **yes**. The `omo:remove-ai-slops` and `omo:programming` criteria were consulted before judging test relevance and maintainability.

- New correctness tests: **do not violate** the slop perspective; they exercise observable host behavior and assert wrong-object mutation does not occur.
- New production repair: **does not violate** the parsing/validation perspective; candidate checks are required at the unstable QE boundary rather than speculative interior normalization.
- Existing scope: **still violates** both perspectives through implementation-mirroring source tests, the production regex marker, oversized mixed-responsibility modules, and incomplete behavioral keyboard/popup coverage (M1-M4).

## Residual risks

- Installed-effect enumeration and application still rely on unsupported/private QE DOM behavior and must remain disclosed.
- The `0.08s` QE timing tolerance is inherited compatibility behavior; it should eventually be derived from sequence frame duration rather than a fixed constant.
- An identity-less effect replaced by another identity-less effect with the exact same unique name/category remains indistinguishable at the QE boundary. Duplicate concurrent rows are disabled, and known reorder/mismatch cases fail closed.
- Real Premiere evidence covers one localized video effect, not audio effects, catalog reordering, or multi-clip partial outcomes.
