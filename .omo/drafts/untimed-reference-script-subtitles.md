---
slug: untimed-reference-script-subtitles
status: approved
intent: clear
review_required: false
pending-action: complete .omo/plans/untimed-reference-script-subtitles.md
approach: "기존 기능과 기본 audio-only 경로는 유지한다. 별도 체크박스가 기본 OFF이고 사용자가 명시적으로 켠 실행에서만 생성 전 참고 대본을 snapshot하여 unhinted WhisperX 결과 이후 검수 제안을 만든다. 기존 split/merge model과 commit 경계를 유지하면서 명시적 큰 버튼으로 조작을 쉽게 하고, current variant의 active 또는 all scope에 0.2~30초 duration을 start 고정·overlap-safe end clamp 정책으로 적용한다."
---

# Draft: untimed-reference-script-subtitles

## Components (topology ledger)
<!-- Lock the SHAPE before depth. One row per top-level component that can succeed or fail independently. -->
<!-- id | outcome (one line) | status: active|deferred | evidence path -->
| id | outcome | status | evidence path |
| --- | --- | --- | --- |
| C1 | 자막 생성 전에 선택적으로 참고 대본을 붙여넣고 유효성·크기·활성 상태를 확인한다. | active | `client/index.html:878-932`, `client/index.js:1398-1441`, `client/index.js:22041-22051` |
| C2 | 대본을 정규화하고 사후 정렬용 참조 토큰으로 결정론적으로 변환한다. | active | 신규 pure client model 필요; 기존 패턴 `client/subtitle-ng-model.js`, `client/tts-text-model.js` |
| C3 | 별도 기본-OFF 체크박스와 대본을 실행 시점에 원자적으로 snapshot하고, OFF 실행은 분석기를 호출하지 않으며 현재 WhisperX 요청을 그대로 사용한다. | active | `client/index.js:31465-31589`, `client/index.js:28961-29079`, `client/whisperx-worker.py:56-170` |
| C4 | WhisperX word timing을 기준으로 대본과 단조 정렬하되 자동 치환하지 않고 근거가 있는 검수 제안만 만들며 시간은 변경하지 않는다. | active | `client/subtitle-ng-model.js:885-946`, `client/subtitle-codex-model.js:194-228`, `client/index.js:31593-31617` |
| C5 | 참고 대본과 제안은 sequence-scoped panel-session memory에만 두고 기존 history/backup schema는 변경하지 않는다. | active | `client/index.js:26890-26995`, `client/subtitle-history-model.js:16-142` |
| C6 | 기존 createCaptionTrack payload와 Premiere 삽입은 변경하지 않고 무대본/실패/취소/시퀀스 변경 회귀를 실제 UI에서 검증한다. | active | `client/index.js:32362-32453`, `host/index.jsx:8371-8395`, subtitle test/harness surfaces |
| C7 | 기존 word-timed split/next-merge와 keyboard shortcuts를 유지하면서 문장을 보이는 명시적 행 단위 controls로 개선한다. | active | `client/index.html:982-1018`, `client/index.js:29440-30065`, `client/subtitle-ng-model.js:1007-1195` |
| C8 | current single-language variant의 active/all scope에 초 단위 노출 시간을 적용하고 start·순서·overlap·bounds 불변식을 보장한다. | active | `client/subtitle-ng-model.js:820-890`, `client/index.js:29212-29440`, `tests/subtitle-ng-model.test.js:422-654` |

## Open assumptions (announced defaults)
<!-- Record any default you adopt instead of asking, so the user can veto it at the gate. -->
<!-- assumption | adopted default | rationale | reversible? -->
| assumption | adopted default | rationale | reversible? |
| --- | --- | --- | --- |
| 입력 방식 | 생성 설정 안에 기본-OFF 체크박스와 종속 multi-line paste textarea를 두고 파일 import는 추가하지 않는다. 대본을 붙여넣는 행위만으로 활성화되지 않는다. | 사용자는 기존 기능을 유지하고 선택했을 때만 사용하라고 결정했다. | yes |
| 입력 상한 | 정규화 전 50,000 Unicode code points를 상한으로 두고 넘으면 대본 분석만 비활성화한 채 audio-only 생성을 허용한다. | 장문 대본을 수용하면서 CEP/정렬 비용을 제한하고, 분석 실패 시 기존 흐름을 유지한다. | yes |
| ASR bias | 기본 안전 모드에서는 reference-derived prompt/hotwords를 ASR에 주지 않는다. | hotwords도 고정 prompt로 모든 batch sample을 편향하므로 음성에 없는 reference term의 출력을 배제할 수 없다. | yes |
| 음성 우선 정책 | 대본은 hint/provenance이고 ASR 결과에 없는 문장·구간을 만들지 않는다. | 명시된 사용자 안전 원칙. | no (requirement) |
| 타이밍 정책 | reference reconciliation은 텍스트만 바꾸며 WhisperX start/end, caption count/order를 유지한다. | 현재 Codex validator와 Premiere delivery 계약을 보존한다. | no (requirement) |
| 사후 대조 범위 | 단조 정렬과 높은 신뢰도 게이트를 통과한 후보도 자동 반영하지 않고 검수 제안으로만 표시한다. | 텍스트 유사도와 원 ASR word score는 대체 단어의 독립 음향 증거가 아니므로 audio-first를 보장하려면 사용자 확인이 필요하다. | yes |
| 외부 의존성 | 새 NLP/forced-alignment 패키지를 추가하지 않고 현재 JS/Python/WhisperX/Codex 경계 안에서 해결한다. | installer/runtime/배포 위험과 모델 다운로드를 피한다. | yes |
| 무대본/분석 실패 | 기존 `subtitlePayload`/WhisperX/reflow/history 흐름으로 완전히 되돌아간다. | 명시된 사용자 회귀 요구. | no (requirement) |
| duration 적용 | current single-language variant에서 active/all, 0.2~30초, start 고정, next/result-bound end clamp, batch all-or-none로 적용한다. | 사용자는 단일 또는 일괄 초 단위 적용을 요청했고 이 정책이 audio sync와 no-overlap을 가장 잘 보존한다. | yes |

## Findings (cited - path:lines)

- 현재 생성 호출은 `#generateSubtitleButton` -> `generateSubtitleFromSelection()` -> `subtitlePayload()` -> `extractSubtitleRangeAudio()` -> `runWhisperx()` 순서다 (`client/index.html:928-951`, `client/index.js:1872-1878`, `client/index.js:22041-22051`, `client/index.js:31509-31594`).
- 오디오는 Premiere timeline WAV export를 우선 사용하고 실패 시 FFmpeg로 16 kHz mono PCM WAV를 만든다 (`client/index.js:28578-28685`).
- 관리 worker 요청의 inference knobs는 model/language/batchSize이고 reference prompt/context 필드는 없다 (`client/index.js:29005-29022`, `client/whisperx-worker.py:113-132`).
- worker는 ASR 뒤 별도 `whisperx.align(...)`을 실행하고 SRT/JSON을 쓴다 (`client/whisperx-worker.py:134-170`).
- `runtime-lock.json:14-18`은 WhisperX `3.8.6`과 CUDA PyTorch를 고정한다.
- WhisperX v3.8.6은 `--initial_prompt`와 `--hotwords`를 제공하지만 Python pipeline의 `transcribe()` kwargs가 아니라 `load_model(asr_options=...)`의 `TranscriptionOptions`로 설정한다 ([CLI source](https://github.com/m-bain/whisperX/blob/3ccc17b8de34f305300f8a3fd3c9f76ba820c0d0/whisperx/__main__.py#L60-L62), [pipeline/load source](https://github.com/m-bain/whisperX/blob/3ccc17b8de34f305300f8a3fd3c9f76ba820c0d0/whisperx/asr.py#L197-L209)).
- 해당 pipeline은 `self.options`를 보유하고 모든 batch sample에 고정 prompt를 적용한다 ([WhisperX v3.8.6 source](https://github.com/m-bain/whisperX/blob/3ccc17b8de34f305300f8a3fd3c9f76ba820c0d0/whisperx/asr.py#L31-L74), [options storage](https://github.com/m-bain/whisperX/blob/3ccc17b8de34f305300f8a3fd3c9f76ba820c0d0/whisperx/asr.py#L106-L170)).
- 전체 장문 대본을 prompt로 넣는 것은 Whisper context 제한과 고정 batch prompt 때문에 부적합하며, bounded hints만 ASR 단계에 사용해야 한다 ([faster-whisper source](https://github.com/SYSTRAN/faster-whisper/blob/ed9a06cd89a93e47838f564998a6c09b655d7f43/faster_whisper/transcribe.py#L193-L207)).
- `parseWhisperxJsonText()`는 word text/start/end를 보존하지만 `normalizedWord()`가 score/confidence를 버린다 (`client/subtitle-ng-model.js:315-342`, `client/subtitle-ng-model.js:885-934`).
- 현재 preferred terms는 생성 후 수동 Codex correction에만 사용되고 타임코드·자막 개수·순서를 고정한다 (`client/index.html:1077-1107`, `client/subtitle-codex-model.js:194-228`, `client/index.js:32155-32210`).
- 생성 결과는 raw SRT/JSON과 processed entries를 sequence owner key별 history에 저장한다 (`client/index.js:26890-26995`, `client/subtitle-history-model.js:16-142`).
- Premiere 적용은 별도 사용자 동작이며 일반 `{type:"createCaptionTrack", captions:[{start,end,text}]}` 계약을 사용한다 (`client/index.js:32362-32453`, `host/index.jsx:8371-8395`).
- 현재 split/merge는 word timing과 proportional fallback을 이미 지원하고 SRT/history에 commit하지만, split mode가 문장을 숨기고 작은 `/` controls만 보여 조작성 개선이 필요하다 (`client/index.html:982-1018`, `client/index.js:29440-30065`, `client/subtitle-ng-model.js:1007-1195`, `tests/subtitle_split_merge_ui_harness.py:82-180`). 직접적인 active/all duration setter는 없다.
- 작업 트리는 `client/index.js`, `client/index.html`, `host/index.jsx`, tests 및 대량의 QA evidence가 이미 수정된 상태다. 구현자는 현재 working-tree를 source of truth로 삼고 unrelated changes를 절대 되돌리지 않아야 한다.

## Decisions (with rationale)

- B(생성 전 입력 + post-ASR suggestion-only)를 기본 설계로 계획한다: 참고 대본은 Generate 전에 snapshot하지만 WhisperX는 현재와 동일한 unhinted audio-only 요청으로 실행하고, 결과 이후 audio-derived timings를 고정한 reference suggestion analysis만 수행한다.
- Generate 클릭 시 `generateSubtitleFromSelection()`의 local ephemeral `referenceRun`이 원문 snapshot을 고정한다. 원문·hotwords를 history에 직렬화되는 `generatedSubtitleResult.options` 또는 `subtitlePayload()`에 넣지 않으며 이후 textarea 변경은 실행 중 요청에 영향을 주지 않는다.
- 기본 B에서는 managed worker/CLI request가 현재와 동일하므로 prompt leakage와 추가 ASR latency가 없다.
- post-ASR suggestion analysis는 기존 reflow가 만든 processed caption/word entries의 복제본을 읽기만 한다. unique monotonic anchors 사이의 bounded local alignment에서 1 ASR word -> 1 reference token 후보만 만들고 processed entries, caption count/order/start/end 및 word timing을 변경하지 않는다.
- 기존 `normalizedWord()`와 reflow 결과 shape는 바꾸지 않는다. 체크된 실행에서만 신규 분석 sidecar가 raw WhisperX JSON의 word `score`를 `0..1|null`로 읽으며, 이는 정렬 신뢰도 표시에만 쓰고 자동 치환 권한으로 사용하지 않는다. exact anchors가 양쪽에 없는 span·재정렬·애드리브·숫자 불일치는 제안도 만들지 않는다.
- 후보 정렬은 exact unique 3-token shingles와 unique long single tokens로 anchors를 만들고 LIS로 단조 경로를 선택한다. 인접 anchor 사이 gap이 양쪽 64 tokens 이하일 때만 최대 65,536 cells의 local DP를 실행한다. 모든 결과는 suggestion-only이며 사용자가 적용할 때도 기존 subtitle edit 경계를 통해 text만 바꾸고 타이밍 불변식을 다시 검사한다.
- raw reference owner는 sequence-owner-key별 in-memory map 하나뿐이다. sequence switch는 해당 key의 session value만 복원하고 다른 sequence로 복사하지 않으며 panel unload/clear가 제거한다. localStorage, result options, history, backup, logs, errors에는 원문을 넣지 않는다.
- reference 관련 persistence schema를 추가하지 않는다. raw text, matched excerpt, suggestions, 분석 metadata는 history record/backup/localStorage/result options에 넣지 않으며, 사용자가 적용한 최종 caption text만 현재 history 동작을 따른다.
- 기존 수동 Codex correction은 사용자가 명시적으로 실행할 때 메모리에 남은 matched reference excerpt만 받을 수 있고 reference-only 문장 추가/삭제/재정렬 금지 규칙과 기존 count/timestamp validator를 유지한다. 자동 Codex는 범위 밖으로 고정한다.
- 실패 불변식: invalid/oversize reference와 분석 실패는 경고 후 current audio-only result; ASR 실패는 기존 실패; suggestion 분석 실패는 제안 없이 ASR result; cancel/stale sequence는 reference analysis 미게시; history save 실패는 이전 result 복원한다.
- QA는 mock/grep만으로 완료할 수 없다. OFF+empty, OFF+nonempty, ON+empty, ON+valid, ON+oversize, 분석 예외, 취소, stale sequence, history-save failure를 행동 테스트로 증명하고, OFF에서는 analyzer 0회 및 WhisperX worker request/CLI args/processed captions/timings/history deep-equality를 요구한다. controller rollback과 run-specific browser screenshots/actions/state/page-errors/console-errors manifest를 현재 source SHA와 함께 남긴다.
- dirty worktree 보호는 구현 첫 단계에서 대상 파일별 `git diff -- <file>` snapshot/hash를 증거화하고 `apply_patch` hunk 단위만 허용하며 formatter/whole-file regeneration을 금지한다. 완료 시 기존 hunk가 유지됐는지 재검증한다.
- 공통 기준 비교: A(pre-ASR only)는 latency/invariants/fallback cost는 낮지만 reference-derived hotwords가 audio truth를 편향하고 장문 문맥·개별 감사가 약하다. B(post-ASR suggestions only)는 audio truth/privacy/request isolation/fallback/invariants가 가장 강하고 latency/test cost가 중간이지만 ASR 자체 고유명사 개선은 없다. C(full-script forced alignment)는 일치 대본에는 강하지만 누락·재정렬 시 audio truth/invariants 위험과 latency/test cost가 가장 높다. D는 ASR 고유명사 개선 가능성이 있으나 audio truth를 지키려면 unhinted baseline + bounded-hotword second pass + candidate acoustic revalidation이 필요해 latency와 QA 비용이 가장 높다.
- A 단독은 장문 전체 문맥을 전달하지 못하고 reference bias를 독립 검증하지 못해 배제한다. B는 자동 치환보다 검수 제안을 허용하는 범위에서 가장 안전한 기본안이다.
- C 단독은 raw full script를 WhisperX align에 넣기 위한 신뢰 가능한 초기 구간이 없고 누락·애드리브·순서 변경에서 대본을 음성보다 우선할 위험이 있어 배제한다.
- host/bridge/createCaptionTrack 계약은 Scope OUT으로 고정한다. 새 reference feature는 ordinary timed caption entries만 생산한다.
- split/merge UI는 기존 model, Enter/Shift+Enter, focus/seek, commit semantics를 유지하고 큰 명시적 controls만 추가한다. duration은 현재 variant에서 start를 고정하고 end만 next.start/result bound 안에서 변경하며 invalid batch는 원자적으로 거부한다.

## Scope IN

- 생성 전 optional reference-script UI, 상태, validation, i18n, progress/summary.
- reference normalization, monotonic matching, alignment confidence pure model.
- 기본-OFF 및 명시적 opt-in run snapshot, enabled-only 분석, managed worker/direct CLI 요청 불변성.
- 기존 word/result shape를 바꾸지 않는 enabled-only score sidecar 또는 점수 부재 정책.
- 생성 결과의 suggestion-only reference analysis, 명시적 사용자 적용, existing optional Codex correction context, history metadata/privacy policy.
- focused Node/Python tests와 real browser UI QA, 무대본 회귀, cancellation/stale-sequence safety.
- reference UI는 `subtitleReferenceScriptInput`, help/counter/status/clear controls를 create stage의 생성 버튼 앞에 배치하고 375/768/1280 viewports에서 검증한다.
- split/merge explicit controls, active-row selection/ARIA/focus, selected/all duration toolbar, pure timing operations, SRT/history rollback 및 reference-suggestion re-analysis.

## Scope OUT (Must NOT have)

- 제품 코드 구현 또는 설정 변경(현재 계획 단계).
- 새 cloud STT, 새 강제정렬/NLP 모델, 새 installer/runtime dependency.
- reference script에서 새 caption/timing을 생성하거나 음성에 없는 문장을 삽입하는 기능.
- Premiere ExtendScript/bridge/schema/createCaptionTrack payload 변경.
- 원문 대본의 무제한 prompt 전달, 로그/오류 메시지에 원문 노출, 배포 산출물 생성.
- ASR `initial_prompt`/`hotwords`, worker/CLI 인자 변경, 2차 ASR, acoustic validation. 이는 향후 별도 승인 기능이며 현재 B 계획에는 포함하지 않는다.

## Resolved owner decision

- 사용자는 기존 기능을 건드리지 않고 별도 기능으로 추가하며, 선택했을 때만 사용하도록 결정했다. 따라서 안전 B를 확정하고 D는 현재 계획의 비범위로 둔다.
- 사용자는 문장 합치기·나누기를 쉽게 조작하고 자막 노출 시간을 단일 선택 또는 일괄 초 단위로 적용하는 기능도 같은 계획에 포함하도록 결정했다.
- raw script는 session-only per-sequence memory, Codex는 기존 명시적 보정 동작에서만 matched excerpt를 사용, 행동 변화는 TDD RED→GREEN과 실제 browser QA를 필수로 한다.

## Approval gate
status: approved
approach: 기존 audio-only 기능은 기본값과 처리 경로를 유지한다. 별도 체크박스가 기본 OFF이며 체크된 실행에서만 대본을 post-ASR 검수 제안에 사용한다. 기존 split/merge semantics와 shortcuts를 유지하며 controls를 명확하게 하고, current variant의 selected/all duration을 start 고정·end clamp 정책으로 적용한다.
topology: C1-C8 active shape confirmed by evidence; worker/CLI/WhisperX/Premiere 계약 변경은 범위 밖이다.
adversarial-review: APPROVE — single biased pass와 text-only auto replacement을 금지하고 B request equality 및 D dual-pass/acoustic evidence를 요구한 현재 draft에 criterion-linked blocker 없음.
metis-review: GAPS FOUND — 남아 있던 D 범위, 명시적 opt-in 부재, 전역 word shape 변경, 실패 매트릭스 및 QA 실행성 문제를 최종 계획에서 제거·해결한다.
metis-review-2: GAPS FOUND — suggestion source lifecycle, processed-variant binding, ARIA row semantics, typed duration codes, word-array invalidation, strict saved/unsaved history 결과, revision/fingerprint race, harness output contract, variant/delivery/absolute-time QA를 최종 계획에 명시해 해결한다.
pending-action: `.omo/plans/untimed-reference-script-subtitles.md`의 opt-in B, 쉬운 split/merge, selected/all duration todo/QA/commit/final-verifier를 구조 검증 후 전달한다. 승인에는 구현 권한이 포함되지 않는다.
<!-- When exploration is exhausted and unknowns are answered, set status: awaiting-approval. -->
<!-- That durable record is the loop guard: on a later turn read it and resume at the gate instead of re-running exploration. -->
