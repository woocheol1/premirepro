# Subtitle split/merge UI clone-fidelity re-review

## Recommendation

`APPROVE`

The current subtitle split/merge editor is a live, responsive, token-driven extension of the existing dark Premiere panel. The prior token, focus/pressed, and merge-affordance blockers are resolved on the same source revision represented by the fresh capture set.

## Evidence inspected

- `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-split-merge.png` — valid PNG, 221×321.
- `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-split-merge.png` — valid PNG, 578×321.
- `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-split-merge.png` — valid PNG, 715×321.
- `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/mobile-keyboard-focus.png` — valid PNG, 221×321.
- `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/tablet-keyboard-focus.png` — valid PNG, 578×321.
- `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-keyboard-focus.png` — valid PNG, 715×321.
- `client/styles.css:35-68` — subtitle-editor state, spacing, radius, target-size, typography, and mono-font tokens.
- `client/styles.css:5826-6008` — token consumers, independent hover/pressed/focus states, boundary hit targets, and merge marker.
- `client/styles.css:11345-11364` — narrow-panel responsive layout.
- `client/index.js:26277-26295` — delegated click/focus event guard.
- `client/index.js:26638-26783` — live subtitle row, action, token, split-boundary, and merge-boundary DOM.
- `tests/subtitle_split_merge_ui_harness.py:136-253` — functional, focus-only, split/merge, target-state, overflow, and viewport evidence generation.
- Relevant current working-tree diff for `client/index.js` and `client/styles.css`.

All six captures were generated at 08:15:26-27Z after the current `client/styles.css` (08:14:16Z) and `client/index.js` (08:14:40Z) on 2026-08-01. Each has the correct PNG signature and a fully composited 24-bit frame.

## CRITICAL

None.

The UI is not a screenshot or background-image substitute. JavaScript constructs reusable live rows, text, actions, word tokens, and buttons for every entry.

## HIGH

None.

The formerly local visual literals are now defined as a coherent root token family at `client/styles.css:35-68` and reused throughout the subtitle-editor component. The family covers semantic row/action/boundary states, focus ring, compact spacing, radii, target geometry, typography sizes, and mono typography.

## MEDIUM

None.

Pressed and focus states are no longer conflated. Hover, `[aria-pressed="true"]`, and `:focus-visible` use distinct selectors at `client/styles.css:5901-5916`; the mobile focus capture shows an amber outline on an unpressed dark button with no boundary editor, while all split/merge captures show the persistent amber pressed fill with the editor open.

The trailing merge control remains a real 24×24 button, but is now visibly distinguished from cyan split slashes by an amber glyph and amber leading divider (`client/styles.css:5953-5988`). This distinction is visible at all three split/merge breakpoints.

## LOW

None.

## Verified behavior and fidelity

- Focus alone cannot activate a subtitle action. The preview still delegates both `click` and `focusin`, but `handleSubtitlePreviewClick` dispatches `handleSubtitlePreviewAction` only when `event.type === "click"`; an action-bearing `focusin` returns without mutation (`client/index.js:26277-26295`).
- The harness independently asserts focused state, `aria-pressed="false"`, and zero boundary panels after focus-only entry (`tests/subtitle_split_merge_ui_harness.py:156-163`).
- The pressed split/merge state is backed by `aria-pressed` and editor state, not screenshot-only styling.
- Korean labels “수정”, “분할·결합”, and “단어 경계” remain intact with no clipping, mojibake, isolated syllables, or unnatural line breaks in any capture.
- The 221 px-wide mobile capture cleanly stacks timecode, editable text, actions, label, and wrapping word boundaries. Tablet and desktop preserve the denser two-column anatomy.
- No capture shows horizontal overflow, text collision, truncated controls, unexpected opaque/black regions, or broken panel hierarchy. The harness also asserts at most one pixel of preview horizontal overflow before each split/merge capture.

## Blockers

None.

