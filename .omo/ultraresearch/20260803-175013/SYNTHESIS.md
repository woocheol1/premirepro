# Ultraresearch Synthesis: Utility Audio -> selected clip Pitch Shifter

Workers: 15 · Waves: 3 · Sources/artifacts: 21+ · Executed verifications: 3

## Executive summary

기능 추가는 가능합니다. 이 저장소에는 이미 선택된 오디오 클립 탐색, QE 클립 매핑, 속도 변경, Pitch Shifter 추가/재사용, 파라미터 쓰기, 구조화된 결과 반환까지 호스트 구현이 들어 있습니다. 반면 Utility > Audio 클라이언트는 의도적으로 표시 전용이며 Apply 버튼과 호스트 호출이 없습니다. 따라서 UI 연결 자체는 작은 변경입니다. [R1] [R2] [R3]

그러나 현재 호스트 경로를 그대로 노출하면 안 됩니다. 전용 Pitch 경로는 영문 `Pitch Shifter` 이름을 하드코딩하고, 찾은 속성이 `Semi-tones`, `Cents`, `Ratio` 중 무엇이든 동일한 `100/speed` 비율값을 씁니다. 110% 속도에서 현재 값은 `0.91`인데, 단위별 올바른 값은 ratio `0.9091`, semitones `-1.65`, cents `-165.0`입니다. 이 문제는 소스 감사와 실행된 단위 매트릭스로 확인되었습니다. [R2] [V1]

영문/한국어 지원은 표시 이름 하드코딩이 아니라 런타임 효과 열거와 component `matchName` 우선 식별로 구현해야 합니다. Adobe는 `displayName`이 로컬라이즈되고 `matchName`이 플러그인 고유 식별자라고 문서화합니다. 현재 공식 한국어 도움말의 효과명은 `피치 변환`, 컨트롤은 `반음`, `센트`, `비율`입니다. [S2] [S3]

## Findings by theme

### 1. 현재 저장소 상태

- Utility Audio UI는 `client/index.html:696-803`에 있고, 속도 50-200%, 프리셋, 계산 비율, 안내/결과 영역을 갖지만 Apply 버튼은 없습니다. [R1]
- `client/audio-tool-model.js:10-72`는 `applyAudioSpeedPitch` payload를 이미 만들며 `pitchRatio=round(100/speed,2)`를 사용합니다. [R3]
- `client/index.js:19431-19445`에는 generic action envelope에서 첫 오디오 결과를 꺼내는 `audioApplyActionResult()`가 이미 있습니다. [R1]
- `tests/panel-regressions.test.js:964-975,1015-1053`은 Apply 버튼과 핸들러가 없어야 한다고 명시적으로 검사합니다. 기능 추가 시 이 음성 계약을 성공/실패 lifecycle 계약으로 교체해야 합니다. [R4]

### 2. 선택 클립과 효과 적용 경로

- 선택 대상은 `selectedAudioClipTargets()`가 활성 시퀀스 audioTracks의 `clip.isSelected()`를 검사해 수집합니다. [R2]
- Pitch 경로는 `qeAudioClipForTarget -> ensurePitchEffect -> findPitchParameter -> property.setValue` 순서입니다. [R2]
- ExtendScript 문서에는 selection/component/property 읽기와 `ComponentParam.setValue`가 있지만 arbitrary effect insertion은 없습니다. 현재 저장소의 삽입은 undocumented QE DOM에 의존합니다. [S4] [S5]
- QE 매핑은 direct index, 첫 scan match, 첫 generic clip fallback 순서이고 중복/모호성을 거부하지 않습니다. 잘못된 클립 mutation을 막으려면 fallback을 제거하고 유일 일치만 허용해야 합니다. [R2]

### 3. Pitch Shifter가 실제로 의미하는 것

- 현재 Adobe Premiere 문서의 Pitch Shifter는 Pitch Transpose 아래 `Semi-tones`, `Cents`, `Ratio`를 제공하며 Ratio 범위는 0.5-2.0입니다. Precision과 Splicing Frequency/Overlapping도 별도 품질 설정입니다. [S1]
- 현재 문서에는 Formant 제어가 없습니다. Formant Preserve는 legacy Premiere Elements/PitchShifter, Formant Shift는 Audition의 다른 Stretch/Pitch 처리에 속합니다. 따라서 현재 Utility 기능 범위에 Formant 옵션을 넣으면 안 됩니다. [S1] [S8]
- `Ratio`는 바뀐 주파수/원래 주파수 관계이므로 속도 변경의 역비율 보정과 맞습니다. 다만 runtime이 `반음`이나 `센트` 속성을 노출하면 각각 로그 변환값을 써야 합니다. [S1] [V1]

### 4. 영문/한국어 호환성

- 공식 영문 이름: `Pitch Shifter`, `Pitch Transpose`, `Semi-tones`, `Cents`, `Ratio`. [S1]
- 공식 한국어 도움말 이름: `피치 변환`, `피치 바꾸기`, `반음`, `센트`, `비율`. [S3]
- 2022 한국어 Premiere 스크린샷은 application parent label을 `피치 전치`로 표시하므로 도움말과 앱 리소스가 다를 수 있습니다. 기능은 parent label을 사용하지 말고 effect/component/property 열거 결과로 동작해야 합니다. [S9]
- 현재 전용 Pitch 삽입 함수는 `Pitch Shifter` / `PitchShifter`만 `getAudioEffectByName()`에 넘기므로 한국어판에서 실패할 수 있습니다. 반면 generic effect palette는 `getAudioEffectList()`의 index hostRef를 먼저 해석하므로 재사용 가능한 locale-safe 기반이 이미 있습니다. [R2] [R5]

### 5. 지원되는 미래 경로

- Premiere UXP 25.6+는 `AudioFilterFactory.createComponentByDisplayName()`과 `AudioComponentChain.createAppendComponentAction()` / insert action을 공식 지원합니다. [S6] [S7]
- Adobe 공식 sample은 audio track item -> component chain -> filter creation -> transaction insertion을 보여줍니다. [S10]
- 다만 AudioFilterFactory도 display-name 기반이고 audio용 matchName creator는 문서화되지 않았습니다. UXP로 옮겨도 runtime display-name/parameter discovery와 readback은 필요합니다. [S6] [S10]

## Recommended implementation

1. `qeAudioClipForTarget()`에서 generic first-clip fallback을 제거하고, timing/name/track 후보가 정확히 하나일 때만 mutation을 허용합니다. 후보가 0개 또는 2개 이상이면 클립별 명확한 오류로 종료합니다. [R2]
2. 전용 Pitch 경로가 generic audio effect enumeration/resolver를 공유하게 합니다. live `matchName`이 있으면 우선 사용하고, 공식 영문/한국어 aliases는 보조 수단으로만 사용합니다. 효과 객체를 해석한 뒤 `addAudioEffect(effectObject)`로 전달합니다. [R5] [S2] [S3]
3. component와 properties를 열거해 `Ratio/비율`, `Semi-tones/반음`, `Cents/센트`를 명시적으로 분류합니다. Ratio를 최우선으로 사용하고, 없을 때만 semitone/cents 변환을 합니다. [S1] [S3] [V1]
4. 쓰기 전 `getValue()/isTimeVarying()`을 확인하고, 쓴 뒤 readback이 허용 오차 내인지 검사합니다. 실패하면 성공 카운트를 올리지 않습니다. [S5]
5. 그 다음 `client/index.html`에 Apply 버튼을 추가하고, `client/index.js`에서 `hostJsonCall('applyActions',{actions:[payload]})` -> `audioApplyActionResult()` -> `renderAudioResult()` 흐름을 연결합니다. [R1]
6. 영어/한국어 effect list, Ratio/Semi-tones/Cents, 선택 없음, 1개 선택, 여러 선택, 중복 QE 후보, setValue throw/readback mismatch를 host sandbox tests로 고정합니다. [R4] [R5]
7. Premiere 25.6.3 영문/한국어 실제 실행에서 effects/components/properties dump를 한 번씩 캡처하고, 같은 클립의 전후 값을 읽어 Manual QA를 닫습니다. 로컬에는 25.6.3이 설치되어 있으나 조사 당시 Premiere가 실행 중이지 않아 live dump는 수행하지 않았습니다. [V2]

## Codebase findings

- [Utility Audio markup](F:/CursorDevelopment/app/premirepro/client/index.html) lines 696-803. [R1]
- [Audio client flow](F:/CursorDevelopment/app/premirepro/client/index.js) lines 19200-19480 and 30196-30207. [R1]
- [Audio model](F:/CursorDevelopment/app/premirepro/client/audio-tool-model.js) lines 10-72. [R3]
- [Premiere host](F:/CursorDevelopment/app/premirepro/host/index.jsx) lines 7903-8165, 9911-10023, 14086-14272. [R2] [R5]
- [Panel contracts](F:/CursorDevelopment/app/premirepro/tests/panel-regressions.test.js) lines 964-1108. [R4]
- [Host effect sandbox](F:/CursorDevelopment/app/premirepro/tests/ai-edit-panel.test.js) lines 272-409, 1575-1663. [R4]

## Verified claims

| Claim | Verdict | Evidence |
|---|---|---|
| UI 연결에 필요한 host action과 result parser가 이미 존재한다 | CONFIRMED | [R1] [R2] |
| 현재 raw ratio write가 semitone/cents에도 정확하다 | REFUTED | [R2] [V1] |
| `displayName`은 localized, `matchName`은 unique plug-in identifier다 | CONFIRMED | [S2] |
| 현재 한국어 공식 effect/control 명칭은 `피치 변환`, `반음`, `센트`, `비율`이다 | CONFIRMED | [S3] |
| QE target mapping이 모호한 후보를 거부한다 | REFUTED | [R2] |
| UXP 25.6+에 공식 audio filter insertion action이 있다 | CONFIRMED | [S6] [S7] [S10] |

## Contradictions

- 저장소 UI는 pitch 값을 자동 적용하지 않는다고 안내하지만 host에는 자동 적용 action이 이미 있습니다. 이는 의도적인 display-only client 계약으로 해석됩니다. [R1] [R4]
- current host는 `Transpose`를 semitone으로 분류하지만 Adobe는 `Ratio`를 별도 단위로 문서화합니다. unit-aware 분류로 해결해야 합니다. [R2] [S1]
- 한국어 HelpX는 `피치 바꾸기`, 2022 application screenshot은 `피치 전치`를 사용합니다. parent label을 automation key로 사용하지 않는 것으로 해결합니다. [S3] [S9]
- QE는 실사용 가능하지만 공식 ExtendScript DOM에는 effect insertion이 없습니다. 단기 CEP는 guarded QE, 장기 25.6+ 경로는 UXP가 적절합니다. [S4] [S6] [S7]

## Gaps

- 이 컴퓨터의 Premiere Pro 25.6.3은 설치되어 있지만 실행 중이 아니어서 현재 한국어/영문 application의 live `matchName`, property index/type, readback을 캡처하지 못했습니다. 구현은 이 값을 하드코딩하지 않고 진단 dump로 수집해야 합니다. [V2]
- current Korean application의 parent-group 문자열이 `피치 전치`인지 HelpX의 `피치 바꾸기`인지 확정하지 못했습니다. 기능 동작에는 필요하지 않습니다. [S3] [S9]
- 공개된 static Pitch Shifter matchName/property index는 찾지 못했습니다. 임의 값을 발명하지 않습니다. [S2] [S10]

## Expansion trace

- Wave 1: 8 lanes -> existing host action, locale risk, QE risk, current controls, UXP lead.
- Wave 2: 5 lanes -> result envelope closed, raw-unit bug proven, QE ambiguity proven, UXP transaction closed, legacy Formant separated.
- Wave 3: 2 lanes -> conversion matrix executed, runtime effect-list resolver reuse proven.
- Convergence: 2 expansion waves complete, unchecked actionable leads 0. Remaining gaps require live Premiere runtime capture and are converted into implementation QA gates.

## Sources ranked

- [S1] Adobe English Pitch Shifter reference: https://helpx.adobe.com/ca/premiere/desktop/add-audio-effects/apply-audio-effects/audio-effects-library.html
- [S2] Adobe Premiere scripting Component guide: https://ppro-scripting.docsforadobe.dev/sequence/component/
- [S3] Adobe Korean Pitch Shifter reference: https://helpx.adobe.com/kr/premiere/desktop/add-audio-effects/apply-audio-effects/audio-effects-library.html
- [S4] Premiere scripting Sequence/TrackItem guide: https://ppro-scripting.docsforadobe.dev/sequence/sequence/
- [S5] Premiere scripting ComponentParam guide: https://ppro-scripting.docsforadobe.dev/sequence/componentparam/
- [S6] Adobe UXP AudioFilterFactory: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/audiofilterfactory
- [S7] Adobe UXP AudioComponentChain: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/audiocomponentchain
- [S8] Adobe legacy Premiere Elements reference: https://helpx.adobe.com/archive/en/premiere-elements/14/premiere-elements_reference.pdf
- [S9] Korean Premiere UI evidence: https://newcodingman.tistory.com/961 and https://kkumi-is-dream.tistory.com/248
- [S10] AdobeDocs sample SHA 4c0defe3: https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/4c0defe3c81a750895a200dd643a671d169c2082/sample-panels/premiere-api/src/effects.ts#L57-L198
- [R1] `client/index.html`, `client/index.js` current worktree.
- [R2] `host/index.jsx` current worktree.
- [R3] `client/audio-tool-model.js` current worktree.
- [R4] `tests/panel-regressions.test.js`, `tests/ai-edit-panel.test.js` current worktree.
- [R5] Wave 3 runtime-effect resolver audit.
- [V1] `verify-pitch-unit-matrix.md` and executed script output.
- [V2] local installation inspection: Adobe Premiere Pro 25.6.3 installed; process absent during research.

Access date for web sources: 2026-08-03.
