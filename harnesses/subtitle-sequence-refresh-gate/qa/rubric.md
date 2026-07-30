# QA Rubric

Score each category 0, 1, or 2.

## 1. Sequence Identity

- 0: Uses labels or current UI state without a stable identity.
- 1: Uses sequence identity but fallback or mismatch handling is unclear.
- 2: Uses `sequenceID` or established sequence key fallback and checks selected/current/target/validated compatibility.

## 2. Gate Behavior

- 0: Generation can run before refresh.
- 1: UI blocks common paths but programmatic or alternate action paths can bypass it.
- 2: UI and action functions both require a validated selected sequence.

## 3. Refresh And Failure Handling

- 0: Refresh failure leaves stale targets usable.
- 1: Some stale state is cleared but busy/failure races are unclear.
- 2: Refresh, sequence switch, busy, and failure paths fail closed and keep stale targets unusable.

## 4. Host Bridge Contract

- 0: Client assumes host behavior not implemented or tested.
- 1: Host and client are both updated but edge cases are weak.
- 2: Host list/open helpers, caller parsing, and mismatch errors are aligned and covered.

## 5. Tests And Evidence

- 0: No relevant regression evidence.
- 1: Static assertions exist but do not lock the stale-sequence scenario.
- 2: Tests or manual QA cover A refresh, B switch, B refresh, and no stale reuse.

## Pass Criteria

- Minimum total score: 8/10.
- No category may be 0.
- Any live-Premiere-only claim must include manual evidence or be marked pending.

