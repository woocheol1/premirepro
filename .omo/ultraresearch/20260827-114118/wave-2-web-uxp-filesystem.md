# Wave 2: UXP filesystem capability

## Findings

- Premiere UXP `Project.path` (25.6+) exposes the active project's absolute `.prproj` path: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/project
- Manifest v5 `localFileSystem: fullAccess` plus `getEntryWithUrl(file:/...)` or path-based FS can read that file without a picker; `request` requires user-mediated access/token.
- This technically explains a dockable UXP panel reading the saved project after `project.save()`.
- Public Marketplace docs do not prohibit fullAccess but do not guarantee approval; permission breadth is a review/user-trust risk.
- Premiere UXP availability of gzip/XML parsing primitives is not documented; a bundled pure-JS parser or helper may be necessary.

## EXPAND

- Verify `.prproj` encoding across Premiere versions.
- Pin official sample manifest SHA.
- Marketplace approval for fullAccess remains an open review-risk question.
- Handle unsaved/empty `project.path` and read/save race conditions.
- Verify `DOMParser`/`DecompressionStream` availability in deployed Premiere UXP.

