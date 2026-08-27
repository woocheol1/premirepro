# Sample Tasks

## Happy Path

Build the current version with `build-offline-split-installer.ps1`, confirm `dist/release` contains one offline setup ZIP, disconnect networking, extract the whole ZIP into a clean Windows profile, run only its setup EXE, execute every feature smoke, and return the ZIP hash, entry hashes, and installed size.

## Corrupt Pack Edge Case

Modify one byte in an internal QA copy of a bundled model, assemble a non-public test installer, and confirm setup stops at manifest verification with the exact relative path before any installation or download.

## Reinstall Case

Create a harmless user setting and project marker, reinstall from the same extracted setup set, verify healthy components are skipped, then uninstall and confirm both markers remain.

## Near Miss

Do not select this harness for a panel-only CSS or copy change unless that change is being prepared for a public installer release.
