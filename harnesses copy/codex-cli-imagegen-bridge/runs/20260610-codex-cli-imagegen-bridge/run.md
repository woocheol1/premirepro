# Harness Run: Codex CLI Imagegen Bridge

Date: 2026-06-10
Mode: run
Project: `C:\CursorDevelopment\app\auto_movie2`
Harness: `harnesses/codex-cli-imagegen-bridge`

## Request

기존 Google API / Vertex AI / OpenAI API key 기반 흐름은 보존하고, Codex CLI auth 기반 로컬 CLI provider를 additive 구조로 추가하기 위한 탐색과 계획을 수행한다. 이미지 생성은 Codex CLI auth가 아니라 imagegen tier `2`, `1.5`, `1` selector로 분리한다.

## Loaded Harness Files

- `manifest.md`
- `intake.md`
- `workflow.md`
- `rules/provider-boundaries.md`
- `rules/approval-gates.md`
- `rules/security-rules.md`
- `adapters/codex-cli.md`
- `adapters/imagegen.md`
- `qa/rubric.md`

## Official Docs Checked

- OpenAI Codex auth: https://developers.openai.com/codex/auth
- OpenAI Codex CLI reference: https://developers.openai.com/codex/cli/reference
- OpenAI Codex non-interactive mode: https://developers.openai.com/codex/noninteractive
- OpenAI Codex app-server: https://developers.openai.com/codex/app-server
- OpenAI image generation guide: https://developers.openai.com/api/docs/guides/image-generation
- OpenAI Images API reference: https://developers.openai.com/api/reference/resources/images/methods/generate/

## Key Local Checks

- `where.exe codex`: found `codex` and `codex.cmd` under `%APPDATA%\npm`.
- `codex --version`: `codex-cli 0.139.0`.
- `codex login --help`: confirmed `status`, `--with-api-key`, `--with-access-token`, and `--device-auth` are available.
- 실제 `codex login status`는 계정 정보 노출 가능성을 피하려고 실행하지 않았다.

## Main Output

Durable plan:

- `docs/codex-cli-imagegen-bridge-plan.md`

AGENTS update:

- `AGENTS.md`에 Codex CLI / imagegen bridge 운영 지침을 짧게 추가.

## QA Summary

| Rubric | Score | Notes |
| --- | --- | --- |
| Evidence Quality | 2 | Code and docs evidence captured with `path:line` references. |
| Existing Provider Isolation | 2 | Existing Google/Vertex/OpenAI API key flows are reference-only. |
| Codex CLI Boundary | 2 | Codex is treated as local CLI provider, not API key replacement. |
| imagegen Selector Boundary | 2 | imagegen tiers are separate and require model confirmation. |
| Approval Gate Discipline | 2 | API/state/config/process/secret gates are listed. |
| Security Coverage | 2 | localhost, Origin/Host, workspace path, `.cmd`, redaction, timeout/cancel covered. |
| Verification Completeness | 2 | Detect/auth/run stream/imagegen/regression checks listed. |

## Next Harness-Manager Use

- `run`: implementation approval 후 backend/frontend detailed implementation run 생성.
- `qa`: plan 또는 implementation diff가 나온 뒤 rubric 기준 검토.
- `improve`: 반복 누락이 발견되면 harness rules/templates 개선.
- `scan`: Codex CLI/imagegen 관련 코드가 늘어난 뒤 provider boundary drift 점검.
