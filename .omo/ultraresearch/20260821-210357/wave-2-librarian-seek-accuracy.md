# Wave 2: Frame-seek accuracy

## Key findings

- Input -ss seeks to a demuxer seek point; default accurate mode decodes and trims/discards pre-roll.
- Product semantics must be explicit: first frame at/after timestamp, nearest frame, or prior frame.
- VFR must use decoded presentation timestamps such as best_effort_timestamp_time, never nominal fps arithmetic.
- QA should compare fast and accurate seek against a sequential software-decode oracle using timestamp plus decoded-frame hashes.
- Hardware decode can change pixels; use software decode for the oracle and perceptual hashes only for cross-decoder comparisons.

## Sources

- https://ffmpeg.org/ffmpeg.html
- https://github.com/FFmpeg/FFmpeg/blob/40000d0f5bd6f2ddd162db1131f8a832ea04d64f/fftools/ffmpeg_demux.c#L1290-L1295
- https://github.com/FFmpeg/FFmpeg/blob/40000d0f5bd6f2ddd162db1131f8a832ea04d64f/fftools/ffmpeg_opt.c#L140-L148
- https://www.ffmpeg.org/ffprobe-all.html

## EXPAND

- LEAD: choose player/frame-result timestamp semantics - WHY: implementation QA depends on it - ANGLE: product contract.
- Other corpus/decoder/randomized leads are deferred to implementation QA after the contract is selected.

