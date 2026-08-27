# Ultraresearch Synthesis: Premiere Pro 25/26 마스크와 키프레임 제어

Workers: 29 · Waves: 4 · Sources: 25+ · Verifications: 2

## Executive summary

Premiere 26의 마스크 UI는 Object Mask, 새 Rectangle/Ellipse/Pen, Clip/Frame 조정, 양방향/프레임 단위 트래킹, Feather·Opacity·Expansion·Invert·Blend, Sharp/Smooth까지 크게 확장됐다. 그러나 공개 플러그인 API의 범위는 UI보다 훨씬 작다. 26.3의 `ObjectMaskUtils`는 프로젝트/시퀀스 안에 Object Mask가 하나라도 있는지만 알려 주며, 마스크 생성·선택·경로점·트래킹·Feather/Expansion·Sharp/Smooth 변경은 공개하지 않는다. 따라서 이 플러그인이 Adobe Object Mask 자체를 직접 조종한다고 약속하면 안 된다. [Source 1][Source 4][Source 8][Source 9][Source 10]

키프레임은 더 낫다. Premiere 25.6부터 UXP `ComponentParam`/`Keyframe`으로 typed value, 키 추가·삭제, 시간 가변 상태, coarse interpolation mode를 트랜잭션으로 제어할 수 있다. 하지만 Premiere UI 속도 그래프의 in/out velocity, influence, 베지어 핸들, spatial tangent는 공개 API에 없다. 현재 저장소의 editable-keyframe 경로도 `ease`와 `bezier`를 모두 숫자 5로 보내므로 두 선택이 실질적으로 같다. [Source 1][Source 2][Source 3][Source 5][Source 14][Source 15][Local 1]

따라서 권장 구조는 하나의 만능 경로가 아니라 dual adapter다. 25.6+에서 live capability probe를 통과한 경우 UXP typed keyframes를 쓰고, 정확한 사용자 정의 가속/감속은 여러 Linear 샘플 키로 근사하거나 플러그인 소유의 네이티브 커브로 렌더링한다. 마스크는 현재 RGBA cutout overlay를 유지하고, 필요하면 별도의 Track Matte Key 프로토타입 또는 자체 native/Hybrid matte 효과를 추가한다. CEP는 구버전용 별도 degraded adapter로 남기되 QE 효과 삽입의 비공식성을 명시해야 한다. [Source 1][Source 2][Source 5][Source 16][Source 20][Local 2][Local 3]

## 버전별 결론

| 버전 | 공개 자동화 | 새 마스크 UI | 주요 위험 | 권장 정책 |
|---|---|---|---|---|
| 25.5 | CEP/ExtendScript 중심; UXP는 production floor 아님 | 새 Object Mask 없음 | QE 비공식, velocity/tangent 없음 | legacy adapter만 |
| 25.6 | UXP ComponentParam/Keyframe 공식 floor | 새 마스크는 Beta build에서만 | API 존재가 실제 렌더 성공을 보장하지 않음 | capability probe 후 제한 활성화 |
| 26.0 | 25.6 UXP API 유지 | Object Mask/새 shape mask 정식 출시 | Transform 값 변경 시 커브 reset; Object Mask 초기 결함 | easing 자동화 위험 버전, 가능하면 26.2+ 요구 |
| 26.2 | UXP Hybrid 정식 지원 | Sharp/Smooth 추가 | 26.0 reset은 수정; 26.2.3 새 키 ease 상속 버그 | 모든 키 값을 명시하고 상속에 의존하지 않음 |
| 26.3+ | action lock 규칙 강화; `ObjectMaskUtils.hasObjectMask` | tracking/복구 개선 | stale action/object, mask mutation API 부재 | synchronous locked transaction + readback |

근거: UXP의 25.6 정식 출시, 26.2 Hybrid, 26.3 action 규칙과 ObjectMaskUtils 추가는 공식 changelog에 명시돼 있다. [Source 1][Source 4] Object Mask는 25.x Beta preview 후 26.0에 출시됐고, 26.2에 Sharp/Smooth가 추가됐으며 초기 26.x write/export 결함도 공식 known-issues에 기록됐다. [Source 7][Source 10][Source 11][Source 23] 26.0 Transform reset은 26.2에서 수정됐지만, 26.2.3의 새 키 ease 상속 문제는 Adobe가 재현한 뒤에도 2026-08-25 기준 공개 수정 버전이 없었다. [Source 12][Source 13]


## 현재 저장소의 실제 상태

1. 효과 삽입은 CEP -> ExtendScript -> QE `addVideoEffect/addAudioEffect` 경로다. 삽입 후 지원 DOM의 `clip.components`/properties로 값을 쓴다. QE는 Adobe가 비공식/비지원이라고 명시한 경로다. [Local 4][Source 16]

2. Zoom/In editable 경로는 Position/Scale 키를 쓰고 `setInterpolationTypeAtKey()`를 호출하지만, `linear`은 0, `ease`와 `bezier`는 모두 5다. 별도의 가속도·감속도 크기나 spatial tangent는 쓰지 않는다. 반환값의 `premiere-auto-bezier-default`도 관찰 결과가 아니라 코드상 라벨이다. [Local 1][Source 14]

3. `TFZoomEffect`는 `matched` 고정 cubic, `bezier`라는 이름의 smoothstep, `linear`을 자체 수학으로 계산한다. 이 결과는 플러그인 안에서 재현 가능하지만 Premiere 속도 그래프의 핸들과 동등하지 않다. 현재 파라미터는 정적이고 BGRA 8-bit만 처리한다. Host 응답이 모든 모드에 matched control points를 반환하는 metadata bug도 있다. [Local 2][Verification 1]

4. Cutout은 raster mask -> RGBA PNG -> 새 비디오 트랙 삽입이다. Track Matte Key도, native Premiere mask도 아니다. brush region JSON은 bounds/point/pixel count만 갖고 Bézier vertices/tangents가 없다. [Local 3][Local 5]

5. 체크인된 UXP probe는 component/param/keyframe 목록을 읽기만 한다. 설치된 Premiere는 26.3.2.2지만 fixture는 25.6.3 세션에 묶여 있고, 성공한 live probe artifact가 없어 실제 25/26 host mutation은 아직 검증되지 않았다. [Local 6][Verification 1]

## 키프레임 감속·가속이 잘 안 된 이유

- legacy mode 1/2/3(Ease In/Out/Both)는 Adobe 문서에서 이미 obsolete다. 현재 코드는 이 모드를 쓰지 않고 Bezier 5만 사용한다. [Source 14]
- Bezier 5는 “베지어 모드”만 선택한다. velocity/influence/handle 값을 정하는 API가 없으므로 사용자가 기대하는 감속·가속 강도를 만들 수 없다. [Source 2][Source 3][Source 15]
- 저장소의 `ease`/`bezier` UI가 동일한 5로 합쳐져 있어 UX상 다른 선택처럼 보여도 host write는 같다. [Local 1]
- Premiere 26.0에는 기존 커브가 값 변경 시 초기화되는 실제 회귀가 있었고 26.2에서 수정됐다. [Source 12]
- 26.2.3에는 새 key가 이전 Ease In/Out을 상속하지 않는 별도 버그가 Adobe에 의해 재현됐다. 자동화는 상속에 의존하지 말고 모든 키와 모드를 명시해야 한다. [Source 13]
- 26.3부터 action 객체를 lock 밖에서 만들면 stale/invalid object가 될 수 있다. discovery는 lock 전, fresh resolve/action create/transaction은 동기 lock 안에서 처리해야 한다. [Source 1][Source 19]

## 권장 제어 설계

### A. UXP typed-keyframe adapter (25.6+)

- component는 stable match name으로 찾고, parameter는 index/type schema를 build별로 탐색한다. localized display name만 믿지 않는다. [Source 2][Source 5]
- `number`, `PointF`, `Color`, `boolean`, `string`을 타입별로 쓴다. Position은 scalar가 아니라 `PointF`일 수 있다. [Source 2]
- runtime host의 `ppro.Constants.InterpolationMode.*`를 사용한다. type-only `.d.ts` enum 순서나 하드코딩 숫자를 소스 오브 트루스로 삼지 않는다. [Source 5][Source 6]
- 모든 action 생성과 transaction 실행을 synchronous `lockedAccess` 안에서 하고, secondary action 누락을 방지한다. [Source 1][Source 5][Source 18][Source 19]
- 성공 판정은 method return이 아니라 key list/value readback, Effect Controls 관찰, rendered frame, Undo, save/reopen까지 포함한다. [Source 18][Source 19][Verification 1]

### B. 사용자 정의 감속·가속

공개 API가 핸들을 주지 않으므로 두 경로를 분리한다.

1. **Sampled curve keys**: 사용자가 `ease-in strength`, `ease-out strength`, in/out duration, overshoot 등을 정하면 cubic/spring 함수를 6~16개의 Linear key로 샘플링한다. 공개 keyframe CRUD만 사용하므로 tangents가 없어도 원하는 곡선을 근사할 수 있다. 단, timeline key가 많아지고 수동 편집성이 떨어지므로 “정밀 커브” 모드로 분리한다. 이 권고는 UXP의 typed key writes와 저장소의 검증된 curve math를 조합한 설계 추론이다. [Source 2][Local 2]

2. **Deterministic native curve**: `TFZoomEffect`가 자체 커브를 렌더링하게 한다. UI에는 `matched cubic`, `smoothstep`, `linear`을 정확히 표시하고, 향후 custom cubic control points, 비대칭 in/out duration, hold, overshoot, pan path, shutter/sample controls를 추가할 수 있다. 이 경로는 Premiere keyframe handles와 호환되는 것이 아니라 effect-owned animation이다. [Local 2]

### C. 마스크/매트 제어

- **당장 지원 가능**: 현재 RGBA cutout overlay, 외부 AI segmentation/refinement, opacity/edge 후처리. 이것을 “Premiere Object Mask”라고 부르면 안 된다. [Local 3][Local 5]
- **새로 구현 가능한 후보**: Track Matte Key. UXP에는 effect/component-chain primitives가 있으나 Adobe가 Track Matte Key match name과 parameter schema를 공개하지 않아 live runtime discovery가 필요하다. 세 트랙 정렬, matte track, Alpha/Luma, rollback까지 검증해야 한다. [Source 20]
- **플러그인 소유 고급 마스크**: 26.2+ Hybrid/native processing으로 자체 tracking과 matte rendering을 하고, feather/expand/opacity/invert/blend를 effect-owned params로 노출한다. 이는 Adobe Object Mask 제어가 아니다. [Source 1][Source 17]
- **편집 가능한 외부 경로**: Mocha shape export/paste는 Premiere mask로 가져올 수 있지만 외부 라이선스와 human/UI step이 필요하다. [Source 21]
- **UI automation**: Frame mode 선택과 tracker 버튼 같은 공개 API 부재 기능에만 guarded fallback으로 쓴다. Clip mode는 전체 clip 조정, Frame mode는 현재 frame key 생성이므로 automation 전후에 두 시점 값이 달라졌는지 검증해야 한다. [Source 8][Source 22]

## 추천 사용자 컨트롤

- Engine: `Editable UXP keys` / `Sampled custom curve` / `TF Agent native curve`
- Curve: Linear / Host Bezier / Matched cubic / Smoothstep / Custom cubic / Overshoot
- Timing: separate zoom-in, hold, zoom-out; asymmetric acceleration/deceleration strength
- Channels: Position and Scale independently; anchor lock; pan path; motion blur/shutter
- Existing keys: preserve outside range / replace range / replace all / fail on conflict
- Validation: build/version, parameter type, key count/value readback, render/persistence status
- Mask source: RGBA cutout / Track Matte prototype / Mocha import / native-plugin matte
- Mask controls for plugin-owned matte: feather, expand/contract, opacity, invert, blend, edge quality, tracking model; do not label these as Adobe Object Mask controls.

## Contradictions resolved

- Generated TypeScript enum ordinals conflict with Adobe's numeric table, but host `require("premierepro").Constants...` reads the runtime value; type declarations are not runtime code. [Source 5][Source 6]
- GitHub sample issue #36 is not clean proof of host failure because its reproduction forgets to add the second action. It still reinforces the need for readback and live verification. [Source 18]
- “Track Matte” was corrected to “RGBA alpha overlay” for the current code. True Track Matte is only a future prototype. [Local 3][Source 20]
- “Exact curve” was corrected to “deterministic effect-owned curve math,” not Premiere tangent equivalence. [Local 2]

## Gaps

- No safe live mutation run was performed because Premiere 26.3.2 is currently running with a user session, the UXP fixture is stale, and no disposable project was authorized. [Verification 1]
- Full `.prm` build is blocked by missing Premiere SDK headers and PiPL converter; standalone native math did pass. [Verification 1]
- Track Matte Key's runtime match name/parameter schema and track-creation path remain unverified. [Source 20]
- Adobe has not published Object Mask authoring/tracking APIs beyond presence detection. [Source 4]

## Expansion trace

- Wave 1: 14 axes covered repository, official UXP/ExtendScript/C++, mask releases/UI, regressions, third-party products, and pinned OSS samples.
- Wave 2: expanded enum declarations, mask mutation, regression chronology, architecture routes, local SDK, execution evidence, Clip/Frame semantics.
- Wave 3: resolved runtime-vs-type enum contradiction, separated 26.0 reset from 26.2.3 inheritance, audited version matrix, ran design gate.
- Wave 4: closed live-matrix feasibility, 26.3 action semantics, Track Matte feasibility, and native effect limitations.
- Convergence: no unchecked public/documentation/codebase lead remains. Remaining items require a disposable live Premiere session, external SDK download, or product decision.

## Sources (ranked)

1. [Adobe Premiere UXP changelog](https://developer.adobe.com/premiere-pro/uxp/changelog/)
2. [Adobe ComponentParam API](https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/componentparam)
3. [Adobe Keyframe API](https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/keyframe)
4. [Adobe ObjectMaskUtils API](https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/objectmaskutils)
5. [Adobe UXP keyframe sample, pinned](https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/08366381094c599cb5a2065574567d105a7dd322/sample-panels/premiere-api/src/keyframe.ts)
6. [Premiere TypeScript declarations, pinned](https://github.com/adobe/premierepro-types/blob/0ef644c92f422b4f01cddffd9d2be01dba6660a7/src/premierepro.d.ts)
7. [Adobe Premiere release notes](https://helpx.adobe.com/premiere/desktop/whats-new/release-notes.html)
8. [Adobe mask tracking and Clip/Frame docs](https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/mask-tracking-tools.html)
9. [Adobe mask refinement/combination docs](https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/refining-and-combining-masks.html)
10. [Adobe Object Mask Sharp/Smooth docs](https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/apply-sharp-and-smooth-modes-in-object-masking.html)
11. [Adobe new masking announcement](https://community.adobe.com/announcements-732/now-released-new-masking-tools-311921)
12. [Adobe 26.0 Transform reset report/fix](https://community.adobe.com/bug-reports-728/in-the-new-version-26-the-transform-effect-keyframes-reset-when-adjusting-values-1552624)
13. [Adobe 26.2.3 keyframe inheritance report](https://community.adobe.com/bug-reports-728/new-keyframes-on-effect-controls-panel-don-t-carry-over-the-bezier-curves-of-previous-keyframes-1626233)
14. [Premiere ExtendScript ComponentParam guide](https://ppro-scripting.docsforadobe.dev/sequence/componentparam/)
15. [Adobe developer forum: velocity/tangent feature request](https://forums.creativeclouddeveloper.com/t/feature-request-read-write-keyframe-easing-and-selection-properties/11858)
16. [Adobe staff: QE is unsupported](https://community.adobe.com/questions-729/qe-what-is-this-rabbithole-1368385)
17. [Adobe staff: effect can render matte but cannot create Premiere mask](https://community.adobe.com/questions-729/premiere-sdk-is-it-possible-to-add-an-alpha-matte-through-premiere-script-1407711)
18. [Adobe sample issue #36](https://github.com/AdobeDocs/uxp-premiere-pro-samples/issues/36)
19. [Adobe forum: 26.3 action scope](https://community.adobe.com/questions-729/premiere-pro-26-3-regression-componentparam-createsetvalueaction-throws-the-script-object-is-no-longer-valid-1628867)
20. [Adobe Track Matte Key workflow](https://helpx.adobe.com/lt/premiere-pro/how-to/add-track-matte-key.html)
21. [BorisFX Mocha 2026.5 guide](https://borisfx.com/documentation/mocha/2026.5.0/)
22. [Adobe: ExtendScript mask paths unavailable](https://community.adobe.com/questions-729/extendscript-access-to-mask-paths-1369301)
23. [Adobe known/fixed issues](https://helpx.adobe.com/premiere/desktop/troubleshooting/limitations-and-known-issues/known-and-fixed-issues.html)

### Local evidence

- Local 1: `host/index.jsx:7864-7966,8109-8248`
- Local 2: `native/zoom-effect/zoom_math.hpp:8-79`, `TFZoomEffect.r:11-59`, `TFZoomEffect.cpp:133-219`
- Local 3: `client/cutout-model.js:106-147`, `client/cutout-controller.js:233-246`
- Local 4: `host/effects.jsx:668-709,963-1199`
- Local 5: `client/cutout-mask-editor.js:21-29,240-285`
- Local 6: `tests/fixtures/premiere-uxp-speed-probe/main.js:35-72,136-204`
- Verification 1: `verify-zoom-keyframe-contract.md` and `.omo/evidence/keyframe-native-curve-20260825/`
