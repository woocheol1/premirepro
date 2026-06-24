# Profile Storage Maintenance

## Purpose

Keep Rednote/Xiaohongshu persistent browser profiles small without breaking login state.

## Observed Data

- Test profile before cleanup: `34.03 MB`
- Cleanup reclaimed: `31.87 MB`
- Test profile after cleanup: `2.16 MB`

## Preserved Auth-State Paths

Never delete these automatically:

- `Default/Cookies`
- `Default/Local Storage`
- `Default/IndexedDB`
- account data files
- QR/login artifacts
- phone numbers, tokens, or exported cookies

## Safe Cache Targets

The app may delete these cache/report paths before launch and after browser close:

- `Default/Cache`
- `Default/Code Cache`
- `Default/GPUCache`
- `Default/DawnCache`
- `Default/Shared Dictionary`
- `Default/Service Worker/CacheStorage`
- `Default/Service Worker/ScriptCache`
- `GrShaderCache`
- `ShaderCache`
- `GPUPersistentCache`
- `component_crx_cache`
- `extensions_crx_cache`
- `Crashpad/reports`
- `Crashpad/attachments`

## Failure Handling

- If a cache path is locked, report it and continue.
- If the whole profile is locked, stop with `profile_locked`.
- If launch fails from profile corruption, quarantine the profile with a timestamped suffix and retry once.
