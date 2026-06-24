# QA Rubric

Score each Typecast matrix run from 0 to 10.

## 10 - Ready

- Matrix includes required voice groups, text shapes, model/language cases, and at least one app SSE probe.
- Every row has outcome, status, error_code/message when present, and classification.
- Provider failures are separated from frontend, backend postprocess, metadata, and unknown failures.
- Official Typecast documentation is cited for payload/model/language/voice metadata claims.
- API keys and credential-like values are absent from artifacts.
- Recommendations respect approval gates and do not propose risky audio-changing workarounds as defaults.

## 7 - Usable With Gaps

- Main failure pattern is supported by evidence.
- One matrix dimension is incomplete but the report names the gap.
- SSE or direct provider probing is missing but the absence is justified.
- Recommendations are actionable but need one follow-up probe before implementation.

## 4 - Fragile

- Matrix is too small to distinguish voice/model/text/provider causes.
- The report mixes provider errors with UI loading symptoms.
- Error messages are collapsed to generic HTTP status.
- Docs claims are uncited or inferred from local metadata only.

## 0 - Not Usable

- Secrets are printed or stored.
- No reproducible probe is recorded.
- The report claims Korean support without official data or measured evidence.
- The output recommends schema/API/dependency changes without an approval gate.

## Required Checks

- Output contains the 12-section report requested by the user when this harness is used for investigation.
- Matrix rows use the classifications in `qa/failure-taxonomy.md`.
- `runs/latest-status.md` is updated after long or partial runs.
- Any failure of matrix coverage is explicit, not silent.
