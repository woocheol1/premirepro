# Provider Routing Before Google Auth

## Trigger

A TFstudio thumbnail flow returned HTTP 400 with `Codex CLI local provider is selected.` even though Codex CLI discovery and login status were already valid.

## Root Cause Pattern

The failure was not a Codex CLI connection problem. The endpoint selected for Codex-capable thumbnail generation still called `get_google_api_key_or_runtime_token()` before it branched to the appropriate Codex route. Because `google_auth_mode=codex_cli`, the Google auth helper correctly refused to return a Google API key and emitted the provider-boundary message.

## Durable Improvement

The harness now treats this as an endpoint provider-routing defect:

- Codex CLI status checks (`available` and `authStatus`) are not enough to prove an endpoint is correctly routed.
- Each endpoint must be classified as text, imagegen, or Google-only before provider changes.
- Text endpoints selected for Codex mode must branch to the Codex text service before Google key validation.
- Image endpoints selected for Codex imagegen must branch to `generate_codex_image_bytes` or another approved bridge before Google/Vertex key validation.
- Google-only endpoints must keep their Google credential requirement and must not be reinterpreted as Codex-capable.
- Codex imagegen failures must preserve `provider`, `runStatus`, and safe bridge diagnostics instead of being rewritten as missing Google credentials.

## QA Additions

Future routed endpoints must include regression tests where:

- Google key lookup raises if called too early under Codex mode.
- The selected Codex text or imagegen service is called.
- Existing Google/Vertex paths still call the original credential path when selected.
- User-facing errors expose Codex bridge status, not a misleading Google key setup message.
