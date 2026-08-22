# Video Analysis final code-quality review

- Review date: 2026-08-21
- Verdict: **PASS**
- Confidence: **high (0.95)**
- `codeQualityStatus`: **WATCH**
- `recommendation`: **APPROVE**
- Report path: `.omo/evidence/video-analysis-code-review.md`
- Blocking issues: **none**
- ULW lookup: `omo ulw-loop status --json` is unavailable on PATH, so this report uses the required fallback path.
- Review mode: production code was inspected read-only. This mandated report artifact is the only reviewer-authored file.
- No notepad path was supplied.

## Summary

Both remaining HIGH findings are resolved in the current worktree. File-ingress FFprobe work now has controller-owned batch and per-source tokens, lifecycle cancellation, and late-result guards. Semantic result reuse now requires a frame-plan-derived preparation fingerprint that is persisted by the reducer. No CRITICAL or HIGH finding remains.

The implementation is approved with WATCH status because several non-blocking maintainability, localization, error-reporting, and test-quality issues remain. These should be scheduled separately rather than reopening the completed correctness work.

## Scope and evidence inspected

Complete current files and neighboring boundaries inspected:

- `client/video-analysis-model.js`
- `client/video-analysis-runtime.js`
- `client/video-analysis-controller.js`
- Video Analysis integration in `client/index.html`, `client/styles.css`, `client/i18n.js`, `client/index.js`, and `DESIGN.md`
- `client/codex-adapter.js`
- all `tests/video-analysis-*.test.js` files and the relevant panel regression change

Evidence inspected:

- `.omo/evidence/video-analysis-qa/actual-codex-smoke.json`
- `.omo/evidence/video-analysis-qa/runtime-smoke.json`
- `.omo/evidence/video-analysis-qa/runtime-smoke-result.json`
- `.omo/evidence/video-analysis-qa/browser-qa.json` and responsive screenshots

## Independent verification

- Controller + runtime regressions: **30/30 pass**.
- Complete focused Video Analysis suite: **44/44 pass**.
- Syntax: PASS for the changed runtime and controller.
- Biome lint exits 0. It emits advisory style/complexity warnings but no lint error.
- Previous full-suite replay on this worktree family showed only the known unrelated dirty-worktree Library/Subtitle/Silence failures; the latest changes are confined to the two focused modules/tests and their focused regressions are green.
- Real FFmpeg evidence records 6 frames, 320 waveform bins, proxy output, one reduced scene, and a path-free export.
- Actual Codex evidence records CLI 0.149.0, `gpt-5.6-terra`, six frames, one chunk, and successful reduction.

Reviewer cancellation replay on the latest code:

- `destroy()` produced two cancellation calls: the validation batch token and the exact token passed to `probeSource()`.
- The probe token was marked cancelled.
- After a deliberately late probe resolution, the source remained `validating`; batch/source token registries were empty and no result was installed.

## Required skill-perspective check

The `remove-ai-slops` and `programming` skills were fully reloaded and applied before judging test relevance and maintainability.

- `remove-ai-slops`: **non-blocking violations remain**: a prose-only DESIGN test, an FFmpeg implementation-string test, and a production-dead merge helper/test.
- `programming`: **non-blocking violations remain**: the production modules exceed the 250-pure-LOC ceiling and combine multiple responsibilities.
- The forbidden human-prompt prose assertion remains removed.
- The newly added cancellation and cache regressions assert observable state/cache behavior rather than prompt wording or copied constants; they do not violate either skill perspective.

Under the review rubric, these remaining items are MEDIUM maintenance/test debt, not HIGH correctness blockers.

## Findings

### CRITICAL

None.

### HIGH

None.

### MEDIUM

#### M1. Rejected native playback is still reported as success and retains the range guard

- Category: exact-range player / error handling
- Current: `playScene()` installs `playbackEndSeconds`, catches and discards `player.play()` rejection, then returns `true` (`client/video-analysis-controller.js:871-885`). A later native play can inherit a range whose requested play never started.
- Suggestion: clear the guard and return/report failure on rejection, then let the proxy fallback expose an explicit retry state. Add a rejected-play regression.

#### M2. Folder access failures are collapsed into generic truncation

- Category: folder recursion / error reporting
- Current: inaccessible directories and entries are skipped safely, but exceptions become only `truncated` (`client/video-analysis-runtime.js:777-851`). The controller reports a generic bounds message (`client/video-analysis-controller.js:979-1000`), so users cannot distinguish permissions/broken entries from configured safety limits.
- Suggestion: return and render a bounded warning summary while preserving accessible files. Add access-error and cache-exclusion behavioral tests.

#### M3. Dynamic UI is hard-coded in Korean on a three-locale surface

- Category: localization / accessibility
- Current: dynamic state labels, status/error text, remove labels, and timeline labels remain literals throughout `client/video-analysis-controller.js:12-26`, `179-239`, `389-546`, and `591-847`. The locale test covers navigation keys only.
- Suggestion: inject the established translator into the controller and cover rendered dynamic states for Korean, English, and Japanese.

#### M4. Some tests protect prose or implementation details rather than behavior

- Category: test relevance / remove-ai-slops / programming
- Current: `tests/video-analysis-ui.test.js:108-115` greps DESIGN prose; `tests/video-analysis-runtime.test.js:268-280` pins an FFmpeg filter expression; `client/video-analysis-model.js:244-261` exposes `mergeChunkResults`, which is unused by production and protected only by its own unit test.
- Suggestion: remove prose/dead-path coverage and replace the FFmpeg string assertion with an observable sampled-frame/timestamp fixture.

#### M5. Production modules remain oversized and multi-responsibility

- Category: maintainability / programming
- Current: model is 352 lines, runtime is 936 lines, and controller is 1207 lines. Runtime combines process execution, cache IO, FFmpeg, Codex, folders, export, and proxy lifecycle; controller combines queue state, ingestion, scheduling, DOM rendering, playback, folder selection, and export.
- Suggestion: split by owned lifecycle: ingress/probing, preparation/cache, semantic analysis, folder/export, playback, and rendering. Preserve the now-green behavior regressions during the split.

### LOW

#### L1. Source listbox semantics lack conventional option navigation

- Category: accessibility
- Current: every generated option receives `tabindex="0"` (`client/video-analysis-controller.js:197-209`), while the delegated list handler recognizes only Enter/Space (`client/video-analysis-controller.js:1102-1108`). This does not implement roving focus or arrow navigation expected from the `role="listbox"` container at `client/index.html:1058`.
- Suggestion: implement roving focus with arrow/Home/End behavior, or use simpler list/button semantics matching the actual interaction.

## Resolution of prior blockers

### Ingress probe cancellation: resolved

- Controller state now owns batch and per-source validation tokens (`client/video-analysis-controller.js:40-56`).
- Cancellation helpers remove and cancel those tokens (`client/video-analysis-controller.js:113-138`).
- `addSources()` guards worker start and settlement against cancelled batches/removed sources and cleans token ownership (`client/video-analysis-controller.js:591-665`).
- Analysis cancel, clear, source removal, and destroy call the appropriate cancellation path (`client/video-analysis-controller.js:850-868`, `1018-1053`, `1171-1182`).
- Regressions cover removal and destruction with deliberately late completion (`tests/video-analysis-controller.test.js:139-183`).

### Cross-stage semantic cache identity: resolved

- `preparationFingerprint()` hashes source identity plus exact planned times (`client/video-analysis-runtime.js:303-309`).
- `prepareSource()` computes/exposes it and requires equality before returning `cachedResult` (`client/video-analysis-runtime.js:552-590`).
- `reduceSource()` persists it in `result.json` (`client/video-analysis-runtime.js:728-742`).
- The changed-frame-plan regression seeds a current model/prompt result from plan A and proves plan B re-extracts frames and returns `cachedResult: null` (`tests/video-analysis-runtime.test.js:335-378`).

## Verified non-findings

- Default export is path-free and hashes nested source identity.
- FFmpeg/FFprobe executables must be absolute and spawn with `shell: false`.
- Concurrent Codex jobs own independent cancellation tokens; maximum concurrency is 3.
- Each chunk attaches at most 12 images.
- Busy source removal cannot collapse an analysis run.
- Cancelled/probe-failed sources can be retried.
- Per-source partial results are retained.
- Scene/source selection clears the prior playback guard.
- Proxy generation has cancellation, late-result checks, and temporary cleanup.
- Folder traversal is bounded, skips descendant symlinks, and excludes the managed cache lexically.
- Reducer provenance, previous/next, Home/End, and ten-source-per-run behavior are present.
- Untrusted/model text is inserted through text nodes/text content rather than `innerHTML` in the new controller.

## Blocking issues

None.
