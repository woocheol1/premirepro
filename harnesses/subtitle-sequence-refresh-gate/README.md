# Subtitle Sequence Refresh Gate Harness

Use this harness when a request touches the subtitle generation tab and could reuse the wrong Premiere sequence state.

Trigger phrases include:

- "자막 생성 탭 시퀀스"
- "시퀀스 리스트"
- "선택한 시퀀스로 새로고침"
- "다중 시퀀스 자막 충돌"
- `subtitleRefreshGate`, `subtitleSequenceSelect`, `refreshSubtitleSequences`
- `listProjectSequences`, `openProjectSequence`

## Goal

Keep subtitle generation and sequence-caption recognition tied to an explicitly selected and refreshed sequence. A run is successful only when stale ranges from another sequence cannot be reused.

## How To Use

1. Read `manifest.md`, `intake.md`, and `workflow.md`.
2. Load the role card for each phase you need from `agents/`.
3. Apply durable rules from `rules/core.md`.
4. Record findings with `templates/run-artifact.md` under `runs/<date-or-ticket>/`.
5. Score the run with `qa/rubric.md`.
6. Use `adapters/codex.md` or `adapters/cli.md` for execution details.

## Primary Surfaces

- `client/index.html`
- `client/index.js`
- `client/styles.css`
- `host/index.jsx`
- `tests/panel-regressions.test.js`

## Expected User Scenario

1. Open the subtitle tab.
2. The panel lists project sequences and asks for a sequence refresh before generation.
3. Select sequence A and refresh.
4. Generate or recognize captions only for sequence A.
5. Switch/select sequence B.
6. The gate returns and blocks generation until sequence B is refreshed.

