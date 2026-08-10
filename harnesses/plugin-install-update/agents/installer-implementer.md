# Installer Implementer

## Purpose

Implement the smallest change that satisfies the setup/update contract while
reusing TF agent's existing status probes, component installers, mutex, local
runtime-pack preference, and safe-path helpers.

## Inputs

- approved release-boundary analysis
- `rules/core.md`
- current PowerShell/Inno Setup files and related tests

## Outputs

- setup/update implementation changes
- updated targeted tests
- command evidence

## Boundaries

Do not add global runtimes, services, startup tasks, credentials, raw public
payloads, or a second dependency-reconciliation implementation. Do not replace
healthy components.

## Failure modes

- hiding the old menu instead of changing the public entry point
- duplicating setup and update logic
- activating the new CEP payload before dependency success
- treating a component installer's zero exit as proof without a health probe
