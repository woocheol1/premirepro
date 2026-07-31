# TF Agent CEP Panel Design System

## 1. Product Surface
TF Agent is a dense Premiere Pro CEP panel for timeline operations. The UI prioritizes repeatable editing workflows, compact controls, and clear operational state over marketing-style presentation.

## 2. Color Tokens
- Background: `--bg` `#161718`
- Surface: `--surface` `#1d2021`, `--surface-2` `#242829`, `--surface-3` `#2b3031`
- Lines: `--line` `#343b3d`, `--line-strong` `#465053`
- Text: `--text` `#f2f0ea`, `--muted` `#a8aaa4`, `--muted-2` `#747a78`
- Accents: `--accent` `#ffb03a`, `--accent-strong` `#f08d18`, `--cyan` `#56c7d8`, `--green` `#70c48f`, `--danger` `#f06a62`
- Library file colors: `--file-pr` `#4742aa`, `--file-ae` `#722461`, `--file-mogrt` `#7f1699`, `--file-fx` `#3f3a9c`, `--file-video` `#075fa8`, `--file-audio` `#08704e`, `--file-image` `#8b5908`, `--file-psd` `#0757a0`, `--file-vector` `#a54418`, `--file-subtitle` `#087681`, `--file-text` `#34485b`, `--file-c4d` `#6a477e`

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
- Silence-removal scope choices use `.silence-work-mode-switch`: two explicit pressed-state cards for sequence and selected-linked-clip modes. Its left copy mirrors the active choice with mode-specific scope and processing guidance.
- Expanded silence settings use `.silence-threshold-strip`: the threshold label, live dB value, range, and direct input stay on one compact row; the scope, duration, padding, and ripple controls form one parameter row until the 620px breakpoint.
- Long silence-removal flows finish with `.silence-command-dock`, which keeps status/progress and the scan/apply commands together at the bottom edge. Its utility actions stay quiet above two numbered commands: warm `01 SCAN` and cyan `02 APPLY`.
- Silence review keeps previous/next subtitle context enabled by default without exposing redundant toggles. Selected clip metadata uses three compact columns, and each detected range keeps time, duration, both context excerpts, and its keep/remove state on one dense row.
- Subtitle workflows use `.subtitle-workflow-stepper` for three operational phases: range/settings/generation, review/correction, and caption/export. Each phase maps to its own stage panel; only one phase is active and completed phases retain a quieter confirmed state.
- `.subtitle-sequence-controller` keeps only the work-sequence selector and its three connection actions in the persistent subtitle workspace. Detailed Premiere timeline, selected sequence, link, engine, GPU, Codex, and current-result state belongs in `.subtitle-status-modal`, opened from the existing status button.
- Subtitle review uses one `.subtitle-current-result` workspace with `.subtitle-subtabs` for generated subtitles, words, title/description, and sequence records. The `생성 자막` tab exposes the caption result and correction/translation-only `.subtitle-next-actions` together as one responsive review surface; the other tabs hide both result areas and show only their active `.subtitle-subpanel`.
- Subtitle preview version controls include a read-only bilingual view. Each caption row shows the selected main-language variant first and its translated variant on the next line; editing remains available only in single-language views.
- `.subtitle-delivery-panel` owns detailed Premiere caption mode controls, SRT export, and backup/restore. The review stage exposes the shared gap-fill setting and one `자막 캡션 적용` quick action. Translation defaults to one bilingual two-line caption track, and preview selection never silently changes the explicit delivery mode.
- `.subtitle-command-dock` keeps subtitle status and the context-sensitive next action visible below either subtitle stage without duplicating destructive operations.
- TTS provider cards use a compact three-choice selector with token-backed surfaces, an explicit pressed state, and short text marks rather than emoji icons.
- Remote TTS catalogs use a wrapping filter row, count/live-status summary, accessible listbox voice cards, and a labeled previous/status/next pager. Voice cards keep selection on the card while preview and favorite remain independent inner actions.
- TTS generation options are provider-scoped panels: Supertonic retains its fixed settings; Typecast and ElevenLabs controls remain hidden until their provider is active.
- `.project-media-*` forms a flat, dense project inventory with three summary metrics, a contained single-line horizontal extension scroller at wide widths, exact Bin/status controls, source-range duration, semantic availability color, and responsive controls and rows that reflow below 760px without horizontal page overflow.
- The library uses `.library-catalog-view`: a compact source sidebar, breadcrumb/filter rows, and a dense mixed folder-and-asset grid. Selecting an asset never opens or reserves space for a bottom detail dock.
- `.library-project-import-button` stays in the compact library command bar. It enables after a file card is selected and imports that file into the Premiere Project panel while preserving the connected source-folder Bin path; PSD and AI use this project-only route even when browser thumbnail rendering is unavailable. Card timeline insertion is separate and always files imported items under `TFagent/<EXTENSION>`.
- `.library-command-status` spans the command bar below its controls so project-import success and host errors remain visible after the detail dock is removed.
- Library files without a usable thumbnail render `.asset-file-visual`: a folded document face translated from `client/assets/library/file-extension-icon-atlas.png`, with an exact extension tab, a large file-family mark, and token-backed colors for Premiere, After Effects, MOGRT, effects, video, audio, raster, PSD, vector, subtitle, text, and C4D assets. Real image, video, GIF, and MOGRT previews still take priority.
- PSD cards automatically replace the fallback document face with an FFmpeg-rendered PNG, while PDF-compatible AI cards render their first artboard through the bundled PDF.js worker. Design previews are keyed by source path, size, and modification time; JSON sidecars let refresh remove proxies for changed, deleted, or disconnected source files without touching originals.
- `.library-meta-row` remains visible above the library toolbar and keeps parent navigation plus the current folder path on the left while command/load status uses the available right side. Long path and status text truncate without forcing toolbar commands to wrap; below 620px the status may occupy a compact second row.
- Timeline-capable asset cards reveal `타임라인 추가` in the lower information strip on hover or keyboard focus; narrow panels shorten the visible label to `추가`, and double-clicking the card invokes the same action without opening an intermediate detail panel.
- Previewable video assets use `.asset-hover-video` inside the normal asset card. Muted playback starts immediately on card hover or keyboard focus without an explicit play control; unsupported MOV codecs fall back to a cached H.264 preview proxy.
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
- TTS voice catalogs render exactly three rows per page: one column/3 voices below 640px, two columns/6 voices from 640px, and three columns/9 voices from 1024px. Every grid track uses `minmax(0, 1fr)`, CJK labels may truncate or wrap inside their card, and catalog shells must never create horizontal page overflow.
- The library asset grid keeps at least two columns where width permits and never creates horizontal page overflow; selection changes only the full-card outline.
- At 980px and below, the library source area becomes a fixed-height, two-column workbench: the source heading and connected folders stay on the left, while the path field and three source actions stay on the right. Its height is capped at 188px and drops to 148px in short windows so the asset browser keeps the majority of the available height.
- Folder view is the fixed library browsing mode, so its selector stays hidden. The remaining library filter row uses three compact columns down to 620px, then two columns below it. The library size control stays available in narrow CEP panels as a single compact slider row below the paging controls.
- Library list metadata collapses from date and size columns at narrow breakpoints while the card/list selector remains reachable in the pager.
- At 720px panel height and below, left tool tabs become 32px text-only rows: icon marks and secondary copy stay hidden while the functional name remains visible. The compact mode must also keep manually collapsed navigation usable instead of leaving empty tab buttons.
