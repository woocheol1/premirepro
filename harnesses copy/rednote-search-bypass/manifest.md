# Harness Manifest

## Identity

- Name: rednote-search-bypass
- Version: 0.1.0
- Harness Contract Version: 0.3.0
- Created: 2026-06-24
- Status: draft

## Purpose

Repeatably extract useful Rednote/Xiaohongshu search intelligence when direct API calls fail or visible search results require login. The harness supports two evidence levels: guest signed suggestion capture and user-owned persistent-profile video-card capture. It must preserve auth state while limiting profile cache growth.

## Supported Execution Model

The active agent executes the workflow sequentially. Browser automation is allowed when direct HTTP calls fail. Subagents are not required.

## Capability Boundary

### Required Capabilities

- Browser-capable web investigation
- Network response capture
- JSON parsing
- Source/evidence labeling
- User-owned persistent browser profile handling
- Profile storage maintenance that preserves auth state
- Korean summary writing

### Optional External Skills Or Tools

- `$ultimate-browsing`: useful when Rednote blocks normal fetches or requires JS rendering.
- Playwright persistent context: preferred for user-local logged-in video cards.
- Existing browser cookies: optional only when the user explicitly wants logged-in result cards and the runtime can use a user-owned profile without exporting secrets.

### Protected Areas

- Do not install `xhs`, `pipx`, browser extensions, or new packages unless the user explicitly approves.
- Do not request or extract live auth cookies unless the user explicitly asks for authenticated browsing.
- Do not bypass paywalls, private content, account restrictions, or access controls beyond public guest browsing.
- Do not store session cookies, QR login data, phone numbers, or auth tokens in durable harness files.
- Do not delete `Cookies`, `Local Storage`, `IndexedDB`, or account state files during profile maintenance.
- Do not treat a repaired or quarantined profile as disposable user data without explicit user approval.

## Quality Gates

- Gate: Access path classification
  - Trigger: after first page/API probe
  - Pass signal: output states which paths worked and which failed, e.g. direct API 406, visible cards login-gated, suggestion capture succeeded.
  - Failure signal: output gives results without explaining whether they are result cards, suggestions, or external search snippets.
- Gate: Evidence integrity
  - Trigger: before final answer
  - Pass signal: every item is labeled as `captured suggestion`, `authenticated video card`, `visible card`, or `external corroboration`.
  - Failure signal: inferred items are presented as exact Rednote posts or exact product names without supporting evidence.
- Gate: Profile storage guard
  - Trigger: before and after persistent-profile browsing
  - Pass signal: cache cleanup targets only browser cache directories and preserves auth/session storage.
  - Failure signal: cleanup deletes cookies, local storage, IndexedDB, or records auth material in run artifacts.
- Gate: Auth status honesty
  - Trigger: after search collection
  - Pass signal: output states whether cards came from an authenticated profile, guest suggestions, or a login-required fallback.
  - Failure signal: output presents guest suggestions as authenticated result cards.
- Gate: User-language delivery
  - Trigger: before final answer
  - Pass signal: final output is in the user's language and includes original Chinese search terms when useful.
  - Failure signal: only raw Chinese suggestions are returned without Korean interpretation.

## Success Criterion

The harness succeeds when it produces a concise, evidence-labeled list from Rednote search intelligence, records access limitations honestly, and gives reusable search terms for a logged-in follow-up.
