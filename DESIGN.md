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
- Subtitle workflows use `.subtitle-workflow-stepper` for the four operational phases: active timeline/range, generation, review/correction, and caption/export. Only one phase is active; completed phases retain a quieter confirmed state.
- `.subtitle-sequence-link` is the persistent subtitle safety bar. It must show the Premiere timeline currently open, the panel's selected work sequence, and an explicit linked/conflict/checking state before sequence-sensitive actions are enabled.
- Subtitle review uses one `.subtitle-current-result` workspace with `.subtitle-subtabs` for preview, words, title/description, result actions, and sequence records. Only the active `.subtitle-subpanel` is visible; result actions and sequence records must never remain as persistent side or bottom sections.
- `.subtitle-command-dock` keeps subtitle status and the context-sensitive next action visible below either subtitle stage without duplicating destructive operations.
- TTS provider cards use a compact three-choice selector with token-backed surfaces, an explicit pressed state, and short text marks rather than emoji icons.
- Remote TTS catalogs use a wrapping filter row, count/live-status summary, accessible listbox voice cards, and a labeled previous/status/next pager. Voice cards keep selection on the card while preview and favorite remain independent inner actions.
- TTS generation options are provider-scoped panels: Supertonic retains its fixed settings; Typecast and ElevenLabs controls remain hidden until their provider is active.
- The library uses `.library-catalog-view`: a compact source sidebar, breadcrumb/filter rows, a dense mixed folder-and-asset grid, and a contextual bottom selection dock that stays hidden until an asset is selected.
- Previewable video assets use `.asset-hover-video` inside the normal asset card. Muted hover playback and the explicit play control share the same in-card progress treatment; video is never split into a separate catalog section.
- `.library-size-field` lives at the right edge of the library pager, keeping thumbnail sizing separate from search and filter controls. It uses an 8px stepped range with five tick anchors, compact small/default/maximum labels, a live pixel readout, and a 132px default-size reset.
- Library folder cards are draggable. Dropping one on `.library-folder-list` connects that folder as a reusable source without moving files on disk; the drop target uses the existing accent and surface tokens for feedback.
- Connected source rows are draggable within `.library-folder-list`; a thin accent insertion line shows the new position and the saved folder array preserves that order.
- `.library-view-switch` is the two-part bottom-right card/list selector. Card view uses a 1px line-token gutter, square cells, contained media, and compact filename/type labels; list view exposes thumbnail, name, type, modified date, and size columns.
- GIF assets remain still until hover or keyboard focus, then animate in place. MP4/MOV/WebM/OGV assets retain muted hover playback. MOGRT cards use adjacent previews first, then safely extract packaged `thumb` or `preview` image/video files into the managed library proxy cache.

## 6. Interaction States
- Disabled controls reduce opacity and use `not-allowed`.
- Hover states should shift existing surface or border tokens only.
- Busy operations must disable conflicting commands and leave a visible status/progress message.
- Sequence-sensitive workflows must clear stale selections before presenting refreshed state.

## 7. Responsive Rules
- Keep controls within the CEP panel width; never rely on viewport-scaled type.
- Existing breakpoints at 980px, 760px, and 620px define stacked layouts.
- The silence work-mode switch and command dock stack below 760px; its four-step guide becomes a two-column grid below 620px.
- Fixed workflow controls must use stable grid tracks so labels and disabled states do not resize the panel unexpectedly.
- TTS voice catalogs render exactly three rows per page: one column/3 voices below 640px, two columns/6 voices from 640px, and three columns/9 voices from 1024px. Every grid track uses `minmax(0, 1fr)`, CJK labels may truncate or wrap inside their card, and catalog shells must never create horizontal page overflow.
- The library selection dock remains horizontal above 980px and stacks below that breakpoint; the asset grid keeps at least two columns where width permits and never creates horizontal page overflow.
- The library size control stays available in narrow CEP panels by spanning the full pager row below 620px.
- Library list metadata collapses from date and size columns at narrow breakpoints while the card/list selector remains reachable in the pager.
