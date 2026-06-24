# Intake

## Required Inputs

- Target URL or platform: `https://www.rednote.com/explore`, `https://www.rednote.com/search_result?...`, or Xiaohongshu equivalent.
- Search intent: product category, trend, person, topic, or note type.
- Output shape: list, table, report, keyword map, or follow-up search terms.
- Language: default to the user's language; preserve original Chinese terms.

## Optional Inputs

- Seed keywords in Korean, Chinese, or English.
- Desired count of items.
- Whether logged-in browsing is allowed.
- Whether package installation is allowed.
- Whether external corroboration outside Rednote is allowed.

## Known Access Pattern From Prior Run

- Direct `xhs` CLI was unavailable.
- Direct calls to Rednote search APIs returned `406` without the app signing path.
- Loading Rednote in Playwright created a guest session via `/api/sns/web/v1/login/activate`.
- Navigating to `search_result?keyword=<encoded>&type=51` fired `/api/sns/web/v1/search/recommend?keyword=...`.
- Visible search result cards remained login-gated.
- Suggestion response contained `data.sug_items[].text`, which was enough to infer search-term clusters and candidate product categories.

## Scope Decision

Use suggestion-based extraction when:

- the user needs trend/product ideas rather than exact note-level details;
- visible cards are blocked by login;
- the suggestion API is captured from page navigation.

Stop or ask for authenticated browsing when:

- the user needs exact note titles, creators, comments, like counts, or post URLs from search results;
- the suggestion endpoint fails or returns irrelevant terms;
- the task requires private account data.

## First Sample Task

User request:

```text
https://www.rednote.com/explore 여기서 신기한 주방용품을 검색해서 리스트로 알려줘
```

Expected harness output:

- Identify `厨房神器` as the primary Chinese seed keyword.
- Record that visible Rednote search result cards are login-gated.
- Capture `search/recommend` suggestions through page navigation.
- Return a Korean list of kitchen gadget categories with original Chinese follow-up search terms.
- State that exact note URLs, creators, and rankings were not available without login.
