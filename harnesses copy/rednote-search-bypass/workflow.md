# Workflow

## Phase 1: Route Access

Owner: Platform Router
Input: user request, target URL, seed keyword
Output: access plan
Validation: plan identifies the cheapest path: direct fetch, public HTML, page-driven suggestion capture, authenticated browsing, or external corroboration
Retry: if the target is not Rednote/Xiaohongshu, switch to the appropriate web workflow or stop

## Phase 2: Probe Public Page

Owner: Access Executor
Input: access plan
Output: probe notes with URL, status, visible text, and blockers
Validation: notes state whether visible cards, initial state, or recommendation endpoints are available
Retry: if `networkidle` hangs, retry with `domcontentloaded` plus explicit timeout

## Phase 3: Capture App-Signed Suggestions

Owner: Access Executor
Input: seed keywords
Output: captured suggestion JSON or a failure record
Validation: response includes `data.sug_items[].text` or an actionable failure such as `406`, login modal, or no response
Retry: if direct API returns `406`, navigate the browser to `search_result?keyword=<urlencoded>&type=51` and capture `response` events matching `search/recommend`

## Phase 4: Prepare Persistent Profile

Owner: Access Executor
Input: user approval for logged-in browsing, profile root, seed keywords
Output: profile readiness notes
Validation: notes state profile path, whether the profile is missing, ready, locked, repaired, or login-required
Retry: if profile is locked, stop with a clear profile-locked status; if launch fails from profile corruption, quarantine by timestamp and retry with a fresh profile

## Phase 5: Capture Authenticated Video Cards

Owner: Access Executor
Input: persistent profile, seed keywords, result limit
Output: authenticated video-card JSON or a typed fallback
Validation: parsed cards include note id, title, source URL, note type, query, and evidence level `authenticated video card`
Retry: if no cards are available but suggestions exist, downgrade to guest suggestion evidence; if login is required, ask the user to refresh login in the profile browser

## Phase 6: Maintain Profile Storage

Owner: Access Executor
Input: profile path after browser close
Output: maintenance note with reclaimed cache size and preserved auth-state rule
Validation: cleanup removes only cache directories such as `Default/Cache`, `Default/Code Cache`, shader caches, and Crashpad reports; cookies, local storage, and IndexedDB are preserved
Retry: if cleanup fails for a locked path, report the failed cache path and continue without deleting auth state

## Phase 7: Normalize Evidence

Owner: Evidence Synthesizer
Input: captured suggestions, visible cards if any, external snippets if allowed
Output: normalized evidence table
Validation: every row has `source_type`, original text, interpreted item/category, and confidence
Retry: if an item is inferred from a vague keyword, lower confidence or omit it

## Phase 8: Produce User List

Owner: Evidence Synthesizer
Input: normalized evidence table, requested output shape
Output: final user-facing list
Validation: final answer states access limitation, gives useful Korean labels, and preserves Chinese search terms
Retry: if final answer overclaims exact posts/products, rewrite with evidence labels

## Phase 9: QA

Owner: QA Reviewer
Input: final list, evidence table, `qa/rubric.md`
Output: QA verdict and fixes
Validation: score is pass/fail with concrete defects
Retry: fix output defects immediately; propose harness changes only for repeated structural defects

## Handoffs

| Producer | Consumer | Artifact | Required Fields | Validation | Retry |
| --- | --- | --- | --- | --- | --- |
| Platform Router | Access Executor | access plan | target, seed keywords, allowed methods | Rednote-specific path selected | ask for scope if auth is required |
| Access Executor | Evidence Synthesizer | probe notes / captured JSON | URL, status, body excerpt, parsed suggestions | source type is explicit | rerun page-driven capture |
| Access Executor | Evidence Synthesizer | authenticated card payload | note id, title, URL, query, access level | `note_card.type == video` for video lists | refresh login or downgrade to suggestions |
| Access Executor | QA Reviewer | profile maintenance note | profile path, cleaned cache categories, preserved auth-state rule | no auth data recorded | revise cleanup target list |
| Evidence Synthesizer | QA Reviewer | final list + evidence table | item, Chinese term, evidence type, confidence | no unsupported exact claims | downgrade or remove item |

## Approval Gates

- Ask before installing CLI packages such as `xiaohongshu-cli`.
- Ask before using stored browser cookies, QR login, or a user-owned persistent profile for authenticated cards.
- Ask before saving screenshots containing account or personal data.

## Stop Conditions

- Rednote requires login for the exact data the user requested and the user did not approve authenticated browsing.
- No suggestion response, visible card, or external corroboration is available.
- The task asks for private or account-restricted content.
