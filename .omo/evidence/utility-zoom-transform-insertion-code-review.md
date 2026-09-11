# Utility Zoom Transform insertion code review

Date: 2026-09-10

## Verdict

- codeQualityStatus: WATCH
- recommendation: APPROVE
- blockers: none for the scoped source change
- live Adobe completion: not approved by this review; the evidence explicitly leaves real Premiere QA pending

## Scope reviewed

This review is limited to this turn's `addZoomInTransformComponent` insertion fix in `host/index.jsx` and the final regression cases plus QE fixture exposure in `tests/utility-zoom-host.test.js`. Unrelated pre-existing edits in the shared worktree were excluded.

Evidence inspected:

- Current source at `host/index.jsx:8586-8646`
- QE fixture and final tests at `tests/utility-zoom-host.test.js:6-31` and `tests/utility-zoom-host.test.js:322-379`
- `artifacts/utility-zoom-transform-insertion/red.log`
- `artifacts/utility-zoom-transform-insertion/green.log`
- `artifacts/utility-zoom-transform-insertion/verification.md`
- `artifacts/utility-zoom-transform-insertion/installed-before.jsx`
- Fresh reviewer run: `node --test tests/utility-zoom-host.test.js` passed 56/56
- Fresh reviewer run: Node parsed `host/index.jsx` successfully

The available ULW plans are unrelated historical goals, so the required fallback evidence path is used for this report.

## Skill-perspective check

The `remove-ai-slops` and `programming` skills were consulted before judging test relevance and maintainability. The scoped production diff does not add a needless abstraction, brittle prompt assertion, untyped escape hatch, unrelated parsing/normalization, or implementation-only validation. The stable ID lookup and feature guard are direct boundary behavior for the Premiere QE adapter.

The test diff has one `remove-ai-slops` / `programming` concern described below: a mocked compatibility case provides more confidence than its fixture earns. No deletion-only, removal-only, tautological, or constant-mirroring test was found in the four red cases that establish the reported regression.

## Findings

### CRITICAL

None.

### HIGH

None.

### MEDIUM

1. **The older name-only compatibility test does not prove that the returned localized effect is the modern Transform.** `tests/utility-zoom-host.test.js:25` implements the default fake `addVideoEffect()` by always pushing the fixture's `ADBE Geometry2` component, regardless of the effect object passed in. The test at `tests/utility-zoom-host.test.js:363-369` makes name lookup return only `{name}` and therefore passes even if a real name-only host would resolve the same localized label to legacy `AE.ADBE Geometry`. Because production deliberately accepts localized fallback at `host/index.jsx:8607-8638`, the test cannot expose the exact ambiguity that caused the user-visible failure. This is false confidence for the claimed older-host compatibility, but it does not invalidate the installed Premiere 2026 path, which uses the exact `AE.ADBE Geometry2`/`ADBE Geometry2` lookup with the match-name flag. Recommended follow-up: make the fake add the component represented by the returned effect and add an explicit legacy-collision case, or narrow the compatibility claim to hosts whose localized lookup resolves Geometry2.

### LOW

1. The Korean, English, and Japanese ambiguous-name tests at `tests/utility-zoom-host.test.js:322-346` execute the same locale-independent success path because `AE.ADBE Geometry2` succeeds before any localized lookup. This repetition is small and documents the intended locale independence, so it is not a release blocker, but only one case is needed to lock that code path.

## Correctness and regression assessment

The production change addresses both reported failure causes directly:

- `AE.ADBE Geometry2` and `ADBE Geometry2` are tried before display names and passed `true` to `getVideoEffectByName`, avoiding the installed cache's legacy/modern same-name ambiguity.
- The optional catalog is entered only when `PREMIERE_EFFECTS_ENABLED` is true, so a disabled unrelated feature no longer pollutes or preempts the normal QE insertion attempt.
- A thrown two-argument lookup is contained by the existing `safeValue` boundary, leaving localized lookup available on older APIs.
- When utility zoom provides its strict component finder, success is based on observing the actual modern Transform component; a QE `true` return without insertion still fails and values remain unchanged.
- Existing callers that do not provide `findComponent` retain the prior component-count fallback.

The red evidence shows the four core regression cases failed against the backed-up pre-fix host for the expected stable-lookup/disabled-catalog reasons. The green evidence reports 136/136 relevant tests passing, and the reviewer independently reproduced 56/56 passing focused host tests plus successful host parsing. The broader recorded suite has one independently reproduced pre-existing `utility-host-reload` failure outside this scoped diff.

## Remaining risk

No fresh operation was observed in Premiere itself. The source and installed host hashes match according to `verification.md`, but that proves deployment identity rather than QE behavior. Final goal completion still requires selecting a real clip, applying utility zoom, observing exactly one modern Transform in Effect Controls, confirming changed Position/Scale values and rendered behavior, and confirming a second apply reuses the component.
