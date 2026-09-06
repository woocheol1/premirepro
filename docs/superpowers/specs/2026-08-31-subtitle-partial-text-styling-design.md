# Subtitle Partial Text Styling Design

## Scope

The subtitle review editor will support styling a dragged text selection inside one caption entry. The first release includes bold, italic, font family, relative font size, and clear formatting. Styling is available for both analysis-generated subtitles and loaded timeline-caption copies because both sources already reuse the same editor.

The plain caption text remains authoritative for timing, correction, translation, SRT export, and native caption-track creation. Rich styling is stored beside that text and never inserted into the SRT payload as undocumented markup.

## Premiere boundary

Premiere's UI supports styling a sub-selection of caption text, but the public ExtendScript and UXP caption APIs exposed to this project do not provide a supported method for writing those text-range styles. The existing host route can only import a caption source and call `createCaptionTrack`.

The feature therefore exposes two explicit delivery outcomes:

1. `자막 캡션 적용` keeps the existing native caption workflow and plain text.
2. `서식 그래픽 적용` preserves partial styling by rendering transparent subtitle graphics and inserting them on a dedicated video track.

The UI must state this distinction before either action. It must never imply that native caption files preserve font family or size.

## Editor interaction

The existing `수정` mode gains a compact formatting toolbar above the preview list.

- The user drags within one editable caption and the toolbar reflects the selection's common style.
- Bold and italic are toggle buttons.
- Font family and size are compact selectors.
- Size is a relative scale with `80%`, `100%`, `120%`, `150%`, and `200%` options so output remains proportional across sequence resolutions.
- `서식 지우기` restores the selected range to the caption's default style.
- Controls are disabled when there is no non-empty selection.
- Pointer interaction with the toolbar preserves the most recent valid selection.
- A selection spanning multiple caption rows is rejected with a Korean status message and makes no change.
- Keyboard users can select text, move focus to the toolbar, apply a command, and return focus to the edited caption.

The toolbar uses the existing subtitle editor spacing, surface, focus, and accent tokens. At narrow widths the toggle buttons stay on the first row and selectors wrap below without horizontal overflow.

## Rich-text model

Each subtitle entry may contain `styleRuns`, an ordered array of non-overlapping half-open UTF-16 ranges:

```json
{
  "start": 2,
  "end": 6,
  "bold": true,
  "italic": false,
  "fontFamily": "Noto Sans KR",
  "fontScale": 1.2
}
```

Missing attributes inherit the caption default. Adjacent runs with identical attributes merge. Empty, reversed, out-of-bounds, or default-only runs are removed at the model boundary.

Text edits serialize the contenteditable DOM back into plain text plus normalized runs. Split transfers the left and right portions of every intersecting run to the corresponding new entries. Merge offsets the next entry's runs after the inserted separator. Correction and translation variants start without copied styling unless their text is unchanged, preventing ranges from pointing at unrelated text.

Generated and timeline sources retain their own entry objects, so source switching keeps styles independently. History records and JSON backups include `styleRuns`; SRT remains plain text.

## Rendering and graphic delivery

The preview renders style runs as semantic spans without injecting user-provided HTML. Font-family values must come from the fixed application catalog and are never accepted as raw CSS.

For graphic delivery:

1. Revalidate the selected sequence and, for timeline-caption sources, the source fingerprint.
2. Read the sequence frame size.
3. Render every styled caption to a transparent full-frame PNG using a canvas at the sequence resolution.
4. Use the same line-breaking, safe-zone, baseline, and default appearance for all entries while applying run-specific font attributes.
5. Write all PNG files to a managed subtitle graphics run directory before modifying the timeline.
6. Insert the PNGs at each caption's exact timeline start and trim each still to the caption duration on one empty or newly created video track.
7. Name the track `TF 자막 그래픽` with a numeric suffix when needed.

Unstyled captions can be included so one graphic track represents the complete subtitle result. The source caption track is never deleted, muted, renamed, or overwritten.

If raster preparation fails, no timeline mutation occurs. If Premiere fails during insertion, the result reports the completed count and failing caption number; prepared files remain available for retry.

## Font catalog and fallback

The initial catalog contains Korean and cross-platform families commonly available to the application, including the panel default, `맑은 고딕`, `Noto Sans KR`, `Arial`, `Times New Roman`, and `Consolas`. The editor checks availability where the CEP runtime supports it and labels unavailable fonts. Rendering falls back to the panel default and reports the substituted family instead of silently changing appearance.

## Accessibility and safety

- Formatting controls expose pressed, disabled, and mixed-selection states.
- Selection status is announced through the existing subtitle status region.
- The formatting toolbar never appears in normal, split/merge, or bilingual preview modes.
- Font and size changes do not alter caption timing.
- Empty text remains invalid.
- Styles never cross sequence, source, variant, or caption-entry ownership boundaries.

## Verification

Automated tests cover range normalization, toggle behavior, overlapping style application, clear formatting, split, merge, plain-text preservation, history serialization, source isolation, canvas run order, exact timeline payloads, and sequence/source conflict rejection.

Browser QA at 375, 768, and 1280 pixels verifies drag selection, toolbar focus retention, mixed states, font fallback, immediate preview, wrapping, empty selection, cross-row rejection, and no horizontal overflow.

Premiere QA verifies both delivery paths: native captions remain plain and editable, while graphic delivery creates one separate video track with the styled words visible at the original caption timing and leaves the source caption track unchanged.

## Non-goals

- Reading existing partial caption styles from Premiere.
- Mutating native caption range styles through undocumented APIs.
- Color, stroke, shadow, animation, position, kerning, or per-character timing in the first release.
- Selections spanning more than one caption entry.
- Replacing the existing SRT and native caption workflows.
