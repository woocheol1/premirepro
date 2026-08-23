# Sample Tasks

## Happy Path

Build the current version, disconnect networking, install it into a clean Windows profile, run every feature smoke, and return the EXE hash plus installed size.

## Corrupt Pack Edge Case

Modify one byte in an internal QA copy of a bundled model, assemble a non-public test installer, and confirm setup stops at manifest verification with the exact relative path before any installation or download.

## Reinstall Case

Create a harmless user setting and project marker, reinstall the same EXE, verify healthy components are skipped, then uninstall and confirm both markers remain.

## Near Miss

Do not select this harness for a panel-only CSS or copy change unless that change is being prepared for a public installer release.
