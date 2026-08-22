# Wave 2: Privacy UX and lifecycle

## Key findings

- Cloud upload must default off and disclose provider, endpoint/region, selected media, estimated bytes, purpose, retention/training, and deletion support.
- Upload cancellation and confirmed remote deletion are distinct states; never claim deletion without provider evidence.
- Source media, frames, OCR/transcript, embeddings, prompts/responses, provider IDs, and logs are separate data classes with independent TTL/purge rules.
- Secrets belong in OS secure storage, not panel localStorage/config.
- Offline mode must prevent network/DNS/provider calls and queued auto-upload on reconnect.

## Sources

- https://developers.openai.com/api/docs/guides/your-data
- https://ai.google.dev/gemini-api/docs/zdr
- https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata
- https://www.nist.gov/privacy-framework/privacy-framework

## EXPAND

- LEAD: provider policy adapter and evidence-bearing consent/lifecycle schema - WHY: safe multi-provider boundary - ANGLE: implementation contract.
- Closed as architecture synthesis; no further source question remains.

