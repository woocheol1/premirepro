# Premiere Personal Preset Command Palette Design

## Goal

Pressing `Ctrl+Space` while Adobe Premiere Pro is the foreground application opens a focused search palette. The palette searches the user's current Premiere personal preset catalog by preset name and folder path, and `Enter` applies the highlighted preset to exactly one selected video clip through the independently verified preset reconstruction engine.

## Boundary

- The existing hidden Effects implementation is not an implementation dependency. Its QE/file-scan apply path remains untouched and is not called.
- The existing `com.dnal.premiereagent.effectPalette` extension identifier is retained only as the CEP modeless window address. Its main document changes to the new personal-preset palette.
- The auto-visible main TF agent panel starts only a lightweight Windows hotkey listener. It never scans or parses preset files during Premiere startup; the modeless palette is loaded only after the first shortcut request.
- Catalog parsing starts only after the modeless palette is requested. The profile file is read asynchronously and its byte buffer is transferred to a CEF Web Worker, so parsing and preset reconstruction do not block the CEP renderer and require no separately installed Node executable.

## Interaction

1. A Windows low-level keyboard hook observes `Ctrl+Space` only while the foreground process is Adobe Premiere Pro. Outside Premiere it passes the keystroke through unchanged.
2. The hook reports the current pointer location through a local signal file. The panel writes a fresh open request and asks CEP to open or activate `com.dnal.premiereagent.effectPalette`; a fresh first request is consumed during modeless startup so it cannot be missed.
3. The palette opens near the pointer, focuses an IME-safe `type="text" inputmode="search"` field, and shows a loading status until the personal preset catalog is ready.
4. Search performs case-insensitive substring matching across both preset name and full category path. Duplicate names remain distinguishable through their displayed folder paths.
5. `ArrowUp` and `ArrowDown` move the active row, `Enter` applies it, and `Escape` closes the palette. Korean composition never triggers navigation or apply before `compositionend`.
6. Apply disables interaction, reconstructs the selected preset by its `presetPath + treeId`, sends only the independent host application script to Premiere, and reports `confirmed` as success. Selection, unavailable-effect, unsupported-data, and host-write failures stay visible and keep the palette open.

## Visual Contract

- Reuse the canonical TF agent dark tokens already defined in `DESIGN.md`: `#161718` background, tonal surfaces, light text, orange accent, compact 28-32px controls, 4/6/8px spacing rhythm, and a visible focus ring.
- The command palette is a compact single-column surface: search field, status, scrollable listbox, and keyboard hint. It does not expose the old favorites, batch queue, manual-apply, or API-diagnostics controls.
- Each result row shows the preset name first and its full Premiere folder path second. The selected row uses the accent border/tint without solid-orange fill.
- The list is virtual-bounded to the first 160 matching rows while search always evaluates the complete in-memory catalog. The status reports both total matches and displayed rows.

## Safety and Performance

- No preset file is read at Premiere startup.
- The hotkey child process is hidden, terminates when its owning CEP process exits, and suppresses `Ctrl+Space` only when Premiere is foreground. After its first load the palette stays offscreen after Escape/apply so repeated shortcuts remain fast; its catalog Web Worker terminates with Premiere.
- Apply requires exactly one selected video clip; the host preflight performs all checks before adding an effect.
- No built-in effect, imported file, or preset object is mutated during discovery. Only the selected clip is modified after an explicit `Enter` or row activation.

## Verification

- Unit/contract tests cover foreground-only hotkey wiring, lazy catalog loading, Unicode name/path filtering, keyboard/IME behavior, independent engine routing, and the new manifest document.
- Manual QA in Premiere must observe the palette after `Ctrl+Space`, find a known Korean personal preset, apply it to one selected clip, and read back the added component/keyframes.
