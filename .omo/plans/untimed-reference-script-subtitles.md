# untimed-reference-script-subtitles - Work Plan

## TL;DR (For humans)
<!-- Fill this LAST, after the detailed plan below is written, so it summarizes the REAL plan. -->
<!-- Plain English for a non-engineer: NO file paths, NO todo numbers, NO wave/agent/tool names. -->

**What you'll get:** 자막 생성 전에 기존 대본을 선택적으로 붙여넣고, 사용자가 기능을 켠 경우에만 음성 인식 결과와 대본을 비교해 고유명사·전문용어·숫자 등의 교정 후보를 보여주는 기능입니다. 생성된 문장은 큰 행 단위 버튼으로 쉽게 나누거나 다음 문장과 합칠 수 있고, 노출 시간은 선택한 자막 하나 또는 현재 결과 전체에 초 단위로 적용할 수 있습니다.

**Why this approach:** 기존 자막 생성은 기본값과 실행 경로를 그대로 유지해야 하므로 참고 대본은 기본 OFF로 격리합니다. 문장 편집과 노출 시간 변경은 이미 검증된 자막 편집·SRT 저장 경계를 재사용하고, 시작 시간은 유지한 채 끝 시간만 다음 자막과 영상 범위 안에서 조정해 겹침을 막습니다.

**What it will NOT do:** 대본을 음성 인식 프롬프트로 주입하거나 두 번째 음성 인식을 실행하지 않습니다. 대본에만 있는 문장을 자막으로 추가하지 않으며, 참고 대본 제안은 타임코드를 바꾸지 않습니다. 별도 노출 시간 도구만 사용자가 명시적으로 적용한 현재 자막 버전의 종료 시간을 바꾸고, 시작 시간 이동이나 자막 겹침은 허용하지 않습니다.

**Effort:** XL
**Risk:** High - 비동기 대본 분석뿐 아니라 분할·결합 후 인덱스 변경, 단일·일괄 종료 시간 조정, variant/history/SRT 동기화와 실제 Premiere 결과를 함께 검증해야 합니다.
**Decisions to sanity-check:** 참고 대본은 기본 OFF·세션 전용·항목별 수동 적용이고, 노출 시간은 0.2~30초 범위에서 현재 선택 자막 또는 현재 결과 전체에 적용합니다. 시작 시간은 고정하고 다음 자막 시작과 영상 끝에서 자동 제한하며, 확장형 이중 음성 인식은 제외합니다.

Your next move: 이 계획으로 구현을 시작하거나, 구현 전에 고정밀 계획 검토를 추가로 실행할 수 있습니다. Full execution detail follows below.

---

> TL;DR (machine): XL/High; additive default-OFF reference-script analysis, easier word-boundary split/next-caption merge, active-or-all duration editing with fixed starts and overlap-safe end clamping, unchanged WhisperX/Premiere contracts, TDD plus browser and real Premiere QA.

## Scope
### Must have

- 자막 생성 설정의 `자막 생성` 버튼 바로 앞에 별도 opt-in 체크박스 `subtitleReferenceScriptEnabled`를 추가한다. 최초 로드와 새 시퀀스의 기본값은 반드시 OFF이며, 대본 붙여넣기만으로 활성화하지 않는다.
- 체크박스가 ON일 때만 textarea, 글자 수, 도움말, 지우기 버튼을 활성화한다. `Generate` 클릭 시 `{ enabled, text, ownerKey, runToken }`을 한 번에 snapshot하며, `enabled !== true`이면 snapshot의 `text`는 빈 문자열로 강제한다.
- OFF+empty와 OFF+nonempty는 reference analyzer 호출이 0회여야 하며, 현재 `subtitlePayload()` 값, managed-worker request, direct CLI arguments, WhisperX 실행 수, processed captions/timings, history serialization 및 Premiere caption payload가 변경 전과 deep-equal이어야 한다.
- ON+valid에서만 현재 WhisperX와 reflow가 완료된 후 reference 분석을 추가한다. WhisperX는 계속 unhinted audio-only 단일 pass이고 그 결과가 유일한 음성 기준선이다.
- 참고 대본은 NFC 정규화, BOM 제거, CRLF/CR을 LF로 통일, 양끝 공백 제거 후 분석한다. 원문 제한은 정규화 전 50,000 Unicode code points이며, 정규화 후 빈 값과 초과 입력은 reference 분석만 건너뛰고 기존 자막 생성은 계속한다.
- 신규 `client/subtitle-reference-model.js`는 raw WhisperX JSON과 현재 processed captions를 읽는 pure CommonJS/브라우저 모듈로 만든다. 기존 `client/subtitle-ng-model.js`의 word/result shape는 변경하지 않고, word score가 필요하면 ON 실행의 분석 sidecar에서만 `0..1|null`로 읽는다.
- 언어별 외부 NLP 의존성을 추가하지 않는다. 공백 기반 단어와 명시적 Hangul/Japanese/CJK 범위를 처리하는 결정론적 토큰화, unique exact anchors, LIS 단조 경로, bounded local alignment만 사용한다.
- 정렬 상수는 코드와 테스트에서 한 곳에 고정한다: 양쪽 gap 최대 64 tokens, DP 최대 65,536 cells, 제안 구간당 1 ASR token -> 1 reference token 치환만 허용, 좌우 각각 1개 이상의 exact anchor가 8 tokens 이내, 전체 anchor coverage 최소 0.35. 삽입·삭제·재정렬·anchor 없는 span은 제안하지 않는다.
- suggestion의 confidence는 `alignment-high|alignment-medium`으로만 부르고 audio confidence라고 표시하지 않는다. ASR word score는 순위 보조값일 뿐 reference 치환의 음향 증거로 간주하지 않는다.
- 고유명사·전문용어·띄어쓰기·동음이의어·숫자는 검수 후보로 표시할 수 있지만 자동 반영하지 않는다. 숫자/단위 표기가 다르면 `number-sensitive` 경고를 붙이고, 음성에 없는 reference-only 문장이나 토큰을 새 caption으로 만들지 않는다.
- 제안은 `processed` single-language preview에서만 해당 caption 아래에 `현재 인식 -> 대본 후보`, 주변 문맥, 정렬 신뢰도와 함께 표시한다. corrected/translated/bilingual preview에서는 숨기고 Apply를 disabled하며 processed로 전환하라는 안내를 표시한다. 사용자는 항목별 `적용` 또는 `무시`만 할 수 있고 일괄 자동 적용은 제공하지 않는다.
- 적용 직전 current owner/run/result/variant=`processed`, entries fingerprint와 original caption text가 제안 생성 당시와 같은지 확인한다. 적용은 `commitSubtitlePreviewEntries(...,{source:"reference-suggestion"})`로 해당 caption text만 변경하고 caption count/order/start/end를 전후 deep-equal로 재검증한다. 이 source는 적용된 suggestion만 targeted lifecycle로 마감하고 전체 재분석을 호출하지 않는다. 이미 편집된 stale suggestion은 거부한다.
- 현재 수동 Codex 보정은 사용자가 별도로 실행할 때만 ON 실행의 monotonic matched excerpt를 최대 2,000 code points까지 `referenceContext`로 받을 수 있다. OFF/invalid/stale/no-match에서는 기존 prompt 문자열이 byte-for-byte 동일해야 하며 unmatched reference 문장은 전달하지 않는다.
- raw reference, matched excerpts, suggestions는 sequence-owner-key별 메모리에만 보관하고 `subtitlePayload`, worker/CLI request, `generatedSubtitleResult.options`, history JSON, backup, localStorage, 로그, 오류 문자열, Premiere payload에 넣지 않는다. 사용자가 적용한 최종 caption text만 기존 history 저장 규칙을 따른다.
- 세션 생명주기를 고정한다: 새 owner는 OFF/empty, 같은 owner로 돌아오면 해당 panel session의 draft와 enabled 상태만 복원, clear는 OFF+empty+analysis 제거, cancel은 draft/checkbox는 유지하되 run analysis를 게시하지 않음, panel unload는 모든 raw reference를 제거한다. 다른 owner의 대본이나 suggestion을 절대 복사하지 않는다.
- ON 분석 실패, low coverage, 정규화 후 빈 값, 초과 입력은 비차단 경고와 함께 audio-only 결과를 게시한다. ASR 자체 실패, history save 실패, 취소, stale sequence는 현재 rollback/cancel 규칙을 그대로 따른다.
- UI 문구와 접근성은 한국어·영어·일본어를 모두 추가하고 375/768/1280 viewport에서 textarea, counter, warning, suggestion action이 잘리거나 생성 버튼을 가리지 않는지 검증한다.
- 기존 `일반/수정/분할·결합` 모드와 Enter/Shift+Enter 단축키를 유지하면서 분할·결합 모드를 쉽게 만든다. 자막 문장을 숨기지 않고 표시하며, 작은 `/` 대신 각 word boundary에 최소 32px hit target의 `여기서 나누기` 버튼과 행 끝의 `다음 문장과 합치기` 버튼을 제공한다.
- preview 접근성은 `role="grid"`, caption row `role="row"`, time/body `role="gridcell"`, active row의 roving `tabindex=0`과 `aria-selected=true`로 전환한다. row focus는 selection만 갱신하고 row 자체의 click/Enter/Space만 selection+기존 timeline seek를 실행한다. editor/input/button에서 bubble된 key/click은 row action으로 재해석하지 않는다. 분할 후 오른쪽 새 row, 결합 후 합쳐진 row가 선택·focus되고 editor Enter/Shift+Enter 및 기존 seek-to-boundary는 유지한다.
- 자막 미리보기 mode switch 아래에 duration toolbar를 추가한다. scope는 `선택 자막` 또는 `전체 자막`, number input은 seconds 단위 `min=0.2`, `max=30`, `step=0.1`, Apply 버튼으로 고정한다. 대상은 현재 선택된 single-language preview variant의 현재 result뿐이며 다른 sequence/history record에는 적용하지 않는다.
- 신규 pure operations `setSubtitleEntryDuration(entries,index,seconds,bounds)`와 `setAllSubtitleDurations(entries,seconds,bounds)`를 `client/subtitle-ng-model.js`에 추가한다. 성공 shape는 `{ok:true,entries,requestedSeconds,appliedCount,clampedCount}`, 실패 shape는 `{ok:false,code,error,entries}`이며 code는 `INVALID_DURATION|INVALID_INDEX|EMPTY_ENTRIES|INVALID_BOUNDS|INSUFFICIENT_SLOT`로 고정한다. 모든 실패는 원본과 deep-equal entries를 반환한다.
- 노출 시간 정책은 모든 scope에서 동일하다. `bounds.start`는 finite `>=0`, `bounds.end`는 start보다 큰 finite 값 또는 `Infinity`만 허용하고 그 외는 `INVALID_BOUNDS`다. 각 caption의 start는 변경하지 않고 `requestedEnd = start + seconds`, `actualEnd = min(requestedEnd, next.start, resultBound.end)`로 0.001초 반올림한다. 마지막 caption bound는 `subtitleDisplayTimingBounds(result).end`; `Infinity`이면 변경 전 entries의 최대 end로 치환한다. overlap, 역순, sequence 범위 초과를 만들지 않는다.
- slot이 요청 시간보다 짧으면 가능한 end로 clamp하고 `N개 적용 · M개는 다음 자막/영상 끝에 맞춰 축소`라고 알린다. 어떤 caption이라도 `actualEnd - start < 0.2`이면 single은 거부하고 batch는 전체를 원자적으로 거부한다. 부분 성공은 허용하지 않는다.
- duration 변경 후 caption의 timed word 중 하나라도 start/end가 non-finite, `word.start < caption.start`, 또는 `word.end > newEnd`이면 해당 entry-level `words` property 전체를 삭제한다. 모두 범위 안이면 배열 전체를 byte/deep-equal로 보존한다. 개별 word filtering/clipping은 금지하며 raw WhisperX JSON/source entries는 수정하지 않는다.
- duration 적용은 현재 선택된 single-language variant만 변경하고 다른 variants는 byte/deep-equal로 유지하며 bilingual view에서는 toolbar를 disabled로 표시한다. 이로 인해 variant timing이 달라지면 기존 bilingual availability가 false가 되어야 한다. 사용자가 Premiere에 적용할 때는 같은 caption delivery mode를 명시적으로 선택해야 한다.
- edit transaction은 controller에서 한 번 호출되지만 내부 staging/보상 write를 허용한다. prior variant/result/SRT file bytes/history record+index/active selection/reference analysis/`subtitleCaptionApplied`를 snapshot하고, SRT write와 strict history persistence가 모두 성공한 뒤에만 success를 게시한다. saved-project write failure는 모든 snapshot과 prior file bytes를 복원한다. unsaved project의 `HISTORY_UNAVAILABLE`은 SRT-only 성공으로 허용하고 `프로젝트 저장 시 기록 가능` status를 표시한다.
- commit source를 `reference-suggestion|text|split|merge|duration`으로 고정한다. `reference-suggestion`은 processed variant의 targeted lifecycle을 사용한다. 나머지 source의 successful `persist:true` commit이 processed variant를 변경한 경우에만 suggestions를 invalidate하고 `subtitleReferenceEditRevision`을 증가시킨 후 processed entries fingerprint로 한 번 re-analysis한다. corrected/translated edit는 processed suggestions를 변경하지 않고 해당 preview에서 숨기기만 한다. `persist:false` input events에는 re-analysis하지 않는다. publish 시 owner/run/result/reference snapshot/revision/fingerprint를 모두 비교해 빠른 두 processed edit의 역순 완료가 최신 suggestions를 덮지 못하게 한다.

### Must NOT have (guardrails, anti-slop, scope boundaries)

- `client/whisperx-worker.py`, `host/index.jsx`, WhisperX CLI options, `runtime-lock.json`, installer/runtime/deployment 파일 또는 `createCaptionTrack` schema를 변경하지 않는다.
- ASR `initial_prompt`, `hotwords`, glossary, 2차 ASR, full-script forced alignment, acoustic candidate validation을 추가하지 않는다. 이는 향후 별도 승인 대상인 D안이며 이번 B안에 섞지 않는다.
- 체크박스가 OFF인데 textarea 내용의 존재, 이전 실행 상태, localStorage 값, history restore가 reference 분석을 암묵적으로 켜서는 안 된다.
- 대본을 정답 자막으로 취급하거나 reference-only 삽입, caption 생성/삭제/병합/분할, 시간 이동, 순서 변경, 자동 치환, 일괄 적용을 해서는 안 된다.
- 위 금지는 reference suggestion에 적용한다. 사용자가 명시적으로 실행하는 기존/개선된 분할·결합과 duration toolbar는 예외지만, duration tool은 start 변경·caption 이동·겹침·임의 multi-sequence batch·bilingual 직접 편집을 해서는 안 된다.
- 원문 대본과 suggestions를 디스크에 쓰거나 persistence/log/error/QA artifact에 평문으로 남기지 않는다. QA에는 고정된 비민감 sentinel만 사용한다.
- 새 cloud API, Python/NLP package, 모델 다운로드, 공개 배포 산출물 또는 raw payload를 만들지 않는다.
- 현재 dirty worktree의 사용자 변경을 되돌리거나 전체 파일 formatter/재생성으로 덮어쓰지 않는다. 대상 파일은 hunk 단위로만 수정한다.

### Current subtitle pipeline, verified from source

1. `client/index.html:928-951`의 Generate/Cancel UI가 `client/index.js:1879-1880`에서 `generateSubtitleFromSelection()`과 연결된다. `subtitlePayload()`는 현재 language/model/split만 반환한다 (`client/index.js:22041-22051`).
2. `generateSubtitleFromSelection()`은 target/run state를 준비하고 `extractSubtitleRangeAudio()`를 호출한다 (`client/index.js:31465-31549`). Premiere timeline WAV export를 우선 사용하고 실패 시 FFmpeg 16 kHz mono PCM WAV로 변환한다 (`client/index.js:28578-28685`).
3. `runWhisperx()`는 managed worker를 우선하고 CLI fallback을 사용한다 (`client/index.js:28961-29191`). worker request는 action/audioPath/outputDir/model/language/batchSize이며 reference field가 없다. `client/whisperx-worker.py:56-170`은 `load_model`, `transcribe`, `whisperx.align`, SRT/JSON write를 수행한다.
4. 고정 버전은 `runtime-lock.json:14-18`의 WhisperX 3.8.6이다. 이 버전 CLI는 `initial_prompt`/`hotwords`를 제공하지만 Python pipeline에서는 model load의 `asr_options`로 고정되고 batch sample 전체를 편향한다 ([CLI source](https://github.com/m-bain/whisperX/blob/3ccc17b8de34f305300f8a3fd3c9f76ba820c0d0/whisperx/__main__.py#L60-L62), [pipeline source](https://github.com/m-bain/whisperX/blob/3ccc17b8de34f305300f8a3fd3c9f76ba820c0d0/whisperx/asr.py#L197-L209), [batch prompt behavior](https://github.com/m-bain/whisperX/blob/3ccc17b8de34f305300f8a3fd3c9f76ba820c0d0/whisperx/asr.py#L31-L74)). 따라서 전체 untimed script를 안전하게 사전 주입할 수 있다고 간주하지 않는다.
5. raw JSON은 `parseWhisperxJsonText()`에서 segment/word text/start/end로 파싱되고 현재 reflow가 word timing으로 caption을 분할한다 (`client/subtitle-ng-model.js:315-342`, `client/subtitle-ng-model.js:885-946`, `client/index.js:29191-29327`). 기존 preferred terms는 ASR이 아니라 생성 후 명시적 Codex correction에만 들어간다 (`client/index.html:1077-1107`, `client/subtitle-codex-model.js:194-228`, `client/index.js:32111-32155`).
6. 생성 result와 raw/processed files는 sequence owner별 history transaction을 통과한 뒤 state에 게시된다 (`client/index.js:26855-26995`, `client/subtitle-history-model.js:16-142`, `client/index.js:31557-31589`).
7. 최종 사용자가 적용을 누르면 현재 `{type:"createCaptionTrack", captions:[{start,end,text}]}` payload가 host로 전달되고 `sequence.createCaptionTrack`이 호출된다 (`client/index.js:32362-32453`, `host/index.jsx:8371-8395`). Reference 기능은 이 경계를 변경하지 않는다.
8. 현재 preview editor는 `일반/수정/분할·결합` 전역 mode와 Enter/Shift+Enter를 제공한다 (`client/index.html:982-1015`, `client/index.js:29440-29535`). Model은 caret 비율 또는 WhisperX word gap으로 split하고 다음 entry의 end까지 merge한다 (`client/subtitle-ng-model.js:1007-1195`); controller는 `commitSubtitlePreviewEntries()`를 통해 SRT/history를 저장하고 boundary로 seek한다 (`client/index.js:29390-30065`). 실제 browser harness도 word-timed split, merge, focus, restore를 검증한다 (`tests/subtitle_split_merge_ui_harness.py:82-180`, `tests/subtitle-ng-model.test.js:422-598`). 직접적인 single/all duration setter는 현재 없다.

### A-D architecture decision record

| Design | Audio-only truth risk | Terms/context improvement | Missing/extra/reordered/adlib handling | Timing/cost/compatibility | Decision |
| --- | --- | --- | --- | --- | --- |
| A. 대본을 single-pass ASR prompt/context/glossary로 사전 전달 | 높음. 고정 prompt/hotword가 미발화 reference term을 출력시킬 수 있음 | 고유명사 개선 가능, 전체 장문 context는 제한됨 | reference와 음성이 다를수록 bias 위험 증가 | ASR 1회이나 현재 worker/load option 격리 변경 필요 | 제외 |
| B. audio-only ASR 후 대본과 단조 정렬하여 검수 제안 | 가장 낮음. 음성 결과가 기준선이고 자동 반영 없음 | 고유명사·용어·띄어쓰기·숫자 후보 제공, ASR 자체는 바꾸지 않음 | anchors/coverage가 끊기면 제안하지 않아 누락·추가·애드리브에 안전 | ASR 1회, JS 분석만 추가, 현재 worker/host 호환 | **승인된 방식** |
| C. 전체 대본을 먼저 강제 정렬 | 높음. 초기 구간이 없는 full script는 미발화 문장에도 그럴듯한 시간이 붙을 수 있음 | 거의 그대로 낭독한 대본에는 강함 | 누락·순서 변경·애드리브에 가장 취약 | 별도 정렬 설계/모델과 높은 처리비용, 현재 API와 직접 맞지 않음 | 제외 |
| D. unhinted baseline + hinted second ASR + acoustic validation | 중간 이하로 낮출 수 있으나 검증 실패 설계가 복잡 | ASR 단계 고유명사 개선 잠재력이 가장 큼 | baseline 비교와 음향 검증이 필요 | 대략 2배 ASR 시간/비용, worker option isolation과 real-audio threshold QA 필요 | 향후 별도 승인 범위 |

### Approved frontend-to-Premiere data flow

`index.html opt-in + textarea` -> `index.js sequence-session draft` -> Generate 시 `{enabled,text,ownerKey,runToken}` snapshot -> **기존과 동일한** audio export -> `runWhisperx` -> `whisperx-worker.py` transcribe+align -> `subtitle-ng-model.js` parse/reflow -> ON일 때만 `subtitle-reference-model.js` sidecar 분석 -> `index.js` suggestion review -> 항목별 Apply가 기존 `commitSubtitlePreviewEntries()` 호출 -> 기존 history persistence -> 기존 caption payload -> `host/index.jsx` Premiere insertion.

- Reference data는 frontend session과 optional manual Codex prompt까지만 흐른다. Worker, CLI, WhisperX output schema, history/backup schema, ExtendScript/Premiere payload에는 들어가지 않는다.
- 대본 결합 시점은 UI상 Generate 전이지만 처리상 ASR/reflow 후이다. 이 분리로 사용자가 작업 전에 대본을 준비할 수 있으면서 audio-only 기준선과 timecode를 보존한다.
- 문장 편집 흐름은 `active preview row -> explicit split/merge action -> subtitle-ng-model pure operation -> commitSubtitlePreviewEntries -> SRT/history -> existing Premiere payload`이다. duration 흐름은 `active row 또는 all scope + seconds -> overlap-safe pure timing operation -> commitSubtitlePreviewEntries -> SRT/history -> existing Premiere payload`이며 worker/host schema는 그대로다.
- Reference suggestion 적용은 timing 불변이지만 duration toolbar는 사용자가 명시적으로 요청한 편집이므로 현재 variant의 end를 변경한다. 두 동작은 같은 버튼이나 암묵적 후처리로 결합하지 않는다.

### Failure and language policy

| Case | Required behavior |
| --- | --- |
| OFF+empty / OFF+nonempty | analyzer 0회, 기존 flow/result deep-equal |
| ON+empty / normalized empty | inline warning, reference skip, audio-only result 계속 |
| ON+50,001+ code points | oversize warning, reference skip, audio-only result 계속 |
| Low coverage / unrelated or reordered script | zero suggestions; 음성 결과 유지 |
| Missing/extra script lines / adlibs | exact monotonic anchors 사이의 1:1 후보만; insert/delete 없음 |
| Multilingual | explicit Hangul/Japanese/CJK/Latin token rules만 사용; script 간 cross-script 추정이나 번역 없음 |
| Proper nouns/technical terms/homophones | supported anchors 안에서 review suggestion; 자동 치환 없음 |
| Numbers/units | `number-sensitive` 표시; direct automatic normalization 없음 |
| Analyzer exception | sanitized warning, audio-only result/history 계속 |
| Cancel / stale sequence | late analysis 폐기, 새 owner/result/status에 게시 금지 |
| ASR failure | 현재 generation failure/rollback behavior 그대로 |
| Saved-project history write failure during edit | strict result `HISTORY_WRITE_FAILED`; SRT bytes/result/variant/history index/selection/suggestions/applied flag 전부 rollback |
| Unsaved-project history unavailable | strict result `HISTORY_UNAVAILABLE`; SRT-only edit 허용, project save 안내, history success라고 표시하지 않음 |
| Split at empty/terminal/too-short boundary | zero UI boundary 또는 model typed failure, no SRT/history mutation, 선택·focus 유지 |
| Merge on last caption | merge button disabled and model typed failure, no mutation |
| Duration non-number, `<0.2`, `>30` | Apply disabled plus validation message, no mutation |
| Single duration without active row | Apply disabled, row selection guidance |
| Duration longer than available slot | end를 next.start/result bound로 clamp하고 applied/clamped count 표시 |
| Any slot shorter than 0.2 during batch | entire batch rejected atomically; no partial SRT/history write |
| Bilingual preview | split/merge/duration editing disabled; single-language variant 선택 안내 |
| Corrected/translated structural or duration edit | current variant만 변경, 다른 variants deep-equal, timing/count divergence 시 bilingual unavailable, matching delivery mode만 Premiere QA |
| Reference suggestion on non-processed preview | panel/Apply hidden 또는 disabled; processed 전환 안내 |
| Processed split/merge/duration after reference analysis | pending suggestions invalidated; persist 성공 후 revision/fingerprint-bound re-analysis 1회; automatic apply 없음 |
| Corrected/translated edit after reference analysis | processed suggestions/fingerprint 유지, non-processed preview에서는 hidden/disabled |
| Two rapid edits, reverse analysis completion | older revision/fingerprint result discarded; latest entries only publish |

### Decision ownership

- User-decided: 기존 자막 기능을 대체하거나 기본 동작을 바꾸지 않고 별도 opt-in으로 추가하며, 사용자가 선택한 실행에서만 사용한다.
- Code/research-decided: 안전 B, default OFF, post-ASR suggestion-only, single unhinted WhisperX request, no worker/host/schema change, session-only raw script, per-item manual apply, 50,000-code-point bound, conditional manual Codex context. 문장 편집은 현재 word-timed split/next-merge model과 commit 경계를 유지하고 큰 명시적 버튼으로 개선한다. duration은 현재 선택 variant에서 active/all scope, 0.2~30초, start 고정, next/bound clamp, batch atomic policy로 적용한다.
- No remaining owner decision blocks this plan. D의 이중 ASR/음향 검증은 요구될 경우 새 계획과 별도 승인을 받아야 한다.

## Verification strategy
> Zero human intervention - all verification is agent-executed.
- Test decision: TDD. Node `node:test`로 pure model/controller/privacy/invariant 계약을 RED -> GREEN으로 만들고, Python browser harness 및 실제 Premiere 패널 smoke QA를 뒤따르게 한다. 기존 기능 고정 테스트는 feature 코드 편집 전에 먼저 GREEN을 확인한다.
- Focused commands: `node --test tests/subtitle-reference-script-model.test.js tests/subtitle-reference-script-controller.test.js tests/subtitle-reference-script-ui.test.js tests/subtitle-edit-controller.test.js tests/subtitle-codex-model.test.js tests/subtitle-history-model.test.js tests/subtitle-ng-model.test.js tests/panel-regressions.test.js`; `node --check client/subtitle-reference-model.js`; `node --check client/subtitle-ng-model.js`; `node --check client/index.js`.
- Full regression: Git Bash에서 `node --test tests`를 실행한다. 현재 source 변경으로 생긴 실패와 pre-existing 실패를 분리하며 failing test를 삭제·완화하지 않는다.
- Browser QA: Git Bash에서 `uv run tests/subtitle_reference_script_ui_harness.py --output-dir <attemptDir>/task-10-reference-browser`와 `BASE_URL=http://127.0.0.1:8765 uv run tests/subtitle_split_merge_ui_harness.py --output-dir <attemptDir>/task-10-edit-browser`를 실행한다. 기존 split harness에 argparse `--output-dir`을 추가하고 fixed `*-latest` path를 기본값으로만 유지한다. 두 harness는 375/768/1280 screenshots, `actions.json`, `state.json`, `page-errors.json`, `console-errors.json`을 지정 경로에 생성하며 error arrays는 비어 있어야 한다. Disk SRT/history/rollback은 browser injection이 아니라 `tests/subtitle-edit-controller.test.js`의 stub filesystem/history로 증명한다.
- Premiere QA: 실제 Premiere에서 `computer-use`로 matching preview variant와 caption delivery mode를 명시적으로 선택한 뒤 reference, split/merge, selected/all duration scenarios를 실행한다. Apply 전후 `hostJsonCall("readSequenceCaptions",...)`/`PremiereAgent.readSequenceCaptions`의 sanitized JSON을 저장하고 `PremiereRelativeTime = PremiereAbsoluteTime - target.timelineStart`로 preview/SRT/history/payload와 Node script에서 비교한다. fixture는 non-zero `timelineStart`를 포함해야 한다. 실제 host가 없으면 F3는 APPROVE할 수 없으며 mock으로 대체하지 않는다.
- Evidence root: ulw-loop이면 `currentAttemptDir`; 그 밖에는 `.omo/evidence/subtitle-reference-script-<YYYYMMDD-HHMMSS>/`. 각 todo는 `task-<N>-*` 하위에 명령, exit code, before/after hash, assertions, screenshots를 기록하되 reference 원문은 기록하지 않는다.
- Dirty-worktree safety: 시작 시 `git rev-parse HEAD`, `git status --short`, 대상 파일별 SHA-256 및 `git diff -- <file>`을 evidence에 보관한다. 완료 시 동일 정보를 다시 기록하고 계획 대상 외 기존 hunks가 유지됐음을 비교한다.

## Execution strategy
### Parallel execution waves
> Target 5-8 todos per wave. Fewer than 3 (except the final) means you under-split.

- Wave 1, contracts and independent surfaces: Todos 1, 2, 3 in parallel. Todo 1 owns baseline/controller contract tests, Todo 2 owns the new reference pure model and tests, Todo 3 owns reference markup/styles/i18n and its focused UI contract test. Workers must not edit another todo's owned files.
- Wave 2, independent models/state: Todo 4 and Todo 8 run in parallel after Todo 1; Todo 5 starts after 1+2+4 and can overlap the remainder of Todo 8. Todo 8 owns only `subtitle-ng-model.js` duration operations and its model tests.
- Wave 3, UI integrations: Todos 6 and 7 run in parallel after Todo 5. Todo 9 starts after 3+6+8 and owns the existing split/merge UI enhancement, duration toolbar, controller integration and split/merge browser harness. Todo 9 must integrate reference-suggestion invalidation rather than duplicating Todo 6 state.
- Wave 4, final implementation QA: Todo 10 after Todos 1-9. It runs both browser harnesses, full regression and actual Premiere QA on one source SHA.
- Final verification wave: F1-F4 run in parallel only after Todo 10. Every lane must inspect the same current source SHA and evidence root; any rejection returns to the owning todo and invalidates stale approvals.

### Dependency matrix
| Todo | Depends on | Blocks | Can parallelize with |
| --- | --- | --- | --- |
| 1 | none | 4, 5, 8, 10 | 2, 3 |
| 2 | none | 5, 6, 7, 10 | 1, 3 |
| 3 | none | 4, 6, 9, 10 | 1, 2 |
| 4 | 1, 3 | 5, 7, 10 | 8 |
| 5 | 1, 2, 4 | 6, 7, 10 | 8 |
| 6 | 2, 3, 5 | 9, 10 | 7 |
| 7 | 2, 4, 5 | 10 | 6, 8 |
| 8 | 1 | 9, 10 | 4, 5, 6, 7 |
| 9 | 3, 6, 8 | 10 | none |
| 10 | 1-9 | F1-F4 | none |

## Todos
> Implementation + Test = ONE todo. Never separate.
<!-- APPEND TASK BATCHES BELOW THIS LINE WITH edit/apply_patch - never rewrite the headers above. -->
- [x] 1. 기존 audio-only 경로와 dirty worktree를 실행 가능한 계약으로 고정한다
  What to do / Must NOT do: 제품 코드 편집 전에 현재 `subtitlePayload()`, `runWhisperxWithWorker()`, direct CLI fallback, `generateSubtitleFromSelection()`, history record, processed entries와 Premiere caption payload fixture를 캡처하는 focused tests를 `tests/subtitle-reference-script-controller.test.js`에 추가한다. `REF_SECRET_SENTINEL`을 textarea/state에 넣어도 OFF에서는 analyzer 0회이고 empty/nonempty 결과가 baseline과 deep-equal임을 먼저 GREEN으로 만든다. 기존 word-timed split, proportional fallback, next merge, Enter/Shift+Enter, focus/seek, SRT/history commit tests도 변경 전 GREEN으로 기록한다. 대상 파일별 HEAD/hash/diff를 evidence에 남기고 현재 동작을 테스트에 맞춰 바꾸거나 기존 사용자 hunks를 정리하지 않는다.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 4, 5, 8, 10
  References (executor has NO interview context - be exhaustive): `client/index.js:22041-22051` (`subtitlePayload` 현재 필드), `client/index.js:28961-29079` (worker/CLI 경계), `client/index.js:31465-31589` (생성·reflow·history publish 순서), `client/index.js:32362-32453` (caption payload), `host/index.jsx:8371-8395` (Premiere import), `tests/panel-regressions.test.js:3867-3950`, `tests/panel-regressions.test.js:5077-5165`, `tests/panel-regressions.test.js:6112-6129`.
  Acceptance criteria (agent-executable): `node --test tests/subtitle-reference-script-controller.test.js tests/subtitle-ng-model.test.js tests/panel-regressions.test.js` exits 0 before feature integration; fixture asserts OFF+empty and OFF+sentinel equality for worker request, CLI args, processed entries including timing, history payload and caption payload; existing split/merge model/controller tests pass unchanged; evidence includes `HEAD.txt`, `status-before.txt`, `target-hashes-before.txt`, and per-target diff files.
  QA scenarios (name the exact tool + invocation): Happy: `node --test --test-name-pattern="reference OFF preserves" tests/subtitle-reference-script-controller.test.js` proves zero analyzer calls and equality. Failure: mutate the fixture's worker request/reference payload in the test sandbox and assert the contract test fails, then restore the test fixture; no product edit. Evidence `<attemptDir>/task-1-baseline/`.
  Commit: Y | `test(subtitles): lock unchanged audio-only generation contract`

- [x] 2. 결정론적 참고 대본 정규화·단조 정렬 pure model을 TDD로 구현한다
  What to do / Must NOT do: 신규 `client/subtitle-reference-model.js`와 `tests/subtitle-reference-script-model.test.js`를 만든다. UMD/CommonJS 패턴으로 `normalizeReferenceScript`, `tokenizeReferenceScript`, `readReferenceWordSidecar`, `alignReferenceToTranscript`, `buildReferenceSuggestions`, `matchedReferenceContext`를 export한다. NFC/BOM/newline/whitespace/code-point limit 규칙, Hangul/Japanese/CJK/Latin token offset, unique anchors+LIS, 64-token gaps, 65,536-cell DP cap, 0.35 coverage, 1:1 substitution-only, immutable caption/timing snapshot을 상수로 고정한다. raw script로 caption을 생성하거나 insertion/deletion/reorder 후보를 반환하지 않는다.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 5, 6, 7, 10
  References (executor has NO interview context - be exhaustive): module/export 패턴 `client/subtitle-ng-model.js:1-35`, raw WhisperX JSON 구조 `client/subtitle-ng-model.js:885-946`, 현재 word shape `client/subtitle-ng-model.js:315-342`, Codex invariant validator `client/subtitle-codex-model.js:267-340`, test pattern `tests/subtitle-ng-model.test.js:1-120`.
  Acceptance criteria (agent-executable): `node --test tests/subtitle-reference-script-model.test.js`와 `node --check client/subtitle-reference-model.js` exit 0. Tests cover empty, BOM/CRLF, 50,000/50,001 code points, Korean proper noun, English product term, Japanese/CJK, numeric-sensitive mismatch, missing script lines, extra script lines, reordered sections, adlibs, duplicate anchors, no word score, low coverage, DP cap, and prove input entries/start/end/order are unchanged.
  QA scenarios (name the exact tool + invocation): Happy: Korean fixture `이거진 -> 이고진` surrounded by exact monotonic anchors yields one `alignment-high` suggestion attached to an existing caption. Failure: reference-only sentence, reordered paragraph, or coverage `<0.35` yields zero suggestions and `fallbackReason`, never entries. Evidence `<attemptDir>/task-2-model/node-test.tap` and `fixtures-summary.json` without raw user text.
  Commit: Y | `feat(subtitles): add deterministic reference script analyzer`

- [x] 3. 생성 버튼 앞에 기본-OFF opt-in UI와 다국어·반응형 계약을 추가한다
  What to do / Must NOT do: `client/index.html`의 create stage에서 `generateSubtitleButton` 직전에 checkbox, label, help, textarea, counter/status, clear button을 추가하고 `client/styles.css`에서 기존 subtitle form tokens를 재사용한다. textarea는 checkbox OFF일 때 hidden 또는 disabled이고 붙여넣기만으로 checkbox를 켜지 않는다. `client/i18n.js`에 ko/en/ja label/help/placeholder/empty/oversize/analysis-warning/suggestion/apply/ignore 문구를 추가한다. 신규 pure model script를 `index.js` 전에 defer load한다. 파일 import/drop zone이나 생성 버튼 대체 UI를 만들지 않는다.
  Parallelization: Wave 1 | Blocked by: none | Blocks: 4, 6, 9, 10
  References (executor has NO interview context - be exhaustive): create stage `client/index.html:878-951`, preferred terms UI pattern `client/index.html:1077-1107`, DOM registry `client/index.js:1398-1445`, event binding `client/index.js:1872-1881`, subtitle i18n rows `client/i18n.js:853-910`, responsive subtitle styles in `client/styles.css`, script ordering `client/index.html:1-20`, layout contract `tests/panel-regressions.test.js:1630-1705`.
  Acceptance criteria (agent-executable): `node --test tests/subtitle-reference-script-ui.test.js tests/panel-regressions.test.js` exits 0 and asserts checkbox default unchecked, textarea inaccessible to submission while OFF, correct source order before Generate, model loaded before controller, stable IDs/ARIA links/live region, all ko/en/ja keys, no file input, and no removal/reordering of existing controls.
  QA scenarios (name the exact tool + invocation): Happy: DOM harness toggles checkbox and observes textarea/counter/help enabled without moving Generate outside create stage. Failure: paste sentinel while OFF leaves checkbox false and analyzer event count zero; clear returns OFF+empty. Evidence `<attemptDir>/task-3-ui-contract/`.
  Commit: Y | `feat(subtitles): add opt-in reference script controls`

- [x] 4. sequence-scoped session state와 원자적 run snapshot을 기존 생성 흐름에 가드로 연결한다
  What to do / Must NOT do: `client/index.js`에 persistence와 분리된 `subtitleReferenceSessionByOwner`를 추가하고 strong sequence owner key를 사용한다. state shape는 `{ enabled, text, analysis, runToken }`로 고정한다. 새 owner는 OFF/empty, 같은 owner 복귀는 해당 panel session 값만 복원, clear는 OFF+empty, unload는 전체 삭제, cancel은 UI draft를 보존하지만 current run analysis는 폐기한다. Generate 진입에서 현재 cancel/run token과 owner key에 묶인 snapshot을 만들고 `enabled !== true`면 `text:""`로 강제한다. 기존 `subtitlePayload()`나 persistent settings/localStorage에 필드를 추가하지 않는다.
  Parallelization: Wave 2 | Blocked by: 1, 3 | Blocks: 5, 7, 10
  References (executor has NO interview context - be exhaustive): DOM/state initialization `client/index.js:1398-1445`, click handlers `client/index.js:1872-1881`, cancel token `client/index.js:18580-18660`, persistent subtitle settings `client/index.js:21916-21930`, owner-key model `client/subtitle-history-model.js:16-142`, generation entry `client/index.js:31465-31515`, sequence sync tests `tests/subtitle-sequence-sync.test.js`.
  Acceptance criteria (agent-executable): controller tests cover initial load, paste-only, explicit ON, uncheck with retained text, clear, regenerate, A->B->A sequence switch, cancel, unload. Only exact owner restores its session draft; a run publishes analysis only when owner and run token still match. `rg` is not proof: tests must execute the controller boundary in a VM/fixture and assert localStorage/history serializers never receive sentinel text.
  QA scenarios (name the exact tool + invocation): Happy: sequence A ON+text is snapshotted; switching to B exposes OFF+empty; returning to A restores only A's session state and a new Generate snapshots its current explicit enabled value. Failure: switch/cancel during analysis resolves late but cannot change result/status/history for the new owner. Evidence `<attemptDir>/task-4-session/`.
  Commit: Y | `feat(subtitles): gate reference analysis by sequence session opt-in`

- [x] 5. 기존 WhisperX/reflow 뒤에만 enabled-only 분석을 연결하고 모든 fallback을 보존한다
  What to do / Must NOT do: `generateSubtitleFromSelection()`에서 현재 `runWhisperx()`와 `applySubtitleReflowToResult()` 순서를 유지하고, reflow/assert 이후 별도 `analyzeReferenceRun(snapshot, whisperxResult, generatedSubtitleResult)`를 호출한다. 분석은 local `pendingReferenceAnalysis`만 만들고, 기존 history save와 `state.subtitleResult` publication이 성공한 뒤 owner/run/result가 여전히 일치할 때만 `subtitleReferenceSessionByOwner[owner].analysis` sidecar로 게시한다. `generatedSubtitleResult.options`나 history record에는 넣지 않는다. OFF/empty/oversize는 analyzer 0회 또는 typed skip, 분석 예외/low coverage는 비차단 warning 후 기존 result publication을 계속한다. ASR failure/history-save failure/cancel/stale sequence의 현재 rollback 순서를 바꾸지 않는다. `runWhisperxWithWorker`, direct CLI args와 `whisperx-worker.py`는 수정하지 않는다.
  Parallelization: Wave 2 | Blocked by: 1, 2, 4 | Blocks: 6, 7, 10
  References (executor has NO interview context - be exhaustive): audio export `client/index.js:28578-28685`, managed request `client/index.js:28961-29022`, CLI fallback `client/index.js:29058-29191`, generation order `client/index.js:31465-31610`, result assertion `client/index.js:29270-29300`, history transaction `client/index.js:26855-26995`, worker `client/whisperx-worker.py:56-170`.
  Acceptance criteria (agent-executable): matrix tests pass for OFF+empty, OFF+nonempty, ON+empty, ON+valid, ON+oversize, analyzer throw, low coverage, cancel, stale owner, ASR failure, history-save failure. Managed request and CLI arg arrays are deep-equal across OFF and ON because B never biases ASR. ON analysis latency/status occurs only after reflow. `git diff -- client/whisperx-worker.py host/index.jsx runtime-lock.json` contains no new task hunks.
  QA scenarios (name the exact tool + invocation): Happy: ON+valid produces sidecar suggestions after the same single WhisperX invocation and publishes the unchanged captions. Failure: analyzer throws `REFERENCE_ANALYSIS_FAILED`; UI reports audio-only fallback without reference text, result/history match baseline, and Generate remains usable. Evidence `<attemptDir>/task-5-integration/`.
  Commit: Y | `feat(subtitles): analyze opted-in script after transcription`

- [ ] 6. 제안 검수 UI와 항목별 안전 적용을 기존 자막 편집 경계로 구현한다
  What to do / Must NOT do: `client/index.html`, `client/styles.css`, `client/index.js`에 processed single-language 결과 전용 reference suggestion section을 추가한다. suggestion마다 caption index/time label, recognized token, candidate token, alignment confidence, number-sensitive marker, matched context, `적용`, `무시`를 렌더링한다. corrected/translated/bilingual로 전환하면 panel/Apply를 숨기거나 disabled하고 processed 안내를 표시한다. Apply 시 owner/run/result/variant/entries fingerprint/original text를 확인하고 cloned entries의 해당 1:1 token만 바꾼 뒤 count/order/start/end를 deep-equal 검증한다. `commitSubtitlePreviewEntries(entries,{render:true,persist:true,source:"reference-suggestion"})` 성공 후 해당 suggestion만 applied로 마감하며 일반 text-edit 재분석 경로를 호출하지 않는다.
  Parallelization: Wave 3 | Blocked by: 2, 3, 5 | Blocks: 9, 10
  References (executor has NO interview context - be exhaustive): preview edit read/commit `client/index.js:29670-29745`, mutation boundary `client/index.js:29400`, current preview rendering `client/index.js:29848-30030`, variants `client/index.js:31672-31970`, history persistence `client/index.js:26981`, Codex invariant tests `tests/subtitle-codex-model.test.js:80-150`.
  Acceptance criteria (agent-executable): tests prove one accepted processed suggestion changes only expected caption text, persists through the existing edit path, leaves count/order/start/end equal, marks only that suggestion applied and triggers zero full re-analysis. Ignore performs no caption/history mutation. Corrected/translated/bilingual switch hides/disables Apply; switching back to unchanged processed entries restores valid suggestions. Edited text/fingerprint mismatch, owner switch, stale run, missing caption or invariant mismatch rejects before commit.
  QA scenarios (name the exact tool + invocation): Happy: apply one proper-name suggestion and verify preview/history/caption payload show corrected text with identical timings. Failure: manually edit the caption before clicking Apply; stale suggestion is rejected, original manual edit remains, and no history write occurs from the rejected action. Evidence `<attemptDir>/task-6-review-apply/`.
  Commit: Y | `feat(subtitles): add reviewable reference correction suggestions`

- [ ] 7. 명시적 Codex 보정 문맥과 privacy/history 불변식을 조건부로 연결한다
  What to do / Must NOT do: `client/subtitle-codex-model.js`에 optional `referenceContext` 규칙을 추가하되 undefined/empty일 때 기존 prompt가 byte-for-byte 동일하도록 한다. `client/index.js`는 사용자가 현재 수동 보정 버튼을 눌렀고 current owner/run의 ON 분석이 유효할 때만 exact monotonic matched excerpt를 최대 2,000 code points로 전달한다. unmatched/low-confidence/reference-only 문장은 제외한다. raw reference와 suggestions는 result options/history/backup/localStorage/log/error/Premiere payload에 절대 포함하지 않고, 적용된 caption text만 기존 history에 남긴다. `client/subtitle-history-model.js` schema와 backup format은 변경하지 않는다.
  Parallelization: Wave 3 | Blocked by: 2, 4, 5 | Blocks: 10
  References (executor has NO interview context - be exhaustive): correction prompt `client/subtitle-codex-model.js:194-228`, output validator `client/subtitle-codex-model.js:267-340`, controller call `client/index.js:32111-32155`, history creation/serialization `client/index.js:26855-26995`, backup `client/index.js:31040-31324`, preferred terms tests `tests/subtitle-codex-model.test.js:1-90`, history tests `tests/subtitle-history-model.test.js`.
  Acceptance criteria (agent-executable): `node --test tests/subtitle-codex-model.test.js tests/subtitle-history-model.test.js tests/subtitle-reference-script-controller.test.js` exits 0. Golden prompt equality passes for OFF/empty/stale; ON matched context includes only bounded excerpt plus explicit rules `대본은 참고`, `음성 우선`, `새 문장 추가 금지`, `개수·순서·타임코드 유지`. Sentinel scan of all serializer outputs/errors/log captures finds zero raw reference/suggestion occurrences.
  QA scenarios (name the exact tool + invocation): Happy: explicit Correct action with valid ON analysis sends only matched bounded context and validator accepts only same-count/same-time output. Failure: Codex returns a reference-only extra sentence or changed timestamp; existing validator rejects it and current captions/history remain unchanged. Evidence `<attemptDir>/task-7-codex-privacy/`.
  Commit: Y | `feat(subtitles): add bounded reference context to manual correction`

- [x] 8. 단일·일괄 자막 노출 시간 pure operations를 TDD로 추가한다
  What to do / Must NOT do: `client/subtitle-ng-model.js`에 `normalizeSubtitleDurationSeconds`, `setSubtitleEntryDuration`, `setAllSubtitleDurations`를 export하고 `tests/subtitle-ng-model.test.js`에서 먼저 RED를 만든다. 입력은 cloned current-variant entries, index/scope, seconds, `{start,end}` bounds이다. 각 start는 그대로 두고 `min(start+seconds,next.start,bound.end)`로 end만 계산하며 millisecond 반올림, 0.2~30 validation, clamped count, all-or-none batch failure, source immutability를 구현한다. 성공/실패 result shape와 `INVALID_DURATION|INVALID_INDEX|EMPTY_ENTRIES|INVALID_BOUNDS|INSUFFICIENT_SLOT` codes를 고정한다. timed word 하나라도 non-finite/out-of-caption이면 entry의 `words` 전체를 삭제하고, 아니면 전체 배열을 보존한다; 개별 filtering은 금지한다.
  Parallelization: Wave 2 | Blocked by: 1 | Blocks: 9, 10
  References (executor has NO interview context - be exhaustive): split/merge pure result pattern `client/subtitle-ng-model.js:995-1195`, existing display timing/bounds policy `client/subtitle-ng-model.js:820-890`, controller bounds `client/index.js:29212-29225`, normalized edit entries `client/subtitle-ng-model.js:960-1006`, model tests `tests/subtitle-ng-model.test.js:422-654`.
  Acceptance criteria (agent-executable): `node --test --test-name-pattern="subtitle duration" tests/subtitle-ng-model.test.js` and `node --check client/subtitle-ng-model.js` exit 0. Tests assert single 2.0s exact apply, all 1.5s apply, next-start clamp, result-end clamp, Infinity fallback to original final end, start/index/text preservation, full in-range words preservation, entire `words` property deletion for non-finite/early/late word, all five failure codes with deep-equal source entries, and batch rollback when any slot is shorter than 0.2s.
  QA scenarios (name the exact tool + invocation): Happy: entries at starts 0/3/6 with bound 9 and requested 2s return ends 2/5/8, `appliedCount:3`, `clampedCount:0`. Failure: a batch containing a 0.1s available slot returns `ok:false`, identical original entries and no partial metadata. Evidence `<attemptDir>/task-8-duration-model/`.
  Commit: Y | `feat(subtitles): add safe single and batch duration operations`

- [ ] 9. 분할·결합 조작을 명확하게 만들고 단일·전체 duration toolbar를 기존 commit 경계에 연결한다
  What to do / Must NOT do: `client/index.html`, `client/styles.css`, `client/i18n.js`, `client/index.js`, 신규 `tests/subtitle-edit-controller.test.js`와 기존 `tests/subtitle_split_merge_ui_harness.py`를 수정한다. 분할·결합 mode에서도 원문을 보이고 `/`를 최소 32px `여기서 나누기`와 `다음 문장과 합치기` controls로 바꾼다. preview를 ARIA grid/row/gridcell로 만들고 roving tabindex를 사용한다; row 자체 Enter/Space만 select+seek하며 editor/action events는 제외한다. mode switch 아래 `subtitleDurationScopeInput` (`selected|all`), `subtitleDurationSecondsInput` (`0.2..30`, step `0.1`), Apply와 live summary를 배치한다. selected는 active row가 없으면 disabled, all은 current selected single-language variant만 대상으로 하고 bilingual에서는 disabled한다. Harness에 `--output-dir`과 JSON evidence artifacts를 추가한다.
  Parallelization: Wave 3 | Blocked by: 3, 6, 8 | Blocks: 10
  References (executor has NO interview context - be exhaustive): preview markup/modes `client/index.html:982-1018`, event/mode handlers `client/index.js:29440-29560`, edit commit surface `client/index.js:29390-29440`, persistence result `client/index.js:26981-27010`, split/merge controller `client/index.js:29740-29865`, row/boundary renderer `client/index.js:29890-30065`, variant selection `client/index.js:31672-31970`, caption mode/payload selection `client/index.js:32300-32453`, existing model functions `client/subtitle-ng-model.js:1007-1195`, browser harness `tests/subtitle_split_merge_ui_harness.py:20-350`, fixture `tests/subtitle_split_merge_fixture.py:45-70`, regression contracts `tests/panel-regressions.test.js:4552-4804`.
  Acceptance criteria (agent-executable): `node --test tests/subtitle-edit-controller.test.js tests/subtitle-ng-model.test.js tests/panel-regressions.test.js` proves explicit controls reuse word-gap/proportional split and next-merge, retain editor Enter/Shift+Enter, focus/seek the resulting row, give a one-word caption zero split controls and only disable merge on the last row. Controller makes one edit-transaction invocation; internal staging/compensation may write more than once. It snapshots/restores variant/result, prior SRT bytes, saved-project history record+index, active row, reference state and `subtitleCaptionApplied`. `persistCurrentSubtitleHistoryRecord({strict:true})` distinguishes `HISTORY_UNAVAILABLE` (unsaved, SRT-only success) and `HISTORY_WRITE_FAILED` (saved, full rollback). Successful processed non-reference persist increments edit revision and re-analyzes only when owner/run/result/reference/revision/fingerprint still match; reverse-order completions publish latest. Corrected/translated edits preserve processed suggestions. Duration cases change only selected variant, history restore preserves it, divergent timing disables bilingual, and matching caption delivery mode selects that variant.
  QA scenarios (name the exact tool + invocation): Happy: `BASE_URL=http://127.0.0.1:8765 uv run tests/subtitle_split_merge_ui_harness.py --output-dir <attemptDir>/task-9-split-merge-duration-ui` plus Node controller tests select row 1, split at timed word gap, merge back, apply 2.0s selected and 1.5s all, then verify SRT/history/focus/seek; computed button width/height are >=32px at 375/768/1280. Failure: one-word has zero split controls, last merge is disabled, invalid duration/batch conflict has no mutation, saved-project persistence failure fully compensates, unsaved project reports SRT-only success, and two rapid edits resolving in reverse publish only the latest suggestion. Evidence includes screenshots, JSON errors/actions/state and Node TAP.
  Commit: Y | `feat(subtitles): simplify split merge and duration editing`

- [ ] 10. 전체 회귀와 실제 자막 탭 QA를 한 source SHA에 묶어 증거화한다
  What to do / Must NOT do: `tests/subtitle_reference_script_ui_harness.py`를 기존 subtitle UI harness 패턴으로 추가해 reference OFF/ON/fallback scenarios를 실행하고, 확장된 `tests/subtitle_split_merge_ui_harness.py`로 explicit split/merge와 selected/all duration scenarios를 실행한다. focused Node tests, syntax checks, full `node --test tests`, 두 browser harness, 실제 Premiere panel smoke를 같은 post-change source SHA에서 실행한다. page/console errors, action trace, state snapshot, screenshots, before/after SRT and timing dump, target hash/diff를 manifest에 묶는다. 테스트를 통과시키기 위한 production-only backdoor나 raw reference evidence 저장을 만들지 않는다.
  Parallelization: Wave 4 | Blocked by: 1-9 | Blocks: F1-F4
  References (executor has NO interview context - be exhaustive): UI harness pattern `tests/subtitle_sequence_history_ui_harness.py`, split/merge harness `tests/subtitle_split_merge_ui_harness.py`, fixture `tests/subtitle_split_merge_fixture.py`, current panel regression `tests/panel-regressions.test.js:1630-1705`, cancellation tests `tests/panel-regressions.test.js:5331-5345`, sequence history `tests/subtitle-sequence-sync.test.js`, caption mode/payload `client/index.js:32300-32453`, Premiere read boundary `host/index.jsx:8280-8365`, delivery `host/index.jsx:8371-8395`.
  Acceptance criteria (agent-executable): focused commands and `node --test tests` exit 0; both `uv run ... --output-dir` browser harnesses exit 0 with all viewport screenshots, explicit state assertions and empty page/console errors. Controller tests prove disk/history compensation and processed/corrected/translated isolation. Actual Premiere smoke uses a non-zero timelineStart fixture, explicitly selects the matching delivery mode, captures `readSequenceCaptions` sanitized JSON, subtracts timelineStart and programmatically proves preview/SRT/history/payload/Premiere relative timings agree for reference, split/merge, selected duration and clamped all-duration results. `manifest.json` records HEAD, dirty target hashes, commands/exits, assertions and no raw reference; after-diffs retain every unrelated pre-task hunk.
  QA scenarios (name the exact tool + invocation): Happy: run both Python harnesses, controller tests and `computer-use` Premiere smoke covering each single-language variant, word split/merge, selected 2.0s and all 1.5s; use a Node comparison script on readSequenceCaptions JSON and target offset. Failure: inject analyzer error, stale sequence, reverse reanalysis completion, invalid duration, batch conflict and saved history write error; prior result/file/history remain, unsaved project yields labeled SRT-only success, no cross-sequence leak or partial timing mutation, and retry succeeds. Evidence `<attemptDir>/task-10-reference-browser/`, `<attemptDir>/task-10-edit-browser/`, `<attemptDir>/task-10-premiere/`, `<attemptDir>/manifest.json`.
  Commit: Y | `test(subtitles): verify reference and timing edit workflows`

## Final verification wave
> Runs in parallel after ALL todos. ALL must APPROVE. Surface results and wait for the user's explicit okay before declaring complete.
- [ ] F1. Plan compliance audit
  Verify every Must have/Must NOT have and failure-matrix row against source and `<attemptDir>/manifest.json`; require OFF analyzer count 0 and baseline deep equality, ON post-ASR-only order, reference suggestion timing immutability, explicit word-gap split/next merge, selected/all duration start preservation, clamp/no-overlap/batch atomicity and SRT/history/Premiere agreement. Reject missing or stale evidence. Evidence `<attemptDir>/final-f1-plan-compliance.md`.
- [ ] F2. Code quality review
  Review only task-owned diffs for unsafe global state, stale async publication, privacy leaks, quadratic unbounded work, language/token bugs, in-place entry mutation, partial batch writes, stale word timing, focus/accessibility regressions and damage to pre-existing hunks. Run focused tests and syntax checks from the recorded SHA. Reject any worker/host/runtime/installer change. Evidence `<attemptDir>/final-f2-code-review.md`.
- [ ] F3. Real manual QA
  Re-run both `uv run ... --output-dir` browser harnesses at 375/768/1280 and use `computer-use` on a real Premiere non-zero timelineStart fixture for OFF baseline, ON processed suggestion apply, variant switches, cancel, mismatch/adlib, word split, next merge, selected 2.0s, all 1.5s, clamp, invalid batch and caption insertion. Select the matching delivery mode, capture `PremiereAgent.readSequenceCaptions` JSON, normalize absolute times by target.timelineStart and compare count/order/start/end against preview/SRT/history/payload with a Node assertion script. If real Premiere or exact timing JSON is unavailable, verdict is not APPROVE. Evidence `<attemptDir>/final-f3-manual-qa/`.
- [ ] F4. Scope fidelity
  Compare final diff to this plan and user decisions: additive default-OFF reference feature, B post-ASR suggestion flow, easier existing split/merge without removing shortcuts, duration changes only after explicit selected/all Apply, no start shift/overlap/multi-sequence batch, no ASR prompt/hotword/second pass, no raw persistence or distribution artifact. Verify unrelated dirty files/hunks and existing release artifacts were not touched. Evidence `<attemptDir>/final-f4-scope-fidelity.md`.

## Commit strategy

- Use one narrowly scoped commit per todo in the order shown; stage only the files owned by that todo and inspect `git diff --cached` before every commit.
- Never stage unrelated existing modifications or `.omo/evidence` outside the current attempt. Do not amend, squash, reset, clean, or checkout user work.
- Expected commit sequence: contract test, pure reference analyzer, opt-in UI, session gate, post-ASR integration, suggestion review, conditional Codex context, duration pure model, split/merge-duration UI, end-to-end QA.
- Do not create release installers, package zips or public distribution output. The repository release policy remains untouched.

## Success criteria

- Fresh panel and fresh sequence show the reference feature OFF; paste-only never enables it.
- OFF+empty and OFF+nonempty execute the existing single WhisperX path with analyzer count 0 and deep-equal worker request, CLI args, captions/timings, result/history serialization and Premiere payload.
- ON+valid still executes one unhinted WhisperX pass; reference analysis starts only after existing reflow/assert and produces suggestions only from bounded monotonic matches.
- No reference-analysis code path inserts reference-only text, changes caption count/order/start/end, automatically applies suggestions, or treats alignment confidence as acoustic truth. Caption count/timing changes occur only through the user's explicit split/merge/duration actions.
- Empty/oversize/mismatched/multilingual/extra/missing/reordered/adlib scripts, analyzer errors, cancel, stale sequence and history failure have the specified fallback or rollback with no cross-sequence leakage.
- Raw reference/matched excerpt/suggestions are absent from every persistence, request, log, error, backup and Premiere boundary; only explicitly applied final caption text follows current history behavior.
- Reference suggestions는 processed single-language variant에서만 표시·적용되고 corrected/translated/bilingual 전환 또는 fingerprint drift가 잘못된 row apply로 이어지지 않는다. `reference-suggestion` source는 targeted lifecycle, 다른 persisted edits는 revision/fingerprint-bound reanalysis를 사용하며 역순 async 완료가 최신 state를 덮지 않는다.
- 분할·결합 mode에서도 문장이 보이고 각 경계와 next-merge action이 명시적 32px 이상의 control로 제공된다. ARIA grid/row roving focus가 유효하고 row Enter/Space는 editor/action Enter와 분리되며 기존 word-gap/proportional timing, Enter/Shift+Enter, focus와 timeline seek가 유지된다.
- Duration toolbar는 current single-language variant에서 active 또는 all scope를 제공하고 success/five typed failure codes, 0.2~30초 validation, fixed starts, next/result-bound clamping, no overlap, atomic batch, entire-entry stale-word removal과 transactional persistence를 만족한다.
- Processed/corrected/translated duration edit는 선택 variant만 변경하고 다른 variants는 deep-equal이며, timing divergence는 bilingual을 unavailable로 만든다. History restore와 matching delivery mode가 같은 variant를 사용한다.
- Saved-project edit failure는 prior SRT bytes/result/variant/history/selection/reference/applied flag를 복구하고, unsaved project는 history success를 가장하지 않는 SRT-only success를 제공한다.
- Selected 2.0s와 all 1.5s 실제 Premiere scenarios에서 `readSequenceCaptions - target.timelineStart`가 preview entries, SRT, history record, matching final caption payload와 일치하며 clamp count가 UI summary와 같다.
- Focused and full Node suites, syntax checks, all viewport browser QA and real Premiere QA pass on the same recorded source SHA; F1-F4 all return APPROVE.
- Final diff contains no changes to `client/whisperx-worker.py`, `host/index.jsx`, `runtime-lock.json`, installer/runtime/release files and preserves all pre-existing unrelated worktree changes.
