# Completed: project-relative timeline caption workspace

Timeline caption import now creates unique work directories below the saved project folder's .tf-agent/subtitles directory. Missing or nonabsolute project paths fail before any folder creation; the host independently rejects unsaved projects before export. Snapshot cleanup and overwrite protection remain covered.

Verification: 51 focused tests passed; full browser source workflow passed including the actual importer's unsaved-project error displayed in the panel. Premiere export is mocked in test fixtures. Installed files backed up and hashes verified in installed-sync.json. Native Premiere panel reload was not automated.

Scope: local client and host update, no runtime, installer or release artifact changes.
