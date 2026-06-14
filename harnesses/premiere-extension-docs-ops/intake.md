# Intake

## Original User Explanation

The project already has a `harnesses/` root, but no concrete harness. The project context shows a Premiere Pro extension/plugin workspace with an Adobe official-docs research folder and an `AGENT.md` source policy.

## Parsed Goal

Create a reusable harness for updating and reviewing Premiere Pro extension/plugin documentation using official Adobe sources first.

## Repeated Output

- source-checked documentation update
- source-check report
- structure review report
- QA report
- improvement proposal

## Current Process Hypothesis

1. Read `AGENT.md` and project README.
2. Identify the target Adobe documentation topic.
3. Check the existing split-document map under `docs/premiere-pro-extension-plugin-official-docs/`.
4. Verify current platform claims against official Adobe sources before writing.
5. Update the smallest relevant Markdown file.
6. Preserve concise Korean summaries and source links.
7. QA the update for accuracy, structure, and freshness.
8. Record recurring failures as harness improvements.

## Constraints

- Use official Adobe sources first.
- Browse and verify current Adobe platform facts before writing them as fact.
- Do not paste long verbatim Adobe documentation excerpts.
- Preserve the existing split-document structure.
- Prefer Korean summaries for user-facing documentation notes.
- Do not modify unrelated extension runtime files from a documentation harness run.
- Do not modify global or project skill folders from this harness.

## Examples

- "UXP와 CEP 중 뭘 기준으로 개발해야 해?"
- "Premiere DOM API 관련 문서 갱신해줘"
- "공식 샘플 기준으로 구현 체크리스트 보완해줘"
- "이 문서가 Adobe 공식 출처 기준으로 맞는지 검토해줘"

## Risks

- Stale Adobe platform facts from model memory.
- Community-source claims treated as authoritative.
- Duplicate topic placement across split documents.
- Overlong quoted content from official docs.
- Runtime project edits mixed into documentation work.

## Unknowns

No blocking unknowns for the first harness. Current source verification requires browsing when the task changes Adobe platform facts.

## First Sample Task

Run a structure and source-policy review of the existing Adobe official-docs research folder without modifying documentation files.
