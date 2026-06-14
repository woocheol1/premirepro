# Distribution And Marketplace

UXP 플러그인은 `.ccx`로 패키징한다. Adobe 문서는 Marketplace 배포, 독립 배포, 엔터프라이즈 배포를 모두 다룬다.

## 배포 경로

| 경로 | 특징 |
| --- | --- |
| Creative Cloud Marketplace | 광범위 배포, Adobe 심사 필요, 무료/유료 가능 |
| Independent Distribution | 자체 웹사이트, GitHub, 제3자 마켓 등으로 직접 공유 |
| Enterprise Distribution | 조직 내부 배포 |

어떤 경로든 UXP 플러그인은 패키징되어야 한다. 공식 문서는 UDT로 `.ccx`를 만드는 흐름을 권장한다.

## `.ccx` 패키징

공식 문서 기준:

- `.ccx`는 내부적으로 ZIP 구조다.
- 일반적인 경우 수동으로 만들지 말고 UDT의 Package 기능을 사용한다.
- CEP의 `.zxp`와 달리 UXP `.ccx`는 별도 ZXP 서명/타임스탬프 흐름이 단순화되었다.
- Creative Cloud Desktop이 설치를 담당한다.
- `host`는 배포용에서 단일 object여야 한다. 개발 편의용 배열은 Marketplace 검증에 맞지 않는다.

## Plugin ID

Marketplace 배포를 계획하면 Developer Distribution에서 발급한 plugin ID를 `manifest.json`의 `id`에 넣어야 한다. ID가 Developer Distribution listing과 manifest에서 일치하지 않으면 검증 단계에서 실패할 수 있다.

동시에 Marketplace와 제3자 유료 마켓을 운영할 계획이면 ID 전략이 중요하다. 공식 문서는 Marketplace entitlement 검증 때문에 채널별로 다른 ID를 사용하는 경우를 설명한다.

## Marketplace Listing

Create Listing 문서는 다음을 다룬다.

- Publisher profile 준비
- Premiere Pro 대상 앱 선택
- 새 listing 생성
- Metadata 작성
- `.ccx` 업로드
- 버전/릴리스 노트/테스트 정보 작성
- Adobe review 제출

Developer Distribution 문서는 UXP 플러그인 listing을 만드는 여러 출발점을 설명한다. UDT의 임시 ID로 개발하다가 listing에서 ID를 받아 manifest에 반영하는 흐름도 가능하다.

## 심사 기준

공식 Review & Guidelines 문서는 다음 영역을 심사한다고 설명한다.

- Adobe branding/trademark 준수
- listing 품질과 링크 유효성
- 기능 테스트와 UI 동작
- 플랫폼/아키텍처 호환성
- 외부 서비스 로그인/로그아웃/테스트 계정
- UX, responsive layout, loading indicator, accessibility
- 성능과 리소스 사용
- localization
- privacy policy, terms, third-party dependencies
- production build에서 developer tools 노출 금지
- generative AI/content safety 정책 준수

공식 문서는 심사 목표를 10 business days로 언급한다. 실제 일정은 제출 상태와 수정 요청에 따라 달라질 수 있다.

## 설치와 문제 해결

Install 문서는 두 경로를 다룬다.

- Creative Cloud Marketplace에서 설치
- `.ccx` 파일을 통한 직접 설치

설치 실패 시 확인할 것:

- Creative Cloud Desktop 상태
- host compatibility
- manifest schema와 `host` 형식
- plugin ID
- Hybrid plugin의 경우 네이티브 바이너리 구조와 macOS signing/notarization

## CEP와의 차이

| 항목 | UXP | CEP |
| --- | --- | --- |
| 패키지 | `.ccx` | `.zxp` |
| 패키징 권장 도구 | UXP Developer Tool | ZXPSignCMD, Exchange/Distribution 도구 |
| 설치 주체 | Creative Cloud Desktop 중심 | Extension Manager/UPIA/ZXP 설치 흐름 |
| manifest | `manifest.json` | `CSXS/manifest.xml` |

## 공식 원문

- Distribution Overview: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/overview/
- Package a UXP plugin: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/package/
- Install a UXP plugin: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/install/
- Adobe Creative Cloud Marketplace: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/adobe-marketplace/
- Independent Distribution: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/independent-distribution/
- Enterprise Distribution: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/enterprise-distribution/
- Create a Listing: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/listing/
- Review & Guidelines: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/review-guidelines/
- Developer Distribution docs: https://developer.adobe.com/developer-distribution/creative-cloud/docs/guides/

