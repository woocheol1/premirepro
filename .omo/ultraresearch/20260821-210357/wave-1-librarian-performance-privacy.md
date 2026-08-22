# Wave 1: Performance, scale, and privacy

## Key findings

- Use staged analysis: enumerate, probe, cheap sampling/scene detection, then expensive OCR/embeddings/VLM only on selected frames.
- Cache identity must include canonical source identity, size/mtime, stream data, FFmpeg/model/policy versions; exact and perceptual duplicate detection are distinct.
- Folder jobs need bounded queues, item/phase progress, cooperative cancellation, per-file timeouts, atomic partial writes, and resumability.
- Network media, reparse points, corrupt files, and files changed during analysis require explicit classifications and policies.
- Privacy default should be local-only; extracted frames, OCR, embeddings, paths, and timestamps are sensitive derived data. Cloud upload requires explicit scoped consent and deletion controls.

## Sources

- https://ffmpeg.org/ffmpeg-filters.html
- https://learn.microsoft.com/en-us/windows/win32/fileio/obtaining-directory-change-notifications
- https://datatracker.ietf.org/doc/html/rfc8089
- https://onnxruntime.ai/docs/performance/tune-performance/threading.html
- https://www.nist.gov/privacy-framework/privacy-framework

## EXPAND

- LEAD: benchmark matrix across storage, codecs, scale, hardware, and cold/warm cache - WHY: performance is workload-specific - ANGLE: QA plan.
- LEAD: reparse-point and mutation threat model - WHY: cycles/stale paths/security - ANGLE: Windows filesystem.
- LEAD: privacy consent/deletion UX - WHY: media and derived artifacts are sensitive - ANGLE: provider and cache lifecycle.

