# 공통 조밀형 버튼 시스템 설계

## 목표

`유틸리티 > 폴더 정리`, `유틸리티 > 오디오`, `사진/미디어`, `Frame AI`, `Paste`의 작업 버튼을 분석 탭과 누끼 탭에서 확립한 조밀한 시각 계층으로 통일한다. 버튼의 기능, 문구, DOM 순서, 키보드 순서, 상태 전환은 유지한다.

## 범위

- 폴더 정리: 안내, 스캔, 내부 탭, 미리보기, 결과 탭, 정리 적용
- 오디오: 시퀀스 갱신·선택, 속도 프리셋, 선택 클립 적용, 피치값 복사·펼치기
- 사진/미디어: 일반 검색·문장 클립 탭, 검색·보관함, 미디어 타입, 화면 방향, 검색, 더 불러오기, 카드·리스트, 결과 카드 액션
- Frame AI: 참고 이미지, 이미지 생성, 미리보기 확대, 프레임 가져오기, 타임라인 추가, 동적 결과 선택·참고 이미지 제거
- Paste: 사이드바 실행 상태와 스크린샷 선택·확대 모달의 닫기, 새로고침, 선택 추가, 후보 확대보기

## 검토한 접근

1. **공통 opt-in 버튼 시스템 (선택)**: 새 공유 CSS에 역할별 클래스를 정의하고 실제 명령 버튼에만 적용한다. 다섯 화면이 같은 토큰을 사용하면서 카드형 버튼이나 목록 행은 보호된다.
2. **탭별 CSS 복제**: 기존 클래스마다 같은 값을 반복한다. 초기 수정은 쉽지만 다시 어긋나고 수정 범위가 커진다.
3. **분석 탭 DOM 복제**: 분석 명령 행 구조를 모든 화면에 이식한다. 외형은 가장 직접적이지만 서로 다른 작업 흐름과 동적 버튼을 훼손할 위험이 크다.

## 공유 컴포넌트

`client/button-system.css`를 `styles.css`와 기능별 CSS 뒤에 로드한다. 공통 토큰은 분석·누끼와 같은 값을 사용한다.

- 간격: 4/6/8/10px
- 높이: compact 28px, standard 30px
- 반경: 4/6/8px
- 글자: 10.5px, 800
- 전환: 140ms `cubic-bezier(0.22, 1, 0.36, 1)`
- 색상: 기존 `--surface`, `--surface-2`, `--surface-3`, `--line`, `--line-strong`, `--text`, `--muted`, `--accent`, `--cyan`, `--danger`만 사용

역할 클래스는 실제 명령 버튼에만 opt-in으로 붙인다.

- `.tf-button`: 공통 크기·글자·전환·사방 포커스
- `.tf-button-compact`: 28px 보조 제어
- `.tf-button-segment`: `aria-selected=true` 또는 `aria-pressed=true`인 선택형 제어
- `.tf-button-input`: 파일, 프레임, 작업 대상을 가져오는 명령
- `.tf-button-input-primary`: 한 그룹의 첫 입력 명령
- `.tf-button-primary`: 분석·생성·적용을 실행하는 주 명령
- `.tf-button-followup`: 결과를 타임라인이나 보관함에 전달하는 후속 명령
- `.tf-button-secondary`: 안내, 닫기, 새로고침, 펼치기 같은 조용한 명령
- `.tf-button-danger`: 실제 Project panel 구조를 변경하는 정리 적용 명령
- `.tf-button-icon`: 텍스트 없는 정사각형 제어

## 화면별 계층

### 폴더 정리

- `정리 방식 안내`는 secondary, `프로젝트 스캔`은 input-primary다.
- `정리 기준/미리보기 결과`와 결과 내부 탭은 segment다.
- `정리 미리보기`는 primary다.
- `검토한 정리 적용`은 danger를 유지한다. 분석 스타일을 이유로 위험 의미를 cyan으로 바꾸지 않는다.

### 오디오

- `시퀀스 목록 갱신`은 secondary, `이 시퀀스로 작업`은 input-primary다.
- 80-150% 프리셋은 compact segment다.
- `선택 클립에 적용`은 primary다.
- `값 복사/펼치기`는 compact secondary다.

### 사진/미디어

- 일반 검색·문장 클립, 검색·보관함, 미디어 타입, 화면 방향, 카드·리스트는 segment다.
- 일반 검색과 문장 클립 검색은 primary다.
- `더 불러오기`는 secondary다.
- 결과 카드의 `시퀀스에 추가`는 input-primary, `보관함 추가`는 followup, `편집하기/출처`는 secondary다.
- 카드 자체, 영상 재생, 오디오 파형, 목록 행은 버튼 시스템 대상이 아니다.

### Frame AI

- `참고 이미지 추가/프레임 가져오기`는 input-primary다.
- `AI 이미지 생성`은 primary이며 기존 55px 높이를 30px로 줄인다.
- `타임라인에 추가`는 followup이다.
- 미리보기 확대와 참고 이미지 제거는 compact secondary 또는 icon이다.
- 동적 이미지 결과 선택 카드는 크기와 카드 구조를 유지하고, 선택 윤곽선만 기존 상태를 사용한다.

### Paste

- 사이드바 Paste는 공통 도구 내비게이션 크기를 유지한다. green raw tint를 제거하고 기존 토큰으로만 hover/running 상태를 표현한다.
- 모달 `닫기`와 후보 `확대보기`는 compact secondary다.
- `새로고침`은 input, `선택 스크린샷 추가`는 primary다.
- 모달 카드와 이미지 미리보기 크기는 변경하지 않는다.

## 상태와 접근성

- 기존 `aria-selected`, `aria-pressed`, `aria-expanded`, `disabled`, `aria-label`을 유지한다.
- 선택 상태는 `--accent` 테두리와 `--surface-2` 배경으로 표시한다.
- 후속 명령은 `--cyan`, 위험 명령은 `--danger`를 사용한다.
- 키보드 포커스는 모든 면이 보이는 1px `--cyan` outline과 2px offset을 사용한다.
- hover는 배경·테두리·글자 색만 바꾸고, disabled 버튼에는 hover 강조를 적용하지 않는다.
- 레이아웃 속성은 애니메이션하지 않는다.

## 반응형

- 1280, 768, 375px에서 기존 그리드와 줄바꿈 구조를 유지한다.
- 표준 명령은 30px, compact 제어는 28px로 유지한다.
- 375px에서는 긴 한국어 라벨이 필요한 경우 버튼 폭을 늘리거나 한 열로 쌓되 문자를 한 글자씩 끊지 않는다.
- 문서 수준 가로 스크롤과 카드 경계 밖 버튼을 허용하지 않는다.

## 구현 경계

- 추가: `client/button-system.css`
- 수정: `client/index.html`, `client/index.js`, `DESIGN.md`
- 수정: 관련 정적 계약 테스트와 기존 Playwright UI harness
- 유지: 각 기능의 컨트롤러 로직, API 호출, Premiere host 호출, 선택·적용 데이터 흐름

## 제외 범위

- 도구 사이드바 전체 재설계
- 폼 입력, 카드, 모달 레이아웃, 결과 목록의 구조 변경
- 새 아이콘·폰트·이미지·애니메이션 라이브러리
- 누끼와 분석 탭의 기존 동작 또는 스타일 재작업
