# Subtitle edit persistence fix — 2026-09-09

Confirmed trigger: changing the delivery-stage “자막 사이 빈 공간 채우기” checkbox called handleSubtitleSplitSettingChange, which called reflowCurrentSubtitleResult and rebuilt captions from raw transcription. Browser reproduction: split 2 captions into 3; toggle gap fill; original code reverted to 2, and caption actions contained original text.

Fix: use a timing-only gap-fill transform on all existing variants; retain edited text, boundaries, words and styles; persist changed SRT/history. Retain pre-fill end times through cloning, splitting, merging, and duration editing so disabling gap fill preserves edits.

Verification:
- fix-tests.log: 59/59 targeted tests passed; syntax checks passed for both changed client files.
- tests.log: 416/426 subtitle/panel tests passed. The 10 remaining failures also occur in the HEAD baseline (baseline-tests.log); baseline additionally fails the 2 original new regressions. Later 2 edge regressions pass in fix-tests.log.
- Browser Chromium: real split control, delivery checkbox, tool-tab roundtrip, review render, and caption apply button. Captured applyActions payload has 3 edited captions. Disabling gap fill restores end=2 rather than extended end=2.1.
- browser-repro.py and browser.log record the scenario; edited-after-tab.png captures its review surface. CEP host calls and license state are test fixtures; live Premiere timeline creation was not executed.
- Installed client/index.js patched by exact matching function replacements; client/subtitle-ng-model.js updated after baseline comparison. Unrelated installed changes preserved. Existing installed source backups are retained alongside the guarded application script. Premiere restart required to reload JavaScript.

No installer candidate or public release was built. No user project or subtitle history file was modified by QA.
