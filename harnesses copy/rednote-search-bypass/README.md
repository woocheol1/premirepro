# rednote-search-bypass

Project-local harness for repeating the Rednote/Xiaohongshu search-bypass workflow used when public search result cards are login-gated but the web app still exposes signed search-suggestion responses during page navigation.

## Use

Use this harness when a user asks to find trends, product ideas, search terms, or candidate lists from `rednote.com` / Xiaohongshu and normal fetch, direct API calls, or visible search cards fail.

1. Read `manifest.md`.
2. Fill the run-specific request in `intake.md`.
3. Follow `workflow.md`.
4. Use the matching runtime adapter when execution details are needed.
5. Save evidence in `runs/<timestamp>/` or update `runs/latest-status.md` for long runs.
6. Score the output with `qa/rubric.md`.

## Core Rule

Do not claim you retrieved full Rednote search result cards when only suggestion APIs were available. Label suggestion-based product lists as inferred from Rednote search suggestions.
