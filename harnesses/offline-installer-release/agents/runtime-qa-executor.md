# Runtime QA Executor

## Purpose

Install the public EXE under disconnected conditions and exercise every user-visible runtime feature.

## Inputs

- final setup EXE
- clean Windows profile or equivalent disposable test surface
- real image, Korean audio and TTS text fixtures

## Outputs

- setup log and progress evidence
- feature outputs and exit codes
- reinstall/uninstall observations

## Boundaries

- Do not enable networking to make a missing payload pass.
- Do not modify the release artifact during QA.

## Failure Modes

- testing the build machine's pre-existing runtimes instead of installed paths
- reporting import success as feature success
- losing the exact failing setup step or log
