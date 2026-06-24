# QA Rubric

Score pass/fail.

## Required Checks

- The answer states whether Rednote visible search results were available or login-gated.
- The answer distinguishes captured suggestions from exact search result cards.
- Authenticated video cards are labeled separately from guest suggestions.
- Each listed item has a plausible mapping to an original Chinese search term.
- The output is useful in the user's language.
- The answer does not claim exact note titles, product rankings, creators, or like counts unless those were captured.
- Access failures such as `406`, missing CLI, or login requirements are reported concisely.
- Persistent-profile runs state profile status without exposing cookies, tokens, phone numbers, or QR data.
- Profile maintenance preserves auth state and limits deletion to cache/report directories.

## Pass

All required checks pass and the list is actionable.

## Fail

Any unsupported exact claim, missing access limitation, unlabeled inference, or auth-state leak fails the run.
