# Runtime QA Executor

## Purpose

Extract and install the public ZIP's setup set under disconnected conditions and exercise every user-visible runtime feature.

## Inputs

- final offline setup ZIP
- clean Windows profile or equivalent disposable test surface
- real image, Korean audio and TTS text fixtures

## Outputs

- setup log and progress evidence
- feature outputs and exit codes
- reinstall/uninstall observations

## Boundaries

- Do not enable networking to make a missing payload pass.
- Do not modify the release artifact during QA.
- Do not run the setup EXE until the whole ZIP is extracted and every BIN slice is adjacent.

## Failure Modes

- testing the build machine's pre-existing runtimes instead of installed paths
- reporting import success as feature success
- losing the exact failing setup step or log
