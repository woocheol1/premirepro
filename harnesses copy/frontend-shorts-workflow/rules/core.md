# Core Rules

## Shorts Isolation

- Keep `/projects/shorts/:id` independent from direct workflow sidebars, layouts, and tabs.
- Do not route shorts card/sidebar/create flows to `/direct/dashboard` or `/project/:id/direct/...`.
- Existing longform/direct behavior must remain unchanged unless a task explicitly approves changing it.

## Local-Only Workflow

- Imported videos, SRT files, scene candidates, and export output selections are browser-local draft state.
- Do not add backend calls, DB schema fields, persistence, upload, conversion, subtitle extraction, splitting, rendering, or export execution.
- If future API preparation is needed, expose only local draft boundary fields and placeholder UI.

## Frontend TDD

- Add a failing test before implementing new behavior.
- Keep tests user-visible and route-aware.
- Run targeted tests, shorts regression tests, eslint, direct workflow `rg` checks, and practical browser QA.

## UI Tone

- Preserve the existing dark tool UI.
- Keep summaries compact and near the related working area.
- Prefer Material Symbols and existing local patterns.
