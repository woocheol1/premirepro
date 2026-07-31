# TF Agent CEP Panel Design System

## 1. Product Surface
TF Agent is a dense Premiere Pro CEP panel for timeline operations. The UI prioritizes repeatable editing workflows, compact controls, and clear operational state over marketing-style presentation.

## 2. Color Tokens
- Background: `--bg` `#161718`
- Surface: `--surface` `#1d2021`, `--surface-2` `#242829`, `--surface-3` `#2b3031`
- Lines: `--line` `#343b3d`, `--line-strong` `#465053`
- Text: `--text` `#f2f0ea`, `--muted` `#a8aaa4`, `--muted-2` `#747a78`
- Accents: `--accent` `#ffb03a`, `--accent-strong` `#f08d18`, `--cyan` `#56c7d8`, `--green` `#70c48f`, `--danger` `#f06a62`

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
- Left tool tabs share one `.tool-nav-tooltip` overlay. Each tab supplies a short functional description, shown on pointer hover and keyboard focus without being clipped by the scrollable sidebar.
- Primary commands use `.primary-action`: a dark surface with light text and an orange border/tint, never a solid orange fill with dark text. Secondary commands stay neutral unless state requires accent or danger.
- Step controls use `.silence-step`; non-tab workflow actions may share the shell but must not declare `data-silence-step`.
- Lists use `.silence-list` and `.silence-row` with active/disabled state classes rather than one-off styling.
- Silence-removal scope choices use `.silence-work-mode-switch`: two explicit pressed-state cards for sequence and selected-linked-clip modes.
- Expanded silence settings use `.silence-threshold-strip`: the threshold label, live dB value, range, and direct input stay on one compact row; the scope, duration, padding, and ripple controls form one parameter row until the 620px breakpoint.
- Long silence-removal flows finish with `.silence-command-dock`, which keeps status/progress and the scan/apply commands together at the bottom edge. Its utility actions stay quiet above two numbered commands: warm `01 SCAN` and cyan `02 APPLY`.
- Subtitle workflows use `.subtitle-workflow-stepper` for three operational phases: range/settings/generation, review/correction, and caption/export. Each phase maps to its own stage panel; only one phase is active and completed phases retain a quieter confirmed state.
- `.subtitle-sequence-controller` keeps only the work-sequence selector and its three connection actions in the persistent subtitle workspace. Detailed Premiere timeline, selected sequence, link, engine, GPU, Codex, and current-result state belongs in `.subtitle-status-modal`, opened from the existing status button.
- Subtitle review uses one `.subtitle-current-result` workspace with `.subtitle-subtabs` for preview, words, title/description, and sequence records. The preview tab exposes the caption preview and correction/translation-only `.subtitle-next-actions` together as one responsive review surface; the other tabs hide both preview areas and show only their active `.subtitle-subpanel`.
- Subtitle preview version controls include a read-only bilingual view. Each caption row shows the selected main-language variant first and its translated variant on the next line; editing remains available only in single-language views.
- `.subtitle-delivery-panel` exclusively owns Premiere caption creation, SRT export, and backup/restore controls. Delivery controls never appear in the review stage.
- `.subtitle-command-dock` keeps subtitle status and the context-sensitive next action visible below either subtitle stage without duplicating destructive operations.
- TTS provider cards use a compact three-choice selector with token-backed surfaces, an explicit pressed state, and short text marks rather than emoji icons.
- Remote TTS catalogs use a wrapping filter row, count/live-status summary, accessible listbox voice cards, and a labeled previous/status/next pager. Voice cards keep selection on the card while preview and favorite remain independent inner actions.
- TTS generation options are provider-scoped panels: Supertonic retains its fixed settings; Typecast and ElevenLabs controls remain hidden until their provider is active.
- The library uses `.library-catalog-view`: a compact source sidebar, breadcrumb/filter rows, a dense mixed folder-and-asset grid, and a contextual bottom selection dock that stays hidden until an asset is selected.
- The library preview uses the contextual bottom selection dock as its single fixed layout; no side/stack layout switch is shown in the toolbar.
- Previewable video assets use `.asset-hover-video` inside the normal asset card. Muted playback starts immediately on card hover or keyboard focus without an explicit play control; video is never split into a separate catalog section.
- `.library-size-field` lives at the right edge of the library pager, keeping thumbnail sizing separate from search and filter controls. It uses an 8px stepped range with five tick anchors, compact small/default/maximum labels, a live pixel readout, and a 220px reference-scale default reset.
- Library folder cards are draggable. Dropping one on `.library-folder-list` connects that folder as a reusable source without moving files on disk; the drop target uses the existing accent and surface tokens for feedback.
- Connected source rows are draggable within `.library-folder-list`; a thin accent insertion line shows the new position and the saved folder array preserves that order.
- `.library-view-switch` is the two-part bottom-right card/list selector. Card view matches the supplied catalog reference with a flat `#262626` canvas, `#1a1a1a` one-pixel cell dividers, 172px square-corner rows at the 220px size setting, generated folder/up PNG assets, centered 10.5px folder labels, and a `#2d9bf0` selected outline. List view exposes thumbnail, name, type, modified date, and size columns.
- GIF assets remain still until hover or keyboard focus, then animate in place. MP4/MOV/WebM/OGV assets retain muted hover playback. MOGRT cards use adjacent previews first, then safely extract packaged `thumb` or `preview` image/video files into the managed library proxy cache.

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
- The library selection dock remains horizontal above 980px and stacks below that breakpoint; the asset grid keeps at least two columns where width permits and never creates horizontal page overflow.
- At 980px and below, the library source area becomes a fixed-height, two-column workbench: the source heading and connected folders stay on the left, while the path field and three source actions stay on the right. Its height is capped at 188px and drops to 148px in short windows so the asset browser keeps the majority of the available height.
- The library filter row uses four compact columns down to 620px, then two columns below it. The library size control stays available in narrow CEP panels as a single compact slider row below the paging controls.
- Library list metadata collapses from date and size columns at narrow breakpoints while the card/list selector remains reachable in the pager.
