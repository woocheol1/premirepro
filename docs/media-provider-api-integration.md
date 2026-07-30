# 사진·GIF·동영상 미디어 API 연동 구현 정리

## 1. 확인 범위와 결론

현재 사진/미디어 검색에 연결된 외부 공급자는 다음 3개다.

- Pexels
- Unsplash
- Pixabay

API 키 입력, 로컬 저장, 연결 테스트, 검색 목록 조회, 공통 결과 형식 변환까지 구현되어 있다. 여기서 말하는 "인증"은 OAuth 로그인이나 별도 인증 API 호출이 아니다. 사용자가 저장한 API 키를 공급자별 검색 요청에 넣고 실제 요청이 성공하는지 확인하는 방식이다.

주요 구현 파일은 다음과 같다.

- `client/index.html`: 검색 화면과 API 키 설정 UI
- `client/index.js`: 키 저장/삭제/테스트, 검색 실행, HTTP 요청, 다운로드 및 Premiere 전달
- `client/media-search-model.js`: 공급자 지원 범위, 요청 생성, 응답 정규화
- `tests/media-search-model.test.js`: 공급자별 endpoint/header와 공통 결과 형식 테스트
- `tests/panel-regressions.test.js`: 설정 UI와 키 관련 회귀 테스트

## 2. 공급자별 지원 범위

| 미디어 타입 | Pexels | Unsplash | Pixabay |
|---|---:|---:|---:|
| 사진 | 지원 | 지원 | 지원 |
| 동영상 | 지원 | 미지원 | 지원 |
| GIF | 미지원 | 미지원 | 지원 |
| 스티커 | 미지원 | 미지원 | 지원 |

지원 범위는 `client/media-search-model.js`의 `SUPPORT_MATRIX`에 정의되어 있다. GIF와 스티커는 별도 GIF 전용 API가 아니라 Pixabay 이미지 API 검색 결과를 사용한다.

## 3. API 키 입력과 저장

설정 화면에는 세 개의 `type="password"` 입력란과 저장, 삭제, 연결 테스트 버튼이 있다.

| 공급자 | 입력 항목 | 상태 키 |
|---|---|---|
| Pexels | Pexels API Key | `pexels` |
| Unsplash | Unsplash Access Key | `unsplash` |
| Pixabay | Pixabay API Key | `pixabay` |

처리 흐름은 다음과 같다.

1. 패널 시작 시 `loadMediaApiKeys()`가 `localStorage`에서 키를 읽는다.
2. 저장 키는 `normalizeMediaApiKeys()`에서 문자열 변환, 공백 제거 후 `{ pexels, unsplash, pixabay }` 형식으로 정규화한다.
3. `saveMediaApiKeys()`는 새로 입력된 값만 기존 상태에 덮어쓴다. 입력란이 비어 있으면 해당 공급자의 기존 키를 유지한다.
4. `persistMediaApiKeys()`가 `premiereAgent.mediaApiKeys` 키로 JSON을 저장한다.
5. 저장 후 입력란 원문은 비우고, 화면에는 `앞 4자 + •••• + 뒤 4자` 형태만 표시한다. 8자 이하 값은 `••••`로 표시한다.
6. 삭제는 사용자 확인 후 세 키를 모두 빈 문자열로 바꾸어 다시 저장한다.

중요: 키는 서버나 OS 자격 증명 저장소가 아니라 CEP 패널의 `localStorage`에 평문 JSON으로 저장된다. 화면에서 마스킹하는 것과 저장 데이터 암호화는 별개다.

## 4. 연결 테스트(키 유효성 확인)

`testMediaApiKeys()`는 저장된 키가 있는 공급자만 순서대로 검사한다.

1. 공급자별로 검색어를 `test`, 페이지를 `1`, 페이지 크기를 `3`으로 설정한다.
2. Unsplash는 항상 사진 검색을 사용한다.
3. Pexels와 Pixabay는 현재 선택 미디어 타입을 지원하면 그 타입을 사용하고, 지원하지 않으면 사진으로 대체한다.
4. `buildProviderRequest()`로 실제 검색 요청을 생성한다.
5. `mediaRequestJson()`으로 공급자 API를 호출한다.
6. HTTP 성공이면 공급자 이름을 성공 목록에 넣고, 실패하면 공급자별 오류를 표시한다.

따라서 연결 테스트는 키 형식만 검사하지 않고 실제 검색 endpoint의 2xx 응답 여부로 키 사용 가능성을 확인한다. 별도의 인증 세션이나 토큰은 저장하지 않는다.

## 5. 공급자별 요청 형식

기본 검색 페이지 크기는 18개이고 요청 제한 시간은 25초다. 페이지 크기는 공급자별 허용 범위로 보정된다.

- Pexels: 1~80
- Unsplash: 1~30
- Pixabay: 3~200

### 5.1 Pexels

사진 endpoint:

```text
GET https://api.pexels.com/v1/search
```

동영상 endpoint:

```text
GET https://api.pexels.com/v1/videos/search
```

query parameter:

```text
query=<검색어>&page=<페이지>&per_page=<개수>&locale=ko-KR
```

인증 header:

```text
Authorization: <Pexels API Key>
```

### 5.2 Unsplash

사진 endpoint:

```text
GET https://api.unsplash.com/search/photos
```

query parameter:

```text
query=<검색어>&page=<페이지>&per_page=<개수>
```

인증 header:

```text
Authorization: Client-ID <Unsplash Access Key>
```

동영상, GIF, 스티커 요청은 지원하지 않는다.

### 5.3 Pixabay

사진/GIF/스티커 endpoint:

```text
GET https://pixabay.com/api/
```

동영상 endpoint:

```text
GET https://pixabay.com/api/videos/
```

공통 query parameter:

```text
key=<Pixabay API Key>&q=<검색어>&page=<페이지>&per_page=<개수>&lang=ko&safesearch=true
```

타입별 추가 parameter:

- 사진: `image_type=photo`
- GIF: `image_type=all`
- 스티커: `image_type=vector&colors=transparent`
- 동영상: 추가 이미지 타입 parameter 없음

Pixabay 키는 header가 아니라 URL query string에 포함된다.

## 6. 검색 목록 조회 흐름

사용자가 검색 버튼을 누르면 `searchMedia(reset)`가 다음 순서로 동작한다.

1. 검색어와 선택 미디어 타입, 공급자 필터를 읽는다.
2. `mediaProvidersForType()`으로 해당 타입을 지원하는 공급자만 고른다.
3. 저장된 API 키가 없는 공급자는 호출 대상에서 제외한다.
4. 호출 가능한 공급자가 하나도 없으면 설정에서 키를 저장하라는 메시지를 표시한다.
5. 공급자 필터가 `all`이면 활성 공급자를 `Promise.all()`로 병렬 호출한다.
6. 각 공급자는 `searchProviderMedia()`에서 요청 생성 → JSON 호출 → 응답 정규화를 수행한다.
7. 한 공급자가 실패해도 해당 결과만 빈 배열로 바꾸고 다른 공급자 결과는 유지한다.
8. 모든 결과를 합친 뒤 `provider + mediaType + id` 기준으로 중복 제거한다.
9. 첫 검색은 기존 목록을 교체하고, "더 불러오기"는 다음 페이지 결과를 기존 목록 뒤에 합친다.
10. 공급자별 오류가 있으면 성공 결과 개수와 함께 "일부 소스 오류"로 표시한다.

요약 흐름:

```text
검색 UI
  -> 타입별 지원 공급자 선택
  -> 키가 저장된 공급자만 활성화
  -> 공급자별 요청 생성
  -> 병렬 HTTP GET
  -> 공급자 응답을 공통 모델로 변환
  -> 결과 합치기/중복 제거
  -> 카드 목록 렌더링
```

## 7. 실제 HTTP 처리

`mediaRequestJson()`은 두 단계 전송 방식을 사용한다.

1. CEP 환경에 `fetch`가 있으면 먼저 `fetch`를 사용한다.
2. `fetch`가 실패하고 CEP Node의 `http/https` 모듈이 사용 가능하면 Node 요청으로 재시도한다.

공통 처리 내용:

- 응답 body를 JSON으로 파싱한다.
- 2xx가 아니면 응답의 `message` 또는 `error`를 오류 메시지로 사용하고, 없으면 `HTTP <status>`를 사용한다.
- Node fallback은 최대 5회 redirect를 따라간다.
- 제한 시간이 지나면 `요청 시간이 초과되었습니다.` 오류를 발생시킨다.
- JSON 파싱 실패는 `응답 JSON을 해석하지 못했습니다.`로 처리한다.

주의할 점은 `fetch`에서 공급자가 정상적인 4xx/5xx JSON 오류를 반환해도 Node fallback으로 같은 요청을 한 번 더 시도할 수 있다는 점이다. 현재 `try/catch`가 네트워크 실패와 HTTP 오류를 구분하지 않기 때문이다.

## 8. 공급자 응답의 공통 목록 모델

`normalizeProviderResponse()`는 서로 다른 응답 배열 위치를 읽는다.

| 공급자/타입 | 원본 배열 |
|---|---|
| Pexels 사진 | `payload.photos` |
| Pexels 동영상 | `payload.videos` |
| Unsplash 사진 | `payload.results` |
| Pixabay 전체 | `payload.hits` |

각 결과는 대체로 다음 공통 필드로 변환된다.

```js
{
  id,
  provider,
  mediaType,
  title,
  author,
  width,
  height,
  thumbnailUrl,
  previewUrl,
  downloadUrl,
  sourceUrl,
  attribution,
  authorUrl
}
```

Unsplash 사진에는 다운로드 추적용 `downloadTrackUrl`이 추가된다.

공급자별 선택 규칙:

- Pexels 사진: `src.medium` 계열을 썸네일로, `src.original` 우선값을 다운로드 URL로 사용한다.
- Pexels 동영상: MP4 파일을 골라 해상도가 가장 큰 파일을 우선 사용한다.
- Unsplash 사진: `urls.thumb`를 썸네일로, `urls.full` 우선값을 다운로드 URL로 사용한다.
- Pixabay 이미지: `largeImageURL`, `imageURL`, `webformatURL`, `previewURL`, `vectorURL` 순서로 다운로드 후보를 고른다.
- Pixabay 동영상: `large`, `medium`, `small`, `tiny` 순서로 사용 가능한 파일을 고른다.

ID나 필수 다운로드 URL이 없는 항목은 목록에서 제거한다.

## 9. 다운로드와 Premiere 전달

목록에서 시퀀스 추가 또는 프로젝트 가져오기를 선택하면 다음 흐름이 이어진다.

1. `downloadMediaResult()`가 실제 다운로드 URL을 결정한다.
2. Unsplash는 `downloadTrackUrl`을 Access Key와 함께 먼저 호출해 다운로드 이벤트를 등록하고, 응답의 `url`을 사용한다.
3. 파일명을 안전하게 정리하고 충돌 시 `-2`, `-3` 접미사를 붙인다.
4. Windows에서는 `%LOCALAPPDATA%\TFAgent\media-cache`에 저장한다.
5. `addLibraryAssetToTimeline` 또는 `importLibraryAsset` host action으로 Premiere에 전달한다.
6. Premiere 프로젝트 bin 이름은 `TF agent Media`다.

## 10. 오류와 키 노출 방지

현재 구현된 보호:

- 입력은 password 타입이다.
- 저장 후 키 원문 대신 마스킹된 값만 화면에 표시한다.
- 키 누락 오류에 키 원문을 포함하지 않는다.
- `safeMediaErrorMessage()`가 오류 문자열의 `key=...`와 `Authorization: ...` 형태를 마스킹한다.
- 테스트는 샘플 키가 제품 코드에 하드코딩되지 않았는지 확인한다.

현재 구조에서 주의할 점:

- 세 키 모두 `localStorage`에 평문으로 저장된다. 동일 CEP 컨텍스트나 로컬 프로필에 접근 가능한 코드가 읽을 수 있다.
- Pixabay 키는 URL query string에 들어가므로 URL을 기록하는 디버그 로그, 프록시, 오류 수집 도구에 노출될 가능성이 header 방식보다 높다.
- `safeMediaErrorMessage()`의 Authorization 마스킹 정규식은 공백이 포함된 `Client-ID <key>` 전체를 완전히 가리지 못할 수 있다. 현재 공급자 오류 body가 header를 그대로 포함할 가능성은 낮지만 방어 로직은 강화할 수 있다.
- API 호출은 별도 backend proxy를 거치지 않고 CEP 클라이언트에서 공급자 API로 직접 나간다.
- 키 저장 성공 메시지는 `localStorage.setItem()` 실패 여부와 독립적으로 한 번 더 표시될 수 있다. 저장 실패 시 사용자 상태 표시가 성공 메시지로 덮일 가능성이 있다.

## 11. 테스트로 확인되는 항목

`tests/media-search-model.test.js`에서 다음을 자동 검증한다.

- 미디어 타입별 공급자 지원 행렬
- Pexels 사진/동영상 endpoint와 Authorization header
- Unsplash 사진 endpoint와 `Client-ID` Authorization header
- Pixabay GIF 요청의 이미지 타입
- 미지원 공급자/타입 조합 차단
- 키 누락 시 한국어 오류
- 세 공급자 응답의 공통 결과 형식 변환
- 다운로드 파일명 정리와 충돌 방지
- Premiere timeline 전달 payload

`tests/panel-regressions.test.js`에서는 다음을 확인한다.

- 세 API 키 입력란이 password 타입인지
- 저장/삭제/연결 테스트 버튼이 존재하는지
- 저장 함수와 storage key가 연결되어 있는지
- 제품 코드에 테스트용 키나 placeholder 키가 하드코딩되지 않았는지

## 12. 구현 상태 요약

| 항목 | 상태 | 비고 |
|---|---|---|
| 세 공급자 키 입력 | 구현됨 | 설정 패널 password 입력 |
| 키 저장/재로딩 | 구현됨 | CEP `localStorage`, 평문 JSON |
| 키 삭제 | 구현됨 | 세 키 전체 삭제 |
| 키 연결 테스트 | 구현됨 | 검색 API 실호출 방식 |
| 사진 목록 | 구현됨 | 세 공급자 모두 |
| 동영상 목록 | 구현됨 | Pexels, Pixabay |
| GIF/스티커 목록 | 제한 구현 | Pixabay 이미지 API만 사용 |
| 병렬 통합 검색 | 구현됨 | 일부 공급자 실패 허용 |
| 페이지 추가 조회 | 구현됨 | 공급자별 같은 page 사용 |
| 공통 결과 정규화 | 구현됨 | 카드/다운로드용 공통 모델 |
| 다운로드 및 Premiere 전달 | 구현됨 | 로컬 cache 후 host action |
| 안전한 비밀 저장소 | 미구현 | `localStorage` 평문 저장 |
| backend proxy | 미구현 | CEP에서 공급자 직접 호출 |

## 13. 코드 위치 빠른 참조

- API 키 storage key와 timeout: `client/index.js` 9행, 29~31행
- API 키 로드/저장/삭제/마스킹: `client/index.js` 1826~1912행
- 검색 통합 실행: `client/index.js` 2268~2340행
- HTTP fetch/Node fallback: `client/index.js` 2437~2547행
- 다운로드 및 Unsplash 추적: `client/index.js` 2618~2697행
- 연결 테스트와 오류 마스킹: `client/index.js` 4155~4190행
- 공급자/미디어 지원 행렬: `client/media-search-model.js` 14~37행
- 요청 생성: `client/media-search-model.js` 118~169행
- 응답 정규화: `client/media-search-model.js` 171~345행
- 검색 UI: `client/index.html` 1443~1477행
- API 키 설정 UI: `client/index.html` 1701~1720행
