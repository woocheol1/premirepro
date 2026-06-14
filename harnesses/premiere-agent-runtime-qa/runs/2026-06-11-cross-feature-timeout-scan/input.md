# Input

## Request

AI편집/Frame AI에서 발견된 timeout, 생성 실패, 진행 상태 멈춤, 탭 정보 누락 유형이 다른 기능에도 숨어 있는지 `premiere-agent-runtime-qa` 하네스로 전수 점검하고 필요한 부분을 최소 수정한다.

## Scope

- `client/index.js`
- `client/*-model.js`
- `bridge/server.js`
- `host/index.jsx`
- `tests/*.test.js`
- `harnesses/premiere-agent-runtime-qa`

## Constraints

- Live Premiere, CEP 설치 경로, 설치 스크립트, API 키/인증 정보는 건드리지 않는다.
- 단순 timeout 연장만 하지 않는다.
- PC 사양 차이로 오래 걸리는 작업은 soft timeout과 hard timeout을 분리한다.
- output 파일이 이미 생성된 경우 실패 대신 회복할 수 있는지 확인한다.
- busy/disabled 상태가 finally에서 해제되는지 확인한다.
