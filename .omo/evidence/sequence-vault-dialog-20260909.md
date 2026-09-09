# Sequence vault location, finalization and dialog changes

## Result
- Vault root is derived from the saved Premiere project directory. Old AppData settings are ignored.
- Browse opens that directory with Explorer. Unsaved projects clear the root and disable saving.
- Export paths stay stable. A verified manifest is published only after inspection, without renaming the package directory.
- Library/video folder selection and image/video/backup file selection use Adobe CEP showOpenDialogEx. The panel requests focus before opening.
- Existing SRT save fallback has a topmost owner and disposes it when closed.

## Evidence
- Before fix: sequence-vault-save.test.js had 5 failures and 1 pass, including EPERM at step 6 for both project and media mode.
- After fix: `node --test tests/file-dialogs.test.js tests/sequence-vault-*.test.js`: 20 passed.
- `tests/sequence-vault-dialog-ui.qa.js`: Chromium UI passed project root, Browse, media save with directory rename denied, and six cancel routes. Uses the existing fixture plus current Node zlib fixture support.
- UI result: `passed=true`, `save=‘캠페인 파이널 시퀀스’ 시퀀스를 기본 보관함에 저장했습니다.`, `automaticRoot=C:\QA`, `browse=explorer.exe`, `cancelledPickerCount=6`.
- Full JavaScript suite: 1455 tests, 1442 passed, 12 failed, 1 skipped. Failures cover existing auto-edit inventory regex, cutout settings, installer consolidation, paste modal, subtitle language/ticks/suggestion/delivery markup, library tracks, project inventory, silence markup and nav order. Eleven also reproduced against HEAD sources in memory; the inventory regex failure is sensitive to working-tree CRLF, and its function is unchanged by this patch.
- `node --check client/index.js` and `git diff --check` passed.

## Limits and review decision
- No Adobe Premiere Pro process was present at final QA. Native dialog appearance/z-order and real Premiere export must still be checked in the installed panel.
- CEP focus is a request, not proof of Windows foreground ownership. Explorer activation was not tested against Premiere.
- The installed extension is a separate directory, not a junction to this checkout. This task changed source only; it did not rebuild an installer or update that installation.
- Automatic review rejected a broader PowerShell/COM dialog implementation and global file-input interception. None of those files were created. The accepted alternative uses Adobe CEP APIs at explicit callers and a small owner fix in the existing SRT fallback.
- Existing user changes in tests/panel-regressions.test.js (updateMediaCardSize event assertion) and slider evidence were preserved.

API reference: https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_7.x/Samples/CEP_HTML_Test_Extension-7.0/html/NativeFunction.html
