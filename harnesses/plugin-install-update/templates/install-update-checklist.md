# Install and Update Checklist

## First install

- [ ] Setup starts automatic reconciliation without a numbered component menu.
- [ ] Every declared component produces a final state.
- [ ] Healthy components are skipped.
- [ ] Missing applicable components install in dependency order.
- [ ] Unsupported GPU components are explicitly `NOT_APPLICABLE`.
- [ ] Codex login is requested only when authentication is missing or expired.
- [ ] A newly created or half-created Supertonic venv has working pip before
      package installation and is repaired without manual deletion.
- [ ] TTS readiness verifies CUDAExecutionProvider, Supertonic CUDA sessions,
      and the fixed sample manifest rather than package presence alone.
- [ ] Final status is reprinted after all steps.

## Update

- [ ] Update requires an existing TF agent installation.
- [ ] Update contains a complete verified CEP payload but no managed runtime
      environment, model, cache, FFmpeg archive, or credential payload.
- [ ] Plugin-only update preserves every runtime receipt.
- [ ] New or stale requirements use the shared reconciler.
- [ ] Dependency failure preserves the previously active CEP payload.
- [ ] Re-running the same update performs no runtime reinstall.

## Packaging

- [ ] Setup and update use separate staging and output lanes.
- [ ] Both versions match `CSXS/manifest.xml`.
- [ ] Both final files are under `dist/release` with SHA-256 recorded.
- [ ] Raw folders and ZIP payloads are not public.
- [ ] Optional runtime pack, if requested, is separate and license/secret checked.
- [ ] No machine-specific absolute path or secret is packaged.

## QA

- [ ] All automated matrix scenarios pass in isolated roots.
- [ ] Installer parser/build/test suite passes.
- [ ] Fresh setup is observed on a disposable Windows profile or VM.
- [ ] Plugin-only update is observed in Premiere and preserves settings/login.
- [ ] TTS tab status reports ready and one short managed-engine synthesis works.
- [ ] Artifact sizes, hashes, logs, and manual evidence are stored in the run.
