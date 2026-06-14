# Premiere Pro Extension Plugin Official Docs Research

작성일: 2026-05-27 KST

이 폴더는 Premiere Pro 확장 플러그인 개발과 관련된 Adobe 공식 문서만 기준으로 조사한 Markdown 정리본이다. 공식 문서의 전문을 복제하지 않고, 어떤 문서를 어디서 봐야 하는지와 개발 의사결정에 필요한 핵심을 한국어로 요약했다.

## 공식성 기준

포함한 출처:

- Adobe Developer 공식 사이트: `developer.adobe.com`
- Adobe 공식 문서 저장소: `github.com/AdobeDocs`
- Adobe CEP 공식 저장소: `github.com/Adobe-CEP`
- Adobe Developer Distribution 공식 문서

제외하거나 보조로만 취급한 출처:

- `docsforadobe.*` 커뮤니티 미러
- Reddit, StackOverflow, 개인 블로그, 파트너 PDF
- Adobe 공식 포럼의 일반 토론 글. 단, 공식 지원 채널 링크로는 기록했다.

## 빠른 결론

- 새 Premiere Pro 확장 개발은 UXP 플러그인으로 시작하는 것이 맞다. Adobe 문서는 UXP를 Premiere v25.6 이후의 차세대 API로 설명한다.
- UXP 플러그인은 JavaScript, HTML, CSS 기반이며 `panel`과 `command` entrypoint를 제공한다.
- Premiere Pro v26.2부터 UXP Hybrid Plugins가 공식 지원되어, UXP 플러그인에서 C++ `.uxpaddon` 네이티브 라이브러리를 로드할 수 있다.
- CEP 패널은 레거시 경로다. Adobe CEP의 PProPanel README는 Premiere Pro 25.6 기준 CEP가 UXP로 대체되었고 신규 개발은 UXP에서 시작하라고 안내한다.
- C++ SDK는 UXP/CEP와 별개인 저수준 네이티브 SDK다. Adobe 공식 Premiere Pro 개발자 페이지는 C++ SDK 문서가 SDK 다운로드 안에 포함된다고 밝히며, 본문은 Adobe Developer Console 로그인이 필요하다.

## 파일 구성

| 파일 | 내용 |
| --- | --- |
| [01-platform-map.md](01-platform-map.md) | UXP, UXP Hybrid, CEP, C++ SDK의 차이와 선택 기준 |
| [02-uxp-plugin-development.md](02-uxp-plugin-development.md) | UXP 개발 환경, UDT, manifest, entrypoints, 패널/커맨드 |
| [03-uxp-api-surface.md](03-uxp-api-surface.md) | UXP Core API, Premiere DOM API, 레시피, TypeScript/ESLint |
| [04-distribution-marketplace.md](04-distribution-marketplace.md) | `.ccx` 패키징, Marketplace, 직접/엔터프라이즈 배포, 심사 |
| [05-hybrid-plugins.md](05-hybrid-plugins.md) | UXP Hybrid Plugins와 C++ `.uxpaddon` 개발/배포 요건 |
| [06-cep-legacy-panels.md](06-cep-legacy-panels.md) | CEP 패널 공식 문서, PProPanel, ZXP, UXP 이전 포인트 |
| [07-cpp-sdk-native-plugins.md](07-cpp-sdk-native-plugins.md) | Premiere Pro C++ SDK 접근 경로와 UXP Hybrid와의 구분 |
| [08-official-source-catalog.md](08-official-source-catalog.md) | 조사한 공식 링크 카탈로그 |
| [09-implementation-checklists.md](09-implementation-checklists.md) | 개발/이전/배포 체크리스트 |
| [10-uxp-tutorial-implementation-methods.md](10-uxp-tutorial-implementation-methods.md) | UXP 공식 튜토리얼 기반 구현 방법 |
| [11-uxp-recipes-reference-tips.md](11-uxp-recipes-reference-tips.md) | UXP 공식 레시피와 구현 팁 |
| [12-premiere-dom-api-reference-map.md](12-premiere-dom-api-reference-map.md) | Premiere DOM API 레퍼런스 맵 |
| [13-official-samples-reference.md](13-official-samples-reference.md) | Adobe 공식 샘플 프로젝트 참고 |
| [14-cep-implementation-methods.md](14-cep-implementation-methods.md) | CEP 구현 방식과 UXP 이전 참고 |

## 핵심 공식 출처

- Premiere Pro 개발자 포털: https://developer.adobe.com/premiere-pro/
- Premiere UXP API 문서: https://developer.adobe.com/premiere-pro/uxp/
- Premiere UXP Changelog: https://developer.adobe.com/premiere-pro/uxp/changelog/
- AdobeDocs UXP Premiere Pro 문서 저장소: https://github.com/AdobeDocs/uxp-premiere-pro
- AdobeDocs UXP Premiere Pro 샘플: https://github.com/AdobeDocs/uxp-premiere-pro-samples
- Adobe CEP Resources: https://github.com/Adobe-CEP/CEP-Resources
- Adobe CEP Samples, PProPanel: https://github.com/Adobe-CEP/Samples/tree/master/PProPanel
- Adobe Developer Distribution: https://developer.adobe.com/developer-distribution/creative-cloud/docs/guides/
