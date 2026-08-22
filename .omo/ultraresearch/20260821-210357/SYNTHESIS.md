# Ultraresearch Synthesis: 영상 입력·프레임 이해·연결 재생

Workers: 27 research lanes | Waves: 3 | Sources: 69 unique URLs | Verifications: managed runtime, synthetic media execution, targeted repository tests

## Executive summary

결론은 **구현 가능하며, 현재 프로젝트가 이미 필요한 기반의 상당 부분을 갖고 있다**입니다. Library에는 폴더 선택, 폴더 스캔, 다양한 영상 확장자 분류, 썸네일 생성, 카드 호버 영상 재생, MOV 호환 프록시, Premiere 프로젝트 가져오기와 타임라인 삽입이 이미 존재합니다. 관리형 FFmpeg/ffprobe도 설치·상태관리되고 있어, 기본 메타데이터와 프레임 추출 MVP에는 새 런타임이 필요하지 않습니다.

실제 신규 기능은 세 덩어리입니다.

1. 단일·다중 파일 선택을 기존 폴더 Library 흐름에 추가한다.
2. ffprobe와 시간 기반 프레임/장면 추출로 “기술 정보”와 “무슨 영상인지”를 구조화한다.
3. 결과의 시간 구간을 클릭하면 패널 프록시를 그 시점부터 재생하고, 별도 동작으로 Premiere Source Monitor/프로젝트/타임라인에 연결한다.

가장 안전한 제품 순서는 **로컬 기본 분석 → 선택적 클라우드 의미 분석 → 선택적 로컬 AI**입니다. 처음부터 대형 로컬 VLM을 넣으면 설치 크기, GPU 호환성, 모델 라이선스, 성능 리스크가 급격히 커집니다.

## “어떤 영상인지”의 세 수준

| 수준 | 결과 | 기술 | 난이도 |
|---|---|---|---|
| 기술 식별 | 컨테이너, 코덱, 길이, 해상도, FPS/VFR, 오디오, 회전, HDR 정보 | ffprobe | 낮음 |
| 시각 요약 | 대표 프레임, 장면 구간, OCR, 인물/사물/행동 후보, 짧은 설명 | FFmpeg 장면 점수 또는 PySceneDetect + 이미지/VLM | 중간 |
| 시간적 이해 | “언제 무엇이 일어나는지”, 대사·화면 결합, 하이라이트/유사 장면 | 장면 그래프 + transcript + VLM/video API | 높음 |

컨테이너와 코덱은 분리해 다뤄야 합니다. MP4/MOV라는 확장자를 인식해도 내부 코덱·프로필을 현재 빌드가 디코딩하지 못할 수 있습니다. [FFmpeg format/codec documentation](https://ffmpeg.org/general.html)

## 현재 프로젝트에서 확인된 재사용 지점

- Library는 폴더 입력을 이미 받습니다: [client/index.html](F:/CursorDevelopment/app/premirepro/client/index.html:845), [client/index.js](F:/CursorDevelopment/app/premirepro/client/index.js:12414).
- 현재 영상 분류 목록은 MP4, MOV, AVI, MXF, MKV, WebM, MTS/M2TS, R3D, BRAW 등을 포함합니다: [client/index.js](F:/CursorDevelopment/app/premirepro/client/index.js:175). 다만 “목록에 있음”은 실제 디코딩 성공과 다릅니다.
- 폴더 스캔 결과는 path/name/ext/kind/relativePath/folder/size/modifiedAt 형태로 정규화됩니다: [client/index.js](F:/CursorDevelopment/app/premirepro/client/index.js:13231).
- 카드 호버 재생과 썸네일 흐름이 존재합니다: [client/index.js](F:/CursorDevelopment/app/premirepro/client/index.js:14970), [client/index.js](F:/CursorDevelopment/app/premirepro/client/index.js:15778).
- MOV는 30초 H.264/yuv420p/faststart 프록시로 변환하는 fallback이 있습니다: [client/index.js](F:/CursorDevelopment/app/premirepro/client/index.js:15536).
- 가져오기와 타임라인 삽입은 기존 host action으로 처리됩니다: [host/index.jsx](F:/CursorDevelopment/app/premirepro/host/index.jsx:7049), [host/index.jsx](F:/CursorDevelopment/app/premirepro/host/index.jsx:7157).
- Source Monitor에서 imported ProjectItem을 여는 기존 함수가 있습니다: [host/index.jsx](F:/CursorDevelopment/app/premirepro/host/index.jsx:5846). 공식 API는 파일 경로를 직접 여는 openFilePath도 제공합니다. [Adobe SourceMonitor reference](https://ppro-scripting.docsforadobe.dev/general/sourcemonitor/)

현재 단일·다중 “파일 선택” Library 소스가 없다는 점이 핵심 UI gap입니다. CEP의 showOpenDialogEx 또는 ExtendScript File.openDialog multiSelect로 추가할 수 있습니다. [SHA-pinned Adobe CEP sample](https://github.com/Adobe-CEP/CEP-Resources/blob/ab5e4e3e53a42fad08e1225a22a991bb1ffe73f6/CEP_7.x/Samples/CEP_HTML_Test_Extension-7.0/html/NativeFunction.html#L2531-L2568)

## 권장 아키텍처

    단일/다중 파일 또는 폴더
            |
            v
    bounded scan + 파일 fingerprint
            |
            v
    ffprobe metadata --------------------+
            |                             |
            v                             v
    시간/장면 기반 대표 프레임        호환 MP4 preview proxy
            |                             |
            v                             v
    선택형 visual provider          즉시 패널 재생/seek
            |
            v
    timestamped scene graph
            |
            +--> 결과 카드/검색/필터
            +--> 클릭 시 정확한 패널 재생
            +--> Premiere Source Monitor/가져오기/타임라인 연결

분석 job은 ExtendScript가 아니라 Node-enabled CEP 쪽에 두는 것이 현재 구조와 맞습니다. ffprobe/FFmpeg child process는 기존 silence analysis의 timeout/cancel/stale-run 패턴을 재사용하고, Premiere DOM 변경만 host/index.jsx로 보냅니다.

권장 상태는 discovered, probing, sampling, analyzing, proxying, ready, partial, failed, cancelled입니다. 영상 하나가 실패해도 폴더 전체를 중단하지 않고 항목별 오류를 남겨야 합니다.

결과 스키마는 최소한 다음을 가져야 합니다.

- asset: source fingerprint, path, size, mtime, probe metadata, status/error
- scene: startMs/endMs, representative-frame timestamp/path/hash, caption, OCR, objects/actions, transcript span, confidence
- provenance: extraction method, FFmpeg version, provider/model/version, policy version
- playback: original path, verified proxy path, requested start/end time

점진적 JSONL 이벤트와 최종 scene graph를 병행하는 패턴은 UI 진행 표시와 부분 결과에 적합합니다. 다만 참조 OSS 구현의 비원자적 캐시·부족한 취소 처리는 그대로 복사하면 안 됩니다. [SHA-pinned schema](https://github.com/vonzelle-vzt/vzt-video-intel/blob/5f06020822528244f8e4f059acb70bc4b2dd5200/src/schema/types.ts#L8-L107)

## 재생 전략

분석 가능성과 패널 직접 재생 가능성은 별도입니다.

- MP4 H.264/AAC: 가장 안전한 직접 재생 fast path
- MOV H.264/AAC: 조건부 직접 재생, 실패 시 proxy
- HEVC, ProRes, MXF, 10-bit, alpha, 특수 오디오: ffprobe/FFmpeg 분석은 가능해도 CEP HTMLVideoElement 직접 재생은 불안정하므로 verified H.264 proxy 사용
- Blob URL과 Range 지원은 전송/seek를 개선하지만 없는 코덱을 추가하지 않습니다. [Chromium media formats](https://www.chromium.org/audio-video/), [MDN HTMLMediaElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement)

현재 프록시 구현은 temp → rename의 원자성은 있지만 FFmpeg 종료 코드와 파일 존재만 봅니다. 제품화 전에는 ffprobe로 video stream, codec, pix_fmt, dimensions, positive duration을 확인하고, 생성 전후 원본 size/mtime을 비교하고, 취소 시 child/temp를 정리해야 합니다.

결과 시점으로 정확히 점프하는 것은 패널 player의 currentTime이 가장 안정적입니다. 현재 CEP 공개 SourceMonitor API에는 open/play/getPosition은 있지만 정확한 setPosition이 없습니다. Premiere UXP의 setPosition은 26.3+입니다. 따라서 초기 버전은:

1. 결과 클릭: verified panel proxy를 startMs부터 즉시 재생
2. Premiere에서 열기: Source Monitor에 원본/ProjectItem 열기
3. 정확한 Premiere Source Monitor 위치 이동: UXP 26.3+ 경로 또는 향후 별도 설계

로 분리하는 것이 안전합니다. Adobe sample의 QE scrubbing API는 내부/비공개이므로 제품 기반으로 쓰지 않는 편이 맞습니다. [Adobe pinned sample](https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L2847-L2858)

## 의미 분석 선택지

### 권장 MVP: 로컬 추출 + 선택적 클라우드 이미지 분석

FFmpeg로 장면/대표 프레임을 로컬에서 만들고 timestamp와 transcript를 함께 보내면 업로드량과 비용을 줄이고 provider를 교체하기 쉽습니다. OpenAI/Anthropic은 일반 direct-video 입력을 가정하지 않고 sampled-frame provider로 취급해야 합니다. Gemini는 direct video 이해가 가능하고 Azure Video Indexer는 편집용 timestamped insight가 강하지만, 보관정책·지역·비용·한도는 구현 시점에 다시 확인해야 합니다. [Gemini video understanding](https://ai.google.dev/gemini-api/docs/video-understanding), [Azure Video Indexer insights](https://learn.microsoft.com/en-us/azure/azure-video-indexer/insights-overview)

### 로컬/offline 옵션

- FFmpeg scene score: 추가 runtime 없이 가장 빠른 baseline
- PySceneDetect: cut/fade/adaptive detection이 필요한 detailed mode
- CLIP/SigLIP + OCR + Whisper: 검색 가능한 저비용 local index
- Qwen2.5-VL 3B/7B: GPU가 있는 사용자의 선택적 상세 reasoning
- TransNetV2: 정확도 지향 optional worker, MVP에는 runtime 부담이 큼

PySceneDetect는 의미를 이해하는 모델이 아니라 전환점 탐지기입니다. 대형 VLM은 optional runtime pack으로 분리해야 하며 installer에 넣지 않는 것이 현재 배포 정책과 맞습니다. [PySceneDetect](https://github.com/Breakthrough/PySceneDetect/blob/131c5f60c9d40dd8fd281941d9b10a6a44fed4cc/README.md), [Qwen2.5-VL](https://github.com/QwenLM-corp/Qwen2.5-VL/blob/96588727e44c78b25ba03ea03b8e12f7e64fd0da/README.md)

## 기대 효과와 활용

효과가 큰 순서는 다음과 같습니다.

1. 촬영본/아카이브 ingest triage: 영상을 열어보지 않고 기술 정보와 대표 장면을 먼저 파악
2. 자연어/시각 검색: “야간 도로”, “제품 로고가 보이는 장면”, “사람이 웃는 장면” 후보 찾기
3. 인터뷰·강의: transcript와 화면을 같이 묶어 인용구와 관련 화면으로 즉시 이동
4. 대체 테이크/B-roll 탐색: 비슷한 장면 후보 비교
5. 하이라이트 후보: 행동·음성·장면 변화를 조합해 검토 대상 구간 제시
6. OCR/자막/접근성 보조: 화면 텍스트, 자막 초안, audio-description 검토 포인트
7. 연속성·브랜드·컴플라이언스 보조: 근거 프레임과 timecode를 남기는 후보 로그

가장 중요한 UX 원칙은 AI 결과를 “판정”이 아니라 “검토 후보”로 표시하는 것입니다. Adobe도 현재 Premiere에서 local media intelligence/visual search를 제공하므로, 차별점은 import 전 외부 폴더 분석, 구조화된 scene 결과, provider 선택, evidence frame, 정확한 재생 연결, custom workflow에 있어야 합니다. [Adobe Media Intelligence](https://helpx.adobe.com/premiere/desktop/organize-media/file-organization/media-intelligence-and-search-panel.html)

## 리스크와 대응

- 대형 폴더: bounded queue, page/streaming scan, item-level timeout, cancel/resume
- junction/symlink/SMB: MVP는 reparse-like directory를 기본 skip하고 authoritative rescan 사용; 정확한 FILE_ID_128/무손실 watcher는 native helper가 필요
- VFR: frame index/fps 계산 금지, decoded PTS 기준
- HDR/rotation/alpha: probe metadata와 rendered frame QA를 별도로 수행
- 잘못된 AI 설명: confidence, provider/model, evidence frame, 수정/재분석 제공
- cloud privacy: 기본 OFF, provider/region/예상 byte/retention/deletion 고지, OS secure credential storage, local purge
- cache: source size/mtime + stream info + sampler/model/policy version, temp write + validate + atomic rename
- 배포: 현재 관리형 FFmpeg는 실행 검증 결과 --enable-gpl --enable-version3 --enable-static입니다. optional runtime pack으로 재배포하기 전 GPL/notice/source 의무와 코덱 관련 별도 검토가 필요합니다. [FFmpeg legal](https://ffmpeg.org/legal.html)
- 유지보수: client/index.js는 현재 약 35,887줄입니다. 신규 기능은 별도 probe/job/schema/provider 모듈로 두고 monolith에 장기 로직을 더하지 않는 편이 안전합니다.

## 단계별 권장 범위

### 1단계: 기본 검사 MVP

- 단일/다중 파일 + 폴더 입력
- ffprobe metadata
- 균등/시간 기반 대표 프레임
- 항목별 progress/error/cancel
- verified H.264 preview proxy
- 결과 카드와 패널 정확시점 재생
- Premiere import/Source Monitor 연결

새 runtime 불필요. 난이도 중간.

### 2단계: 의미 요약

- 장면 추출
- sampled-frame provider adapter
- transcript temporal join
- timestamped scene result
- cloud consent/credential/cache/deletion

난이도 중상.

### 3단계: 검색 가능한 카탈로그

- durable job/checkpoint
- scene/OCR/transcript/embedding index
- moved/offline/stale source handling
- incremental re-analysis

난이도 높음.

### 4단계: 완전 로컬 AI

- PySceneDetect/CLIP/OCR/Qwen optional component
- CPU/GPU tier
- model provenance, SBOM, notices, optional runtime pack

난이도 매우 높음.

## Verification

직접 관리형 FFmpeg 8.0.1의 version/buildconf/license와 ffprobe를 실행했습니다. 합성 H.264 MP4와 ProRes MOV를 생성하고 두 파일 모두 probe와 1초 프레임 추출에 성공했습니다. 기존 Library hover preview/MOV proxy 관련 테스트 3개와 영상 확장자 host 분류 테스트 1개도 통과했습니다.

아직 확인하지 못한 것은 실제 Premiere/CEP 화면에서의 사용자 시나리오, 실촬영 VFR/HDR/MXF/손상 파일 corpus, GPU별 local model 속도입니다. 따라서 구현 시 Manual QA gate는 실제 Premiere에서 파일·폴더 선택 → 분석 → 결과 클릭 재생 → Source Monitor/가져오기까지 관찰해야 합니다.

## Contradictions resolved

- “확장자를 인식하면 재생도 된다”: 거짓. probe/decoder/browser playback은 별도 capability입니다.
- “Blob URL이면 ProRes/MXF도 재생된다”: 거짓. Blob은 transport일 뿐 decoder를 추가하지 않습니다.
- “장면 감지는 영상 의미 이해다”: 거짓. cut/fade detector는 expensive VLM 입력을 줄이는 전처리입니다.
- “FFmpeg는 LGPL이니 그대로 배포하면 된다”: 현재 관리형 build에는 적용되지 않습니다. 실제 build는 GPL-enabled static입니다.
- “폴더 watcher면 항상 최신 상태다”: CEP/Node 버전과 Windows/SMB 특성상 watcher는 hint이며 rescan이 권위 원본이어야 합니다.

## Gaps

- Cloud provider의 정확한 가격/한도/보관정책은 provider 선택 시점에 재검증해야 합니다.
- local VLM의 실제 latency/VRAM은 목표 하드웨어와 frame budget으로 benchmark해야 합니다.
- 코덱 특허/재배포 결론은 기술 조사만으로 확정할 수 없습니다.

## Expansion trace

- Wave 1: 코드베이스 4축 + 외부 기술/제품/OSS 10축
- Wave 2: 실제 FFmpeg build, seek accuracy, media corpus, setup/license/privacy/filesystem
- Wave 3: CEP filesystem 한계, progressive schema, desktop child-process precedent, scene detector 비교, proxy validation
- Convergence: unchecked research leads 0; 남은 항목은 제품 선택 또는 구현 QA
