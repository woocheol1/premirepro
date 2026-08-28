# Premiere Effect Search Palette Design

## Goal

Extend the existing `Ctrl+Space` Premiere command palette so users can search and apply every built-in video and audio effect exposed by the current Premiere session alongside personal effect presets. The palette never renders the full catalog before the user searches.

## Scope

- Preserve the current foreground-only `Ctrl+Space` launcher and lazy modeless CEP window.
- Keep personal preset discovery and reconstruction in the existing worker and independent host application modules.
- Add a standalone host bridge for built-in effect enumeration and application. Do not re-enable or load the disabled full-panel Effects implementation.
- Add three mutually exclusive tabs: `검색`, `즐겨찾기`, and `제외`.
- Persist favorites and exclusions locally using stable catalog identities.
- Do not add batch application, folder browsing, API diagnostics, or an unfiltered all-items view.

## Architecture

### Catalog sources

The palette merges two lazy catalog sources after its first open request:

1. Personal presets continue to come from the newest active Premiere profile's `Effect Presets and Custom Items.prfpset`. The CEF worker returns the existing `presetPath + treeId` identities and parsed category paths.
2. A new standalone ExtendScript host bridge enables QE and reads `qe.project.getVideoEffectList()` and `qe.project.getAudioEffectList()`. It returns normalized built-in effect entries with stable `hostRef` or runtime-list identity, localized name, category path, media type, and apply support.

The standalone bridge owns only built-in effect listing and application. It shares small collection and target-selection utilities with the independent preset host path where practical, but it does not load `host/index.jsx` or the disabled `host/effects.jsx` dependency graph.

### Unified item contract

Every palette item has:

- `identityKey`: stable storage and selection identity.
- `name`: localized display name.
- `categoryPath`: searchable and displayed hierarchy.
- `mediaType`: `video` or `audio`.
- `itemType`: `effect` or `preset`.
- `applySupported`: whether the active host session exposes a valid apply route.
- Source-specific fields: built-ins keep `hostRef`; presets keep `presetPath` and `treeId`.

Built-in identity prefers the host-provided stable reference and includes media type. Personal preset identity uses the normalized preset path plus tree identity. A display name alone is never treated as identity.

## Interaction

### Tabs

- `검색` is the default tab. With an empty query it renders no rows and prompts the user to type an effect or preset name. A query searches the complete in-memory built-in and personal-preset catalogs, then renders only matching rows.
- `즐겨찾기` displays all saved, non-excluded favorites without requiring a query. A query filters within favorites.
- `제외` displays all excluded items without requiring a query. A query filters within exclusions.

The tabs use the existing compact TF agent segment-control language, expose `role="tablist"`, and retain one shared IME-safe search field. Changing tabs resets the active row but does not clear the query.

### Row actions

Each row shows the item name, category path, `VIDEO` or `AUDIO`, and `EFFECT` or `PRESET`. Apply remains the primary row outcome through `Enter`, double-click, or an explicit apply control.

- The favorite control toggles the stable identity in local storage.
- The exclude control removes the item from both Search and Favorites immediately.
- Exclusion overrides favorite state. An excluded favorite remains stored as a favorite but appears only in Excluded until restored.
- Excluded rows expose `복원`; restoration returns the item to Search and, if it was previously favorited, to Favorites.

Keyboard navigation operates only on the currently rendered rows. Korean IME composition never triggers navigation or application before `compositionend`.

## Persistence

- Reuse `premiereAgent.effectFavorites` for compatible built-in-effect favorite identities.
- Add `premiereAgent.effectExclusions` for excluded identities.
- Store arrays of stable identity strings only; do not persist localized display names or catalog payloads.
- Ignore identities that are absent from the current runtime catalog without deleting them, allowing entries to return after a Premiere version or language change when their stable identity remains valid.
- Invalid or non-array storage values fail closed to an empty set and never block palette startup.

## Apply Behavior

### Built-in effects

The standalone host bridge resolves the exact built-in item from its stable runtime identity immediately before application. It applies video effects only to exactly one selected video clip and audio effects only to exactly one selected audio clip. Linked audio or video selection partners do not inflate the count for the requested media type.

Application uses the QE clip method appropriate to the media type and reports success only after the corresponding public clip component collection shows one new matching component. A stale or ambiguous runtime identity fails without name-only application to a different effect.

### Personal presets

Personal presets retain the independently verified reconstruction engine. The selected `presetPath + treeId` is parsed on demand, preflight confirms exactly one supported video target before mutation, each represented effect and value is written, and success requires component and parameter readback.

The linked-video/audio selection regression remains a release gate: a selected video with its linked audio must resolve to one video target, while two selected video clips and audio-only selection must be rejected by the video preset path.

## Loading, Search, and Performance

- Neither catalog loads during Premiere startup. Loading begins only after the first modeless palette request.
- Personal preset parsing stays off the renderer in the existing Web Worker.
- Built-in QE enumeration runs once per palette session and can be refreshed after a concrete host error.
- Search uses case-normalized substring matching across name, category path, media type, and item type.
- Search evaluates the complete catalog but renders at most the existing bounded result limit. Favorites and Excluded use the same render bound and report total versus visible counts.
- Empty Search state creates no catalog rows, preventing the full built-in catalog from becoming a large initial DOM.

## Error Handling

- If built-in enumeration is unavailable, personal preset search remains usable and the status names the unavailable source.
- If no personal preset file exists, built-in search remains usable.
- A source failure never replaces a successful source with an empty global result.
- Unsupported apply entries remain searchable but expose a disabled or explanatory apply state.
- Selection, stale identity, unavailable effect, QE rejection, component readback, preset parse, and parameter write errors stay visible and keep the palette open.
- Favorite and exclusion actions remain available when apply is unavailable.

## Visual Contract

- Follow the existing `DESIGN.md` dark palette, compact control sizes, orange active accent, 4/6/8px spacing rhythm, and visible focus treatment.
- The tab strip sits between the search field and status line without increasing the modeless window size.
- Empty Search, empty Favorites, empty Excluded, loading, partial-source, and error states use concise Korean copy in the existing status/list region.
- Row action controls remain visually secondary to the item name and never trigger apply through event bubbling.
- No new icon style is introduced; controls use the existing text/SVG language and accessible labels.

## Verification

### Automated

- Model tests cover search-only empty behavior, combined-source matching, tab filtering, exclusion precedence, restoration, stable identities, malformed storage, render limits, and IME-safe keyboard behavior.
- Host tests cover complete video/audio QE enumeration, stable runtime identity resolution, linked media selection, exact-one target enforcement, stale identity rejection, QE no-op rejection, and component readback.
- Integration tests cover built-in and personal-preset routing from the same rendered list without crossing apply engines.
- Existing preset regression must remain red without the linked-selection fix and green with it.

### Manual Premiere QA

1. Open the palette with `Ctrl+Space`; verify Search is empty before typing.
2. Search for one known built-in video effect, apply it to one linked video/audio selection, and confirm the new video component in Effect Controls.
3. Search for one known built-in audio effect, apply it to one selected audio clip, and confirm the new audio component.
4. Search for a known personal preset, apply it, and read back the represented component values or keyframes.
5. Favorite an item, confirm it appears without a query in Favorites, exclude it, confirm it appears only in Excluded, restore it, and confirm its favorite membership returns.
6. Restart the palette and confirm favorite and exclusion state persists.

## Non-Goals

- Migrating the CEP extension to UXP.
- Displaying the entire built-in catalog without a query.
- Re-enabling the previous full Effects palette or its batch queue.
- Applying multiple built-in effects as one batch.
- Editing or deleting Premiere's built-in effects or personal preset files.
