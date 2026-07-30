# Typecast · ElevenLabs 음성 카탈로그 이식 가이드

> 기준일: 2026-07-11  
> 목적: TFstudio에서 검증한 Typecast·ElevenLabs 음성 목록, 분류, 필터, 즐겨찾기, 미리듣기 구조를 다른 프로그램에 빠르게 이식한다.  
> 기준 구현: React + TypeScript 프런트엔드, API key를 보관하는 백엔드 프록시.

## 1. 먼저 결정할 것

권장 구조는 아래와 같다.

```text
React UI
  -> 내 프로그램의 /api/tts/* API
  -> 백엔드에서 공급자 API key 주입
  -> Typecast / ElevenLabs API
```

브라우저에서 공급자 API를 직접 호출하지 않는다. `TYPECAST_API_KEY`와 `ELEVENLABS_API_KEY`는 반드시 백엔드 환경 변수나 암호화된 설정 저장소에 둔다.

이 문서의 언어 분류는 두 개념을 구분한다.

- `verified language`: 공급자 응답에 해당 언어 정보가 명시돼 있는가.
- `supported language`: 모델이 실제로 해당 언어를 합성할 수 있는가.

특히 ElevenLabs는 다국어 모델의 음성들이 여러 언어를 합성할 수 있으므로, `verified_languages`에 영어만 있다고 해서 한국어 합성이 불가능하다는 뜻은 아니다. UI의 한국어·영어 분류는 “검수/메타데이터 근거”로 사용하고, 실제 지원 여부는 선택한 모델과 샘플 재생으로 확인한다.

## 2. 공급자 API와 TFstudio 프록시 매핑

| 기능 | TFstudio 프록시 | 공급자 직접 API | 인증 |
| --- | --- | --- | --- |
| Typecast 음성 목록 | `GET /tts/voices` | `GET https://api.typecast.ai/v2/voices` | `X-API-KEY` |
| Typecast 음성 상세 | 필요 시 별도 구현 | `GET https://api.typecast.ai/v2/voices/{voice_id}` | `X-API-KEY` |
| Typecast 샘플 | `POST /tts/typecast-voice-sample` | TTS 생성 API로 짧은 문장 생성 | 백엔드 보관 |
| ElevenLabs 저장 음성 | `GET /tts/elevenlabs-voices` | `GET https://api.elevenlabs.io/v2/voices` | `xi-api-key` |
| ElevenLabs 공유 음성 | 위 응답에 병합 | `GET https://api.elevenlabs.io/v1/shared-voices` | `xi-api-key` |
| ElevenLabs 공유 음성 추가 | 샘플/생성 시 자동 | `POST /v1/voices/add/{public_owner_id}/{voice_id}` | `xi-api-key` |
| ElevenLabs 샘플 | `POST /tts/elevenlabs-voice-sample` | 응답의 `preview_url` 우선 사용 | 백엔드 보관 |

공식 문서:

- Typecast 목록/SDK: https://typecast.ai/docs/quickstart
- Typecast 음성 상세: https://typecast.ai/docs/api-reference/voices/get-voice-details
- ElevenLabs 저장 음성: https://elevenlabs.io/docs/api-reference/voices/search
- ElevenLabs 공유 음성: https://elevenlabs.io/docs/api-reference/voices/voice-library/get-shared
- ElevenLabs 음성 필드: https://elevenlabs.io/docs/api-reference/voices/get

### Typecast 목록 query

TFstudio 프록시는 다음 query를 전달한다.

```text
language, gender, model, use_cases, voice_type, emotion,
age_groups(쉼표 구분), tags(쉼표 구분), search
```

공식 `/v2/voices`에서 핵심 필터는 `model`, `gender`, `age`, `use_cases`다. 프록시에서 확장 query를 지원하려면 공급자 SDK/서비스가 실제로 처리하는지 확인한다.

### ElevenLabs 목록 query

```text
GET /tts/elevenlabs-voices
  ?language=ko
  &search=
  &includeShared=true
  &forceRefresh=false
```

저장 음성은 `/v2/voices`의 `has_more`와 `next_page_token`으로 끝까지 가져온다. 공유 음성은 `/v1/shared-voices`의 `has_more`와 `page`를 사용한다. `total_count`는 실시간으로 바뀔 수 있으므로 반복 종료 조건으로 사용하지 않는다.

## 3. 프런트엔드 통합 타입

공급자별 원본 응답을 UI에서 직접 사용하지 말고 아래 단일 타입으로 정규화한다.

```ts
export type VoiceProvider = 'typecast' | 'elevenlabs';
export type VoiceLanguageBucket = 'korean' | 'english' | 'multilingual' | 'unknown';

export type UnifiedVoice = {
  readonly provider: VoiceProvider;
  readonly id: string;
  readonly label: string;
  readonly description: string | null;
  readonly gender: 'female' | 'male' | 'neutral' | null;
  readonly age: string | null;
  readonly useCases: readonly string[];
  readonly categories: readonly string[];
  readonly languages: readonly string[];
  readonly languageBucket: VoiceLanguageBucket;
  readonly models: readonly string[];
  readonly emotions: readonly string[];
  readonly voiceType: string | null;
  readonly source: string | null;
  readonly tags: readonly string[];
  readonly isKoreanVerified: boolean;
  readonly isEnglishVerified: boolean;
  readonly isFavorite: boolean;
  readonly previewUrl: string | null;
  readonly publicOwnerId: string | null;
};

export type VoiceFilters = {
  readonly search: string;
  readonly language: 'all' | VoiceLanguageBucket;
  readonly gender: 'all' | 'female' | 'male' | 'neutral';
  readonly age: string;
  readonly useCase: string;
  readonly source: string;
  readonly favoriteOnly: boolean;
};
```

## 4. 원본 응답 안전 처리

API 응답은 신뢰 경계다. 적어도 다음 guard를 통과시킨다.

```ts
type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord => (
  typeof value === 'object' && value !== null
);

const readString = (record: UnknownRecord, ...keys: readonly string[]): string | null => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
};

const readStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) {
      result.push(item.trim());
      continue;
    }
    if (isRecord(item)) {
      const text = readString(item, 'language_code', 'language', 'code', 'locale', 'name');
      if (text) result.push(text);
    }
  }
  return result;
};

const unique = (values: readonly (string | null | undefined)[]): string[] => (
  [...new Set(values.filter((value): value is string => Boolean(value?.trim())).map((value) => value.trim()))]
);

export const unwrapVoiceArray = (payload: unknown): readonly UnknownRecord[] => {
  if (Array.isArray(payload) && payload.every(isRecord)) return payload;
  if (isRecord(payload) && Array.isArray(payload.voices) && payload.voices.every(isRecord)) {
    return payload.voices;
  }
  throw new Error('Voice list response is invalid.');
};
```

Typecast 공식 API는 배열을 반환할 수 있고 TFstudio 프록시는 `{ voices: [...] }` 형태를 사용한다. `unwrapVoiceArray`는 두 형태를 모두 수용한다.

## 5. 한국어·영어·다국어 분류

### 5.1 언어 token 정규화

```ts
const normalizeToken = (value: string): string => (
  value.trim().toLowerCase().replace(/[_/]+/g, '-').replace(/\s+/g, ' ')
);

const isKoreanToken = (value: string): boolean => {
  const token = normalizeToken(value);
  return token === 'ko'
    || token === 'kor'
    || token === 'korean'
    || token.startsWith('ko-')
    || token.includes('한국어')
    || token.includes('한국');
};

const isEnglishToken = (value: string): boolean => {
  const token = normalizeToken(value);
  return token === 'en'
    || token === 'eng'
    || token === 'english'
    || token.startsWith('en-')
    || token.includes('영어')
    || token.includes('english');
};

export const classifyLanguage = (languages: readonly string[]): VoiceLanguageBucket => {
  const korean = languages.some(isKoreanToken);
  const english = languages.some(isEnglishToken);
  if (korean && english) return 'multilingual';
  if (korean) return 'korean';
  if (english) return 'english';
  return 'unknown';
};
```

### 5.2 Typecast 언어 근거

아래 필드를 합친다.

```text
language
default_language
languages[]
recommended_languages[]
```

TFstudio에는 별도 관리하는 “한국어 미검수 voice ID” 집합이 있다. 다른 프로그램에 이 목록을 이식하지 않는다면 언어 metadata만으로 판정한다. 수동 검수 데이터가 있다면 공급자 metadata보다 우선한다.

### 5.3 ElevenLabs 언어 근거

아래 필드를 합친다.

```text
language
labels.language
languages[]
verified_languages[].language
verified_languages[].language_code
verified_languages[].code
verified_languages[].locale
verified_languages[].name
```

`verified_languages`의 `locale`이 `ko-KR`, `en-US`처럼 내려오는 경우도 위 token 규칙으로 처리된다.

## 6. 성별·연령대·사용처 표준화

### 성별

```ts
const normalizeGender = (value: string | null): UnifiedVoice['gender'] => {
  const token = normalizeToken(value ?? '');
  if (token.includes('female') || token.includes('woman') || token.includes('여성')) return 'female';
  if (token.includes('male') || token.includes('man') || token.includes('남성')) return 'male';
  if (token.includes('neutral') || token.includes('중성')) return 'neutral';
  return null;
};
```

### 연령대

서로 다른 공급자 표현을 다음 canonical 값으로 합친다.

| canonical | 허용 입력 예시 | UI 라벨 |
| --- | --- | --- |
| `child` | child, kid, 어린이 | 아동 |
| `teenager` | teen, teenager, 청소년 | 청소년 |
| `young_adult` | young, young adult, 청년 | 청년 |
| `middle_age` | adult, middle-aged, middle age | 중년 |
| `elder` | senior, old, elderly | 시니어 |
| 원본 유지 | 매핑되지 않은 값 | 원본 또는 기타 |

```ts
const AGE_ALIASES: Readonly<Record<string, string>> = {
  child: 'child', kid: 'child', 어린이: 'child',
  teen: 'teenager', teenager: 'teenager', 청소년: 'teenager',
  young: 'young_adult', 'young adult': 'young_adult', 청년: 'young_adult',
  adult: 'middle_age', 'middle-aged': 'middle_age', 'middle age': 'middle_age', 중년: 'middle_age',
  senior: 'elder', old: 'elder', elderly: 'elder', 시니어: 'elder',
};

const canonicalAge = (value: string | null): string | null => {
  if (!value) return null;
  return AGE_ALIASES[normalizeToken(value)] ?? value.trim();
};
```

### 사용처

Typecast는 `use_cases`, `use_case`, `tags.use_case`를 확인한다. ElevenLabs는 `use_case`, `labels.use_case`, `category`를 확인한다.

권장 canonical 예시:

```text
shorts, social, advertisement, education, news, documentary,
conversational, radio, narration, audiobook, character_animation,
podcast, voice_mail, streaming, general
```

표시 라벨만 한국어로 바꾸고 내부 비교값은 canonical ID를 유지한다.

## 7. Typecast 정규화

```ts
export const normalizeTypecastVoice = (raw: UnknownRecord): UnifiedVoice | null => {
  const id = readString(raw, 'voice_id');
  if (!id) return null;
  const tags = isRecord(raw.tags) ? raw.tags : {};
  const models = Array.isArray(raw.models)
    ? raw.models.filter(isRecord).map((item) => readString(item, 'version', 'model_id', 'id', 'name')).filter((item): item is string => Boolean(item))
    : [];
  const emotions = Array.isArray(raw.models)
    ? raw.models.filter(isRecord).flatMap((item) => readStringArray(item.emotions))
    : [];
  const languages = unique([
    readString(raw, 'language', 'default_language'),
    ...readStringArray(raw.languages),
    ...readStringArray(raw.recommended_languages),
  ]);
  const useCases = unique([
    readString(raw, 'use_case'),
    ...readStringArray(raw.use_cases),
    ...readStringArray(tags.use_case),
  ]);
  const languageBucket = classifyLanguage(languages);

  return {
    provider: 'typecast',
    id,
    label: readString(raw, 'voice_name', 'name', 'korean_name') ?? id,
    description: readString(raw, 'description'),
    gender: normalizeGender(readString(raw, 'gender')),
    age: canonicalAge(readString(raw, 'age', 'age_group')),
    useCases,
    categories: useCases,
    languages,
    languageBucket,
    models: unique([readString(raw, 'model'), ...models]),
    emotions: unique([readString(raw, 'emotion'), ...readStringArray(raw.emotions), ...emotions]),
    voiceType: readString(raw, 'voice_type'),
    source: readString(raw, 'source') ?? 'typecast',
    tags: unique(Object.values(tags).flatMap((value) => typeof value === 'string' ? [value] : readStringArray(value))),
    isKoreanVerified: languages.some(isKoreanToken),
    isEnglishVerified: languages.some(isEnglishToken),
    isFavorite: Boolean(raw.is_favorited),
    previewUrl: readString(raw, 'sample_audio_url'),
    publicOwnerId: null,
  };
};
```

## 8. ElevenLabs 정규화

저장 음성과 공유 음성은 필드 배치가 다르다. 공유 음성의 `gender`, `age`, `use_case`가 최상위에 있고, 저장 음성은 `labels` 안에 있는 경우가 많다.

```ts
export const normalizeElevenLabsVoice = (raw: UnknownRecord): UnifiedVoice | null => {
  const id = readString(raw, 'voice_id');
  if (!id) return null;
  const labels = isRecord(raw.labels) ? raw.labels : {};
  const verifiedLanguages = Array.isArray(raw.verified_languages)
    ? raw.verified_languages.flatMap((item) => {
        if (typeof item === 'string') return [item];
        if (!isRecord(item)) return [];
        return unique([
          readString(item, 'language', 'language_code', 'code', 'locale', 'name'),
        ]);
      })
    : [];
  const languages = unique([
    readString(raw, 'language'),
    readString(labels, 'language'),
    ...readStringArray(raw.languages),
    ...verifiedLanguages,
  ]);
  const useCases = unique([
    readString(raw, 'use_case', 'category'),
    readString(labels, 'use_case'),
  ]);
  const languageBucket = classifyLanguage(languages);

  return {
    provider: 'elevenlabs',
    id,
    label: readString(raw, 'name', 'voice_name') ?? id,
    description: readString(raw, 'description'),
    gender: normalizeGender(readString(raw, 'gender') ?? readString(labels, 'gender')),
    age: canonicalAge(readString(raw, 'age') ?? readString(labels, 'age')),
    useCases,
    categories: unique([readString(raw, 'category'), ...useCases]),
    languages,
    languageBucket,
    models: readStringArray(raw.high_quality_base_model_ids),
    emotions: unique([readString(raw, 'descriptive'), readString(labels, 'descriptive')]),
    voiceType: readString(raw, 'voice_type'),
    source: readString(raw, 'source', 'voice_source') ?? 'saved',
    tags: unique(Object.values(labels).filter((value): value is string => typeof value === 'string')),
    isKoreanVerified: languages.some(isKoreanToken),
    isEnglishVerified: languages.some(isEnglishToken),
    isFavorite: Boolean(raw.is_favorited || raw.is_bookmarked || raw.favorited_at_unix),
    previewUrl: readString(raw, 'preview_url'),
    publicOwnerId: readString(raw, 'public_owner_id'),
  };
};
```

## 9. 필터와 검색

```ts
const includesFacet = (values: readonly (string | null)[], selected: string): boolean => (
  selected === 'all' || values.some((value) => value === selected)
);

const matchesSearch = (voice: UnifiedVoice, search: string): boolean => {
  const keyword = search.trim().toLowerCase();
  if (!keyword) return true;
  return [
    voice.label,
    voice.description ?? '',
    voice.id,
    ...voice.useCases,
    ...voice.categories,
    ...voice.languages,
    ...voice.emotions,
    ...voice.tags,
  ].some((value) => value.toLowerCase().includes(keyword));
};

export const filterVoices = (
  voices: readonly UnifiedVoice[],
  filters: VoiceFilters,
): readonly UnifiedVoice[] => voices.filter((voice) => (
  matchesSearch(voice, filters.search)
  && (filters.language === 'all' || voice.languageBucket === filters.language)
  && includesFacet([voice.gender], filters.gender)
  && includesFacet([voice.age], filters.age)
  && includesFacet(voice.useCases, filters.useCase)
  && includesFacet([voice.source], filters.source)
  && (!filters.favoriteOnly || voice.isFavorite)
));
```

권장 필터 UI 순서:

1. 언어: 전체 / 한국어 / 영어 / 다국어 / 미분류
2. 성별: 전체 / 여성 / 남성 / 중성
3. 연령대: 전체 / 아동 / 청소년 / 청년 / 중년 / 시니어
4. 사용처: 데이터에서 동적으로 생성
5. 즐겨찾기
6. 검색

각 필터가 바뀌면 현재 페이지를 1로 초기화한다.

## 10. 분류 facet 생성

```ts
export const buildVoiceFacets = (voices: readonly UnifiedVoice[]) => ({
  languages: unique(voices.map((voice) => voice.languageBucket)),
  genders: unique(voices.map((voice) => voice.gender)),
  ages: unique(voices.map((voice) => voice.age)),
  useCases: unique(voices.flatMap((voice) => voice.useCases)),
  sources: unique(voices.map((voice) => voice.source)),
});
```

언어 필터를 먼저 적용한 결과에서 성별·연령대·사용처 facet을 다시 만들면, 선택한 언어에 존재하지 않는 빈 필터 버튼이 사라진다.

## 11. 즐겨찾기

TFstudio와 동일한 키를 쓰면 여러 화면이 즐겨찾기를 공유할 수 있다.

```ts
const FAVORITE_KEYS = {
  typecast: 'typecast-favorites',
  elevenlabs: 'elevenlabs-favorites',
} as const;

const HIDDEN_FAVORITE_KEYS = {
  typecast: 'typecast-favorites-hidden',
  elevenlabs: 'elevenlabs-favorites-hidden',
} as const;

const readIdSet = (key: string): Set<string> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : []);
  } catch {
    return new Set();
  }
};

const writeIdSet = (key: string, ids: ReadonlySet<string>): void => {
  localStorage.setItem(key, JSON.stringify([...ids]));
};

export const effectiveFavorite = (
  provider: VoiceProvider,
  voice: UnifiedVoice,
  localIds: ReadonlySet<string>,
  hiddenIds: ReadonlySet<string>,
): boolean => (
  localIds.has(voice.id) || (voice.isFavorite && !hiddenIds.has(voice.id))
);
```

토글 규칙:

```text
현재 즐겨찾기 아님:
  favoriteIds.add(voice.id)
  hiddenIds.delete(voice.id)

현재 즐겨찾기임:
  favoriteIds.delete(voice.id)
  API 원본 voice.isFavorite === true 이면 hiddenIds.add(voice.id)
```

hidden 집합이 필요한 이유는 서버가 즐겨찾기라고 계속 반환하는 음성을 사용자가 로컬에서 해제할 수 있게 하기 위해서다.

같은 origin의 다른 탭과 즉시 동기화하려면 `window.addEventListener('storage', ...)`에서 네 키를 다시 읽는다. 데스크톱 앱의 origin이나 사용자 프로필이 다르면 localStorage가 공유되지 않으므로 공용 설정 파일 또는 DB로 교체한다.

## 12. 3행 반응형 페이지네이션

TFstudio 적용값:

| 화면 폭 | 열 | 페이지 크기 |
| --- | ---: | ---: |
| `< 640px` | 1 | 3 |
| `>= 640px` | 2 | 6 |
| `>= 1024px` | 3 | 9 |
| `>= 1280px` | 5 | 15 |

```ts
const ROWS_PER_PAGE = 3;
const GRID_QUERIES = [
  { query: '(min-width: 1280px)', columns: 5 },
  { query: '(min-width: 1024px)', columns: 3 },
  { query: '(min-width: 640px)', columns: 2 },
] as const;

export const getVoicePageSize = (): number => {
  const layout = GRID_QUERIES.find(({ query }) => window.matchMedia(query).matches);
  return (layout?.columns ?? 1) * ROWS_PER_PAGE;
};

export const getVoicePage = (
  voices: readonly UnifiedVoice[],
  requestedPage: number,
  pageSize: number,
) => {
  const totalPages = Math.max(1, Math.ceil(voices.length / pageSize));
  const currentPage = Math.min(Math.max(1, requestedPage), totalPages);
  const start = (currentPage - 1) * pageSize;
  return {
    currentPage,
    totalPages,
    items: voices.slice(start, start + pageSize),
  };
};
```

`matchMedia`의 `change` event를 구독하고 cleanup에서 해제한다. 화면 폭 변경 후 현재 페이지가 새 `totalPages`보다 크면 마지막 유효 페이지로 보정한다.

## 13. 카드 표시 규칙

각 카드에 다음 정보를 표시한다.

```text
1행: 음성 이름 + 성별 badge
2행: 성별 · 연령대 · 대표 사용처 · 언어
하단: 샘플 재생 버튼 + 즐겨찾기 버튼
선택 상태: 테두리 강조 + 체크 아이콘
```

접근성:

```text
카드 선택 버튼: role="option", aria-selected
샘플 버튼: "{voice.label} 샘플 재생/정지"
즐겨찾기 버튼: "{voice.label} 즐겨찾기 추가/해제"
페이지 nav: aria-label="음성 목록 페이지"
```

샘플과 즐겨찾기 버튼에서는 `preventDefault()`와 `stopPropagation()`을 호출해 카드 선택과 겹치지 않게 한다.

## 14. 샘플 재생

### Typecast

TFstudio는 짧은 고정 문장을 실제 TTS로 생성하고 로컬 MP3로 캐시한다.

```json
POST /tts/typecast-voice-sample
{
  "voiceId": "tc_xxx",
  "language": "kor",
  "forceRegenerate": false
}
```

권장 캐시 키:

```text
typecast:{voiceId}:{language}
```

### ElevenLabs

우선순위:

1. 로컬 샘플 캐시
2. 목록 응답의 `preview_url`
3. 백엔드에서 고정 문장 생성

```json
POST /tts/elevenlabs-voice-sample
{
  "voiceId": "voice_xxx",
  "voiceName": "Voice name",
  "publicOwnerId": "owner_xxx",
  "voiceSource": "library",
  "modelId": "eleven_multilingual_v2",
  "outputFormat": "mp3_44100_128"
}
```

공유 음성은 생성 전에 사용자 계정에 추가해야 할 수 있으므로 `publicOwnerId`를 정규화 타입에서 잃지 않는다.

동시에 두 샘플이 재생되지 않도록 기존 `Audio`를 pause하고 이전 요청의 `AbortController`를 abort한다.

## 15. 실제 TTS 생성 옵션

TFstudio 기본값이다. 공급자 계정/모델 정책에 따라 조절한다.

### Typecast

```json
{
  "provider": "typecast",
  "text": "생성할 문장",
  "voiceId": "tc_xxx",
  "options": {
    "voiceId": "tc_xxx",
    "speed": 1.0,
    "pitch": 0,
    "emotion": "neutral",
    "splitMode": "punctuation",
    "maxChars": 40
  }
}
```

- speed: `0.5 ~ 2.0`
- pitch: `-12 ~ 12`
- emotion: 선택한 voice/model의 emotion 목록에서 선택
- 긴 문장: 문장부호 기준으로 나눈 후 생성 결과를 FFmpeg로 병합
- 현재 TFstudio 한국어 생성 language: `kor`

### ElevenLabs

```json
{
  "provider": "elevenlabs",
  "text": "생성할 문장",
  "voiceId": "voice_xxx",
  "options": {
    "voiceId": "voice_xxx",
    "voiceName": "Voice name",
    "publicOwnerId": null,
    "voiceSource": "saved",
    "stability": 0.5,
    "similarityBoost": 0.75,
    "style": 0,
    "speed": 1.0,
    "speakerBoost": true,
    "optimizeStreamingLatency": 0,
    "applyTextNormalization": "auto"
  }
}
```

- model: `eleven_multilingual_v2`
- output: `mp3_44100_128`
- speed: `0.7 ~ 1.2`
- stability/similarity/style: `0 ~ 1`
- alignment가 오면 자막 timecode 생성에 재사용 가능

## 16. 캐시와 새로고침

권장 계층:

```text
1. 컴포넌트 state
2. 요청 Promise cache: 같은 제공자 동시 요청 합치기
3. memory result cache
4. 선택 사항: localStorage/IndexedDB + cachedAt
5. 백엔드 provider response cache
```

ElevenLabs 목록 캐시 키에는 최소한 아래 값이 포함돼야 한다.

```text
API key hash + language + search + includeShared
```

API key 원문을 캐시 키나 로그에 남기지 않는다. 강제 새로고침 시 프런트와 백엔드 캐시를 함께 무효화한다.

## 17. 오류 처리

사용자에게 구분해 보여줄 오류:

```text
API_KEY_MISSING
VOICE_LIST_LOAD_FAILED
VOICE_NOT_FOUND
SHARED_VOICE_IMPORT_FAILED
SAMPLE_GENERATION_FAILED
GENERATION_FAILED
RATE_LIMITED
QUOTA_EXCEEDED
REQUEST_CANCELLED
```

목록 로딩 실패 시 다른 공급자의 fallback 음성을 섞지 않는다. Typecast 실패는 Typecast 빈 목록, ElevenLabs 실패는 ElevenLabs 빈 목록으로 표시한다.

로그에는 provider, endpoint, HTTP status, error type만 남기고 API key와 전체 응답 body의 민감 정보는 남기지 않는다.

## 18. 필수 테스트

### 정규화

- Typecast `voice_name`, `models[].emotions`, `recommended_languages` 매핑
- ElevenLabs 저장 음성의 `labels.gender/age/use_case` 매핑
- ElevenLabs 공유 음성의 최상위 `gender/age/use_case/public_owner_id` 매핑
- 잘못된 응답과 voice ID 없는 항목 제외

### 언어 분류

- `ko`, `kor`, `ko-KR`, `한국어` -> korean
- `en`, `eng`, `en-US`, `English` -> english
- 한국어와 영어가 함께 있음 -> multilingual
- 빈 metadata -> unknown
- ElevenLabs `verified_languages[].locale` 처리

### 필터

- 언어, 성별, 연령대, 사용처 복합 조건
- 검색 대상에 이름, 설명, ID, 태그 포함
- 즐겨찾기만 보기
- 필터 변경 시 1페이지 초기화

### 즐겨찾기

- Typecast/ElevenLabs storage key 분리
- 추가/해제 즉시 UI 반영
- 서버 즐겨찾기 해제 시 hidden ID 저장
- Supertonic 같은 비대상 제공자에는 버튼 미표시

### 페이지네이션

- 모바일 3개, sm 6개, lg 9개, xl 15개
- 마지막 페이지 잔여 항목
- 화면 폭 변경 시 페이지 범위 보정

### 샘플

- 기존 재생 중 새 샘플 클릭 시 이전 audio 정지
- 요청 중 재클릭/제공자 변경 시 abort
- ElevenLabs `preview_url` 우선 사용
- 공유 음성 import 실패 표시

## 19. 적용 순서

1. 백엔드에 두 API key를 안전하게 저장한다.
2. 음성 목록 프록시 두 개를 만든다.
3. 저장/공유 ElevenLabs 목록을 병합할 때 voice ID로 중복 제거한다.
4. 이 문서의 `UnifiedVoice`와 guard를 추가한다.
5. Typecast/ElevenLabs 정규화 함수를 추가한다.
6. 한국어·영어·다국어 분류 테스트를 먼저 작성한다.
7. facet과 복합 필터를 연결한다.
8. 3행 반응형 페이지네이션을 연결한다.
9. localStorage 즐겨찾기와 hidden 즐겨찾기를 연결한다.
10. 샘플 재생과 요청 취소를 연결한다.
11. 실제 TTS 생성 payload를 백엔드에서 다시 검증한다.
12. 모바일·태블릿·데스크톱에서 카드 줄 수와 overflow를 확인한다.

## 20. TFstudio 원본 파일 지도

| 역할 | 파일 |
| --- | --- |
| API endpoint 상수 | `frontend/src/features/utility/constants.ts` |
| 음성 API/캐시/샘플 | `frontend/src/features/utility/services/utilityVoiceApi.ts` |
| 통합 타입 | `frontend/src/features/utility/types.ts` |
| 공급자 응답 정규화 | `frontend/src/features/utility/utils/utilityVoiceNormalization.ts` |
| 언어 검수/분류 helper | `frontend/src/features/shorts-project/utils/shortsTtsVoiceUtils.ts` |
| 필터/표시/생성 payload | `frontend/src/features/utility/tts/utilityTtsPanelModel.ts` |
| 음성 카드/필터/페이지 | `frontend/src/features/utility/tts/UtilityVoiceBrowser.tsx` |
| 상태/즐겨찾기/샘플 | `frontend/src/features/utility/tts/UtilityTtsPanel.tsx` |
| 즐겨찾기 저장 helper | `frontend/src/features/shorts-project/services/shortsTtsVoiceService.ts` |
| Typecast/ElevenLabs 목록 API | `backend/app/api/controllers/tts_controller.py` |
| 생성 요청 검증 | `backend/app/services/utility/utility_tts_options.py` |
| 공급자 생성 adapter | `backend/app/services/utility/utility_tts_providers.py` |

## 21. 이식 완료 기준

- API key가 브라우저 bundle, localStorage, 로그에 노출되지 않는다.
- 두 공급자 응답이 동일한 `UnifiedVoice`로 변환된다.
- 한국어/영어/다국어/미분류가 metadata 근거로 구분된다.
- 성별·연령대·사용처·즐겨찾기·검색이 동시에 동작한다.
- 음성 목록이 모든 화면에서 3행을 넘지 않고 페이지 이동된다.
- Typecast와 ElevenLabs 즐겨찾기가 재실행 후 유지된다.
- 샘플 재생이 중복되지 않고 provider 변경 시 취소된다.
- 공유 ElevenLabs 음성이 실제 생성 전에 안전하게 import된다.
- 입력과 공급자 응답을 모두 trust boundary에서 검증한다.

