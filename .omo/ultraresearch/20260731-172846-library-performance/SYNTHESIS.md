# 라이브러리 대용량 성능 조사 종합

조사일: 2026-07-31
대상: TF agent Premiere CEP 패널의 라이브러리 탭
질문: 대용량·혼합 미디어 폴더에서 왜 멈춤과 버벅임이 생기며, 무엇을 먼저 최적화해야 하는가?

## 결론

현재 병목의 우선순위는 검색 필터가 아니라 다음 두 경로다.

1. 폴더를 열 때 재귀 탐색과 파일 메타데이터 조회가 동기식으로 실행되어 CEP UI 스레드를 막는다. 현재 구현은 최대 1,200개 항목까지 전체 트리를 탐색하고 정렬한 뒤 화면을 갱신한다 (`client/index.js:141`, `client/index.js:9644`, `client/index.js:9713`). 로컬 검증에서는 동기 탐색 중 타이머가 20회 중 0회 실행됐고, 13,980개 항목에서 약 111 ms 동안 이벤트 루프가 막혔다. 절대 시간은 Node 24/Windows 측정값이라 CEP와 동일하다고 볼 수 없지만, 동기 I/O가 사용자 입력과 페인트를 밀어낸다는 구조적 결론은 확인됐다. [Verification V1]
2. 한 페이지에 120개 카드를 새로 만들면서 GIF 포스터 디코딩, 영상 프레임 추출, MOGRT 미리보기 추출을 즉시 예약한다. 현재 카드 생성 경로를 계측한 대표 혼합 페이지는 요소 1,562개, 이벤트 리스너 696개, GIF 이미지 24개, 영상 작업 24개, MOGRT 작업 24개를 즉시 만들었다. 영상만 120개인 페이지는 최대 요소 2,520개, 리스너 960개, seek/draw/encode 시도 600회를 유발할 수 있다. [Verification V3]

반대로 1,200개 항목에서 두 번의 필터 패스는 검색어가 있어도 약 0.36 ms였다. 인덱싱으로 아낄 수 있는 시간은 약 0.33 ms라서 지금 멈춤 현상의 주원인으로 보기 어렵다. 필터 최적화는 우선순위에서 제외해야 한다. [Verification V2]

## 현재 코드에서 확인한 원인

### 1. 페이지네이션이 작업량을 충분히 제한하지 않는다

페이지네이션은 최종 DOM 항목 수만 120개로 제한한다. 그 전에 전체 소스 트리 스캔, 정렬, 필터 파생이 수행되고, 페이지에 들어온 120개는 전부 카드와 미디어 작업을 생성한다. 따라서 “60/120/240” 같은 단순 페이지 크기 선택보다 실제 뷰포트와 근접 영역만 마운트하는 가상화가 더 직접적인 해결책이다. [Code C1] [Source 1]

PhotoPrism은 보이는 구간 주변에 제한된 여유 영역을 두고 플레이스홀더를 유지하며, 캐시는 크기를 제한하고 세대 값으로 오래된 비동기 결과를 거부한다. Immich도 긴 타임라인을 월 단위로 가상화하고 적응형 이미지 로더와 취소 경로를 사용한다. 이 패턴은 현재 카드 그리드에 그대로 적용 가능한 선행 사례다. [Source 10] [Source 11] [Source 12] [Source 13]

### 2. 미디어 미리보기가 가시성과 무관하게 시작된다

GIF는 전체 파일을 이미지로 디코딩해 캔버스 포스터를 만들고, 영상은 여러 시점으로 seek해 밝기를 검사한 뒤 JPEG data URL을 캐시하며, MOGRT는 별도 PowerShell 추출 작업과 디스크 캐시를 사용한다. 이 작업들은 카드가 화면 아래에 있어도 페이지 렌더 시 큐에 들어간다. [Code C2] [Verification V3]

`IntersectionObserver`는 스크롤 이벤트를 직접 반복 계산하지 않고 비동기적으로 가시성 변화를 알려주므로, 카드 셸만 먼저 만들고 보이는 카드와 근접 카드만 미디어 큐에 넣는 게 적절하다. [Source 3] GIF 같은 애니메이션 콘텐츠는 가능하면 동영상 포맷과 정적 포스터로 대체하는 편이 전송·디코딩 비용에 유리하다. [Source 5] 영상은 `preload="none"`과 포스터를 사용하고, 실제 hover 또는 가시성 진입 때만 로드해야 한다. [Source 6]

### 3. 전체 재렌더와 비동기 작업의 수명 관리가 약하다

필터, 페이지, 폴더가 바뀔 때 카드 영역을 비우고 다시 만들기 때문에 안정적인 카드 셸을 재사용하지 못한다. 영상 큐에는 일부 실행 세대 보호가 있지만 MOGRT 큐에는 동일한 수준의 취소 토큰이 없고, 이전 화면의 추출 작업이 계속될 수 있다. MOGRT 자식 프로세스는 타임아웃·취소가 없고 미리보기 메모리/디스크 캐시도 상한과 정리 정책이 부족하다. [Code C2] [Code C3]

오래된 비동기 결과는 `generation + 파일 지문(path/mtime/size)`으로 거부하고, 메모리 캐시는 LRU 크기 또는 메모리 예산으로 제한해야 한다. Blob URL을 사용하는 경우 카드 폐기 시 `URL.revokeObjectURL()`로 해제해야 한다. [Source 7] [Source 11]

### 4. CEP 런타임 차이를 전제로 해야 한다

프로젝트 매니페스트는 CSXS 9.0과 Node 혼합 컨텍스트를 사용하고 Premiere 14 이상을 폭넓게 지원한다 (`CSXS/manifest.xml:18`, `CSXS/manifest.xml:28-29`). CEP 11.1은 Chromium 88 계열, CEP 12는 Chromium 99 계열이므로 최신 Chrome만 기준으로 구현하면 안 된다. 모든 성능 API는 실제 호스트에서 기능 감지 후 사용해야 한다. [Source 8] [Source 9]

이 기준에서 `IntersectionObserver`, `HTMLImageElement.decode()`, `createImageBitmap`, `OffscreenCanvas`, `requestIdleCallback`, `AbortController`는 기능 감지와 폴백을 전제로 사용할 수 있다. `content-visibility`는 Chromium 85부터 있지만 정확한 플레이스홀더 높이와 `contain-intrinsic-size` 호환성을 주의해야 한다. 반면 영상 요소의 네이티브 lazy loading은 이 CEP 런타임에서 의존할 수 없다. [Source 2] [Source 3] [Source 15]

## 권장 구현 순서

### P0: 체감 멈춤을 먼저 제거

1. 카드 그리드를 행 단위로 가상화한다. 전체 데이터는 유지하되 보이는 행과 위·아래 1~2행만 DOM에 마운트하고, 나머지는 동일 높이 플레이스홀더로 유지한다. 첫 목표는 120개 전체가 아니라 대략 20~40개 카드만 살아 있도록 제한하는 것이다. [Source 1] [Source 10]
2. GIF·영상·MOGRT 작업은 `IntersectionObserver`로 근접 카드에만 예약한다. 화면을 벗어나거나 폴더/페이지가 바뀌면 세대 토큰으로 대기 작업과 결과 적용을 취소한다. 영상/MOGRT 동시 실행 수는 우선 1~2개로 제한하고 실제 CEP 프로파일로 조정한다. [Source 3] [Source 13]
3. GIF는 hover 전 정적·저해상도 포스터만 표시한다. 영상은 `preload="none"`과 포스터를 사용하고 hover 시 재생하며, 카드가 사라지면 pause, src 해제, Blob URL 정리를 수행한다. [Source 5] [Source 6] [Source 7]
4. 영상·MOGRT 메모리 캐시는 LRU 50~100개 또는 명시적 메모리 예산으로 제한하고, 디스크 프록시는 마지막 접근 시각/총 용량 기준으로 정리한다. 오래된 비동기 완료는 세대 값으로 폐기한다. [Source 11]

### P1: 스캔과 재렌더 구조 개선

1. `readdirSync/statSync` 재귀 순회를 `fs.promises.readdir({ withFileTypes: true })` 기반 비동기 탐색으로 바꾸고, 일정 항목마다 페인트에 양보한다. 새 스캔이 시작되면 이전 스캔 결과를 폐기하는 run token을 둔다. [Verification V1]
2. 정렬·필터가 끝난 데이터 전체를 기다리지 말고 폴더 우선 배치를 안정적으로 스트리밍한다. 파일 크기·수정 시각처럼 카드에 즉시 필요하지 않은 stat은 가시성 진입 시 지연 조회한다.
3. `innerHTML = ""` 전체 재생성 대신 안정적인 카드 셸/키를 재사용하고 이벤트 위임을 적용한다. DOM 크기가 커질수록 스타일 계산과 상호작용 비용이 커지므로, 가상화와 함께 적용해야 효과가 크다. [Source 4]
4. MOGRT 추출 프로세스에 타임아웃, 작업 세대, 프로세스 트리 취소를 추가한다. 매니페스트는 스키마·경로 포함 관계·파일 지문을 검증하고 원자적으로 교체한다. [Code C3]

### P2: 중복 작업과 관측성 정리

1. 이미 활성화된 소스 폴더를 다시 클릭했을 때 재스캔하지 않는다.
2. 빈 폴더도 “스캔 완료” 상태를 따로 기억해 탭 재진입 때 매번 다시 읽지 않는다.
3. 개발 모드에만 CEP 성능 프로브를 둔다. 스캔/렌더 시간, 마운트 카드 수, 큐 깊이, 취소 수, long task를 기록하되 경로·토큰·사용자 데이터는 저장하지 않는다.
4. 실제 지원 Premiere/CEP 버전별로 같은 대형 폴더를 열고 첫 상호작용 가능 시간, 최대 long task, 스크롤 프레임 드롭, 메모리 안정화를 비교한다.

## 하지 말아야 할 우선 작업

- 필터를 별도 검색 인덱스로 바꾸는 작업은 현재 1,200개 상한에서 효과가 매우 작다. [Verification V2]
- 페이지 크기 숫자만 낮추는 것은 미디어 작업량 일부만 줄이고 전체 동기 스캔은 그대로 둔다.
- 무한 스크롤만 추가하면 오래된 카드가 계속 DOM에 남으므로 가상화를 대체하지 못한다. [Source 1]
- Adobe의 CEPHtmlEngine 고CPU 지원 문서는 Creative Cloud Libraries/로그 폴더 문제의 복구 절차다. 현재 라이브러리 JS 렌더링의 일반 최적화 처방으로 적용할 근거는 없다. [Source 16]

## 이번에 반영한 UI 수정

- 상단의 현재 경로·표시 개수·폴더/파일 개수 정보행을 라이브러리 카탈로그에서 제거했다 (`client/styles.css:10884`).
- 카드 hover/선택/focus 외곽선을 카드 내부의 최상단 `::after` 레이어로 옮겼다. `inset: 0`, `z-index: 20`이라 썸네일이나 하위 요소에 파란 테두리가 가려지지 않는다 (`client/styles.css:11013-11040`).
- 회귀 테스트는 정보행 숨김, 전체 외곽선 오버레이, 카드형/리스트형 전체 선택 테두리를 검사하며 194개가 통과했다. [Verification V4]
- 실제 Headless Chrome에서 마우스 이동을 전달해 `:hover` 상태를 만들었다. 계산 스타일은 테두리 `rgb(45, 155, 240)`, `z-index: 20`이었고 네 변이 하위 썸네일 위에 끊김 없이 보이는 캡처를 확인했다 (`hover-outline-qa.png`). [Verification V5]

## 검증 결과

| ID | 방법 | 결과 | 한계 |
|---|---|---|---|
| V1 | 현재 동기 탐색 패턴과 비동기 Dirent 탐색을 Windows/Node 24에서 비교 | 동기 탐색 동안 이벤트 루프 차단 확인, 13,980개에서 약 111 ms | CEP의 실제 디스크·CEF 절대 시간과 동일하지 않음 |
| V2 | 1,200개 항목의 기존 2-pass 필터, 융합 필터, 인덱스 필터 비교 | 기존 검색 필터 약 0.36 ms, 주병목 가설 반박 | 카드 렌더·디코딩은 포함하지 않음 |
| V3 | 실제 카드 생성 함수를 DOM 계수 shim으로 실행 | 혼합 120장: 요소 1,562, 리스너 696, 미디어 작업 72개 | 생성 횟수 계측이며 브라우저 시간 측정은 아님 |
| V4 | `node --check client/index.js` 및 `node --test tests/panel-regressions.test.js` | 194/194 통과 | 연결된 Premiere CEP에서의 시각 QA는 미실행 |
| V5 | 실제 스타일시트를 로드한 Headless Chrome에 CDP 마우스 이동을 전달하고 computed style·스크린샷 확인 | `:hover=true`, 파란 테두리, `z-index:20`, 네 변 표시 확인 | Chrome 150이며 Premiere 내장 Chromium 자체는 아님 |

세부 재현 자료는 같은 폴더의 `verify-sync-scan.md`, `verify-filter-passes.md`, `verify-card-cost.md`, `verified-claims.md`, `claim-ledger.md`에 있다.

## 남은 검증 공백

현재 세션에는 실제 Premiere CEP 패널 연결이 없다. 일반 Chromium에서는 hover 외곽선을 직접 확인했지만 다음 항목은 실제 지원 호스트에서 추가 확인해야 한다.

- 파란 외곽선이 지원하는 모든 Premiere/CEP 런타임에서도 동일하게 보이는지
- Chromium 88/99 환경의 실제 decode/seek/MOGRT 프로세스 비용
- 가상화 적용 후 키보드 탐색, 드래그 정렬, hover 재생이 함께 유지되는지

성능 구현 단계에서는 개발용 프로브와 실제 CEP 수동 시나리오를 완료 조건으로 삼아야 한다.

## 소스

1. [web.dev, Virtualize large lists with react-window](https://web.dev/articles/virtualize-long-lists-react-window)
2. [web.dev, content-visibility](https://web.dev/articles/content-visibility)
3. [MDN, Intersection Observer API](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)
4. [web.dev, Avoid an excessive DOM size](https://web.dev/articles/dom-size-and-interactivity)
5. [Chrome for Developers, Use video formats for animated content](https://developer.chrome.com/docs/lighthouse/performance/efficient-animated-content)
6. [web.dev, Video performance](https://web.dev/learn/performance/video-performance)
7. [MDN, URL.revokeObjectURL()](https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static)
8. [Adobe CEP 11.1 HTML Extension Cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_11.x/Documentation/CEP%2011.1%20HTML%20Extension%20Cookbook.md)
9. [Adobe CEP 12 HTML Extension Cookbook, pinned](https://github.com/Adobe-CEP/CEP-Resources/blob/ab5e4e3e53a42fad08e1225a22a991bb1ffe73f6/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md)
10. [PhotoPrism virtualized cards, pinned](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/component/photo/view/cards.vue#L344-L407)
11. [PhotoPrism bounded model cache, pinned](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/model/model-cache.js#L94-L205)
12. [Immich virtual timeline, pinned](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/lib/components/timeline/Timeline.svelte#L628-L649)
13. [Immich adaptive image loader, pinned](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/lib/utils/adaptive-image-loader.svelte.ts#L34-L165)
14. [Chromium, The Anatomy of Jank](https://www.chromium.org/developers/how-tos/trace-event-profiling-tool/anatomy-of-jank/)
15. [MDN, HTMLImageElement.decode()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode)
16. [Adobe HelpX, CEPHtmlEngine high CPU usage](https://helpx.adobe.com/x-productkb/global/high_cpu_usage_cephtmlengine.html)

## 내부 근거

- **Code C1**: `client/index.js:141`, `client/index.js:9644`, `client/index.js:9713`, `client/index.js:10001`
- **Code C2**: `wave-1-explore-render-pipeline.md`
- **Code C3**: `wave-2-explore-mogrt-cancellation.md`, `wave-3-explore-mogrt-integrity.md`
- **Verification V1**: `verify-sync-scan.md`
- **Verification V2**: `verify-filter-passes.md`
- **Verification V3**: `verify-card-cost.md`
- **Verification V4**: `tests/panel-regressions.test.js`
