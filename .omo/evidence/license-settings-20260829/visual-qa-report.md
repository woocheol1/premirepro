# License Settings Visual QA - Verdict: GOOD

Date: 2026-08-29

외부 디자인 mock이나 이전 baseline은 제공되지 않았다. 따라서 현재 `DESIGN.md`의 설정 서랍 계약을 기준으로 실제 렌더링을 검토했고, 생성한 PNG는 이 변경의 최초 baseline 후보로 보존한다. 이미지 diff는 동일 캡처의 디코딩·alpha 무결성 검증 용도로 사용했으며 시각 품질 판정을 대신하지 않는다.

| Dimension | Pass | Verdict | Evidence |
| --- | --- | --- | --- |
| Design system real vs faked | A | good | 실제 설정 DOM, 기존 surface/line/text/accent/cyan/green/danger 토큰, 재사용 settings/button primitives 사용. 이미지 대체 없음. |
| Features work | A | good | Chrome에서 설정→계정, pair, verify, 외부 관리 2개, disconnect를 실제 이벤트로 실행. 2/2 시나리오 통과. |
| Responsive / resize | A | good | 375x760에서 document/panel/card overflow가 모두 0. 입력과 버튼이 한 열로 정렬됨. |
| Alpha / transparency | A+B | good | 375x760 및 760x900 PNG 무결성 diff에서 `dimensionsMatch=true`, `alphaChannelIntact=true`, hotspot 없음. |
| Visual fidelity to intent | B | good | 기존 설정 서랍의 어두운 surface, orange 선택 상태, cyan 준비 상태, green 온라인, orange 오프라인, red disconnect 의미가 일관됨. |
| CJK precision | B | good | 한국어 제목, 설명, 필드 도움말, 날짜 메타데이터에 tofu/클리핑/한 글자 orphan이 없고 375px에서 자연스럽게 줄바꿈됨. |

## Pass A: design-system and functional integrity

VERDICT: PASS  
CONFIDENCE: HIGH

- 계정 UI는 `client/index.html`의 실제 form/button/dl 구조와 `client/license-settings.js` 이벤트로 동작한다.
- 상태는 `data-state`와 텍스트 배지로 표현하며 색상만 사용하지 않는다.
- 연결된 상태에서 pair 필드만 숨기고 verify/disconnect는 유지한다.
- 공개 UI는 세션 토큰이나 기기 해시를 렌더링하지 않는다.
- 실제 좁은 화면에서 가로 넘침이 없다.

## Pass B: visual fidelity and CJK precision

VERDICT: PASS  
CONFIDENCE: HIGH

- `account-prepared-375.png`: 설정 제목과 4개 탭이 읽히며 계정 탭 선택 상태가 명확하다. 연결 코드와 PC 이름은 label-help-input 계층이 유지되고 버튼이 패널 폭에 맞는다.
- `account-online-760.png`: 온라인 연결 배지, 상태 카드, 두 작업 버튼, 세 줄 메타데이터, 두 웹 버튼의 위계가 명확하다. 연결 코드는 화면에서 사라진다.
- `account-offline-760.png`: 오프라인 상태가 orange 배지와 구체적 문장으로 표시되고 종료 시각을 확인할 수 있다.
- 한국어 glyph 손실, baseline clipping, 의미 단위가 깨진 한 글자 줄바꿈은 관찰되지 않았다.

## Objective integrity evidence

```json
{
  "prepared": {
    "dimensionsMatch": true,
    "reference": { "width": 375, "height": 760 },
    "actual": { "width": 375, "height": 760 },
    "diffRatio": 0,
    "similarityScore": 100,
    "alphaChannelIntact": true,
    "hotspots": []
  },
  "online": {
    "dimensionsMatch": true,
    "reference": { "width": 760, "height": 900 },
    "actual": { "width": 760, "height": 900 },
    "diffRatio": 0,
    "similarityScore": 100,
    "alphaChannelIntact": true,
    "hotspots": []
  }
}
```

## Completion gate

Satisfied. 기능 상호작용, 반응형 overflow, 상태별 표시, CJK 텍스트, 캡처 무결성을 같은 revision에서 확인했다.
