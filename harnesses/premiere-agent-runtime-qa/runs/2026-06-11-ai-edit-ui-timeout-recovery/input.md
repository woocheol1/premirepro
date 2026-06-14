# Input

AI 편집 탭에서 요청 입력, 설정 변경, 진행 실행 중 timeout, 생성 실패, 탭 정보 누락이 반복된다는 보고를 하네스로 재현, 조사, 수정한다.

## Target Surfaces

- `client/index.js`
- `tests/ai_edit_ui_harness.py`
- AI편집 계획 생성 UI
- Frame AI imagegen2 생성 UI

## Constraints

- 라이브 Premiere 설치/실행은 하지 않는다.
- timeout 값을 단순히 늘리지 않는다.
- output 파일, 상태 표시, 재시도 가능 여부를 확인한다.
