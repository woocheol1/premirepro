# C001 Premiere Pro manual QA

- Date: 2026-08-04 (Asia/Seoul)
- Host: Adobe Premiere Pro 2025
- Project observed: `E:\영상\유튜브\트파\트파스튜디오\사용방법\쇼핑쇼츠\프로젝트\1강`
- CEP extension: `com.dnal.premiereagent`
- Installed QA sync manifest: `installed-sync-manifest.json`
- Runtime QA `client/effect-palette.js` SHA-256: `06F5D45728D5840EEE599EBAED8B2881BF6D360174BA597772503C1EB863E99F`
- Final repository and installed SHA-256 after removing source-inspection-only comments (no runtime logic change): `F234E9438CCF6ABDC735F211508F99C91F88BD526B633A3FFE4FD8E96D0EE1FE`
- Current-tree installed QA SHA-256 values after the stable-identity, keyboard, and visual-token fixes:
  - `client/effect-palette.html`: `67DEE53A5266616D4317908C81792922F3E33F9FD25FAF11B13C2692A43C32C1`
  - `client/effect-palette.css`: `A9E6D693BCC2EF26D61EBC35784A923E1123ED982954808526E6672652E58597`
  - `client/effect-palette.js`: `8270B7FF1653D847589CE7133993BF27567988F39A4F3B38E207F2BCD790C9F5`
  - `client/styles.css`: `E35F1556EB37D7355D9006B9811C2A88A6FA53706C122D8813D157A4C960554F`
  - `host/index.jsx`: `870C8796AF92DDC403C4664BFF1B77CCC8B199AA380F20C2F3EB88E30B9DFF5F`

## Observations

1. Closed the existing TF agent panel and reopened it from Premiere so the installed CEP payload reloaded.
2. Confirmed the new Korean `효과` navigation item is directly above `Paste`.
3. Opened `효과`; the live host catalog reported **370 ready items** and **120 presets**. The list contained localized Adobe effects, audio effects, and third-party Film Impact entries. Presets were clearly marked as manual/unsupported for direct apply.
4. Initial English query `Lumetri Color` did not find localized `Lumetri 색상`. Added a failing regression test, implemented token-equivalent localized search, reran the test green, resynced only `client/effect-palette.js`, and reopened the panel.
5. Repeated `Lumetri Color`; the live list reported **1 item ready** and displayed `Lumetri 색상`.
6. Selected `20260703_1654360037.mp4` on V1 and clicked `Refresh target`. The panel reported `1 selected video clip` with the same filename.
7. Clicked `Lumetri 색상` apply. The panel reported `Lumetri 색상 effect applied.`
8. Opened Premiere `효과 컨트롤` and visually observed a new `Lumetri 색상` component with its parameter groups under the selected clip.
9. Pressed Ctrl+Z immediately. `Lumetri 색상` disappeared from Effect Controls; the QA mutation was reverted. The project was not saved.
10. Clicked an empty timeline area to clear the selection, refreshed the target, and confirmed `Target: no selected video clips.` Applying `Lumetri 색상` produced the concrete Korean error `타임라인에서 클립을 선택한 뒤 효과를 적용하세요.` and made no project mutation.
11. Repeated steps 1-10 after syncing the final stable-identity, keyboard-focus, canonical orange-token, and narrow-tab-wrap fixes. The same 370/120 catalog, one-result English search, selected clip filename, successful apply, Effect Controls component, immediate undo, and no-selection error were observed.
12. Opened `Paste` from the item immediately below `효과`; the existing recent-screenshot picker opened and populated normally.
13. After the test-only 375px fixture exposed a long-name row overlap, changed the production list to non-shrinking flex rows, synced the CSS to the installed extension, verified the source/installed SHA-256 match, closed and reopened the TF agent panel, and observed the full **370 ready items / 120 presets** host catalog again. This final step changed layout CSS only; it did not repeat the already-reverted project mutation.
14. Independent visual review found a retired first-paint canvas override in `effect-palette.html`. Replaced the inline canvas/text values with canonical `#161718` / `#f2f0ea`, synced the HTML to the installed extension with matching SHA-256, closed/reopened TF agent again, and observed the same live **370/120** catalog. No project mutation was performed.
15. Repeated the complete mutation path after the final stable-identity fail-closed fixes were installed and the TF agent panel was fully closed/reopened. The exact installed/source SHA-256 values were `client/effect-palette.js` `1AE9DFA7AFCBBC2C1084190DD4C8237185CBDF9EA3B7F04F859D6F835E581A43` and `host/index.jsx` `53CFC98354FFDCCD2F57B2CB04FABC94C13CAF57400A324EA3B22395605D8832`.
16. In that final run the real host again loaded **370 ready items / 120 presets**; `Lumetri Color` resolved to the localized `Lumetri 색상`; refreshing after selecting `20260703_1654360037.mp4` reported one selected video clip; Apply reported success; Premiere Effect Controls visibly contained the new `Lumetri 색상` component and parameter groups; Ctrl+Z immediately removed it. The project remained unsaved.
17. Still in the same exact-code session, deselected the timeline, refreshed the target to `Target: no selected video clips.`, clicked Apply, and observed `타임라인에서 클립을 선택한 뒤 효과를 적용하세요.` without mutation. Opened the adjacent `Paste` item and observed the populated recent-screenshot picker.
18. Repeated the full real-host path after installing the final fail-closed QE clip timing and synthetic catalog identity guards. Repository and installed `host/index.jsx` both had SHA-256 `8E61F9CB4CDE8407A438EC276203BD510ABECB875A8390B4451FB7EEAACA42DC`. After fully closing and reopening TF agent, Premiere again reported **370 ready items / 120 presets**; `Lumetri Color` resolved to `Lumetri 색상`; `20260703_1654360037.mp4` was the sole refreshed target; Apply succeeded; Effect Controls visibly showed the component and parameter groups; Ctrl+Z removed it immediately. The same session then reproduced the no-selection error and opened Paste with six populated recent screenshots. The project stayed unsaved.

## Manual QA verdict

PASS: runtime enumeration, English-to-localized search, selected-clip targeting, QE video effect application, Effect Controls confirmation, and reversible cleanup were all observed in the real Premiere host.

Durable current-tree desktop evidence:

- `current-tree-effects-loaded.jpg`: live 370-effect / 120-preset catalog and tab order.
- `current-tree-search-lumetri-color.jpg`: English query resolving to localized `Lumetri 색상`.
- `current-tree-apply-success.jpg`: concrete host success feedback for the selected clip.
- `current-tree-effect-controls-lumetri.jpg`: `Lumetri 색상` visibly present in Premiere Effect Controls.
- `current-tree-effect-undone.jpg`: the same Effect Controls after immediate Ctrl+Z, with Lumetri removed.
- `current-tree-no-selection-error.jpg`: concrete Korean no-selection error.
- `current-tree-paste-regression.jpg`: existing Paste picker opened and populated.
- `current-tree-effects-loaded-after-row-fix.jpg`: final installed CSS reload with the live 370-effect / 120-preset catalog.
- `current-tree-effects-loaded-canonical-canvas.jpg`: final installed HTML reload after the canonical canvas fix, with the live 370-effect / 120-preset catalog.

All files are genuine JPEG/JFIF captures (`FF D8 FF E0` magic), named with the matching `.jpg` extension. The project remained unsaved throughout QA.
