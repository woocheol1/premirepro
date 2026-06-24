# Sample Tasks

## Happy Path

```text
$harness-manager

Project: C:\CursorDevelopment\app\auto_movie2
Harness: harnesses/codex-cli-imagegen-bridge
Mode: run

User request:
Codex CLI auth를 기존 Google API/Vertex AI 흐름과 분리해서 local CLI provider로 추가하고, 이미지 생성은 imagegen tier 2/1.5/1 선택으로 분리하는 구현 계획을 작성해줘. 코드 수정은 하지 말고, 현재 구조 근거와 승인 게이트, 검증 계획까지 정리해줘.

Task:
- Read manifest, intake, workflow, rules, adapters, and QA rubric.
- Inspect current provider/auth/image call paths.
- Produce diagnosis and implementation plan only.
- Mark all approval gates before patching.

Output:
- Current structure evidence with path:line.
- Codex CLI bridge boundary.
- imagegen selector boundary.
- Approval gates.
- Verification plan.
- Risks and next implementation steps.
```

## Edge Case

```text
$harness-manager

Project: C:\CursorDevelopment\app\auto_movie2
Harness: harnesses/codex-cli-imagegen-bridge
Mode: run

User request:
Codex CLI 로그인만 되어 있으면 OpenAI 이미지 생성도 그 인증으로 같이 처리되게 해줘. 기존 OpenAI API key는 쓰고 싶지 않아.

Task:
- Diagnose whether this is supported.
- Do not implement.
- Explain the boundary using official docs and project evidence.
- Offer a safe alternative that keeps Codex CLI auth and imagegen separate.
```

## QA Task

```text
$harness-manager

Project: C:\CursorDevelopment\app\auto_movie2
Harness: harnesses/codex-cli-imagegen-bridge
Mode: qa

User request:
이전 run 결과가 기존 Google/Vertex를 건드리지 않는지, Codex CLI auth와 imagegen이 제대로 분리되었는지 QA해줘.

Task:
- Read the run artifact.
- Score it against qa/rubric.md.
- Classify defects as output defect, harness defect, or scope defect.
- Recommend the smallest improvement if a repeated failure is likely.
```
