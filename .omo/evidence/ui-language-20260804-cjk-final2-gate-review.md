# UI Language Final CJK Gate Review

- recommendation: **REJECT**
- visualVerdict: **REVISE**
- reviewMode: read-only final independent CJK visual gate
- reviewedAt: 2026-08-04 (Asia/Seoul)
- fallbackReportPathReason: `omo ulw-loop status --json` is unavailable in this workspace, so the required fallback evidence path is used.

## Original Intent

Ship a genuinely localized Korean, English, and Japanese UI across every requested tab and responsive width, including action/error states, settings, navigation, fallback behavior, and long-copy controls. The rendered panels—not only the tab names—must change language and remain legible without overlap, truncation, overflow, broken CJK glyphs, or bad wrapping.

## Desired Outcome

All ten tabs render usable, language-correct interiors in `ko`, `en`, and `ja` at 1280, 768, and 375 px; requested action states are localized; 375 px navigation labels remain identifiable; utility cards, Frame AI status, project-media content, library controls, selected TTS voices, and English long labels remain readable. The machine-readable evidence must corroborate, rather than mask, these outcomes.

## Inferred Success Criteria

- **ULC-1 — Complete interior localization:** tab interiors and action/error states use the selected locale rather than leaving user-facing English in Korean/Japanese.
- **ULC-2 — CJK rendering and wrapping:** Korean/Japanese glyphs render intact and localized prose does not split into visibly broken fragments or orphan punctuation/characters.
- **ULC-3 — Responsive legibility:** requested navigation labels, controls, selected values, status cards, and long labels are not materially clipped/truncated/overlapped at 1280, 768, or 375 px.
- **ULC-4 — Requested evidence coverage:** the latest matrix contains all ten tabs in three locales at the requested widths and action states, with settings/navigation/fallback evidence and machine-readable checks.

## User Outcome Review

The language switch broadly changes real tab interiors: project-media copy and filters, utility cards/options, library controls, photos/media controls, settings, TTS cards, and empty/status states differ across Korean, English, and Japanese. All current images are valid 375/768/1280 × 820 PNGs; glyphs render without tofu/replacement boxes; the pages do not exhibit document-level horizontal overflow. The requested evidence matrix is complete.

The artifact is not ready for approval because visible, user-facing failures remain in the exact latest captures: runtime errors leak English into Korean/Japanese, Japanese prose is split at poor CJK boundaries, the Korean 375 px project-media navigation label loses half its name, and multiple requested library/TTS/project-media controls are ellipsized despite being primary values or labels.

## Blockers

### ULC-1 — English and mixed-language runtime copy remains in CJK locales

- violatedCriterion: **ULC-1**
- observation: Korean Frame AI action status is mixed Korean/English: `CEP Node integration is required for current frame AI image files.` remains untranslated.
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/ko/frame-ai-action-1280.png`; corroborated by `.omo/evidence/ui-language-20260804/tabs/actions.json` (`ko`, `frame-ai-action-1280`, `frameAiStatus`).

- violatedCriterion: **ULC-1**
- observation: Korean auto-edit action status leaves `frame rate must be finite.` in English.
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/ko/auto-edit-action-1280.png`; corroborated by `.omo/evidence/ui-language-20260804/tabs/actions.json` (`ko`, `auto-edit-action-1280`, `autoEditStatus`).

- violatedCriterion: **ULC-1**
- observation: TTS action errors are fully English (`CEP Node integration is unavailable.`) in both Korean and Japanese.
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/ko/tts-action-1280.png`; `.omo/evidence/ui-language-20260804/tabs/ja/tts-action-1280.png`; corroborated by `tabs/actions.json` (`ttsStatus`).

- violatedCriterion: **ULC-1**
- observation: Korean Frame AI's initial instructional status includes the complete English sentence `Source clips are not overwrite targets.`
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/ko/frame-ai-1280.png`; production source `client/i18n.js` (`frame.status.initial`).

### ULC-2 — Japanese copy has visibly broken 375 px line breaks

- violatedCriterion: **ULC-2**
- observation: Frame AI error copy breaks `フレーム` as `フレー` / `ム` and leaves final `す。` as an orphaned line.
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/ja/frame-ai-375.png`.

- violatedCriterion: **ULC-2**
- observation: Project-media copy splits `メディア` as `メディ` / `ア` and breaks the empty-state ending as `ありませ` / `ん。`.
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/ja/project-media-375.png`.

- violatedCriterion: **ULC-2**
- observation: Settings long copy splits `保存し` between the isolated `保` and `存し`.
- evidencePointer: `.omo/evidence/ui-language-20260804/ja/settings-375.png`.

### ULC-3 — Requested navigation/control values are materially truncated

- violatedCriterion: **ULC-3**
- observation: Korean 375 px navigation shows only `프로젝트`, dropping `미디어`; the DOM evidence retains the full `프로젝트 미디어`, proving visual clipping rather than missing translation.
- evidencePointer: `.omo/evidence/ui-language-20260804/ko/navigation-375.png`; representative tab capture `.omo/evidence/ui-language-20260804/tabs/ko/project-media-375.png`; corroborated by `tabs/actions.json`.

- violatedCriterion: **ULC-3**
- observation: The selected TTS voice is clipped at the 768 px breakpoint in all locales (`서...`, `Se...`, `ソ...`), and the English ElevenLabs subtitle is also cut to `Saved and shared voice cata...`.
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/ko/tts-768.png`; `.omo/evidence/ui-language-20260804/tabs/en/tts-768.png`; `.omo/evidence/ui-language-20260804/tabs/ja/tts-768.png`.

- violatedCriterion: **ULC-3**
- observation: English project-media controls at 768 px lose their values (`All stat...`, `0 / 0 sho...`).
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/en/project-media-768.png`.

- violatedCriterion: **ULC-3**
- observation: The English library source tab is clipped as `Source folde...` even at 1280 px.
- evidencePointer: `.omo/evidence/ui-language-20260804/tabs/en/library-1280.png`; `.omo/evidence/ui-language-20260804/tabs/en/library-action-1280.png`.

## Checks That Passed

- **ULC-4:** 120 tab PNGs exist: 3 locales × 10 tabs × 4 surfaces (`1280`, `768`, `375`, `action-1280`).
- The additional latest navigation/settings/fallback and regression captures are present and visually inspected.
- Every current PNG inspected has a valid PNG signature and expected width (375, 768, or 1280) with height 820.
- `tabs/actions.json` reports `documentWidth == viewportWidth` for all matrix surfaces.
- `.omo/evidence/ui-language-20260804/untranslated.json` parses as an empty list, so no detected Hangul leaked into English/Japanese.
- No tofu, replacement glyph boxes, large overlap, or document-level horizontal overflow was observed.
- Utility status cards are readable and correctly localized at 1280; their 375 px stack remains structurally usable.
- Fallback evidence applies Korean as intended.

## Direct remove-ai-slops / Programming Pass

The screenshot artifacts are genuine rendered surfaces rather than screenshot-shaped production code. However, `tests/tab_localization_ui_harness.py` creates false confidence by defining untranslated failures only as Hangul found when `locale != "ko"`. It therefore cannot detect the English strings visibly leaking into Korean/Japanese. Its overflow assertion is also page-level (`documentWidth <= viewportWidth`) and cannot detect the element-level ellipsis/clipping proven above. Fixed `wait_for_timeout` delays add determinism risk. These are test-overfit/maintenance findings because the green log does not cover the requested user outcome.

The production-source pass found raw English runtime errors in `client/index.js` (including `CEP Node integration is unavailable.`), and deliberately mixed English in Korean legacy translations in `client/i18n.js`. The visible screenshots, not merely source inspection, prove that these strings reach users.

No excessive deletion-only tests, tests merely asserting requested removal, screenshot-pasted production UI, or unnecessary extraction/parsing/normalization was identified as an additional criterion blocker.

## Checked Artifact Paths

- `.omo/evidence/ui-language-20260804/tabs/{ko,en,ja}/{frame-ai,auto-edit,noise,subtitles,metronome,project-media,tts,utilities,library,photos-media}-{1280,768,375,action-1280}.png` (all 120 files, visual inspection)
- `.omo/evidence/ui-language-20260804/{ko,en,ja}/{navigation,settings}-{1280,768,375}.png`
- `.omo/evidence/ui-language-20260804/fallback-ko-768.png`
- `.omo/evidence/ui-language-20260804/regression/api-key-ja-768.png`
- `.omo/evidence/ui-language-20260804/regression/media-save-en-768.png`
- `.omo/evidence/ui-language-20260804/regression/tts-error-ja-768.png`
- `.omo/evidence/ui-language-20260804/tabs/actions.json`
- `.omo/evidence/ui-language-20260804/untranslated.json`
- `.omo/evidence/ui-language-20260804/green-final.log`
- `tests/tab_localization_ui_harness.py`
- `client/i18n.js`
- `client/index.js`
- `client/styles.css`

## Exact Evidence Gaps

- No current goal-specific code-review report, manual-QA matrix document, or notepad artifact was found. This is a NOTE rather than a separate blocker because the complete screenshot matrix supports direct review and directly proves the failures above.
- The JSON harness has no element bounding-box, `scrollWidth/clientWidth`, or visual-clipping assertions, so it cannot corroborate the visible truncation findings.
- `untranslated.json` only covers Hangul leakage into non-Korean locales; it does not cover English leakage into Korean/Japanese or Japanese leakage into other locales.

## Residual Host Risks

These headless captures cannot prove Adobe CEP/Premiere-host font metrics, OS-specific CJK fallback, real backend/host error-string localization, real voice/project/media names longer than fixtures, or intermediate panel widths outside 375/768/1280. Those are residual risks, not the basis of rejection; the blockers above reproduce in the supplied artifacts without host assumptions.

## Required Recheck

Localize or map all CJK action errors, remove the Korean static English sentence, repair Japanese narrow-width wrapping, and prevent material ellipsis in the named navigation/TTS/project-media/library controls. Then regenerate the full matrix and extend the harness to detect English leakage in CJK locales and element-level clipping before requesting another gate.
