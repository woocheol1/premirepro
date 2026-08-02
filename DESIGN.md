# TF Agent CEP Panel Design System

## 1. Product Surface
TF Agent is a dense Premiere Pro CEP panel for timeline operations. The UI prioritizes repeatable editing workflows, compact controls, and clear operational state over marketing-style presentation.

## 2. Color Tokens
- Background: `--bg` `#161718`
- Surface: `--surface` `#1d2021`, `--surface-2` `#242829`, `--surface-3` `#2b3031`
- Lines: `--line` `#343b3d`, `--line-strong` `#465053`; modal scrim uses `--overlay-scrim` `rgba(0, 0, 0, 0.68)` and `--z-modal` `10000`.
- Text: `--text` `#f2f0ea`, `--muted` `#a8aaa4`, `--muted-2` `#747a78`
- Accents: `--accent` `#ffb03a`, `--accent-strong` `#f08d18`, `--cyan` `#56c7d8`, `--green` `#70c48f`, `--danger` `#f06a62`
- Library file colors: `--file-pr` `#4742aa`, `--file-ae` `#722461`, `--file-mogrt` `#7f1699`, `--file-fx` `#3f3a9c`, `--file-video` `#075fa8`, `--file-audio` `#08704e`, `--file-image` `#8b5908`, `--file-psd` `#0757a0`, `--file-vector` `#a54418`, `--file-subtitle` `#087681`, `--file-text` `#34485b`, `--file-c4d` `#6a477e`, `--file-pdf` `#9a3d3d`, `--file-font` `#2b7672`

## 3. Typography
- Font stack: `"Bahnschrift", "Segoe UI", sans-serif`
- Panel headings: 13-16px, 800-900 weight.
- Dense labels and captions: 10.5-12px, 700-900 weight.
- Preserve compact line heights between 1.2 and 1.55 for scan-heavy tool surfaces.

## 4. Spacing And Shape
- Base rhythm: 4px increments.
- Dense control gaps: 6-10px.
- Panel padding: 10-14px.
- Radius: 7-8px for controls and framed panels.
- Use borders and restrained tonal fills for separation; shadows only for overlays or boot/error shells.

## 5. Components
- Tool blocks use `.silence-block` with dark surfaces and a thin border.
- Left tool tabs share one `.tool-nav-tooltip` overlay. The visible tab name is the first line and its short functional description wraps on the next line, shown on pointer hover and keyboard focus without being clipped by the scrollable sidebar. Selecting a tab dismisses the overlay immediately so click focus cannot leave stale copy behind.
- Primary commands use `.primary-action`: a dark surface with light text and an orange border/tint, never a solid orange fill with dark text. Secondary commands stay neutral unless state requires accent or danger.
- Step controls use `.silence-step`; non-tab workflow actions may share the shell but must not declare `data-silence-step`.
- Lists use `.silence-list` and `.silence-row` with active/disabled state classes rather than one-off styling.
- Utility folder organization uses `.utility-folder-tab-strip` for the persistent `정리 기준` and `미리보기 결과` views. The fixed extension basis and only its meaningful exceptions stay inline; the three-step explanation belongs in `.utility-guide-overlay` so the dense panel preserves working space.
- Silence-removal scope choices use `.silence-work-mode-switch`: two explicit pressed-state cards for sequence and selected-linked-clip modes. Its left copy mirrors the active choice with mode-specific scope and processing guidance.
- Expanded silence settings use `.silence-threshold-strip`: the threshold label, live dB value, range, and direct input stay on one compact row; the scope, duration, padding, and ripple controls form one parameter row until the 620px breakpoint. `무음 기준` starts collapsed again whenever a sequence or linked clip is newly selected and opens only through the explicit settings control.
- Long silence-removal flows finish with `.silence-command-dock`: scan and apply occupy the first row as two equal commands, while one compact status/progress surface spans the second row. During scanning, cancel replaces scan in the same first-row slot so the dock never gains a third command column.
- Silence review keeps `감지된 무음 구간` collapsed whenever a sequence or linked clip is newly selected, leaving its title, count summary, and explicit `펼치기` control visible. A completed scan expands the review automatically. Clicking a detected range retains panel focus so Up/Down moves selection, focus, and the Premiere playhead to the adjacent range. After expansion, previous/next subtitle context remains enabled without exposing redundant toggles. Selected clip metadata uses three compact columns, and each detected range keeps time, duration, both context excerpts, and its keep/remove state on one dense row.
- Utility audio uses a compact `status / control + result / guide` grid. The pitch guide starts collapsed and opens only through its explicit disclosure button; 80-150% speed presets share the same state as the range and numeric inputs, retain a visible pressed state, and reflow from eight to four columns below 760px.
- Subtitle workflows use `.subtitle-workflow-stepper` for three operational phases: range/settings/generation, review/correction, and caption/export. Each phase maps to its own stage panel; only one phase is active and completed phases retain a quieter confirmed state.
- Multicam uses the same `.subtitle-workflow-stepper` shell for recognition, mapping, review, and apply. Its first stage distinguishes the active sequence and only file-backed audio tracks with placed clips; completed steps retain the same quiet cyan confirmation state as subtitles.
- `.subtitle-sequence-controller` keeps only the work-sequence selector and its three connection actions in the persistent subtitle workspace. Detailed Premiere timeline, selected sequence, link, engine, GPU, Codex, and current-result state belongs in `.subtitle-status-modal`, opened from the existing status button.
- Subtitle review uses one `.subtitle-current-result` workspace with `.subtitle-subtabs` for generated subtitles, words, title/description, and sequence records. The `생성 자막` tab exposes the caption result and correction/translation-only `.subtitle-next-actions` together as one responsive review surface; the other tabs hide both result areas and show only their active `.subtitle-subpanel`.
- `.subtitle-preview-mode-switch` is the single preview-wide `일반 / 수정 / 분할·결합` state selector. It reuses compact token-backed tab controls; the selected mode applies to every caption row, never to an individual row.
- Subtitle preview version controls include a read-only bilingual view. Each caption row shows the selected main-language variant first and its translated variant on the next line; editing remains available only in single-language views.
- `.subtitle-delivery-panel` owns detailed Premiere caption mode controls, SRT export, and backup/restore. The review stage exposes the shared gap-fill setting and one `자막 캡션 적용` quick action. Translation defaults to one bilingual two-line caption track, and preview selection never silently changes the explicit delivery mode.
- `.subtitle-command-dock` keeps subtitle status and the context-sensitive next action visible below either subtitle stage without duplicating destructive operations.
- TTS provider cards use a compact three-choice selector with token-backed surfaces, an explicit pressed state, and short text marks rather than emoji icons.
- TTS keeps the selected voice and shared audio preview in one compact `.tts-selected-voice-strip`; the voice list remains the only visible selection surface, while the compatibility select stays hidden for generation state synchronization.
- TTS voice discovery keeps search, local gender filters, count, and live status in one compact row. Remote language, gender, age, use-case, and favorite filters live in a collapsed `.tts-catalog-shell` disclosure so they do not permanently consume panel height.
- Remote TTS catalogs use compact accessible listbox cards and a labeled previous/status/next pager. Voice cards keep selection on the card while preview and favorite remain independent inner actions.
- TTS generation options are provider-scoped panels: Supertonic retains its fixed settings; Typecast and ElevenLabs controls remain hidden until their provider is active.
- `.project-media-*` forms a flat, dense project inventory for video, image, audio, project, and other path-backed assets with three summary metrics, exact Bin/status controls, source-range duration, semantic availability color, and responsive controls and rows that reflow below 760px without horizontal page overflow. Inventory rows show the media name alone in a two-line clamp, omit the Project-location column so the filename-free source directory gets the widest track, render source range as `m:ss` without a repeated caption, and expose a normalized `data-file-extension` alongside the file family so every Library-supported extension uses the matching high-contrast Library file token in the format column. Its extension filter stays as one compact summary button while closed; opening it reveals all discovered extensions in a wrapping, vertically scrollable panel capped to three chip rows so large projects never permanently consume list height.
- The library uses `.library-catalog-view`: a compact source sidebar, breadcrumb/filter rows, and a dense mixed folder-and-asset grid. Selecting an asset never opens or reserves space for a bottom detail dock.
- `.library-source-tab-strip` divides the Library sidebar into mutually exclusive `소스 폴더` and `드라이브` tab panels. The active tab owns the full source-panel height, exposes a complete four-sided accent outline, supports arrow-key tab movement, and keeps folder connection controls inside the source-folder panel only. Drive rows reuse the compact source-row shell, identify local or network roots, and open the existing folder browser without saving the whole drive as a reusable source.
- `.library-favorites-view-button` stays in the compact library command bar and toggles the saved favorite-file view. Its pressed state uses the existing accent border and surface tokens; card timeline insertion remains separate and always files imported items under `TFagent/<EXTENSION>`.
- `.library-command-status` spans the command bar below its controls so project-import success and host errors remain visible after the detail dock is removed.
- Library files without a usable thumbnail render `.asset-file-visual`: a folded document face translated from `client/assets/library/file-extension-icon-atlas.png`, with an exact extension tab, a large file-family mark, and token-backed colors for Premiere, After Effects, MOGRT, effects, video, audio, raster, PSD, vector, subtitle, text, C4D, PDF, and font assets. Real image, video, GIF, and MOGRT previews still take priority.
- PSD cards automatically replace the fallback document face with an FFmpeg-rendered PNG, while PDF-compatible AI cards render their first artboard through the bundled PDF.js worker. Design previews are keyed by source path, size, and modification time; JSON sidecars let refresh remove proxies for changed, deleted, or disconnected source files without touching originals.
- `.library-meta-row` remains visible above the library toolbar and keeps parent navigation plus the current folder path on the left while command/load status uses the available right side. Long path and status text truncate without forcing toolbar commands to wrap; below 620px the status may occupy a compact second row.
- Timeline-capable asset cards reveal `타임라인 추가` over the thumbnail just above the lower information strip on hover or keyboard focus, so the filename and source detail retain the full card width; narrow panels shorten the visible label to `추가`, and double-clicking the card invokes the same action without opening an intermediate detail panel.
- Previewable video assets use `.asset-hover-video` inside the normal asset card. Muted playback starts immediately on card hover or keyboard focus without an explicit play control; unsupported MOV codecs fall back to a cached H.264 preview proxy.
- Photo/media search video and GIF results use `.media-card-hover-video` over the existing thumbnail. GIF search maps Pixabay's animation video response into the GIF result type so hover or keyboard focus can create one muted, looping inline preview with a real duration; image-backed GIF snapshots from the retired search path are discarded and the saved query refreshes once against the animation endpoint. `.media-card-video-seek` appears along the thumbnail's lower edge and supports click, drag, and keyboard seeking; leaving both pointer and card focus removes the preview and seek control and releases the network resource.
- Photo/media result browsing ends with `.media-display-footer`: one size range and a two-segment card/list switch aligned to the lower-right edge. Both search and archive views share the persisted mode and size; card-mode tracks stay at the exact selected width with the dense 8px gap, and the populated track group stays centered so unused row width is balanced at its outer edges instead of stretching cards or internal spacing. The narrow single-column breakpoint may shrink to fit, and list mode converts each result to a compact thumbnail, metadata, and action row. Every archive card exposes a token-backed danger action that removes only that saved archive entry and immediately persists the updated archive.
- Korean-capable search fields use `type="text"` with `inputmode="search"` and the shared `wireImeSafeSearchInput` event path. Filtering, synchronous persistence, and Enter actions wait until IME composition ends; on Windows, the CEP panel disables Chromium's TSF IME feature so CEP 12 uses the IMM32 fallback and keeps the final Hangul composition inside the field.
- `.library-size-field` lives at the right edge of the library pager, keeping thumbnail sizing separate from search and filter controls. Only the 8px stepped range is visible; its accessible value text and 220px double-click reset remain available without extra scale labels or pixel readouts.
- Library folder cards are draggable. Dropping one on `.library-folder-list` connects that folder as a reusable source without moving files on disk; the drop target uses the existing accent and surface tokens for feedback.
- Connected source rows are draggable within `.library-folder-list`; a thin accent insertion line shows the new position and the saved folder array preserves that order.
- `.library-view-switch` is the two-part bottom-right card/list selector. Card view matches the supplied catalog reference with a flat `#262626` canvas, `#1a1a1a` one-pixel cell dividers, 172px square-corner rows at the 220px size setting, generated folder/up PNG assets, centered 10.5px folder labels, and a `#2d9bf0` selected outline. List view exposes thumbnail, name, type, modified date, and size columns.
- GIF assets remain still until hover or keyboard focus, then animate in place. MP4/MOV/WebM/OGV assets retain muted hover playback. MOGRT cards use adjacent previews first, then safely extract packaged `thumb` or `preview` image/video files into the managed library proxy cache.
- Project-only library imports mirror the connected source folder name and relative subfolders. Timeline additions instead reuse or create the flat two-level Premiere Bin path `TFagent/<EXTENSION>`.

## 6. Interaction States
- Disabled controls reduce opacity and use `not-allowed`.
- Hover states should shift existing surface or border tokens only.
- Library asset hover/focus/selection uses a complete four-sided blue outline above card content. The active card/list segment uses a complete four-sided accent outline; neither state may use a bottom-only indicator.
- Busy operations must disable conflicting commands and leave a visible status/progress message.
- Sequence-sensitive workflows must clear stale selections before presenting refreshed state.

## 7. Responsive Rules
- Keep controls within the CEP panel width; never rely on viewport-scaled type.
- Existing breakpoints at 980px, 760px, and 620px define stacked layouts.
- The silence work-mode switch and command dock stack below 760px; its four-step guide becomes a two-column grid below 620px.
- Fixed workflow controls must use stable grid tracks so labels and disabled states do not resize the panel unexpectedly.
- TTS voice catalogs retain a compact scan window: one column/3 voices below 640px, two columns/6 voices from 640px, and two columns/8 voices from 1024px. Every grid track uses `minmax(0, 1fr)`, CJK labels may truncate or wrap inside their card, and catalog shells must never create horizontal page overflow.
- The library asset grid keeps at least two columns where width permits and never creates horizontal page overflow; selection changes only the full-card outline.
- Below 620px, photo/media list rows keep thumbnail and metadata side by side while their actions occupy a full-width second row; the size range remains reachable beside the card/list switch.
- At 980px and below, the library source area becomes a fixed-height, two-column workbench: the source heading and connected folders stay on the left, while the path field and three source actions stay on the right. Its height is capped at 188px and drops to 148px in short windows so the asset browser keeps the majority of the available height.
- Folder view is the fixed library browsing mode, so its selector stays hidden. The remaining library filter row uses three compact columns down to 620px, then two columns below it. The library size control stays available in narrow CEP panels as a single compact slider row below the paging controls.
- Library list metadata collapses from date and size columns at narrow breakpoints while the card/list selector remains reachable in the pager.
- At 720px panel height and below, left tool tabs become 32px text-only rows: icon marks and secondary copy stay hidden while the functional name remains visible. The compact mode must also keep manually collapsed navigation usable instead of leaving empty tab buttons.
