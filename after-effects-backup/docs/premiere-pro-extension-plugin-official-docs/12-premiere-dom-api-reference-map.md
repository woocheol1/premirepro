# Premiere DOM API Reference Map

조사일: 2026-05-27 KST

Premiere DOM API는 UXP plugin에서 Premiere의 프로젝트, 시퀀스, 트랙, 클립, 마커, 메타데이터, 인코딩 등을 제어하는 host-specific API다.

공식 진입점:

```javascript
const app = require("premierepro");
```

일반 패턴:

```javascript
const app = require("premierepro");

const project = await app.Project.getActiveProject();
const sequence = await project.getActiveSequence();
```

## 기본 규칙

- Premiere DOM API는 HTML DOM과 다르다. HTML DOM은 plugin UI를, Premiere DOM은 Premiere document model을 다룬다.
- CEP/ExtendScript의 호출은 동기식이었지만, UXP DOM method 호출은 대체로 asynchronous하다.
- API reference의 min version을 확인하고 `host.minVersion` 및 runtime feature detection과 맞춘다.
- 속성은 동기적으로 읽히는 형태가 많지만, method는 `await`하는 습관을 갖는다.
- 여러 변경을 묶는 action/compound action 계열 API는 undo/redo와 side effect를 고려해서 사용한다.

## 공식 Reference 구조

공식 `ppro_reference`는 크게 다음 영역으로 구성된다.

| 영역 | 공식 문서 |
| --- | --- |
| Classes | https://developer.adobe.com/premiere-pro/uxp/ppro_reference/classes/ |
| Constants | https://developer.adobe.com/premiere-pro/uxp/ppro_reference/constants/ |
| Events | https://developer.adobe.com/premiere-pro/uxp/ppro_reference/events/ |

## Classes 전체 맵

공식 문서 저장소 기준 class 목록:

| Class | 주로 확인할 때 |
| --- | --- |
| `Application` | 실행 중인 Premiere version 등 app-level 정보 |
| `Project` | active project, open/create/close/save, sequences, project items |
| `OpenProjectOptions`, `CloseProjectOptions` | project open/close option |
| `PRProduction` | active production과 production settings |
| `ProjectSettings`, `ProjectColorSettings`, `ScratchDiskSettings`, `IngestSettings` | project 설정 |
| `ProjectItem`, `ClipProjectItem`, `FolderItem`, `ProjectItemSelection` | project panel item, bin, media item, selection |
| `Sequence`, `SequenceSettings`, `SequenceEditor`, `SequenceUtils` | sequence 생성/편집/설정/insert/overwrite |
| `VideoTrack`, `AudioTrack`, `CaptionTrack` | track 접근과 track item 조회 |
| `VideoClipTrackItem`, `AudioClipTrackItem`, `TrackItemSelection` | timeline clip item과 selection |
| `Component`, `ComponentParam`, `Properties` | effect/control parameter와 property handling |
| `VideoComponentChain`, `AudioComponentChain` | clip component chain |
| `VideoFilterFactory`, `AudioFilterFactory` | effect/filter lookup 및 적용 |
| `TransitionFactory`, `AddTransitionOptions` | transition 추가/제거 옵션 |
| `Marker`, `Markers` | marker 생성, 이동, 삭제, color |
| `Metadata` | XMP metadata, schema, project column metadata |
| `EncoderManager`, `Exporter` | encoder, export, AME 연동 |
| `SourceMonitor` | source monitor 열기/재생/위치 제어 |
| `Transcript`, `TextSegments` | transcript import/export, segment handling |
| `ProjectConverter` | AAF, Final Cut Pro XML, OpenTimelineIO export |
| `AppPreference` | application preference 읽기/쓰기 |
| `EventManager` | project/encoder event listener |
| `CompoundAction` | 여러 action 묶음 |
| `FootageInterpretation` | footage interpretation 설정 |
| `FrameRate`, `TickTime`, `TimeDisplay` | 시간, 프레임레이트, 표시 단위 |
| `Guid`, `UniqueSerializeable` | 고유 ID/serialization |
| `Color`, `PointF`, `PointKeyframe`, `RectF` | 색상/좌표/키프레임/사각형 자료형 |
| `Media` | media 관련 정보 |
| `Utils`, `ProjectUtils` | utility API |

## Events

공식 events reference:

- `OperationCompleteEvent`
- `ProjectClosedEvent`
- `ProjectEvent`

event 관련 구현은 `EventManager` class와 공식 `premiere-api` sample의 `eventManager.ts`를 같이 보는 것이 좋다.

## 구현 영역별 문서 탐색 방법

| 구현하려는 기능 | 먼저 볼 공식 class | 같이 볼 sample |
| --- | --- | --- |
| 프로젝트 열기/저장/닫기 | `Project`, `OpenProjectOptions`, `CloseProjectOptions` | `premiere-api/html/src/project.ts` |
| 시퀀스 생성/설정 | `Project`, `Sequence`, `SequenceSettings` | `sequence.ts` |
| 트랙/클립 조작 | `Sequence`, `VideoTrack`, `AudioTrack`, `VideoClipTrackItem`, `AudioClipTrackItem` | `sequenceEditor.ts` |
| Project panel item 조작 | `ProjectItem`, `ClipProjectItem`, `FolderItem` | `projectPanel.ts` |
| marker 자동화 | `Marker`, `Markers` | `markers.ts` |
| metadata 읽기/쓰기 | `Metadata`, `ClipProjectItem` | `metadata.ts`, `metadata-handler` sample |
| effect 적용 | `VideoFilterFactory`, `AudioFilterFactory`, `Component`, `ComponentParam` | `effects.ts` |
| transition 적용 | `TransitionFactory`, `AddTransitionOptions` | `transition.ts` |
| keyframe 작업 | `Keyframe`, `PointKeyframe`, `ComponentParam` | `keyframe.ts` |
| source monitor 제어 | `SourceMonitor` | `sourceMonitor.ts` |
| export/encode | `Exporter`, `EncoderManager` | `export.ts`, `encoderManager.ts` |
| transcript | `Transcript`, `TextSegments` | `transcript.ts` |
| project conversion | `ProjectConverter` | `projectConverter.ts` |
| app/project settings | `AppPreference`, `ProjectSettings`, `ScratchDiskSettings`, `IngestSettings` | `settings.ts`, `appPreference.ts` |
| event listener | `EventManager`, events reference | `eventManager.ts` |

## Reference 사용 팁

- 공식 Reference의 method/property마다 Min Version을 확인한다.
- TypeScript project는 `@adobe/premierepro` package를 설치해서 타입과 autocomplete를 활용한다.
- JavaScript project도 `jsconfig.json`에 `"types": ["@adobe/premierepro"]`를 지정하면 Cursor/VS Code 도움을 받을 수 있다.
- API reference만 보고 흐름이 불명확하면 공식 `premiere-api` sample의 같은 영역 `.ts` 파일을 먼저 실행해 본다.
- API 호출 결과를 UI에 바로 반영하지 말고, 실패와 partial result를 고려해 상태 표시를 둔다.
- metadata, batch update, export 같은 작업은 undo/history와 사용자 기대를 따로 점검한다.
- 대규모 작업은 Premiere UI가 멈춘 것처럼 보이지 않도록 progress feedback을 준다.

## 공식 원문

- Premiere API overview: https://developer.adobe.com/premiere-pro/uxp/ppro_reference/
- Classes: https://developer.adobe.com/premiere-pro/uxp/ppro_reference/classes/
- Constants: https://developer.adobe.com/premiere-pro/uxp/ppro_reference/constants/
- Events: https://developer.adobe.com/premiere-pro/uxp/ppro_reference/events/
- Understanding UXP APIs: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/apis/
- Premiere DOM APIs: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/dom-apis/
- Official samples: https://github.com/AdobeDocs/uxp-premiere-pro-samples

