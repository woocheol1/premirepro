# Wave 2: Runtime/package inventory

## Key findings

- Current installer bootstraps rather than bundles FFmpeg/Python/models; public Inno payload contains panel/native plugin only.
- runtime-lock pins versions and some archive hashes but lacks license metadata, wheel hashes, model provenance, notices, and SBOM identity.
- Package verifier requires scripts/docs and blocks sensitive payloads but does not positively verify third-party notices.
- A local visual model would require explicit source/version/license/hash/size/cache metadata and a separately verified optional runtime pack.
- Existing auto-edit provenance JSON is a useful pattern for a future runtime/model provenance manifest.

## Evidence

- runtime-lock.json:2-21
- install-ffmpeg.ps1:18-86
- install-whisperx.ps1:49-401
- verify-premiere-agent-package.ps1:9-63,177-235,344-366
- installer/TF-agent.iss:41-49
- client/auto-edit-provenance.json:13-27

## EXPAND

- Model/SBOM/notice/runtime-pack leads are implementation prerequisites only if a local model is selected; cloud MVP does not add them.

