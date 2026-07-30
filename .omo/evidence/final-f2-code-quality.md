# F2 Code Quality / Security Audit

Verdict: **PASS**  
Confidence: **0.98**

Scope was read-only inspection of the final TTS client/worker implementation, its tests, current diff, and recorded quality gates. Product files were not modified. Fast syntax checks (`node --check` for both new client modules) passed.

## Closed blocking concern

1. **Valid ElevenLabs zero-valued settings are now preserved.** `client/tts-provider-worker/main.py` defaults `stability` and `similarity_boost` only when the request value `is None`. Valid `0.0` values therefore reach the adapter unchanged. `tests/tts_provider_worker/test_main_quality.py` adds both zero-boundary regression cases. The recorded strict RED demonstrated both prior truthiness defaults failed; the corrected focused suite reports 4 passed and the full worker suite reports 99 passed.

## Security and quality findings that passed

- TTS credentials remain worker-only: `TYPECAST_API_KEY` and `ELEVENLABS_API_KEY` are read from the Python worker environment. Status returns booleans only. The client request files and favorites storage do not contain credentials.
- Browser/CEP code does not call provider HTTP APIs. The spawned worker inherits the process environment; stdout is a single bounded typed envelope, stderr is discarded, and provider/raw error bodies are not surfaced.
- Client requests are allowlisted by command, size-limited, written with exclusive creation to a managed directory, permission-hardened where supported, deleted on completion/cancel, and never carry provider secrets.
- External worker input is Pydantic-validated with `extra="forbid"`, command/provider discriminators, provider-specific field allowlists, bounded strings/numbers, non-empty generation text, and managed basename-only output paths.
- HTTP transport bounds streamed responses, applies timeouts/connection limits, permits only GET/POST and fixed HTTPS origins, rejects cross-origin redirects and HTML-like bodies, limits redirect hops, and maps provider failures to typed errors without echoing bodies.
- Provider catalogs validate envelopes/items, exclude invalid IDs, bound pagination, stop on absent/repeated tokens or empty pages, isolate provider state, and deduplicate ElevenLabs voices by voice ID.
- Audio publication is bounded and atomic. Typecast validates WAV structure/chunk compatibility; ElevenLabs validates MP3 signatures and size. UI rechecks the generated file signature before persisting/importing a result.
- Cancellation uses a monotonically increasing generation token, kills the active process tree, resolves the old operation as cancelled, removes the request file, and prevents stale close events from publishing a response. Provider changes also stop active audio.
- Favorite state is provider-scoped, persists local and hidden server-favorite IDs separately, and reloads via storage events. No TTS key or sensitive response is placed in localStorage.
- New focused modules are reasonably bounded: provider API 212 lines, catalog model 268, worker modules 21–296 lines. The large pre-existing `client/index.js` remains a maintainability risk, but the added provider boundary/model logic is separated rather than embedded entirely in it.
- Recorded final worker gates after the zero-value correction report 99 tests passing, basedpyright 0 errors/warnings, Ruff clean, and no-excuse clean across 15 files. Current fast JS syntax checks passed.

## Non-blocking observations

- The worktree contains extensive unrelated user changes. The TTS work is mostly additive/new-file scoped, but without a clean pre-task snapshot this audit cannot prove preservation of every overlapping hunk in `index.html`, `index.js`, and `styles.css`. Current status shows no destructive reset/checkout evidence; unrelated dirty files remain present.
- ElevenLabs transport intentionally does not follow redirects (direct low-level transport). This is safe, though a provider 3xx currently degrades to an invalid catalog/audio response rather than the richer redirect error mapping used by Typecast.
- Result-path trust ultimately assumes the installed local worker is trusted. The UI validates existence/type/signature but does not independently assert that a returned path is under the managed output root. This is acceptable for the current local worker trust model, but a managed-root containment check would further harden against a replaced worker.

## Final conclusion

No blocking F2 code-quality or security issue remains in the reviewed TTS scope. The previously identified payload-integrity defect is corrected with targeted RED/GREEN evidence, a 99-test worker pass, and clean static gates. The non-blocking local-worker trust and overlapping dirty-worktree observations remain documented above.
