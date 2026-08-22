# 누끼 유틸리티 구현 계획

> 승인된 추천안: Codex CLI는 로컬 처리 명령을 오케스트레이션하고, 실제 픽셀 처리는 U2Net decontaminate 모드가 담당한다.

## Task 1: 처리 계약을 테스트로 고정

**Files:**
- Create: `tests/cutout-model.test.js`
- Create: `tests/cutout-worker-contract.test.js`
- Create: `client/cutout-model.js`

1. 출력 경로, Codex 프롬프트, 알파 검증 결과 파싱의 기대 동작을 실패 테스트로 작성한다.
2. `node --test tests/cutout-model.test.js tests/cutout-worker-contract.test.js`가 기능 부재로 실패하는지 확인한다.
3. 최소 모델 코드로 테스트를 통과시킨다.

## Task 2: 누끼 처리 런타임 추가

**Files:**
- Create: `client/cutout-worker.py`
- Create: `install-background-removal.ps1`
- Modify: `runtime-common.ps1`
- Modify: `runtime-lock.json`
- Modify: `setup-tf-agent.ps1`
- Modify: `package-premiere-agent.ps1`

1. U2Net `remove(..., alpha_matting=False, alpha_matting_foreground_threshold=240, alpha_matting_background_threshold=10, alpha_matting_erode_size=10, post_process_mask=False)`와 decontaminate를 사용하는 워커를 만든다.
2. PNG RGBA, 비어 있지 않은 알파, 완전 불투명 배경이 제거되었는지 검증하고 JSON sidecar를 기록한다.
3. 전용 `cutout` venv를 상태 기반으로 설치/복구하는 PowerShell 스크립트를 추가한다.
4. 설치 센터와 패키지 필수 항목에 누끼 런타임을 연결한다.

## Task 3: 탭 UI와 컨트롤러 구현

**Files:**
- Modify: `client/index.html`
- Modify: `client/index.js`
- Create: `client/cutout.css`
- Create: `client/cutout-controller.js`
- Modify: `tests/panel-regressions.test.js`

1. 오디오 다음에 세 번째 `누끼` 탭과 탭패널을 추가하는 실패 테스트를 작성한다.
2. 파일 선택/드롭, 미리보기, 설정, 4단계 상태, 결과 영역을 시안과 `DESIGN.md`에 맞춰 구현한다.
3. 기존 utility tab keyboard loop에 cutout을 연결한다.
4. 컨트롤러가 Codex 연결 확인, 워커 실행, sidecar/파일 검증, 결과 렌더링을 담당하도록 한다.

## Task 4: Premiere 타임라인 연동

**Files:**
- Modify: `client/cutout-controller.js`
- Modify: `tests/cutout-model.test.js`

1. 검증된 PNG만 `addLibraryAssetToTimeline`에 전달한다.
2. 기본 5초, 빈 비디오 트랙 우선, 필요 시 트랙 생성, `TFagent/PNG` Project bin 계약을 사용한다.
3. 자동 추가 설정과 수동 추가 버튼 모두 같은 경로를 사용한다.

## Task 5: 검증과 수동 QA

1. 관련 Node 테스트와 전체 Node 테스트를 실행한다.
2. 실제 제공 이미지로 워커를 실행해 RGBA/알파 통계와 시각 품질을 확인한다.
3. 브라우저에서 375px, 768px, 1280px 스크린샷을 만들고 빈 상태, 준비, 처리, 완료, 오류 상태를 확인한다.
4. Premiere 호스트가 있으면 실제 타임라인 추가를 확인하고, 없으면 동일 host payload를 하네스로 검증해 제한을 명시한다.
5. 변경 파일 LSP 진단과 패키지 검증을 실행한다.

