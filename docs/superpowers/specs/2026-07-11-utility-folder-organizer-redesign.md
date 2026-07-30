# Utility Folder Organizer Redesign

## Goal

Redesign the Utility > Folder Organizer surface as a compact dark operations dashboard inspired by the supplied reference image. Preserve the existing Premiere Project panel scan, preview, confirmation, and apply behavior.

## Scope

- Keep all existing host calls, payload fields, safety checks, and DOM IDs used by the current workflow.
- Restructure only the folder organizer panel and its presentation-specific rendering.
- Do not change the other Utility subtabs.
- Do not add file-system moves; organization continues to move ProjectItems between Premiere bins only.

## Information Architecture

1. A header card explains the tool and keeps Project Scan as the single secondary command.
2. Four compact status cards show project, item count, organization basis, and latest result.
3. The main workspace uses a narrow control rail and a wider review column.
4. The control rail contains a three-step workflow, organization basis controls, advanced options, and preview/apply actions.
5. The review column groups planned moves, generated folders, excluded items, and the latest apply result into visibly separate sections.

## Visual Direction

- Reuse the existing `DESIGN.md` palette and typography.
- Increase hierarchy through framed surfaces, restrained amber accents, clearer section titles, and denser spacing.
- Use CSS-drawn or existing text/icon treatments only; do not add image assets or emoji icons.
- Keep the panel legible from narrow CEP widths by stacking the two columns below the existing responsive breakpoint.
- Use visible focus, hover, disabled, busy, empty, warning, and success states.

## Data Flow

- Scan populates the existing project summary cards.
- Changing the organization basis invalidates stale preview state as it does today.
- Preview renders counts and grouped rows from the existing preview response.
- Apply remains disabled until a reviewed preview exists and continues to require confirmation.
- Apply completion reuses the result response to update the summary and latest-result presentation.

## Error Handling

- Preserve current host error propagation and status messages.
- Long names and paths truncate visually without changing their underlying values.
- Empty preview sections show explicit empty-state copy rather than disappearing.
- Busy actions disable conflicting commands and keep a visible progress/status line.

## Verification

- Extend the folder organizer regression assertions for the new structure while preserving the existing safety assertions.
- Run the targeted panel regression test and the full JavaScript test suite.
- Render the panel in a real browser harness at narrow and desktop widths and inspect default, preview, disabled, and result states.
