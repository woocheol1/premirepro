# UXP Hybrid Plugins

UXP Hybrid Plugin은 표준 UXP 플러그인에 C++ 네이티브 라이브러리인 `.uxpaddon`을 붙이는 방식이다. UI와 오케스트레이션은 JavaScript/HTML/CSS로 유지하고, 성능이 필요한 작업이나 기존 C++ 코드 연동을 네이티브로 처리한다.

## 공식 지원 기준

Adobe Changelog는 Premiere Pro v26.2.0에서 UXP Hybrid Plugin Support가 공식화되었다고 기록한다.

공식 Hybrid 문서의 최소 요구사항:

| 항목 | 최소 버전 |
| --- | --- |
| Premiere Pro | 26.2 |
| UXP Developer Tool | 2.2 |
| Creative Cloud Desktop | 5.10 |

## 사용 사례

공식 문서가 제시하는 주요 사용 사례:

- 성능이 필요한 오디오/비디오 처리
- 프레임 단위 pixel analysis
- custom waveform 또는 audio DSP
- OpenCV, TensorFlow Lite, 사내 C++ 라이브러리 연동
- 대량 XMP/metadata 처리
- 하드웨어 SDK, proprietary encoding pipeline, 플랫폼별 시스템 API 연동

## SDK와 파일 형식

Hybrid Plugin SDK는 Adobe Developer Console에서 다운로드한다. SDK는 C++ headers, utilities, templates를 제공한다. `.uxpaddon` API 표면은 Node-API와 유사하게 설계되었다고 문서가 설명한다.

JavaScript에서는 일반 모듈처럼 로드한다.

```javascript
const addon = require("sample-uxp-addon.uxpaddon");
```

## 빌드 흐름

공식 빌드 문서의 큰 흐름:

1. macOS는 Xcode, Windows는 Visual Studio로 dynamic library 프로젝트를 만든다.
2. UXP Hybrid Plugin SDK의 `src/api` include path를 추가한다.
3. `UxpAddon.h`를 include하고 init/terminate routine을 등록한다.
4. 빌드 결과인 `.dylib` 또는 `.dll` 확장자를 `.uxpaddon`으로 바꾼다.
5. 플랫폼/아키텍처별 폴더 구조에 배치한다.
6. manifest에 addon과 permission을 선언한다.

## Manifest 요건

Hybrid plugin은 일반 UXP plugin manifest에 추가 요건이 붙는다.

- `manifestVersion` 6 이상
- `addon` 필드에 `.uxpaddon` 이름 선언
- `requiredPermissions.enableAddon: true`
- Hybrid 기능 자체는 Premiere Pro 26.2 이상에서 동작하므로 `host.minVersion`도 실제 지원 버전과 맞춰야 한다.

## 배치 구조

공식 문서는 플랫폼과 아키텍처별 strict layout을 요구한다. Marketplace를 노리면 세 아키텍처를 모두 준비해야 한다.

```text
plugin-root/
  manifest.json
  index.html
  index.js
  mac/
    arm64/
      sample-uxp-addon.uxpaddon
    x64/
      sample-uxp-addon.uxpaddon
  win/
    x64/
      sample-uxp-addon.uxpaddon
```

패키징 문서의 다른 예시에서는 `addons/` 하위에 둘 수도 있으므로, 사용 중인 SDK 템플릿과 최신 문서의 layout을 반드시 맞춰야 한다. 구조가 틀리면 UDT에서 `Plugin Manifest Validation Failed` 계열 오류가 날 수 있다.

## 스레딩과 비동기 처리

공식 문서는 다음 모델을 설명한다.

- initialization/termination routine은 host application의 main thread에서 실행된다.
- JavaScript에서 호출한 addon function은 별도 scripting thread에서 실행된다.
- main thread 작업이 필요하면 scheduling API와 Promise 패턴을 써야 한다.
- JavaScript로 반환할 값은 scripting thread로 다시 schedule해서 resolve/reject한다.

즉, Premiere UI나 host state와 맞물리는 네이티브 작업은 main thread 접근 설계를 먼저 해야 한다.

## 패키징과 배포

Hybrid plugin은 일반 UXP `.ccx` 패키징 흐름을 따른다. 추가 체크:

- macOS arm64, macOS x64, Windows x64 바이너리 준비
- Marketplace 제출 시 세 아키텍처 모두 필요
- macOS `.uxpaddon`은 Apple Developer ID로 code sign 및 notarize
- self-signed/test certificate는 production/Marketplace에 부적합
- Hybrid plugin 설치/업데이트 시 OS 관리자 권한 요청이 발생할 수 있음
- Windows에서 Debug build runtime dependency 때문에 clean machine에서 로드 실패할 수 있으므로 Release build 검증 필요

## 공식 원문

- Changelog: https://developer.adobe.com/premiere-pro/uxp/changelog/
- Hybrid Plugins: https://developer.adobe.com/premiere-pro/uxp/plugins/hybrid-plugins/
- Building Hybrid Plugins: https://developer.adobe.com/premiere-pro/uxp/plugins/hybrid-plugins/build/
- Hybrid Plugins FAQ: https://developer.adobe.com/premiere-pro/uxp/plugins/hybrid-plugins/faq/
- Package a UXP plugin: https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/package/

