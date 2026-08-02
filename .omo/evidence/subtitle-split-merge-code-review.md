# Subtitle Split/Merge Code Quality Review

Date: 2026-08-01

Terminal verdict: **FAIL**

`codeQualityStatus`: **BLOCK**  
`recommendation`: **REQUEST_CHANGES**

## Review basis

- Goal reviewed: direct subtitle preview editing with explicit word-boundary split and next-caption merge, preserving timing and edit state through commit, history persistence, and restore.
- Scoped files inspected: `client/index.js`, `client/subtitle-ng-model.js`, `client/styles.css`, `tests/subtitle-ng-model.test.js`, `tests/panel-regressions.test.js`, and `tests/subtitle_split_merge_ui_harness.py`.
- The supplied task did not include a separate executor report, full-diff artifact, notepad path, or success packet. The live dirty worktree, scoped diff, source, tests, and generated UI evidence were inspected directly; unrelated changes were ignored.
- `omo ulw-loop status --json` was unavailable because `omo` is not installed on PATH. The repository's existing ULW goal is an unrelated Project Media goal, so this report uses the required non-ULW fallback path.

## Verification performed

- `node --check client/index.js`: PASS.
- `node --check client/subtitle-ng-model.js`: PASS.
- `node --test tests/subtitle-ng-model.test.js tests/panel-regressions.test.js`: PASS, 265/265.
- `uv run tests/subtitle_split_merge_ui_harness.py` against a local panel server: PASS, exit 0.
- Inspected `harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest/desktop-keyboard-focus.png` and `desktop-split-merge.png`.
- Adversarial browser probe: after opening row 0 with the Edit action, the editor was focused; after clicking inside that editor and waiting for the mocked host seek response, `document.activeElement` was `BODY` (`after-edit-button-focused=True`, `after-editor-click-focused=False`).
- Adversarial model probe: splitting `"a b"` at its first timed word boundary with entry bounds `0..2`, word timing `a=0..0.05`, `b=0.06..2`, and `minDuration=0.2` returned a split at `1.0`; the right entry began at `1.0` while its retained word began at `0.06`.
- Merge probes returned `안녕하세요여러분` for `안녕하세요` + `여러분`, and `오늘은OpenAI` for `오늘은` + `OpenAI`.

## Skill-perspective check

The required `omo:remove-ai-slops` and `omo:programming` skill perspectives were loaded and applied before judging test relevance and maintainability.

- Production-code perspective: **violated**. The feature adds more event, state, rendering, persistence, and host-seek coupling to the already oversized `client/index.js`; more importantly, the boundary code retains internally inconsistent word metadata and suppresses storage failures.
- Test perspective: **violated**. The model tests mostly assert observable behavior, but the new panel checks are implementation-mirroring regex assertions (`tests/panel-regressions.test.js:4159-4213`, `4348-4386`). The UI harness's restore scenario deep-clones live state and calls restore directly (`tests/subtitle_split_merge_ui_harness.py:182-201`), so it never proves that split/merge edits survive an actual history write/read boundary. These are MEDIUM test-quality issues under the skill criteria; the HIGH correctness findings below independently block approval.

## Findings

### CRITICAL

None.

### HIGH

1. **Clicking or asynchronously seeking a preview row steals focus from the active editor.**

   `handleSubtitlePreviewClick` recognizes an editable text element but still falls through to `seekSubtitlePreviewEntry` for the containing row (`client/index.js:26290-26295`). On any successful host response, the async seek unconditionally blurs whatever element is active at completion (`client/index.js:26422-26425`, `16793-16799`). This breaks caret repositioning by pointer and allows an older seek completion to blur a newly opened editor on another row. The adversarial browser run reproduced the immediate case: editor focus changed to `BODY` after clicking inside the editor. The shipped harness does not cover this because it types after the Edit button focuses the field and never clicks inside the field.

2. **Commit and history-persistence failures are reported as success, so edits are not durably restorable.**

   `commitSubtitlePreviewEntries` catches an SRT write failure and sets an error (`client/index.js:26250-26260`), then continues and overwrites it with the success message and returns `true` (`client/index.js:26261-26274`). Separately, `persistCurrentSubtitleHistoryRecord` catches every storage error and returns `null` (`client/index.js:23844-23862`), while the commit caller ignores that result (`client/index.js:26255-26257`). A read-only directory, full disk, invalid run directory, or record/index write failure therefore leaves the UI claiming the edit was reflected and persisted even though history restore can return stale captions. No test exercises either failure boundary; the restore harness bypasses storage entirely.

3. **Short WhisperX word boundaries silently fall back to character-ratio timing while retaining incompatible word timestamps.**

   `splitSubtitleEntryAtWordBoundary` first performs a proportional split, replaces it with the clicked word end only if the word timestamp clears the minimum-duration margins, and then always attaches the word slices (`client/subtitle-ng-model.js:1080-1096`). For the reproduced `a=0..0.05`, `b=0.06..2` case, the clicked word boundary became `1.0`, causing the spoken second word to precede its caption by about 0.94 seconds; the returned second entry begins at `1.0` but retains a word starting at `0.06`. This violates both the word-boundary timing contract and the entry/word containment invariant. The happy-path test at `tests/subtitle-ng-model.test.js:442-465` only uses a timestamp already inside the minimum-duration margins.

4. **Merge corrupts Korean and mixed-script caption text by categorically suppressing boundary whitespace.**

   `shouldInsertSubtitleMergeSpace` refuses a space whenever either boundary character is classified as CJK (`client/subtitle-ng-model.js:1102-1118`), after both captions have already been trimmed (`client/subtitle-ng-model.js:1121-1130`). Korean uses word spacing, so ordinary adjacent captions become malformed (`안녕하세요` + `여러분` -> `안녕하세요여러분`; `오늘은` + `OpenAI` -> `오늘은OpenAI`). The regression test at `tests/subtitle-ng-model.test.js:544-553` locks in the malformed `프로젝트라고있습니다` output instead of protecting meaningful merge behavior.

### MEDIUM

- The source-regex tests and in-memory-only restore harness described in the skill-perspective section provide false confidence around event ordering and durability. They should be replaced or supplemented by observable browser behavior and a real storage-boundary round trip.

### LOW

None.

## Blockers before approval

- Prevent editable-text clicks and stale seek completions from blurring the current editor; add a browser regression that clicks within the editor and covers a delayed older seek response.
- Make SRT/history persistence failures propagate to the commit result and user-visible status; prove a failed write does not report success and prove an actual persisted split/merge record restores correctly.
- Reject or safely clamp word-boundary splits that cannot satisfy minimum duration without violating word timing, and ensure every retained word timestamp lies within its returned entry.
- Preserve correct boundary whitespace for Korean and mixed-script captions, with behavior tests for Korean word boundaries, Korean/Latin boundaries, punctuation attachment, and no-space scripts where applicable.

