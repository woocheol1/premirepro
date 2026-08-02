# Project Media visual-assets final integrity gate (R2)

- recommendation: **REJECT**
- reviewedAt: 2026-08-01 (Asia/Seoul)
- reviewMode: independent read-only reproduction of current source identity, direct inspection of all 17 PNGs and all JSON receipts, and direct `omo:remove-ai-slops` / `omo:programming` review

## Original intent

Ship a trustworthy Project Media panel and a fresh evidence packet that proves support for the 15 requested still/design formats, the Library-aligned 35 video extensions, a dynamic 50-extension filter UI, a three-whole-row capped vertical scroller without partial chips, combined search/multiselect/reset/refresh behavior, loading/empty/error states, and exact Project panel selection success/failure.

The explicit integrity condition for this R2 gate is that all ten current source/test files exactly match `.omo/evidence/project-media-visual-assets-20260801/frozen-source-hashes.md`.

## Desired outcome

A reviewer can reproduce all ten frozen SHA-256 values and therefore trust that the supplied 17 screenshots and JSON/action receipts describe the exact current production and test sources.

## User outcome review

The functional evidence is visually and structurally convincing for the frozen packet: all 17 PNGs were opened at original resolution; every JSON file parsed; the screenshots and receipts cover the 15 still/design formats (`PSD/JPG/JPEG/PNG/AI/EPS/SVG/GIF/WebP/TIF/TIFF/BMP/EXR/DPX/APNG`), the exact 35 Library video extensions, 50 dynamic chips, desktop three-whole-row capping, narrow vertical scrolling with `partialChipCount: 0`, search and multi-extension filtering, local reset, host-backed refresh, loading, no-project, no-media, host error, successful Project panel selection, selection failure, CJK/narrow layouts, keyboard focus, and adjacent Multicam/Project Media/TTS activation.

That evidence cannot be approved for the current tree. The first SHA-256 reproduction matched 8 of 10 stamped files. A final recheck after artifact inspection matched only 6 of 10 because `client/index.html`, `client/index.js`, and `tests/panel-regressions.test.js` continued changing during this read-only review; `client/styles.css` remained mismatched. The current markup, controller, rendered CSS, and panel regression contract are therefore outside the evidence identity.

## Blockers

1. `violatedCriterion`: **SC-HASH — all 10 current hashes must exactly match `frozen-source-hashes.md`**
   - `observation`: `client/index.html` expected `f50e7f0588f8c29867ab2b442a579c8ff9491e10bf04fcee1c7b26729da77d33`; final observed SHA-256 is `daf7368c19d667f8d82a65fd06b133c4af563abf497931786877b74048bdf36b`.
   - `evidencePointer`: `.omo/evidence/project-media-visual-assets-20260801/frozen-source-hashes.md` and live `Get-FileHash -Algorithm SHA256 client/index.html`.

2. `violatedCriterion`: **SC-HASH — all 10 current hashes must exactly match `frozen-source-hashes.md`**
   - `observation`: `client/index.js` expected `335294d680a41226f28e97be6c2d263b34795fb6b2f8b046b827d0ca44f6e80a`; final observed SHA-256 is `02ff11227b00667cef084668b238754a6acbd100234fb989f7c51a57a11b1546`.
   - `evidencePointer`: `.omo/evidence/project-media-visual-assets-20260801/frozen-source-hashes.md` and live `Get-FileHash -Algorithm SHA256 client/index.js`.

3. `violatedCriterion`: **SC-HASH — all 10 current hashes must exactly match `frozen-source-hashes.md`**
   - `observation`: `client/styles.css` expected `f49b73302674f64df1c06e74c09b7db86ffb4c929d7b9f23b03a6adfb1695b93`; live SHA-256 is `cac6178ccd24a49c6c3aa5e0de90ee04ccfb07fab7209540e3fa5e0394a2041e`.
   - `evidencePointer`: `.omo/evidence/project-media-visual-assets-20260801/frozen-source-hashes.md` and live `Get-FileHash -Algorithm SHA256 client/styles.css`.

4. `violatedCriterion`: **SC-HASH — all 10 current hashes must exactly match `frozen-source-hashes.md`**
   - `observation`: `tests/panel-regressions.test.js` expected `98a90dc9ac2a97fded42ba8bc4f9fdbb1980245024a2103bc205d0eb696ae481`; final observed SHA-256 is `492739f71ec744e0102e80d7c9e9773289f6d8502bbc78f6c152b264a11f5c2f`. An earlier same-review observation was `3989534e...`, confirming concurrent drift.
   - `evidencePointer`: `.omo/evidence/project-media-visual-assets-20260801/frozen-source-hashes.md` and live `Get-FileHash -Algorithm SHA256 tests/panel-regressions.test.js`.

## Reproduced hash matrix

| Path | Result |
| --- | --- |
| `DESIGN.md` | MATCH |
| `client/index.html` | **MISMATCH on final recheck** |
| `client/index.js` | **MISMATCH on final recheck** |
| `client/styles.css` | **MISMATCH** |
| `host/index.jsx` | MATCH (`581e318bc61ffe3d6159fa162394b2fbf10882bd02eb510898c41d6c01ba0359`) |
| `tests/project-media-host.test.js` | MATCH |
| `tests/panel-regressions.test.js` | **MISMATCH** |
| `tests/project_media_browser_fixture.py` | MATCH |
| `tests/project_media_browser_report.py` | MATCH |
| `tests/project_media_explorer_ui_harness.py` | MATCH (`d6865463a2e8d2898338439fb9807143a83032c95e9b107715dc45953caf0784`) |

## Checked artifact paths

- Brief/goal/notepad: `.omo/ulw-loop/brief.md`; `.omo/ulw-loop/goals.json`; `C:/Users/PC/AppData/Local/Temp/ulw-20260731-205843.gIU3Cd.md`
- Packet metadata: `.omo/evidence/project-media-visual-assets-20260801/frozen-source-hashes.md`; `.omo/evidence/project-media-visual-assets-20260801/evidence-manifest.md`
- Happy PNGs: `happy/extensions-open-1280.png`; `happy/project-media-1280.png`; `happy/project-panel-selection-1280.png`
- Edge PNGs: `edge/loading.png`; `edge/empty.png`; `edge/no-media.png`; `edge/error.png`; `edge/selection-error.png`; `edge/cjk-375.png`; `edge/cjk-row-visible-375.png`; `edge/project-media-row-focus-375.png`; `edge/extension-chip-focus-375.png`; `edge/extensions-open-375.png`; `edge/layout-800.png`; `edge/layout-768.png`; `edge/layout-761.png`
- Regression PNG: `regression/adjacent-tabs.png`
- All JSON receipts under `.omo/evidence/project-media-visual-assets-20260801/{happy,edge,regression}`: actions, host state, page errors, layout metrics, overflow, and intermediate layouts
- Current source/diff: all ten frozen paths; direct diff/stat for the two mismatches
- Reports: `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/G001-premiere-pro-cep-extension-feature-d-code-review.md`; `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/G001-premiere-pro-cep-extension-feature-d-manual-qa.md`; `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/final-qa-full-node-suite.log`

## Exact evidence gaps

- The current-tree-to-packet identity is absent for the four blocker files above, and the tree was still moving during review.
- The fresh visual-assets folder states `550 total / 549 pass / 0 fail / 1 skip`, but contains no raw full-suite log. The attempt's available full-suite log and manual-QA report are older and show `530 total / 529 pass / 0 fail / 1 skip`; therefore the 550-test claim is not independently reproducible from the supplied packet.
- The code-review report explicitly includes both required skill perspectives, but it reviews an older identity and the 530-test state. It cannot close the current R2 identity gap.
- `page-errors.json` records one non-Project-Media 404 resource error in each scenario. The action logs correctly report no Project Media-related error; this is a note, not a blocker for the stated criteria.

## Direct remove-ai-slops / programming pass

- The 50-extension fixture is purposeful adversarial coverage, not excessive duplication: the harness compares the rendered set to an independently declared Library visual-extension set and checks representative image/video rows.
- The exact chip-scroller geometry, selection success/failure, refresh host-call count, and rendered state assertions target observable behavior rather than merely checking that requested code was added.
- One generic keyboard loop remains tautological because it accepts any truthy active element, and the large static panel contract remains implementation-mirroring. The existing code-review report identifies the same issues. They are notes here because explicit chip/row focus and real browser artifacts cover the named outcomes, and neither issue is the criterion failure causing rejection.
- No deletion-only/requested-removal-only test or unnecessary Project Media parsing/normalization/extraction was found in the scoped production/harness slice.
- Current CSS and panel-test diffs also contain concurrent changes for other product areas. They may be legitimate, but their presence is precisely why the frozen packet no longer proves the current tree.

## Required revision

Stabilize the current tree, rerun the browser/test evidence on that exact tree, regenerate `frozen-source-hashes.md` for all ten paths, include the raw 550-test log, and then re-run this integrity gate. Do not merely edit the hash file without regenerating the evidence.
