# Premiere personal preset command palette manual QA

- Date: 2026-08-28 (Asia/Seoul)
- Host: Adobe Premiere (Beta) 27.0
- Project: `preset-feasibility_1.prproj`
- Display: 2526 x 1365

## Scenario

1. Started Premiere fresh and waited for the QA project/workspace to finish restoring.
2. Pressed `Ctrl+Space` once with the pointer near the lower part of the display.
3. Observed the `개인 효과 프리셋` palette immediately, focused and fully inside the display at approximately `(1027, 400)`, size `522 x 672`.
4. Observed `Profile-PC` catalog load with `4,409` actual personal presets.
5. Entered the exact query `0001_스무스_오른쪽`.
6. Observed `1개 일치`, type `VIDEO`, path `01.메인 / 내가 만든 효과 / 이동변환`.
7. Pressed `Enter` with the timeline clip selected.

## Observed result

- Premiere project title changed to `Adobe Premiere (Beta) - C:\w\pf\.omo\evidence\preset-feasibility-20260828\preset-feasibility_1 *`, confirming a document mutation.
- Effect Controls showed the added `변형` component and its animation/keyframe controls on the selected clip.
- The command-palette native window closed completely after apply; no empty CEP frame remained.
- The same close path was verified by the runtime window list: only the main Premiere window remained.

## Verdict

PASS: `Ctrl+Space -> search actual personal preset -> Enter -> apply to selected clip -> close palette` is operational in the installed Premiere Beta extension.

## Final installed-build IME/accessibility rerun

- Reinstalled the final CEP payload and restarted Premiere Beta so the palette CEF command line was loaded fresh.
- Opened the palette with one `Ctrl+Space`; its accessibility tree exposed `콤보 상자 효과 이름 또는 폴더 검색`, the listbox, and `4,409개 일치`.
- Entered `스무스_오른쪽` through real Windows two-set Korean IME keystrokes (`tmantm_dhfms+whr`), not Unicode value injection.
- Observed `1개 일치` and option `0001_스무스_오른쪽`, path `01.메인 / 내가 만든 효과 / 이동변환`, type `VIDEO`.
- Selected `image.png`, pressed `Enter`, and observed the project title change to `preset-feasibility_1 *` / `편집됨` with `변형` animation controls visible.
- Verified the exact native palette window handle no longer existed after apply (`Exists=False`, `Visible=False`).

PASS: final installed build supports real Korean IME composition, accessible combobox/listbox semantics, actual preset application, and complete native-window teardown.


## 2026-08-29 integrated effect + preset palette update

### Verified evidence

- Feature-specific Node regressions: 34/34 passed across unified search/store/runtime, ES3 preset application, selection resolution, and built-in video/audio effect host application.
- Integrated panel regression command: 121/122 passed. The one remaining failure is the pre-existing Auto Edit contract `readTimelineInventory is missing` in the separately modified `host/index.jsx`; it is unrelated to this palette.
- Syntax parse: 10/10 changed palette runtime and ExtendScript host files parsed successfully.
- Installed source parity: 20/20 palette/manifest files matched workspace SHA-256 values.
- Chromium visual surface: `unified-effect-palette.png` rendered at 520 x 640 using the production CSS, palette model, and palette view. Query `효과` displayed only five matching built-in VIDEO/AUDIO effects and exposed 검색, 즐겨찾기, 제외 tabs plus row actions.

### Live CEP gate

PENDING, not a pass. The running Premiere project title contains `*` (unsaved changes), so Premiere was not restarted. The stale effectPalette CEP process was closed after source synchronization, but Premiere retained the previous extension-open state and did not recreate the modeless process from a second hotkey request. A safe Premiere save/restart is required before the final live checks:

1. Press Ctrl+Space and confirm the new three-tab UI appears.
2. Search a personal preset and apply it to exactly one selected video clip; confirm no `readback.map` error and verify the component/keyframes.
3. Search a built-in video effect and apply it to one selected video clip.
4. Search a built-in audio effect and apply it to one selected audio clip.
5. Exercise favorite, exclude, restore, Escape, and Korean IME behavior.

The earlier PASS section above covers the previous personal-preset-only palette and must not be treated as coverage for the integrated built-in-effect UI.
