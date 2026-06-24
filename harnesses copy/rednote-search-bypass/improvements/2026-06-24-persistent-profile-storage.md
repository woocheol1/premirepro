# Improvement Proposal: Persistent Profile Video Search And Storage Guard

## Trigger

The product-search workflow moved from guest-only suggestion capture to a user-owned persistent Rednote profile that can collect authenticated video cards.

## Problem

Persistent Chromium profiles can accumulate cache, shader cache, service worker cache, and Crashpad data. Deleting the whole profile would break login state, while doing nothing causes avoidable disk growth.

## Change Applied

- Added authenticated video-card evidence as a first-class harness path.
- Added profile storage maintenance rules and QA checks.
- Added safe cleanup targets that exclude `Cookies`, `Local Storage`, and `IndexedDB`.
- Recorded implementation paths for the TFstudio app collector and frontend panel.
- Updated latest status with `gprompt-omo` and Rednote validation results.

## Acceptance Criteria

- Exact Rednote note titles are claimed only from authenticated card payloads.
- Guest suggestions remain labeled as inferred search intelligence.
- Profile maintenance never exports or deletes auth state.
- Harness validation passes after the update.
