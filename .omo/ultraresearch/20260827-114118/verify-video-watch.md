# Verification: supplied YouTube video

## Method

- `$watch:claude-video` preflight ran. `yt-dlp`, FFmpeg and Deno were installed through winget.
- Watch run downloaded `video.en.vtt` but YouTube returned HTTP 403 for the video stream twice; no further yt-dlp retries were made.
- The VTT was parsed with the bundled `transcribe.py` using UTF-8 output.
- Chrome then opened the public video and visually inspected timecoded scenes at 04:08, 04:20, 04:42, 06:22, 07:52, 08:45-08:57, 12:13-12:35.

## Directly observed UI

- Empty state: guide bubble plus step buttons `① 마스크 가져오기` and disabled `② 모션으로 변환`.
- Imported state: `다시 가져오기`, enabled `모션으로 변환`, tracked clip name, mask dropdown, keyframe count.
- Applied Items checkboxes: `위치`, `비율 조정`, `회전`.
- Options: `현재 시점 기준으로 고정`, `역추적 안정화`, `변형 효과에 적용`.
- Reverse stabilization forces Position/Scale/Rotation on and locks current-time fixation.
- Perspective-tracked import shows `모퉁이 고정에 적용`, disables the ordinary items/options, and instructs the user to add Video Effects > Distort > Corner Pin first.
- Native Premiere tracker wrench menu visibly contains Position, Scale, Rotation, Perspective.

## Verdict

- CONFIRMED: the panel/button/state structure and chapter workflow described in the synthesis are grounded in both downloaded caption timestamps and visual browser evidence.
- PARTIAL: the bundled watch script could not itself extract JPEG frames because YouTube blocked the video stream; browser screenshots supplied the visual stream instead.

