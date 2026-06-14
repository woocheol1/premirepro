# Cross Feature Timeout Risk Matrix

| 기능 | 관련 파일/함수 | timeout 값 | timeout 시 kill | output/result recovery | 진행 상태 UI | 실패 후 재시도 | 위험도 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AI편집 계획 생성 | `client/index.js` `generateAiEditPlan`, `client/ai-edit-codex-adapter.js` | soft 8m, hard 30m | hard에서만 kill | Codex output file recovery 있음 | 단계/status 있음 | `finally` busy 해제 | low |
| Frame AI imagegen2 | `client/index.js` `generateFrameAiImage` | soft 10m, hard 45m | hard에서만 kill | output PNG 검증 후 recovery/polling 있음 | 단계/status/pending output 있음 | `finally` busy 해제 | low |
| 자막 Codex 보정/번역 | `client/index.js` `runCodexCli`, `runSubtitleCodexTask` | 기존 8m hard -> soft 8m, hard 30m | 기존 즉시 kill -> hard에서만 kill | 추가됨: `--output-last-message` file recovery | Codex status/stage 있음 | `finally` busy 해제 | high -> low |
| 유틸리티 챕터 Codex 분석 | `client/index.js` `analyzeUtilityChapterMarkers` | 기존 8m hard -> soft 8m, hard 30m | 기존 즉시 kill -> hard에서만 kill | 추가됨: output file recovery | utility status 있음 | `finally` busy 해제 | high -> low |
| 유틸리티 자막 제거 Codex 영역 분석 | `client/index.js` `analyzeUtilitySubtitleAreas` | 기존 8m hard -> soft 8m, hard 30m | 기존 즉시 kill -> hard에서만 kill | 추가됨: output file recovery | progress/status 있음 | `finally` busy 해제 | high -> low |
| TTS 음성 생성 | `client/index.js` `runGpuTts` | 기존 30m hard -> soft 30m, hard 60m | 기존 즉시 kill -> hard에서만 kill | 추가됨: WAV header/size recovery | progress/status 있음 | `finally` busy 해제 | medium -> low |
| WhisperX 자막 전사 | `client/index.js` `runWhisperx` | 기존 90m hard -> soft 90m, hard 180m | 기존 즉시 kill -> hard에서만 kill | 추가됨: SRT 발견 시 recovery | progress/status 있음 | `finally` busy 해제 | medium -> low |
| 자막용 ffmpeg 오디오 믹스 | `client/index.js` `extractSubtitleRangeAudio` | 기존 12m hard -> soft 12m, hard 30m | hard에서 kill | 정상 종료 후 WAV 검증 | subtitle status 있음 | 상위 `finally` busy 해제 | medium -> low |
| 유틸리티 자막 제거 ffmpeg 렌더/샘플 | `client/index.js` `extractUtilitySubtitleRemovalFrameSamples`, `runUtilitySubtitleRemovalFfmpeg` | 기존 12m hard -> soft 12m, hard 30m | hard에서 kill | 정상 종료 후 output 검증 | progress/status 있음 | `finally` busy 해제 | medium -> low |
| 무음 스캔 ffmpeg | `client/index.js` `runFfmpegSilencedetect` | 24h | timeout/cancel에서 kill | range callback 기반, cancel token 있음 | progress/cancel 있음 | finally/cancel path 있음 | low |
| 미디어 검색/다운로드 | `client/index.js` `mediaRequestJson`, `downloadUrlToFile` | search 25s, download 5m socket timeout | request destroy | partial file cleanup 있음 | busy/status 있음 | finally busy 해제 | low |
| 멀티캠 분석/적용 | `client/index.js` `analyzeMulticamSpeakers`, `host/index.jsx` | host 12m, ffmpeg silence path 24h | host eval timeout only | review data validation 있음 | status/review list 있음 | finally busy 해제 | low-medium |
| host action 호출 일반 | `client/index.js` `hostJsonCall`, `host/index.jsx` actions | 8s-12m | child process 없음 | parseHostResult validation | 각 기능 status 있음 | 대부분 finally busy 해제 | low-medium |

## Confirmed Root-Cause Class

- `client/index.js` 내부 subtitle/utility Codex runner가 AI편집 전용 adapter와 별도로 남아 있어, 기존 8분 timeout에서 곧바로 `child.kill()` 후 실패 처리했다.
- 공통 `runProcess()`는 soft timeout 개념이 없어 TTS/WhisperX/FFmpeg 같은 PC 성능 의존 작업에서 “계속 처리 중” 상태를 UI에 전달할 방법이 없었다.
- 일부 생성 경로는 실제 결과 파일이 생겼더라도 timeout 예외가 먼저 올라오면 실패 UI로 남을 수 있었다.
