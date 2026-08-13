# Wave 1: compatibility and integrity

- Premiere projects are not safely backward-compatible; preserve pristine source and create upgrade copies. Adobe documented a 25.6 compatibility incident requiring conversion.
- Relative paths and hashes aid portability/relinking; Windows/macOS naming/case differences require canonicalization. Shared sources should be immutable/versioned or locked.
- UXP filesystem access is permission-scoped; critical library data should not live only in plugin storage.
- Fonts/plugins are requirements metadata, not blindly redistributable payloads. Adobe Fonts files must not be bundled.
- Sources: https://helpx.adobe.com/premiere/desktop/organize-media/create-projects/backward-compatibility-of-projects.html , https://helpx.adobe.com/premiere/desktop/troubleshooting/limitations-and-known-issues/cannot-open-25-6-projects-in-25-x.html , https://helpx.adobe.com/ca/premiere/desktop/organize-media/file-organization/relink-offline-media-automatically.html , https://developer.adobe.com/premiere-pro/uxp/resources/recipes/filesystem-operations/ , https://helpx.adobe.com/in/fonts/using/font-licensing.html

## EXPAND

- LEAD: define package schema, checksum verification, immutable import, relink/repair UI and compatibility matrix.
- LEAD: define legal copy/link/placeholder policies per dependency class.

