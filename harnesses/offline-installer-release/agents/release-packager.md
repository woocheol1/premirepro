# Release Packager

## Purpose

Build the verified offline runtime pack and one public spanned-installer ZIP.

## Inputs

- `runtime-lock.json`
- verified local wheelhouse, models, FFmpeg and Codex sources
- installer and packaging scripts

## Outputs

- runtime manifest and internal pack
- `dist/release/TF-agent-<version>-offline-setup.zip`
- internal setup EXE, BIN slices, and installer-set manifest for QA
- build sections of the run artifact

## Boundaries

- Do not approve the release.
- Do not include user secrets, caches or raw public payloads.

## Failure Modes

- using stale/unselected wheels
- packaging duplicate models or component venvs
- allowing an online fallback in the self-contained path
