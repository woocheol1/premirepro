# 무음 편집 워크플로우 참조

이 문서는 현재 저장소의 "무음 제거" 구현을 근거로, 다른 프로그램에서 재구현할 수 있는 형태로 정리한 참조 문서다. 현재 구현은 Adobe Premiere Pro CEP 패널 구조에 묶여 있지만, 핵심 도메인 로직은 "오디오 분석 -> 무음 구간 후보 생성 -> 사용자 검토 -> 타임라인 범위 삭제"로 일반화할 수 있다.

## 1. 개요

### 목적

무음 편집 기능은 활성 시퀀스의 A1 오디오 클립을 분석해 사용자가 지정한 dB 기준 이하로 일정 시간 이상 지속되는 구간을 찾고, 사용자가 유지하지 않기로 한 구간을 타임라인에서 제거한다.

현재 구현은 자동 일괄 적용이 아니라 검토 기반 워크플로우다. 사용자는 먼저 오디오 클립을 불러오고, 선택한 클립을 스캔한 뒤, 감지된 무음 구간 중 유지할 구간만 체크한다. 체크되지 않은 구간이 제거 대상이다.

### 입력

- 활성 Premiere Pro 시퀀스
- A1 오디오 클립 목록
- 로컬 미디어 파일 경로
- 무음 감지 옵션
  - `thresholdDb`
  - `minDuration`
  - `padding`
  - `scope`
  - `ripple`
- 선택된 제거/유지 구간

### 출력

- 스캔 결과: 타임라인 기준 무음 후보 구간 목록
- 사용자 검토 결과: 제거할 구간 목록과 유지할 구간 목록
- 적용 결과: 제거된 구간 수, 제거된 총 길이, 조정된 클립 수, 처리 순서, 오류 목록

### 현재 구현 상태

README에는 "automatic silence removal"이 아직 계획된 항목으로 남아 있지만, 실제 코드에는 패널 UI, ffmpeg 스캔, 검토 목록, host-side 적용 로직, 회귀 테스트가 존재한다. 따라서 이 문서는 README 문구보다 현재 코드 구현을 우선 근거로 삼는다.

근거 위치:

- 기본값: `client/silence-ui-model.js:13`, `client/index.js:38`
- UI: `client/index.html:1372`
- 클라이언트 스캔/검토/적용: `client/index.js:11478`, `client/index.js:11723`, `client/index.js:12596`, `client/index.js:13243`
- Host 타깃/적용: `host/index.jsx:711`, `host/index.jsx:1380`, `host/index.jsx:1943`
- 회귀 테스트: `tests/silence-ui-model.test.js`, `tests/panel-regressions.test.js:1800`

## 2. 전체 워크플로우

```mermaid
flowchart TD
  A[사용자: 무음 제거 탭] --> B[기준값 확인 또는 세부 설정 변경]
  B --> C[클립 확인]
  C --> D[Host: 활성 시퀀스의 오디오 클립 수집]
  D --> E[A1 클립만 대상화]
  E --> F[UI: 선택 대상 표시]
  F --> G[선택 클립 스캔]
  G --> H[Host: 선택 대상의 최신 미디어 경로 재확인]
  H --> I[Client: ffmpeg silencedetect 실행]
  I --> J[stderr에서 silence_start/end 파싱]
  J --> K[소스 시간 -> 타임라인 시간 변환]
  K --> L[padding 적용 및 가까운 구간 병합]
  L --> M[UI: 무음 구간 검토 목록 표시]
  M --> N{사용자가 유지할 구간 체크}
  N --> O[적용 요청]
  O --> P[Host: 시퀀스/대상/범위 재검증]
  P --> Q[Host: 프레임 스냅 및 razor cut]
  Q --> R[Host: 대상 A1 및 연결 영상 클립 제거]
  R --> S[UI: 적용 결과 표시]
```

### 단계별 설명

1. **설정 단계**
   - 기본값은 `-35 dB`, `0.5초 이상`, `앞뒤 0.3초 유지`다.
   - 세부 설정에서 dB 기준, 최소 무음 길이, padding, 분석 범위, ripple 여부를 변경할 수 있다.
   - 설정이 바뀌면 기존 스캔 preview는 stale 처리되어 다시 스캔해야 한다.

2. **클립 선택 단계**
   - 클라이언트가 `PremiereAgent.listSilenceTargets(...)`를 호출한다.
   - host script는 활성 시퀀스의 오디오 클립을 훑고, 현재 워크플로우에서는 A1(`audioTrackIndex === 0`)만 대상으로 반환한다.
   - A2 이상 오디오는 강제 삭제 위험 때문에 제외된다.

3. **스캔 단계**
   - 선택된 대상은 적용 직전이 아니라 스캔 직전에 다시 `resolveSilenceTargets`로 확인한다.
   - 클라이언트는 로컬 Node 연동과 `ffmpeg`를 사용해 각 대상 클립의 소스 구간을 분석한다.
   - `ffmpeg`는 `silencedetect` 필터를 사용하고, 출력 파일은 만들지 않는다.

4. **검토 단계**
   - 감지된 구간은 클립별로 그룹화되어 표시된다.
   - 각 구간의 체크박스는 "유지"를 뜻한다. 체크되지 않은 구간이 제거 대상이다.
   - 행을 누르면 해당 타임라인 위치로 seek한다.
   - 자막 결과가 있으면 무음 구간 앞/뒤 자막 문맥을 표시할 수 있다.

5. **적용 단계**
   - 클라이언트는 스캔 때 사용한 설정과 현재 설정의 signature를 비교한다.
   - 다르면 적용하지 않고 preview를 버린 뒤 재스캔을 요구한다.
   - host script는 활성 시퀀스가 바뀌지 않았는지 확인하고, 각 범위가 원래 스캔한 대상 클립과 겹치는지 검증한다.
   - 범위는 뒤에서 앞으로 처리한다.
   - Premiere QE razor API로 시작/끝점을 자른 뒤, 내부 클립을 `clip.remove(ripple ? 1 : 0, 1)`로 제거한다.

### Agent/CLI와의 관계

`bridge/server.js`에는 `/silence` recipe가 있지만, 이는 "무음 제거 계획"을 설명하도록 하는 지침이다. 현재 실제 편집 적용은 패널 UI와 `host/index.jsx`의 `PremiereAgent.applySilenceRanges` 경로가 담당한다. bridge recipe도 host action runner가 성공을 보고하기 전에는 적용 완료라고 말하지 말라고 명시한다.

## 3. 핵심 로직

### 3.1 대상 선택

현재 무음 제거의 편집 대상은 A1 오디오 클립이다.

- host는 전체 오디오 트랙을 읽은 뒤 `primaryAudioTargets`로 `audioTrackIndex === 0`만 남긴다.
- 기본 선택 규칙은 `selectedOrFirst`다.
  - 선택된 A1 클립이 있으면 선택 클립을 우선한다.
  - 선택된 A1 클립이 없으면 첫 번째 A1 클립을 사용한다.
- `selectedOnly`는 선택된 클립이 없으면 오류를 낸다.
- `firstAudio`는 첫 번째 A1 클립만 사용한다.

초기 목록 조회는 빠르게 하기 위해 미디어 경로를 포함하지 않는다. 스캔 직전 `resolveSilenceTargets`에서 선택 대상을 최신 상태로 다시 찾고 로컬 미디어 경로를 포함한다.

### 3.2 ffmpeg 무음 감지

현재 분석 명령은 다음 형태다.

```text
ffmpeg -hide_banner -nostdin
  [-ss {sourceIn}]
  [-t {sourceOut - sourceIn}]
  -i {mediaPath}
  -af asetpts=PTS-STARTPTS,silencedetect=noise={thresholdDb}dB:d={minDuration}
  -f null -
```

확인된 동작:

- 분석은 클라이언트 CEP Node 환경에서 실행된다.
- `silencedetect` 결과는 `stderr`에서 읽는다.
- `silence_start`와 `silence_end`를 파싱한다.
- `silence_duration`이 있고 start가 누락되면 `end - duration`으로 보정한다.
- 마지막 무음이 끝나지 않은 상태로 남으면 `{ start, end: null }`로 처리한다.
- split/source-in 구간을 분석할 때 `-ss`와 `-t`로 소스 범위를 제한하고, 결과 시간에 `sourceIn` offset을 다시 더한다.

확인 필요:

- 별도 sample rate, channel downmix, loudness normalization, RMS window 크기는 코드에서 명시하지 않는다. ffmpeg `silencedetect` 기본 동작에 의존한다.

### 3.3 소스 구간을 타임라인 구간으로 변환

ffmpeg 결과는 소스 파일 시간 기준이다. 이를 타임라인 위치로 변환한다.

1. 감지 범위를 대상 클립의 `sourceIn`/`sourceOut` 안으로 clamp한다.
2. 감지 범위가 클립 시작 또는 끝에 닿았는지 판단한다.
   - 시작 허용 오차: `sourceIn + 0.03초`
   - 끝 허용 오차: `sourceOut - 0.03초`
3. 내부 무음에는 padding을 적용한다.
   - 시작에 닿으면 앞 padding을 적용하지 않는다.
   - 끝에 닿으면 뒤 padding을 적용하지 않는다.
4. padding 후 길이가 너무 짧아지면 버린다.
   - 기준: `max(0.03, minDuration - padding * 2)`
5. 소스/타임라인 길이 비율로 타임라인 위치를 계산한다.
6. 범위에 `targetId`, `targetIds`, `sourceClip`, `sourceClips`를 붙인다.

### 3.4 병합 조건

같은 대상 클립의 가까운 무음 구간은 병합한다.

동적 병합 간격:

```text
mergeGap = max(0.15, min(0.8, max(0.6, padding * 2)))
```

현재 기본값 `padding = 0.3`에서는 `mergeGap = 0.6초`다.

병합 조건:

- 다음 구간의 시작이 이전 구간의 끝 + `mergeGap` 이하
- 두 구간의 대상 키가 같음
  - 우선 `targetIds`
  - 없으면 `sourceClips`

### 3.5 검토 상태

각 감지 구간은 다음 상태를 가진다.

- `checked === true`: 유지할 구간
- `checked !== true`: 제거할 구간

즉, 기본 상태에서는 모든 감지 구간이 제거 후보가 된다. 사용자는 보존해야 하는 무음만 체크한다.

주의:

- 화면에서 특정 클립을 클릭하면 review 목록은 그 클립에 맞는 구간만 보여준다.
- 하지만 적용 대상 수집은 `state.silencePreview.ranges` 전체에서 체크 상태를 읽는다.
- 테스트는 `selectedSilenceRanges()`가 `visibleSilenceRanges()`만 쓰지 않도록 고정한다. 화면 필터와 실제 적용 대상이 분리되어 있다는 뜻이다.

### 3.6 적용 로직

host 적용 단계는 다음 방어 규칙을 가진다.

1. 적용 요청 범위 수가 `maxRanges`를 넘으면 즉시 실패한다.
2. 범위를 시작 시간 내림차순으로 정렬한다.
3. 현재 활성 시퀀스의 `sequenceKey`가 스캔 당시와 같은지 확인한다.
4. 각 범위를 시퀀스 프레임에 snap한다.
5. 각 범위가 원래 스캔 대상 클립과 여전히 겹치는지 확인한다.
6. QE razor API로 범위 끝을 자른다.
7. 시작점이 클립 시작에 닿지 않았으면 시작점도 자른다.
8. 범위 내부에 있는 대상 A1 클립과 연결된 video track item을 수집한다.
9. `clip.remove(ripple ? 1 : 0, 1)`로 제거한다.
10. 성공한 구간 수, 제거 시간, 조정된 클립 수를 누적한다.

현재 구현은 수동으로 뒤쪽 클립을 이동하지 않는다. gap close는 Premiere의 ripple remove에 맡긴다.

### 3.7 비동기와 취소

스캔은 비동기이며 취소 가능하다.

- 스캔마다 `silenceScanRunId`가 증가한다.
- 취소 시 cancel token에 `cancelled = true`를 기록한다.
- 실행 중인 ffmpeg child process가 있으면 `kill()`한다.
- host resolve Promise도 `silenceCancelablePromise`로 감싼다.
- 늦게 도착한 scan callback은 run id가 맞지 않으면 취소 오류로 처리한다.

## 4. 기본값 및 설정값

| 항목 | 값 | 단위 | 의미 | 사용 위치 | 재구현 기준 |
|---|---:|---|---|---|---|
| 무음 감지 임계값 | `-35` | dB | 이 값 이하를 무음 후보로 본다 | UI 기본값, ffmpeg `silencedetect=noise` | 말소리와 배경음 사이 여유가 큰 일반 편집 기본값으로 사용 가능 |
| 임계값 범위 | `-70` ~ `-10` | dB | UI clamp 범위 | dB range/number input, payload clamp | 너무 민감한 값과 너무 둔감한 값을 막는 UI 제한 |
| 최소 무음 길이 | `0.5` | 초 | 이 시간 이상 지속되는 무음만 감지 | ffmpeg `d=` 옵션 | 짧은 숨/자음 사이 공백 삭제를 막는 보수값 |
| 최소 무음 길이 범위 | `0.05` ~ `10` | 초 | UI clamp 범위 | input, payload clamp | 숏폼/강의 등 도메인별 조정 가능 |
| 앞뒤 여유 | `0.3` | 초 | 내부 무음 구간 제거 시 양쪽에 남길 시간 | source->timeline 변환 | 말 끝/호흡이 잘리지 않도록 하는 핵심 UX 값 |
| 앞뒤 여유 범위 | `0` ~ `3` | 초 | UI clamp 범위 | input, payload clamp | 빠른 컷은 낮추고 자연스러운 컷은 높인다 |
| 분석 범위 | `selectedOrFirst` | enum | 선택 A1 우선, 없으면 첫 A1 | UI select, host default target | 자동 fallback이 있는 안전 기본값 |
| 선택 범위 옵션 | `selectedOnly`, `firstAudio` | enum | 선택 클립만 또는 첫 A1만 | UI select, host target selection | 명시적 제어가 필요한 앱에서 노출 |
| ripple 삭제 | `true` | boolean | 삭제 뒤 뒤쪽 클립을 당길지 여부 | UI checkbox, host `clip.remove` | 컷다운 목적이면 기본 true |
| 분석 레이어 정리 | `true` | boolean | payload/signature에 포함 | 숨김 checkbox | 현재 코드에서 실제 host 적용 로직 없음 |
| 자동 적용 | 없음 | - | 스캔 후 자동 삭제하지 않음 | UI 검토 후 버튼 적용 | 사용자 검토를 기본으로 권장 |
| 미리보기/review | 있음 | - | 감지 구간을 적용 전 목록화 | `state.silencePreview` | 파괴적 편집 전 필수 단계로 권장 |
| 최대 적용 범위 수 | `5000` | 개 | 한 번에 적용 가능한 제거 구간 수 | client/host maxRanges | 과도한 조작 방지. 초과 시 실패 처리 |
| 병합 기본 간격 | `0.6` | 초 | 가까운 무음 구간 병합 기준의 기본값 | `SILENCE_RANGE_MERGE_GAP_SECONDS` | padding과 함께 동적으로 계산 |
| 병합 간격 하한/상한 | `0.15` / `0.8` | 초 | 동적 병합 간격 clamp | `silenceRangeMergeGap` | 과병합/미병합 방지 |
| 클립 목록 timeout | `5분` | ms | host target list 호출 제한 | `SILENCE_TARGET_TIMEOUT_MS` | host 상태 불량 대비 |
| 대상 resolve timeout | `10분` | ms | 미디어 경로 재확인 제한 | `SILENCE_RESOLVE_TIMEOUT_MS` | 긴 프로젝트 대비 |
| ffmpeg scan timeout | `24시간` | ms | 긴 원본 스캔 허용 | `SILENCE_SCAN_TIMEOUT_MS` | 멀티아워 원본을 고려한 값 |
| host apply timeout | `12분` | ms | host action 기본 제한 | `HOST_ACTION_TIMEOUT_MS` | 실제 편집 적용 제한 |
| seek timeout | `8초` | ms | 구간 행 클릭 시 타임라인 이동 제한 | `HOST_SEEK_TIMEOUT_MS` | UI 반응성 유지 |
| 리뷰 패널 기본 폭 | `320` | px | 왼쪽 target panel 폭 | layout localStorage | 220~520px 범위로 clamp |
| 자막 앞/뒤 문맥 표시 | `true` / `true` | boolean | 무음 구간 주변 자막 표시 | layout localStorage | 둘 다 false가 되면 after를 true로 되돌림 |
| 출력/저장 경로 | 없음 | - | 무음 분석은 별도 출력 파일을 만들지 않음 | ffmpeg `-f null -` | 편집 결과만 타임라인에 반영 |

기본값 저장소:

- 기능 기본값: `localStorage["premiereAgent.featureDefaults"]`
- 레이아웃 기본값: `localStorage["premiereAgent.silenceLayout"]`

이전 기본값 조합은 몇 가지 하드코딩된 조건에서 현재 기본값으로 되돌린다. 확인된 legacy 조합:

- `silenceDb=-35`, `minSilence=0.35`, `silencePadding` 없음
- `silenceDb=-35`, `minSilence=0.5`, `silencePadding=0.8`
- `silenceDb=-30`, `minSilence=0.5`, `silencePadding=0.25`
- `silenceDb=-45`, `minSilence=0.5`, `silencePadding=0.25`

ffmpeg 탐색 순서:

1. `PREMIERE_AGENT_FFMPEG`
2. `FFMPEG_PATH`
3. 관리형 ffmpeg 폴더
4. PATH의 `where ffmpeg` 또는 `which ffmpeg`
5. fallback 명령명 `ffmpeg.exe` 또는 `ffmpeg`

fallback 명령명이 실제로 없으면 spawn 단계에서 실패한다.

## 5. 데이터 구조와 입출력

### 옵션

```json
{
  "thresholdDb": -35,
  "scope": "selectedOrFirst",
  "minDuration": 0.5,
  "padding": 0.3,
  "ripple": true,
  "cleanupAnalysisLayer": true
}
```

### 대상 클립

```json
{
  "id": "a0-c1-s10000-e15000",
  "sequenceKey": "active-sequence-key",
  "sequenceName": "Sequence 01",
  "sequenceFrameDuration": 0.033333,
  "audioTrackIndex": 0,
  "audioTrackName": "A1",
  "clipIndex": 1,
  "clipName": "Narration",
  "nodeId": "premiere-node-id",
  "mediaPath": "C:/Media/narration.wav",
  "fileName": "narration.wav",
  "selected": true,
  "timelineStart": 10,
  "timelineEnd": 15,
  "sourceIn": 0,
  "sourceOut": 5,
  "duration": 5,
  "linkedVideoTrackIndices": [0]
}
```

### ffmpeg 중간 결과

```json
{
  "sourceRanges": [
    { "start": 1.2, "end": 2.1 },
    { "start": 4.6, "end": null }
  ]
}
```

`end: null`은 감지된 무음이 분석 구간 끝까지 이어졌다는 뜻이다.

### 타임라인 무음 구간

```json
{
  "id": "silence-range-0",
  "checked": false,
  "start": 11.5,
  "end": 12.2,
  "timelineStart": 11.5,
  "timelineEnd": 12.2,
  "sourceStart": 1.5,
  "sourceEnd": 2.2,
  "targetId": "a0-c1-s10000-e15000",
  "targetIds": ["a0-c1-s10000-e15000"],
  "sourceClip": "Narration",
  "sourceClips": ["Narration"],
  "touchesTimelineStart": false,
  "touchesTimelineEnd": false
}
```

### Preview 상태

```json
{
  "options": {
    "thresholdDb": -35,
    "scope": "selectedOrFirst",
    "minDuration": 0.5,
    "padding": 0.3,
    "ripple": true,
    "cleanupAnalysisLayer": true
  },
  "targets": [],
  "ranges": [],
  "detectedRanges": 0,
  "truncated": false
}
```

현재 코드에서 `truncated`는 항상 false로 유지되는 경로가 확인된다. 과거 제한 로직 흔적으로 보이며, 실제 scan 결과를 자르는 로직은 없다.

### 적용 요청

```json
{
  "options": {
    "thresholdDb": -35,
    "scope": "selectedOrFirst",
    "minDuration": 0.5,
    "padding": 0.3,
    "ripple": true,
    "cleanupAnalysisLayer": true,
    "maxRanges": 5000
  },
  "sequenceKey": "active-sequence-key",
  "targets": [],
  "target": null,
  "ranges": [],
  "detectedRanges": 12,
  "keptRanges": 2,
  "truncated": false
}
```

### 적용 결과

```json
{
  "thresholdDb": -35,
  "minDuration": 0.5,
  "padding": 0.3,
  "detectedRanges": 12,
  "removedRanges": 10,
  "removedDuration": 24.382,
  "clipsTouched": 14,
  "layersTouched": 14,
  "shiftedClips": 0,
  "gapFixes": 10,
  "processingOrder": "back-to-front",
  "sourceClip": "3 clips",
  "mediaPath": "",
  "keptRanges": 2,
  "truncated": false,
  "errors": []
}
```

## 6. 예외 처리와 엣지 케이스

| 상황 | 현재 동작 | 재구현 가이드 |
|---|---|---|
| Premiere host 감지 실패 | UI에서 host 없음 오류를 표시하고 scan/apply 중단 | 편집 어댑터 연결 상태를 선검사 |
| 활성 시퀀스 없음 | host `requireActiveSequence` 계열에서 실패 | 사용자에게 프로젝트/시퀀스 선택 요구 |
| 오디오 클립 없음 | 목록은 비어 있고 scan 대상 없음 | "분석할 오디오 없음" 상태를 명확히 표시 |
| 선택 전용인데 선택 없음 | host가 선택된 오디오 클립을 요구하는 오류 | fallback 없는 모드는 명확한 오류 |
| A2 이상 오디오 | 현재 무음 제거 대상에서 제외, warning 표시 | 다중 트랙 지원 전에는 제거하지 않는 것이 안전 |
| 로컬 미디어 경로 없음 | resolve 후 `missingMediaPath`로 표시하고 scan 제외 | 링크 끊김/생성 미디어/프록시 상태를 별도 처리 |
| 동일 소스가 여러 조각으로 분할됨 | 같은 track/source group이 여러 part면 scan disabled | 여러 조각을 따로 분석하려면 source range별 정확한 매핑 필요 |
| sourceIn이 있는 단일 조각 | `-ss`/`-t`로 bounded scan 가능 | source offset 보정 필수 |
| ffmpeg 없음 또는 실행 실패 | spawn 오류를 scan 실패로 표시 | 설치 검사와 경로 설정 UI 제공 권장 |
| 전체가 음성 | 감지 구간 0개, 적용 버튼 비활성 | 정상 빈 결과로 처리 |
| 전체가 무음 | 시작/끝 padding 없이 거의 전체 클립 제거 후보 가능 | 전체 삭제 전 별도 확인 UX 권장 |
| 너무 짧은 무음 | ffmpeg `d=` 또는 padding 후 길이 필터에서 제외 | 최소 삭제 길이를 별도 옵션화 가능 |
| 설정 변경 후 적용 | preview 폐기 후 재스캔 요구 | analysis signature 저장 필수 |
| 활성 시퀀스 변경 | host가 `sequenceKey` mismatch로 적용 차단 | destructive apply 전 대상 재검증 필수 |
| target identity 누락 | host가 삭제 차단 | range마다 target id를 반드시 보존 |
| target과 range 불일치 | host가 해당 range를 건너뛰고 오류 기록 | 삭제 전 overlap validation 필수 |
| 제거 범위 과다 | client/host가 5000개 초과를 실패 처리 | 초과 시 일부 적용보다 실패가 안전 |
| razor 실패 | 해당 range 오류 기록 후 계속 | 부분 성공 결과와 오류 목록을 표시 |
| 취소 | cancel token, child kill, run id invalidation | 긴 분석에는 취소와 late-callback 무효화 필수 |
| undo | host fallback은 있으나 패널에는 silence undo 버튼 없음 | undo를 제공하려면 명확한 상태/범위 관리 필요 |

## 7. 다른 프로그램용 재구현 가이드

### 권장 아키텍처

```text
UI Layer
  - settings form
  - target list
  - scan progress/cancel
  - review list
  - apply result

Host/Timeline Adapter
  - listAudioTargets()
  - resolveTargets()
  - seekTimeline()
  - applyRangeDeletes()

Audio Analyzer
  - detectSilences(mediaPath, options, sourceRange)
  - parse analyzer output

Domain Logic
  - mapSourceToTimeline()
  - applyPadding()
  - mergeRanges()
  - summarizeRanges()
  - validateApplyPayload()

Persistence
  - feature defaults
  - layout/review preferences
```

### 적당한 기술 스택 예시

- UI: React 또는 Vue
- 로컬 앱: Electron 또는 Tauri
- 오디오 분석:
  - FFmpeg/ffprobe: 현재 구현과 가장 유사
  - Web Audio API: 브라우저 기반 앱에 적합하나 대용량 파일 처리와 코덱 지원에 주의
  - Python librosa/pydub: 서버/로컬 작업 큐에 적합
- 백엔드/작업 큐:
  - Node.js: ffmpeg process 제어와 Electron 통합에 적합
  - Python: 오디오 분석 실험과 batch 처리에 적합
- 편집 어댑터:
  - Premiere CEP/UXP/ExtendScript
  - DaVinci Resolve scripting
  - 자체 timeline model

### 반드시 유지할 핵심 도메인 규칙

1. 분석 결과는 원본 소스 시간이므로 반드시 timeline 시간으로 변환한다.
2. padding은 내부 무음에만 적용하고, 클립 시작/끝에 닿은 무음은 다르게 처리한다.
3. destructive apply 전에 사용자가 review할 수 있어야 한다.
4. review 기준은 명확해야 한다. 현재 구현처럼 `checked = keep`이면 UI 문구도 그에 맞춰야 한다.
5. 적용 직전에도 대상 시퀀스와 target identity를 재검증한다.
6. 삭제는 뒤에서 앞으로 처리하거나, 편집 엔진의 ripple 연산을 신뢰할 수 있는 방식으로 처리한다.
7. 긴 분석은 진행률, 취소, timeout, stale callback 방어가 필요하다.

### 교체 가능한 어댑터

| 영역 | 현재 구현 | 교체 가능 방식 |
|---|---|---|
| UI | CEP HTML/JS | React, Vue, Svelte |
| Host bridge | `cs.evalScript("PremiereAgent.*")` | HTTP bridge, native addon, app scripting API |
| 오디오 분석 | ffmpeg `silencedetect` | Web Audio RMS, librosa, pydub, custom VAD |
| 편집 적용 | Premiere QE razor + `clip.remove` | 자체 timeline model, Resolve API, EDL/XML 생성 |
| 설정 저장 | localStorage | SQLite, JSON config, app settings |

## 8. 의사코드

### 기본값 로딩

```pseudo
DEFAULTS = {
  silenceDb: -35,
  minSilence: 0.5,
  silencePadding: 0.3
}

function loadDefaults(storage):
  stored = storage.get("featureDefaults") or {}
  if stored matches knownLegacyDefaults:
    return DEFAULTS

  return {
    silenceDb: clampNumber(stored.silenceDb, DEFAULTS.silenceDb, -70, -10),
    minSilence: clampNumber(stored.minSilence, DEFAULTS.minSilence, 0.05, 10),
    silencePadding: clampNumber(stored.silencePadding, DEFAULTS.silencePadding, 0, 3)
  }
```

### 무음 분석

```pseudo
function scanSilence(targets, options, cancelToken):
  resolvedTargets = host.resolveTargets(targets, options)
  scannableTargets = filter target where target.mediaPath exists and target.scanDisabled is false

  allRanges = []

  for target in scannableTargets:
    throwIfCancelled(cancelToken)

    sourceSilences = ffmpegSilencedetect(
      mediaPath = target.mediaPath,
      thresholdDb = options.thresholdDb,
      minDuration = options.minDuration,
      sourceIn = target.sourceIn,
      sourceOut = target.sourceOut
    )

    timelineRanges = mapSourceSilencesToTimeline(sourceSilences, target, options)
    allRanges.append(timelineRanges)

  merged = mergeTimelineRanges(allRanges, mergeGapFor(options.padding))
  return assignIdsAndDefaultRemoveState(merged)
```

### 소스 무음 구간을 타임라인 구간으로 변환

```pseudo
function mapSourceSilencesToTimeline(sourceRanges, target, options):
  sourceSpan = max(0.001, target.sourceOut - target.sourceIn)
  timelineSpan = max(0.001, target.timelineEnd - target.timelineStart)
  scale = timelineSpan / sourceSpan

  result = []

  for source in sourceRanges:
    rawStart = max(target.sourceIn, source.start)
    rawEnd = source.end is null ? target.sourceOut : min(target.sourceOut, source.end)

    touchesStart = rawStart <= target.sourceIn + 0.03
    touchesEnd = source.end is null or rawEnd >= target.sourceOut - 0.03

    start = rawStart + (touchesStart ? 0 : options.padding)
    end = rawEnd - (touchesEnd ? 0 : options.padding)

    if end <= start:
      continue

    if end - start < max(0.03, options.minDuration - options.padding * 2):
      continue

    timelineStart = target.timelineStart + (start - target.sourceIn) * scale
    timelineEnd = target.timelineStart + (end - target.sourceIn) * scale

    if timelineStart and timelineEnd are inside target timeline bounds:
      result.push({
        timelineStart,
        timelineEnd,
        sourceStart: start,
        sourceEnd: end,
        targetId: target.id,
        targetIds: [target.id],
        sourceClip: target.clipName or target.fileName,
        checked: false,
        touchesTimelineStart: touchesStart,
        touchesTimelineEnd: touchesEnd
      })

  return mergeTimelineRanges(result, mergeGapFor(options.padding))
```

### 병합

```pseudo
function mergeGapFor(padding):
  safePadding = max(0, padding or 0)
  return max(0.15, min(0.8, max(0.6, safePadding * 2)))

function mergeTimelineRanges(ranges, gap):
  sorted = sort ranges by timelineStart ascending
  merged = []

  for current in sorted:
    previous = last(merged)

    if previous exists
       and current.timelineStart <= previous.timelineEnd + gap
       and targetKey(current) == targetKey(previous):
      previous.timelineEnd = max(previous.timelineEnd, current.timelineEnd)
      previous.sourceEnd = max(previous.sourceEnd, current.sourceEnd)
      previous.targetIds = unique(previous.targetIds + current.targetIds)
      previous.sourceClips = unique(previous.sourceClips + current.sourceClips)
    else:
      merged.push(current)

  return merged
```

### 적용

```pseudo
function applySilence(preview, currentOptions):
  if preview is empty:
    fail("scan first")

  if signature(preview.options) != signature(currentOptions):
    discard preview
    fail("settings changed; rescan")

  rangesToRemove = preview.ranges where checked != true

  if rangesToRemove.length == 0:
    fail("nothing to remove")

  if rangesToRemove.length > 5000:
    fail("too many ranges")

  payload = {
    sequenceKey: sequenceKeyFrom(preview.targets),
    targets: preview.targets,
    ranges: rangesToRemove,
    options: currentOptions plus { maxRanges: 5000 }
  }

  return host.applySilenceRanges(payload)
```

### Host-side 삭제

```pseudo
function hostApplySilenceRanges(payload):
  sequence = requireActiveSequence()
  assertSequenceKeyMatches(sequence, payload.sequenceKey)

  ranges = normalize(payload.ranges)
  sort ranges by start descending

  for range in ranges:
    start = snapToFrame(sequence, range.start)
    end = snapToFrame(sequence, range.end)

    if end <= start:
      continue

    if !rangeOverlapsOriginalTarget(range, payload.targets):
      recordError()
      continue

    if not range.touchesTimelineEnd:
      razorTargetTracks(sequence, range, end)
    else:
      tryRazorEndOrAllowTailSkip()

    if not range.touchesTimelineStart:
      razorTargetTracks(sequence, range, start)

    items = collectTargetTrackItems(sequence, range, start, end)

    if items is empty and range touches boundary:
      retry with small tolerance expansion

    remove items with ripple flag

  return stats
```

## 9. 검증 체크리스트

### 단위 테스트

- 기본값이 `-35`, `0.5`, `0.3`인지 확인한다.
- `checked === true`가 유지, `checked !== true`가 제거로 집계되는지 확인한다.
- 같은 target id/source clip의 가까운 구간만 병합되는지 확인한다.
- `padding`이 클립 내부 무음에는 적용되고 시작/끝에 닿은 무음에는 과도하게 적용되지 않는지 확인한다.
- `end: null` 무음이 sourceOut까지 이어지는 것으로 처리되는지 확인한다.
- sourceIn/sourceOut이 있는 클립에서 `-ss`, `-t`, offset 보정이 맞는지 확인한다.

### UI/상태 테스트

- 단계 탭이 `settings`, `select`, `scan`, `review` 순서인지 확인한다.
- 설정 변경 후 기존 preview가 폐기되는지 확인한다.
- 선택 대상이 없으면 apply 버튼이 비활성인지 확인한다.
- 모든 구간을 유지로 체크하면 적용이 차단되는지 확인한다.
- 취소 버튼이 ffmpeg process를 종료하고 late callback을 무시하는지 확인한다.
- 특정 클립을 클릭해 range list를 필터링해도 실제 적용 대상은 전체 preview range에서 계산되는지 확인한다.

### Host 적용 테스트

- A2 이상 트랙이 있어도 A1만 대상이 되는지 확인한다.
- 연결된 video track item이 함께 잘리고 삭제되는지 확인한다.
- 적용 시 active sequence가 바뀌면 삭제가 차단되는지 확인한다.
- target id가 없는 range는 삭제가 차단되는지 확인한다.
- target clip과 겹치지 않는 range는 삭제되지 않는지 확인한다.
- 범위가 5000개를 넘으면 일부 적용이 아니라 실패하는지 확인한다.
- 삭제 순서가 back-to-front인지 확인한다.
- ripple on/off가 `clip.remove` 인자에 반영되는지 확인한다.
- 시작 무음과 끝 무음에서 불필요한 razor failure가 전체 작업을 막지 않는지 확인한다.

### 샘플 미디어 시나리오

- 전체 음성 클립: 감지 구간 0개
- 짧은 숨이 많은 말소리: 최소 길이 미만 무음은 제외
- 시작 1초 무음: 시작 boundary 처리
- 끝 1초 무음: 끝 boundary 처리
- 전체 무음 클립: 전체 제거 후보로 표시
- 여러 A1 클립: 각 target id 유지
- A2에만 오디오 있음: 현재 workflow에서는 제거 대상 없음
- 연결 영상이 있는 A1 클립: audio/video 동시 처리 확인

## 10. 현재 구현에서 일반화할 때 주의할 점

### 현재 프로그램에 묶인 부분

- CEP 패널과 `CSInterface.evalScript`
- `PremiereAgent` ExtendScript bridge
- Premiere QE razor API
- Premiere track item의 `clip.remove` 동작
- A1-only 정책
- `localStorage` 기반 설정 저장
- 자막 결과(`state.subtitleResult.processedEntries`)와의 UI 연동

### 분리해야 할 부분

다른 프로그램으로 옮길 때는 아래처럼 분리하는 것이 좋다.

```text
순수 로직
  - options validation
  - ffmpeg stderr parsing
  - source->timeline mapping
  - padding and merge
  - range summary
  - apply payload validation

교체 가능 어댑터
  - media path resolver
  - timeline target enumerator
  - timeline seek
  - cut/delete/ripple executor
  - settings persistence
  - progress/cancel transport
```

### 확인된 제한

- 현재 무음 제거 apply는 A1 중심이다. 다중 오디오 트랙 전체 삭제는 구현되어 있지 않다.
- `cleanupAnalysisLayer`는 payload와 signature에는 있지만 실제 host cleanup 동작은 확인되지 않는다.
- 분석 sample rate, channel handling, loudness normalization은 명시되어 있지 않다.
- 패널에는 silence undo 버튼이 없다. host fallback undo는 존재하지만 사용자 워크플로우에 노출되지 않는다.
- README의 "planned" 문구와 실제 코드 구현이 불일치한다. 문서를 갱신할 때는 실제 기능 상태를 다시 확인해야 한다.

### 권장 개선 포인트

- A1-only 정책을 계속 유지할지, 다중 트랙을 명시적으로 지원할지 결정한다.
- 전체 무음 클립 삭제 전에는 추가 확인을 넣는 것이 안전하다.
- ffmpeg 실행 전 버전/경로 검사를 UI에 명확히 표시한다.
- `cleanupAnalysisLayer`를 실제로 쓰지 않는다면 제거하거나 이름을 바꾼다.
- 분석 엔진을 교체할 수 있도록 `detectSilences()` 인터페이스를 분리한다.
- 편집 적용은 항상 dry-run 또는 preview 결과를 먼저 만들고, apply는 검증된 payload만 받게 한다.

