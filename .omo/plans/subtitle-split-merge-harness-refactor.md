# Subtitle Split/Merge UI Harness Refactor

## TL;DR
> Summary:      Extract the existing subtitle seeding fixture into one sibling module and replace the runner's generic injection failure with a named exception. Keep the directly executable browser harness behavior and outputs byte-for-byte equivalent where they are not part of those two changes.
> Deliverables:
> - `tests/subtitle_split_merge_fixture.py` containing the unchanged `seed_subtitles(page)` fixture
> - `tests/subtitle_split_merge_ui_harness.py` below 250 pure LOC, with a direct sibling import and a named injection exception
> - Passing policy, browser-flow, breakpoint-capture, and failure-path verification evidence
> Effort:       Quick
> Risk:         Low - the extraction is mechanically narrow, but the fixture is tightly coupled to the injected browser hook and must not drift.

## Scope
### Must have
- Move only `seed_subtitles(page)` from `tests/subtitle_split_merge_ui_harness.py` into `tests/subtitle_split_merge_fixture.py`; preserve the JavaScript payload, seeded values, state assignments, and final five render/navigation calls exactly.
- Import `seed_subtitles` with the repository's direct sibling-module style so `uv run tests/subtitle_split_merge_ui_harness.py` remains the supported CLI entrypoint.
- Define `SubtitleSplitMergeHarnessInjectionError(RuntimeError)` in the runner and raise it from the existing missing-marker branch while preserving the exact message `Unable to inject the subtitle split and merge harness hook.`
- Make both changed Python files pass the OMO Python no-excuse checker with no suppressions; in particular, the runner must be at or below 250 pure LOC.
- Preserve `window.__TFAgentSubtitleSplitMergeHarness`, its exposed members, the `BASE_URL` behavior, the fixed artifact directory, all eight existing verification flows in their current order, and the 375/768/1280 capture loop with all nine current screenshot names.

### Must NOT have (guardrails, anti-slop, scope boundaries)
- Do not change `client/index.js`, selectors, assertion bodies, seeded subtitle content/timing, viewport sizes, screenshot modes/names, browser launch settings, or artifact paths.
- Do not extract any assertion, capture, injection, CEP mock, CLI, reporting, or browser-lifecycle code beyond `seed_subtitles(page)`.
- Do not introduce a package, relative import, import-path mutation, dependency, general fixture framework, or compatibility shim; direct script execution must continue to resolve the sibling helper naturally.
- Do not use `# noqa: SIZE_OK`, `# noqa: GENERIC_ERR_OK`, or another policy suppression.
- Do not fix similar generic exceptions in other harnesses, regenerate public release artifacts, or commit generated screenshots/evidence as product code.
- Do not overwrite, clean, reset, or revert unrelated dirty-worktree changes.

## Verification strategy
> Zero human intervention - all verification is agent-executed.
- Test decision: tests-after + the existing synchronous Playwright browser harness and OMO Python no-excuse checker; no new test framework or permanent test file is warranted for this mechanical extraction.
- QA policy: every task has agent-executed scenarios
- Evidence: `<attemptDir>/task-<N>-<slug>.<ext>` — under ulw-loop, `<attemptDir>` is the `currentAttemptDir` from `omo ulw-loop status --json` (`.omo/evidence/ulw/<session>/<goalId>/a<attempt>`); outside ulw-loop use `.omo/evidence/`

## Execution strategy
### Parallel execution waves
> Target 5-8 tasks per wave. <3 per wave (except final) = under-splitting.
> Extract shared dependencies as Wave-1 tasks to maximize parallelism.

This plan intentionally uses one implementation task: both edits touch the same runner, are jointly verified by one policy command and one browser run, and must land in one buildable commit.

Wave 1 (no dependencies):
- Task 1: Extract the subtitle fixture and type the injection failure

Wave 2 (after Wave 1):
- None; proceed directly to the parallel final verification wave.

Wave 3 (after Wave 2):
- None.

Critical path: Task 1 -> F1/F2/F3/F4

### Dependency matrix
| Task | Depends on | Blocks | Can parallelize with |
|------|------------|--------|----------------------|
| 1    | none       | F1, F2, F3, F4 | none |

## Todos
> Implementation + Test = ONE task. Never separate.
> Every task MUST have: References + Acceptance Criteria + QA Scenarios + Commit.

- [ ] 1. Extract the subtitle fixture and type the injection failure

  What to do: Before editing, record `git status --short -- tests/subtitle_split_merge_ui_harness.py tests/subtitle_split_merge_fixture.py` and copy the runner to `<attemptDir>/task-1-subtitle-harness-before.py` because the current worktree may already contain uncommitted work. Create `tests/subtitle_split_merge_fixture.py` with `from __future__ import annotations`, the `Page` type import, and the exact current `seed_subtitles(page: Page) -> None` implementation. Delete that function from the runner and add `from subtitle_split_merge_fixture import seed_subtitles` beside the third-party import. Near the runner's constants, define the narrow `SubtitleSplitMergeHarnessInjectionError(RuntimeError)` type, then change only the exception constructor in `inject_harness`; retain its message. Run every acceptance check and both QA scenarios before staging only the two task-owned paths.

  Must NOT do: Do not reformat or normalize the embedded JavaScript/Korean fixture strings, rename the fixture, change any call site, add an import fallback, or alter code outside the two named files. Do not stage pre-existing unrelated changes. For rollback after a clean atomic commit, create a revert commit with `git revert <task-commit-sha>` and rerun the happy-path QA. If the pre-task runner was untracked or dirty, restore only its saved `<attemptDir>` copy and remove `tests/subtitle_split_merge_fixture.py` only after confirming it did not exist before the task and its resolved path remains under the repository's `tests` directory; never use `git reset`, `git clean`, or `git checkout` for rollback.

  Parallelization: Can parallel: NO | Wave 1 | Blocks: [F1, F2, F3, F4] | Blocked by: []

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `tests/project_media_explorer_ui_harness.py:24-25` - follow the existing direct imports of sibling fixture/report helpers used by a directly executed harness.
  - Pattern:  `tests/subtitle_split_merge_ui_harness.py:66-133` - move this complete function and no other runner responsibility; keep every embedded value and statement unchanged.
  - Pattern:  `client/tts-provider-worker/errors.py:11-26` - repository precedent for a specifically named exception; this local harness exception should remain minimal and preserve `RuntimeError` compatibility.
  - API/Type: `tests/subtitle_split_merge_ui_harness.py:33-51` - retain the final-IIFE marker, hook object, missing-marker condition, and exact error message; change only the raised type.
  - API/Type: `client/index.js:306-362` - state fields populated by the extracted fixture.
  - API/Type: `client/index.js:2092`, `client/index.js:8127`, `client/index.js:8164`, `client/index.js:18121`, `client/index.js:23358`, `client/index.js:23967`, `client/index.js:28672` - functions exposed through and invoked from `window.__TFAgentSubtitleSplitMergeHarness`.
  - Test:     `tests/subtitle_split_merge_ui_harness.py:136-282` - preserve all eight verification functions and their assertions exactly.
  - Test:     `tests/subtitle_split_merge_ui_harness.py:285-306` - preserve the 375/768/1280 viewport loop and nine normal/text-edit/split-merge screenshots.
  - Test:     `tests/subtitle_split_merge_ui_harness.py:309-341` - preserve the `BASE_URL` contract, direct CLI entrypoint, hook wait, eight verification calls in order, capture call, and browser close.
  - External: `https://docs.python.org/3.13/library/sys_path_init.html` - a directly executed script places its containing directory first on the module search path, which makes the direct sibling import valid.
  - External: `https://docs.python.org/3.13/tutorial/modules.html#executing-modules-as-scripts` - preserve the `__main__` entrypoint convention.
  - External: `https://docs.python.org/3/tutorial/errors.html#user-defined-exceptions` - define and raise a named user exception while retaining the existing error message.
  - External: `~/.codex/plugins/cache/sisyphuslabs/omo/<installed-version>/skills/programming/scripts/python/check-no-excuse-rules.py:29-36,94,605-627` - the checker rejects bare-string generic exceptions and modules over 250 nonblank, non-`#`-comment lines.

  Acceptance criteria (agent-executable only):
  - [ ] `test -f tests/subtitle_split_merge_fixture.py && rg -n '^from subtitle_split_merge_fixture import seed_subtitles$' tests/subtitle_split_merge_ui_harness.py && ! rg -q '^def seed_subtitles\(' tests/subtitle_split_merge_ui_harness.py && test "$(rg -c '^def seed_subtitles\(' tests/subtitle_split_merge_fixture.py)" -eq 1` exits 0.
  - [ ] `OMO_PY_CHECK="$(find "$HOME/.codex/plugins/cache/sisyphuslabs/omo" -path '*/skills/programming/scripts/python/check-no-excuse-rules.py' -type f -print | sort -V | tail -1)"; test -n "$OMO_PY_CHECK" && uv run "$OMO_PY_CHECK" tests/subtitle_split_merge_ui_harness.py tests/subtitle_split_merge_fixture.py` exits 0 and prints `no violations in 2 file(s)`; no size or generic-exception suppression appears in either file.
  - [ ] The following pure-LOC assertion exits 0 and prints a count no greater than 250 for each changed file:
    ```bash
    uv run python - <<'PY'
    from pathlib import Path
    for raw in ("tests/subtitle_split_merge_ui_harness.py", "tests/subtitle_split_merge_fixture.py"):
        path = Path(raw)
        pure_loc = sum(1 for line in path.read_text(encoding="utf-8").splitlines() if line.strip() and not line.strip().startswith("#"))
        print(f"{path}: {pure_loc} pure LOC")
        assert pure_loc <= 250, (path, pure_loc)
    PY
    ```
  - [ ] `git diff --check -- tests/subtitle_split_merge_ui_harness.py tests/subtitle_split_merge_fixture.py` exits 0, and an AST comparison of `seed_subtitles` in `<attemptDir>/task-1-subtitle-harness-before.py` against the new helper exits 0:
    ```bash
    PRE_CHANGE_RUNNER="$attemptDir/task-1-subtitle-harness-before.py" uv run python - <<'PY'
    import ast
    import os
    from pathlib import Path
    def fixture_function(path: Path) -> ast.FunctionDef:
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        return next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "seed_subtitles")
    before = fixture_function(Path(os.environ["PRE_CHANGE_RUNNER"]))
    after = fixture_function(Path("tests/subtitle_split_merge_fixture.py"))
    assert ast.dump(before, include_attributes=False) == ast.dump(after, include_attributes=False)
    PY
    ```
  - [ ] The happy-path QA exits 0, thereby executing the same eight verification calls, and all nine expected PNG files exist and are non-empty in the unchanged artifact directory.
  - [ ] The failure-path QA catches `SubtitleSplitMergeHarnessInjectionError`, preserves the exact message, and does not fall through to `AssertionError`.

  QA scenarios (MANDATORY - task incomplete without these):
  > Name the exact tool AND its exact invocation - not "verify it works". Browser use: in Codex, use `browser:control-in-app-browser` first when available and no authenticated/persistent user browser profile is required; otherwise use Chrome to drive the page, or agent-browser (https://github.com/vercel-labs/agent-browser) when Chrome is unavailable. Computer use: OS-level GUI automation for a non-browser desktop app.
  ```
  Scenario: Existing browser assertions and breakpoint captures remain intact
    Tool:     bash
    Steps:    From the repository root, set `attemptDir` to `currentAttemptDir` from `omo ulw-loop status --json` or `.omo/evidence` outside ulw-loop, then run `mkdir -p "$attemptDir"; python -m http.server 8765 --directory client >"$attemptDir/task-1-subtitle-harness-server.log" 2>&1 & server_pid=$!; trap 'kill "$server_pid" 2>/dev/null || true' EXIT; for _ in $(seq 1 40); do curl -fsS http://127.0.0.1:8765/index.html >/dev/null && break; sleep 0.25; done; curl -fsS http://127.0.0.1:8765/index.html >/dev/null; set -o pipefail; BASE_URL=http://127.0.0.1:8765 uv run tests/subtitle_split_merge_ui_harness.py 2>&1 | tee "$attemptDir/task-1-subtitle-harness-browser.txt"; uv run python -c 'from pathlib import Path; root=Path("harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest"); expected=[f"{size}-{mode}.png" for size in ("mobile", "tablet", "desktop") for mode in ("normal", "text-edit", "split-merge")]; missing=[name for name in expected if not (root/name).is_file() or (root/name).stat().st_size == 0]; print("captures:", expected); assert not missing, missing' | tee -a "$attemptDir/task-1-subtitle-harness-browser.txt"`.
    Expected: The harness exits 0 after all eight existing flows; the unchanged artifact directory contains nine non-empty PNGs for mobile/375, tablet/768, and desktop/1280 across normal, text-edit, and split-merge states.
    Evidence: <attemptDir>/task-1-subtitle-harness-browser.txt   (attemptDir = currentAttemptDir from `omo ulw-loop status --json`, .omo/evidence/ulw/<session>/<goalId>/a<attempt>)

  Scenario: Missing injection marker raises the named failure
    Tool:     bash
    Steps:    From the repository root, set `attemptDir` as above and run `mkdir -p "$attemptDir"; PYTHONPATH=tests uv run --with 'playwright>=1.40' python -c 'from pathlib import Path; from re import escape; from tempfile import TemporaryDirectory; from unittest import TestCase; from subtitle_split_merge_ui_harness import SubtitleSplitMergeHarnessInjectionError, inject_harness; temp=TemporaryDirectory(); target=Path(temp.name)/"index.js"; target.write_text("(() => { return true; })();", encoding="utf-8"); message="Unable to inject the subtitle split and merge harness hook."; TestCase().assertRaisesRegex(SubtitleSplitMergeHarnessInjectionError, "^"+escape(message)+"$", inject_harness, target); print(SubtitleSplitMergeHarnessInjectionError.__name__, message); temp.cleanup()' | tee "$attemptDir/task-1-subtitle-harness-injection-error.txt"`.
    Expected: Exit 0 and one line beginning `SubtitleSplitMergeHarnessInjectionError Unable to inject`; the temporary file is cleaned and no browser artifact is written.
    Evidence: <attemptDir>/task-1-subtitle-harness-injection-error.txt
  ```

  Commit: YES | Message: `refactor(tests): extract subtitle split merge fixture` | Files: [`tests/subtitle_split_merge_ui_harness.py`, `tests/subtitle_split_merge_fixture.py`]

## Final verification wave (MANDATORY - after all implementation tasks)
> Runs in PARALLEL. ALL must APPROVE. Surface results to the caller and wait for an explicit "okay" before declaring complete.
- [ ] F1. Plan compliance audit - every task done, every acceptance criterion met
- [ ] F2. Code quality review - diagnostics clean, idioms match, no dead code
- [ ] F3. Real manual QA - every QA scenario executed with evidence captured
- [ ] F4. Scope fidelity - nothing extra shipped beyond Must-Have, nothing Must-NOT-Have introduced

## Commit strategy
- One logical change per commit. Conventional Commits (`<type>(<scope>): <subject>` body + footer).
- Atomic: every commit builds and passes tests on its own.
- No "WIP" / "fix typo squash later" commits on the final branch - clean up before merge.
- Reference the plan file path in the final commit footer: `Plan: .omo/plans/subtitle-split-merge-harness-refactor.md`.
- Roll back only with a new revert commit after confirming the task commit is isolated; when the pre-task file was dirty/untracked, restore the captured task-local copy instead so rollback cannot erase pre-existing work. Re-run the browser and failure-path scenarios after either rollback route.

## Success criteria
- All Must-Have shipped; all QA scenarios pass with captured evidence; F1-F4 approved; commit history clean.
