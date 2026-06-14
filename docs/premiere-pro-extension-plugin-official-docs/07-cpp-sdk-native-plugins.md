# Premiere Pro C++ SDK Native Plugins

Premiere Pro C++ SDK는 UXP와 CEP와는 다른 네이티브 플러그인 개발 경로다. Adobe 공식 Premiere Pro 개발자 포털은 C++ SDK를 "powerful, low-level integrations" 용도로 소개하고, 문서는 SDK 다운로드에 포함된다고 밝힌다.

## 접근 경로

공식 경로:

1. Adobe Developer Console에 로그인한다.
2. Downloads 또는 direct Premiere Pro SDK 링크로 이동한다.
3. Premiere Pro SDK를 다운로드한다.
4. SDK 패키지 안의 문서, headers, samples를 기준으로 개발한다.

Adobe는 Developer Console 접근 문제가 있을 때 개인 Adobe 계정 사용, enterprise 계정의 System Administrator 권한, incognito/cookie 삭제 등을 안내한다.

## 공개 웹 문서의 한계

UXP와 CEP는 공개 웹 문서가 풍부하지만, C++ SDK 본문은 공식적으로 SDK 패키지 안에 들어 있다. 이 조사에서는 Adobe 로그인 세션이 필요한 SDK 본문을 다운로드하지 않았다. 따라서 이 파일은 공개 공식 문서가 확인 가능한 접근 경로와 분류를 정리한다.

커뮤니티 미러나 비공식 복제본은 이 폴더의 공식 기준에는 포함하지 않았다. 실제 네이티브 플러그인 구현은 반드시 Adobe Developer Console에서 받은 SDK 원문과 headers를 기준으로 확인해야 한다.

## C++ SDK가 필요한 경우

공식 Premiere Pro 개발자 포털의 설명을 기준으로, C++ SDK는 다음처럼 UXP UI 자동화보다 낮은 계층의 통합에 맞는다.

- 새로운 파일 형식 또는 codec 지원
- 저수준 media import/export
- effects 또는 transitions
- 외부 하드웨어와의 playback/editing integration
- 고성능 native processing

UXP Hybrid Plugin과 헷갈리지 말아야 한다.

| 항목 | UXP Hybrid Plugin | Premiere Pro C++ SDK |
| --- | --- | --- |
| 기본 형태 | UXP plugin + `.uxpaddon` | Premiere native SDK plugin |
| UI | UXP panel/command 가능 | SDK 설계에 따름 |
| 배포 | `.ccx` 중심 | SDK 문서의 installer/plug-in 배포 흐름 확인 필요 |
| 문서 위치 | 공개 UXP 문서 | SDK 다운로드 패키지 내부 |
| 주요 목적 | UXP 플러그인에 C++ 성능 코드 추가 | host가 직접 로드하는 저수준 네이티브 기능 |

## SDK를 받은 뒤 확인할 항목

SDK 다운로드 후에는 최소한 아래 문서를 확인해야 한다.

- SDK Guide 또는 ReadMe
- plugin type별 guide와 samples
- build 환경, compiler, supported platform
- installation directory와 loader behavior
- plug-in cache와 debug 방법
- resource/PiPL 또는 manifest에 해당하는 메타데이터
- MediaCore/common plug-ins 경로
- Premiere Pro, After Effects, Media Encoder와의 호환성
- license와 redistribution 조건

## 공식 원문

- Premiere Pro developer portal: https://developer.adobe.com/premiere-pro/
- Adobe Developer Console direct SDK page: https://developer.adobe.com/console/servicesandapis/pr
- Restricted Access to the Adobe Developer Console?: https://developer.adobe.com/premiere-pro/access-the-developer-console/
- Creative Cloud Developer Forums: https://forums.creativeclouddeveloper.com/

