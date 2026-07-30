# Sample Tasks

## Happy Path

"자막 생성 탭에서 프로젝트 시퀀스 리스트를 불러와 선택한 시퀀스로 새로고침한 뒤에만 자막 생성이 가능하게 해줘."

Expected harness route: implementation through all phases.

## Edge Case

"시퀀스 A에서 새로고침 후 시퀀스 B를 선택하면 생성 버튼이 다시 막히는지 확인해줘."

Expected harness route: qa or review, focused on gate behavior and tests.

## Complex Case

"자막 생성, 시퀀스 캡션 인식, 히스토리 복원까지 모두 이전 시퀀스 상태를 재사용하지 않도록 확인하고 부족하면 고쳐줘."

Expected harness route: sequence state map first, then implementation and QA.

## Near Miss

"무음 제거 탭도 같은 시퀀스 리스트 UI로 바꿔줘."

Expected harness route: do not use this harness as the primary contract unless subtitle generation is also in scope; route to a broader runtime or silence-specific workflow.

