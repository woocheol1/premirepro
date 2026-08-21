# Library Search Scope Design

## Goal

Let users choose whether Library search matches only the open folder or the open folder plus all descendants. The control is one compact button that opens a two-option anchored menu.

## Interaction

- Place the scope button beside the Library search input.
- The menu lists `하위 폴더 전체` and `현재 폴더` vertically as mutually exclusive choices.
- `하위 폴더 전체` is the first-run default.
- The button label and pressed menu item always reflect the selected scope.
- Escape, outside click, and choosing an item close the menu. Keyboard users can open the menu and move focus to its choices.
- The selected scope persists across Premiere/panel restarts.

## Search Behavior

- With no query, the Library continues to show the open folder only, regardless of scope.
- `현재 폴더` filters the already loaded open-folder entries.
- `하위 폴더 전체` searches files in the open folder and every descendant folder.
- Descendant results retain their relative paths so same-named files remain distinguishable.
- Recursive results are scanned once per open-folder/query session and reused while the user edits the query.
- Folder navigation and explicit refresh invalidate the recursive result cache.
- Existing type, extension, favorites, paging, and maximum-asset rules remain in force.

## State And Data Flow

- Persist `librarySearchScope` with the existing Library view settings in local storage.
- Keep current-folder entries and recursive-search entries in separate state fields.
- A query change renders immediately from the appropriate cached source. If recursive data is stale, a short deferred scan refreshes that source without rescanning for every keystroke.
- Scope changes reset paging and selection, persist the new setting, then refresh the visible results.

## Failure Handling

- Recursive scan errors use the existing Library status surface and leave the current-folder catalog usable.
- Busy state prevents conflicting refreshes and exposes the existing loading treatment.
- Unreadable descendant folders are skipped consistently with the existing recursive walker.

## Verification

- Contract tests cover the button/menu markup, persisted default and selection, and source selection logic.
- Browser QA covers both scopes with fixtures containing a same-level match and a nested-only match.
- Browser QA also covers outside click, Escape, menu focus, persistence after reload, and narrow panel layout.
