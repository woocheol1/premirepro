# Platform Map

Premiere Pro 확장 개발은 이름이 비슷한 기술이 많다. Adobe 문서 기준으로는 아래처럼 나누는 것이 안전하다.

## 기술 구분

| 기술 | 성격 | 주 사용 언어 | 현재 위치 |
| --- | --- | --- | --- |
| UXP Plugin | Premiere Pro 안에 로드되는 최신 확장 플러그인 | JavaScript, HTML, CSS | 신규 개발 권장 |
| UXP Hybrid Plugin | UXP 플러그인에 C++ 네이티브 라이브러리 추가 | JavaScript + C++ | Premiere Pro v26.2 이상 |
| CEP Panel | 기존 HTML/JS 기반 확장 패널 | HTML, JavaScript, ExtendScript | 레거시 유지보수 |
| Premiere Pro C++ SDK | 저수준 네이티브 플러그인 SDK | C/C++ | SDK 다운로드 문서 필요 |
| ExtendScript | CEP에서 Premiere를 조작하던 호스트 스크립팅 레이어 | ECMAScript 3 계열 | UXP로 이전 대상 |

## 언제 무엇을 선택할까

| 목표 | 권장 경로 | 이유 |
| --- | --- | --- |
| Premiere UI 안에 작업 패널 만들기 | UXP Plugin `panel` | Adobe가 v25.6 이후 UXP를 차세대 경로로 문서화 |
| 메뉴에서 실행되는 일회성 자동화 | UXP Plugin `command` | 별도 지속 UI 없이 메뉴 액션으로 처리 가능 |
| 패널 UI와 Premiere 프로젝트/시퀀스 제어 | UXP + Premiere DOM API | `require("premierepro")`로 프로젝트, 시퀀스, 클립 등에 접근 |
| 파일, 네트워크, 클립보드, 외부 링크 열기 | UXP Core API + manifest permissions | 권한 선언과 사용자 동의 흐름이 문서화됨 |
| 프레임/오디오 분석, ML 추론, 네이티브 SDK 연동 | UXP Hybrid Plugin | JavaScript UI와 C++ 성능 코드를 결합 |
| 기존 CEP 패널 유지보수 | CEP | 단기 유지보수는 가능하지만 신규 개발은 UXP 권장 |
| 새로운 코덱, 포맷, 저수준 플러그인 | Premiere Pro C++ SDK | Adobe Developer Console의 SDK와 포함 문서를 사용 |

## 버전 기준

- UXP의 공식 릴리스는 Premiere Pro v25.6 문서 라인에서 다뤄진다.
- Adobe Changelog는 Premiere Pro v25.2.0을 UXP Public Beta 시작점으로, v25.6.0을 공식 UXP extensibility 릴리스로 기록한다.
- UXP Hybrid Plugin은 Premiere Pro v26.2.0에서 공식 지원으로 기록된다.
- Adobe CEP 12 Cookbook은 Premiere Pro 25.0에 CEP 12가 통합된 것으로 표기한다.
- Adobe CEP PProPanel README는 2025년 11월 업데이트 기준으로 Premiere Pro 25.6에서 CEP가 UXP로 대체되었고, 신규 개발은 UXP로 시작하라고 안내한다.

## 용어 주의

Adobe 문서에서 `plugin`, `extension`, `panel`, `plug-in`이 섞여 나온다.

- UXP 문맥의 `plugin`: `panel`, `command` 또는 둘 다를 담는 컨테이너다.
- CEP 문맥의 `extension`: 보통 `manifest.xml`과 CSXS 구조를 가진 패널이다.
- C++ 문맥의 `plug-in`: Premiere 또는 관련 Adobe 호스트가 로드하는 네이티브 모듈을 의미한다.
- Premiere UXP 문서의 nomenclature 페이지는 Premiere가 앞으로 `plugins`를 패널, 확장, 스크립트까지 포괄하는 표현으로 쓰려는 흐름을 설명한다.

## 공식 원문

- Premiere Pro developer portal: https://developer.adobe.com/premiere-pro/
- Premiere and UXP: https://developer.adobe.com/premiere-pro/uxp/introduction/
- Extensibility Nomenclature: https://developer.adobe.com/premiere-pro/uxp/introduction/essentials/nomenclature/
- Changelog: https://developer.adobe.com/premiere-pro/uxp/changelog/
- Adobe CEP PProPanel README: https://github.com/Adobe-CEP/Samples/tree/master/PProPanel

