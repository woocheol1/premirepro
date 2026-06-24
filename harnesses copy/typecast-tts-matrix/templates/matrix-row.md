# Matrix Row Template

Use one row per actual probe.

```markdown
| bucket | voice | voice_id | model | language | text_case | text_shape | status | outcome | error_code | message | elapsed_s | classification |
|---|---|---|---|---|---|---|---:|---|---|---|---:|---|
| korean_verified | Dabin | tc_xxx | ssfm-v30 | kor | pure_kr | Hangul only | 500 | provider_error | TTS_PRE_PROCESS_ERROR | Pre-processing failed | 0.06 | provider_error |
```

Rules:

- `bucket` is `korean_verified` or `unverified` based on current local metadata/UI rules.
- `outcome` is the raw result: `success`, `provider_error`, `timeout`, or `request_exception`.
- `classification` uses `qa/failure-taxonomy.md`.
- Redact any credential-like value before saving.
