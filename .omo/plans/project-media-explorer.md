# Project Media Explorer Delivery Plan

## TL;DR
> Summary:      Add a read-only Project Media Explorer tab to the buildless CEP panel, backed by a conservative `PremiereAgent.listProjectMedia` host API and a separately tested UMD filter/sort model. A generated visual concept is a hard gate before any test or production code, and all edits to already-dirty monolith files are surgical and single-owner.
> Deliverables: Generated explorer concept and design contract; normalized read-only host API; UMD client model; tab markup/controller/styles; focused Node tests; real-Chrome CEP-boundary QA evidence; regression/scope audit.
> Effort:       Large
> Risk:         High - `client/index.js`, `client/index.html`, `client/styles.css`, `host/index.jsx`, `DESIGN.md`, and `tests/panel-regressions.test.js` already contain unrelated uncommitted work, while the CEP host API lacks a documented intrinsic ProjectItem duration/video-presence contract.

## Scope
### Must have
- Before any test or production code is written, generate one built-in imagegen concept at `design/project-media-explorer-concepts/concept-a-filterable-inventory.png`. The concept must show the dense token-backed desktop inventory and a 375px inset, including search, multi-extension selection, bin/status filters, sorting, refresh/reset, online/offline/no-path states, an unknown item, CJK content, and a long filename.
- Add `projectMediaToolButton` exactly between `multicamToolButton` and `ttsToolButton` in `client/index.html:75-82`, and add `projectMediaDetail` exactly between the closing `multicamDetail` and opening `ttsDetail` at `client/index.html:1311-1313`.
- Load a new UMD `client/project-media-model.js` before `client/index.js`, following the browser-global/CommonJS pattern at `client/media-search-model.js:1-11` and its dual-environment test at `tests/media-search-model.test.js:9-23`.
- Implement `PremiereAgent.listProjectMedia` as a read-only JSON-wrapped host function, using the existing traversal, path, identity, file-state, and export conventions at `host/index.jsx:3533-3555`, `host/index.jsx:3622-3723`, `host/index.jsx:3999-4029`, and `host/index.jsx:10390-10396`.
- Lock the host request to `{ limit: 5000 }`, clamped to `1..5000`, and lock the successful response to this schema so the executor does not invent fields:
  ```js
  {
    type: "listProjectMedia",
    schemaVersion: 1,
    hasProject: true,
    projectName: String,
    projectPath: String,
    projectSignature: String,
    scanLimit: Number,
    scannedCount: Number,
    itemCount: Number,
    truncated: Boolean,
    items: [{
      id: String,                 // nodeId, else "index:<depth-first-index>"
      index: Number,
      nodeId: String,
      name: String,
      treePath: String,
      binPath: String,            // normalized parent portion of treePath; "프로젝트 루트" fallback
      mediaPath: String,
      extension: String,          // lowercase, no leading dot, or ""
      mediaKind: String,          // existing vocabulary; unknown remains exactly "other"
      isSequence: Boolean,
      availability: "online" | "offline" | "noPath",
      exists: true | false | null,
      sourceRange: null | {
        inSeconds: Number,
        outSeconds: Number,
        durationSeconds: Number
      }
    }]
  }
  ```
- Exclude bins from `items`; retain sequences as `mediaKind: "sequence"`; retain unclassified items as `mediaKind: "other"`. Derive `availability` from `utilityFileState`: no path becomes `noPath`, a present-but-missing path becomes `offline`, and an existing path becomes `online`.
- Do not expose a canonical `duration` field. The only length-like value is nullable `sourceRange`, derived defensively from documented `getInPoint()`/`getOutPoint()` values when both are finite and ordered. The UI header must say `소스 In/Out 범위` and its accessible description must say it is the selected source range, not the intrinsic file duration; unknown values render `—`.
- On a closed/missing Premiere project, retain the existing host convention: throw `Premiere Pro project is not open.` inside the implementation and let the public wrapper return `{ ok: false, error }` via `fail()` at `host/index.jsx:54-60`.
- Provide client filtering with these fixed semantics: free text is case-insensitive and matches `name`, `treePath`, `binPath`, `mediaPath`, `extension`, and `mediaKind`; selected extensions are ORed; text, extension-set, exact bin, and exact availability filters are ANDed; empty extension selection means all; sorting is stable with original depth-first `index` as the final tie-breaker.
- Provide sort choices `nameAsc` (default), `nameDesc`, `binAsc`, `extensionAsc`, and `statusAsc`. Reset restores query `""`, extensions `[]`, bin `"all"`, availability `"all"`, and sort `"nameAsc"` without a host call. Refresh calls the host again, preserves filters, rebuilds filter options, and prunes selected extensions/bin values that no longer exist.
- Render loading, populated, empty, host-error, offline, no-path, and unknown-kind states with `aria-live` status; construct item content with DOM APIs and `textContent`, preserving full names/paths in `title` attributes. No Project-item mutation, import, reveal, seek, timeline, preview, or selection action belongs in this feature.
- At 375px wide, the panel and explorer must have no horizontal document overflow; rows may stack, optional path/range columns may move below the name, and every grid track must use `minmax(0, 1fr)`/`min-width: 0` where content can grow.
- Preserve Multicam and TTS navigation and activation while expanding the sidebar regression count from 10 to 11. C001, C002, and C003 are not complete until the real browser harness and full top-level Node suite both pass.
- Record all RED and GREEN outputs and browser screenshots under the active `<attemptDir>`; outside ulw-loop, `<attemptDir>` is `.omo/evidence/`.

### Must NOT have (guardrails, anti-slop, scope boundaries)
- Do not read or require undocumented `ProjectItem.duration` or `ProjectItem.hasVideo`; Adobe's documented ProjectItem surface does not define either. Do not relabel source In/Out distance as media duration.
- Do not coerce `mediaKind: "other"` to video/image/audio, and do not infer media type from a missing path.
- Do not add production fixtures, demo arrays, fake rows, mocked host functions, API keys, secrets, network calls, persistence, or external dependencies. Browser tests may mock only `window.__adobe_cep__`/`CSInterface.evalScript`, whose boundary is defined at `client/lib/CSInterface.js:6-13`.
- Do not rewrite or reformat the large dirty files wholesale. Each owner must capture the pre-task diff, use small context-anchored patches, preserve unrelated hunks, and never use checkout/reset/clean/revert commands.
- Do not touch lockfiles, `package.json`, installer/setup/package scripts, `dist`, release payloads, runtime packs, or any artifact governed by `AGENTS.md:5-37`.
- Do not delete pre-existing generated artifacts, `.omo` evidence, or unrelated dirty/deleted files. Browser cleanup is limited to the exact local HTTP-server PID started by the QA task.
- Do not commit. The caller has not authorized commits; every task below therefore says `Commit: NO`.
- Do not place Project Media Explorer logic into `client/media-search-model.js`; remote web-media search and Premiere project inventory remain separate surfaces.

## Verification strategy
> Zero human intervention - all verification is agent-executed.
- Test decision: TDD + Node built-in `node:test` for UMD/host/static integration, followed by Python Playwright driving real Chrome with only the CEP boundary mocked.
- QA policy: every task has agent-executed scenarios
- Evidence: `<attemptDir>/task-<N>-<slug>.<ext>` — under ulw-loop, `<attemptDir>` is the `currentAttemptDir` from `omo ulw-loop status --json` (`.omo/evidence/ulw/<session>/<goalId>/a<attempt>`); outside ulw-loop use `.omo/evidence/`
- RED policy: in Tasks 2-6, the same owner first adds the stated test, runs the targeted command, verifies a feature-specific non-zero failure, saves the RED log, and only then edits that task's production file. A missing runtime/tool is not an acceptable RED; it is a blocker to resolve before implementation.
- GREEN policy: do not weaken, delete, skip, or pattern-relax a failing test to make it pass. Browser QA tasks may not patch production; failures return to the owning implementation task.

## Execution strategy
### Parallel execution waves
> Target 5-8 tasks per wave. <3 per wave (except final) = under-splitting.
> Extract shared dependencies as Wave-1 tasks to maximize parallelism.

Wave 1 (mandatory no-code gate; intentional single-task exception to the target):
- Task 1: generate the imagegen concept, freeze the visual/interaction contract, and capture the dirty-worktree baseline. It blocks every code task because the caller explicitly requires image generation first.

Wave 2 (after Wave 1; four non-overlapping owners):
- Task 2: UMD normalization/filter/sort model and its tests; depends [1]
- Task 3: read-only host API and VM contract tests; depends [1]
- Task 4: explorer-only token/responsive CSS and static CSS tests; depends [1]
- Task 5: script/nav/detail markup and surgical panel regression updates; depends [1]

Wave 3 (after Wave 2; intentional serialization around one dirty monolith):
- Task 6: controller state, host call, rendering, filters, reset/refresh, and activation wiring; depends [2, 3, 4, 5]

Wave 4 (after Wave 3; runs in parallel):
- Task 7: real-Chrome CEP-boundary browser QA for C001/C002/C003; depends [6]
- Task 8: syntax, focused, panel, and full top-level Node regression evidence; depends [6]
- Task 9: dirty-file preservation, scope, secret, no-commit, and process-cleanup audit; depends [6]

Final verification wave (after Wave 4): F1-F4 run in parallel and must all approve.

Critical path: Task 1 -> Tasks 2/3/4/5 -> Task 6 -> Tasks 7/8/9 -> F1-F4

### Dependency matrix
| Task | Depends on | Blocks | Can parallelize with |
|------|------------|--------|----------------------|
| 1    | none       | 2, 3, 4, 5 | none; hard imagegen gate |
| 2    | 1          | 6      | 3, 4, 5 |
| 3    | 1          | 6      | 2, 4, 5 |
| 4    | 1          | 6      | 2, 3, 5 |
| 5    | 1          | 6      | 2, 3, 4 |
| 6    | 2, 3, 4, 5 | 7, 8, 9 | none; exclusive owner of dirty `client/index.js` |
| 7    | 6          | F1, F3, F4 | 8, 9 |
| 8    | 6          | F1, F2 | 7, 9 |
| 9    | 6          | F1, F2, F4 | 7, 8 |

Overlap rule: Tasks 2-5 are safe to parallelize because their product/test files are disjoint. Task 6 cannot be split across workers: its state, cache, event, workflow, render, and `setToolDetail()` edits all land in the already-dirty `client/index.js`. `tests/panel-regressions.test.js` is exclusively owned by Task 5, `host/index.jsx` by Task 3, `client/styles.css` by Task 4, and `DESIGN.md` by Task 1; no later worker may touch those files without stopping and reassigning ownership.

## Todos
> Implementation + Test = ONE task. Never separate.
> Every task MUST have: References + Acceptance Criteria + QA Scenarios + Commit.

- [ ] 1. Generate and lock the Project Media Explorer design contract

  Owner: Design worker | Exclusive product files: `design/project-media-explorer-concepts/concept-a-filterable-inventory.png`, `DESIGN.md` | Evidence-only files: `<attemptDir>/task-1-*`

  What to do: Before any worker adds a test or edits production, resolve `<attemptDir>`, capture `git rev-parse HEAD`, `git status --porcelain=v1`, SHA-256 hashes for all existing dirty non-`.omo` files, and focused pre-existing diffs for `DESIGN.md`, `client/index.html`, `client/index.js`, `client/styles.css`, `host/index.jsx`, and `tests/panel-regressions.test.js`. Read and use the built-in `imagegen` skill to generate a single design board showing the populated desktop explorer plus a 375px inset and the required state/filter vocabulary. Inspect it with `view_image`; if any required control/state is absent, regenerate before proceeding. Then make one small additive `DESIGN.md` section that freezes the Project Media Explorer class prefix, control semantics, source-range wording, responsive behavior, and read-only boundary using the existing tokens and density rules.

  Must NOT do: Do not touch test/code files, reuse the generated pixels as a production screenshot, replace existing library concepts, alter unrelated dirty `DESIGN.md` lines, generate runtime icons, or begin implementation before the image exists and passes inspection.

  Parallelization: Can parallel: NO | Wave 1 | Blocks: [2, 3, 4, 5] | Blocked by: []

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `DESIGN.md:3-25` - dense product surface, token palette, type, rhythm, and shape rules.
  - Pattern:  `DESIGN.md:27-32` - shared tool-block, navigation tooltip, primary-action, and list conventions.
  - Pattern:  `DESIGN.md:58-75` - busy-state and existing 980/760/620 responsive guardrails.
  - Pattern:  `client/styles.css:1-32` - actual CSS custom properties the concept and doc must use.
  - Pattern:  `design/library-tab-concepts/concept-d-compact-catalog.png` - visual density reference only; Project Media Explorer remains a separate list/inventory surface.
  - External: `C:/Users/PC/.codex/skills/.system/imagegen/SKILL.md` - built-in imagegen workflow; resolve through the active skill catalog rather than hard-coding this path in production or docs.

  Acceptance criteria (agent-executable only):
  - [ ] `Test-Path -LiteralPath 'design/project-media-explorer-concepts/concept-a-filterable-inventory.png'` returns `True`, and image inspection confirms the desktop and 375px inset plus all seven controls/states named in Scope.
  - [ ] `Select-String -LiteralPath DESIGN.md -Pattern 'Project Media Explorer','소스 In/Out 범위','project-media-'` finds the additive design contract.
  - [ ] `<attemptDir>/task-1-working-tree-baseline.json` contains the starting HEAD, dirty-path statuses, and hashes; `<attemptDir>/task-1-preexisting-diffs.patch` contains the six focused diffs.
  - [ ] `git diff --check -- DESIGN.md` exits 0, and `git diff --name-only` shows no new test/code edits attributable to Task 1.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Generated concept contains the executable desktop and narrow contract
    Tool:     imagegen + view_image
    Steps:    Invoke built-in imagegen with a prompt requiring a dense Premiere CEP inventory at 1280x800 plus a 375x812 inset; require search, multi-extension chips, bin/status filters, sort, reset, refresh, online/offline/no-path badges, unknown file, CJK, long filename, and the existing token palette. Save to design/project-media-explorer-concepts/concept-a-filterable-inventory.png, then open that exact path with view_image at original detail.
    Expected: One coherent design board visibly contains every required control/state, uses the dark TF Agent palette, and is a UI concept rather than a pasted production screenshot.
    Evidence: <attemptDir>/task-1-project-media-concept.png

  Scenario: Dirty baseline is preserved before the first implementation edit
    Tool:     bash
    Steps:    In PowerShell, run `git rev-parse HEAD`; `git status --porcelain=v1`; hash each existing dirty non-.omo file with `Get-FileHash -Algorithm SHA256`; and run `git diff -- DESIGN.md client/index.html client/index.js client/styles.css host/index.jsx tests/panel-regressions.test.js`, saving structured output to the two Task-1 evidence files.
    Expected: Baseline records the current modified/deleted/untracked state, including unrelated dirty files, and no source/test hash changes during capture.
    Evidence: <attemptDir>/task-1-working-tree-baseline.json
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`design/project-media-explorer-concepts/concept-a-filterable-inventory.png`, `DESIGN.md`]

- [ ] 2. Build the UMD project-media normalization and query model with tests first

  Owner: Model worker | Exclusive files: `client/project-media-model.js`, `tests/project-media-model.test.js`

  What to do: Create the test file first. Cover the browser-global/CommonJS export, exact host-schema normalization, fallback IDs/bin paths, explicit `other`, nullable source ranges, CJK/long names, option derivation, AND/OR filter semantics, stable sort modes, default/reset filter normalization, stale-option pruning after refresh, and source-range/status/kind labels. Run it RED and save the feature-specific failure. Then implement a dependency-free ES5-compatible UMD module exporting `DEFAULT_FILTERS`, `normalizeProjectMediaResponse`, `deriveExtensionOptions`, `deriveBinOptions`, `normalizeFilters`, `reconcileFilters`, `filterAndSortItems`, `formatSourceRange`, `mediaKindLabel`, and `availabilityLabel`.

  Must NOT do: Do not touch `client/index.js`, mutate input arrays/objects, add DOM/CEP access, persist filters, add third-party libraries, convert `other` to another kind, or return a bare numeric duration label.

  Parallelization: Can parallel: YES | Wave 2 | Blocks: [6] | Blocked by: [1]

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `client/media-search-model.js:1-11` - UMD export that publishes both a browser global and CommonJS module.
  - Test:     `tests/media-search-model.test.js:1-23` - Node test imports plus VM verification of both UMD environments.
  - Test:     `tests/media-search-model.test.js:194-220` - project-scoped pure-state test style and table-driven assertions.
  - API/Type: `host/index.jsx:3999-4009` - identity fields reused by the normalized host item.
  - API/Type: `host/index.jsx:4012-4029` - file-state values normalized to `online`, `offline`, or `noPath`.
  - Pattern:  `DESIGN.md:14-18` - compact labels and CJK-friendly scan density.

  Acceptance criteria (agent-executable only):
  - [ ] Before production creation, `node --test tests/project-media-model.test.js 2>&1 | Tee-Object <attemptDir>/task-2-project-media-model-red.log` exits non-zero for a missing module/function/behavior asserted by the new tests, not for a missing Node runtime.
  - [ ] After implementation, `node --check client/project-media-model.js` and `node --test tests/project-media-model.test.js` both exit 0; save combined output to `<attemptDir>/task-2-project-media-model-green.log`.
  - [ ] Tests prove query+extensions+bin+availability combine by AND while multiple selected extensions combine by OR, and all five sort modes use `index` as a deterministic final tie-breaker.
  - [ ] Tests prove `sourceRange: null` formats as `—`, a valid range formats as a source range, and normalized items contain no invented `duration` or `hasVideo` field.
  - [ ] Tests prove `mediaKind: "other"`, a CJK name, and a 200+ character filename survive normalization unchanged.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Combined filters and stable sort select exactly the intended media
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="combined project media filters|project media sorts are stable" tests/project-media-model.test.js` against a fixture containing MP4, MOV, WAV, sequence, offline, no-path, other, CJK, and duplicate sort keys.
    Expected: Only items satisfying every active filter remain; MP4+MOV behaves as OR; equal keys retain depth-first index order; exit code is 0.
    Evidence: <attemptDir>/task-2-project-media-filter-sort.txt

  Scenario: Unknown and unavailable metadata remain honest
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="unknown project media|source range" tests/project-media-model.test.js`.
    Expected: `other` remains `other`, no-path is distinct from offline, null range renders `—`, and no intrinsic duration/video-presence claim appears.
    Evidence: <attemptDir>/task-2-project-media-unknown.txt
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`client/project-media-model.js`, `tests/project-media-model.test.js`]

- [ ] 3. Add the read-only `PremiereAgent.listProjectMedia` host contract with VM tests first

  Owner: Host worker | Exclusive files: `host/index.jsx`, `tests/project-media-host.test.js`

  What to do: Build VM-backed tests first with mocked `app.project`, ProjectItem children, `File`, `Time`, `getMediaPath`, `isSequence`, `getInPoint`, and `getOutPoint`. Prove the exact schema, bin exclusion, sequence retention, extension/kind mapping, fallback media path, online/offline/noPath mapping, explicit `other`, nullable valid source range, limit/truncation, missing-project wrapper error, and absence of mutating calls. Run RED. Then add the smallest safe helpers and public export using existing safe accessors and `ok`/`fail`. Scan at most `limit + 1` flat nodes to determine truncation, return at most `limit` scanned nodes after bin exclusion, and do not alter the existing collectors or utility scanner.

  Must NOT do: Do not call `moveBin`, `createBin`, `importFiles`, `insertClip`, `overwriteClip`, `deleteBin`, `setInPoint`, `setOutPoint`, or any QE mutator. Do not access `item.duration`/`item.hasVideo`, parse unstable project-column metadata, change existing `projectItemMediaKind`, or rewrite the utility organization code.

  Parallelization: Can parallel: YES | Wave 2 | Blocks: [6] | Blocked by: [1]

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `host/index.jsx:21-60` - ES3-safe stringify, parse, `{ok,data}`, and `{ok:false,error}` wrappers.
  - Pattern:  `host/index.jsx:106-118` - safe conversion of Premiere Time-like values.
  - Pattern:  `host/index.jsx:1013-1041` - clamped read-only list API, count, and truncation response.
  - Pattern:  `host/index.jsx:3533-3555` - depth-first ProjectItem traversal and root lookup.
  - API/Type: `host/index.jsx:3622-3632` - `getMediaPath()` then `getMediaPath(0)` fallback.
  - API/Type: `host/index.jsx:3651-3723` - bin/sequence/extension/media-kind detection; unknown currently returns `other`.
  - API/Type: `host/index.jsx:3999-4029` - stable identity and file-state fields.
  - Pattern:  `host/index.jsx:4383-4425` - existing read-only project library scan response.
  - Pattern:  `host/index.jsx:10390-10396` - public JSON parse/try/ok/fail registration.
  - Test:     `tests/panel-regressions.test.js:10-23` - BOM and syntax verification precedent.
  - External: `https://ppro-scripting.docsforadobe.dev/item/projectitem/` - official ProjectItem reference for `type`, `nodeId`, `treePath`, `getMediaPath`, `isOffline`, `isSequence`, `getInPoint`, and `getOutPoint`; it does not document direct `duration` or `hasVideo`.

  Acceptance criteria (agent-executable only):
  - [ ] Before host editing, `node --test tests/project-media-host.test.js 2>&1 | Tee-Object <attemptDir>/task-3-project-media-host-red.log` exits non-zero because `listProjectMedia`/its contract is absent.
  - [ ] After implementation, `node --test tests/project-media-host.test.js` exits 0 and proves the exact schema version/vocabulary, wrapper error, bin exclusion, status distinctions, unknown kind, and source-range rules.
  - [ ] `node -e "const fs=require('fs'); new Function(fs.readFileSync('host/index.jsx','utf8'));"` exits 0.
  - [ ] `Select-String -LiteralPath host/index.jsx -Pattern 'listProjectMedia'` finds both implementation and public registration, while the focused test proves the implementation body contains none of the forbidden mutators or undocumented property reads.
  - [ ] A fixture whose no-arg `getMediaPath()` returns empty and indexed call returns a path produces the indexed path; a missing file is `offline`; a pathless sequence is `noPath`, not silently online.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Mixed project tree returns the normalized read-only inventory
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="listProjectMedia returns normalized" tests/project-media-host.test.js` using the VM fixture with nested bins, MP4/MOV/WAV/PSD/sequence/XYZ items, missing media, and valid/invalid source ranges.
    Expected: Bins are absent; known kinds and `other` are preserved; availability and sourceRange match the locked schema; item order remains depth-first; exit code is 0.
    Evidence: <attemptDir>/task-3-project-media-host-happy.txt

  Scenario: Missing project and unsafe metadata fail conservatively
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="listProjectMedia missing project|listProjectMedia never reads undocumented" tests/project-media-host.test.js`.
    Expected: The public JSON result is `{ok:false}` with `Premiere Pro project is not open.`; throwing/missing In/Out values yield `sourceRange:null`; no mutation, `.duration`, or `.hasVideo` access occurs.
    Evidence: <attemptDir>/task-3-project-media-host-error.txt
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`host/index.jsx`, `tests/project-media-host.test.js`]

- [ ] 4. Add token-driven explorer CSS and responsive tests first

  Owner: Style worker | Exclusive files: `client/styles.css`, `tests/project-media-styles.test.js`

  What to do: From the approved concept and frozen class contract, add static CSS tests first and run RED. Then append one localized `.project-media-*` block using the existing tokens, 4px rhythm, compact typography, bordered surfaces, status colors, busy/empty/error shells, multi-select pressed states, and responsive list-row stacking. Use the existing 980/760/620 breakpoints; ensure a 375px viewport cannot force document overflow and long CJK/path content can shrink/wrap/truncate with a full `title` supplied by markup/controller.

  Must NOT do: Do not rename/reorder existing CSS, style generic `button`/`input`/`.tool-detail` globally, add unscoped hex colors, use viewport-scaled type, introduce animation, edit library/media styles, or touch markup/controller files.

  Parallelization: Can parallel: YES | Wave 2 | Blocks: [6] | Blocked by: [1]

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `client/styles.css:1-32` - canonical tokens and typography.
  - Pattern:  `client/styles.css:364-372` - shell grid with `minmax(0, 1fr)`.
  - Pattern:  `client/styles.css:423-546` - tool button, active state, and ellipsis conventions.
  - Pattern:  `client/styles.css:548-565` - detail panel and active-detail behavior.
  - Pattern:  `client/styles.css:11885-11914` - 980px stacking convention.
  - Pattern:  `client/styles.css:11916-11982` - 620px compaction and `minmax(0, 1fr)` patterns.
  - Pattern:  `DESIGN.md:58-75` - interaction, overflow, and breakpoint rules.

  Acceptance criteria (agent-executable only):
  - [ ] Before CSS editing, `node --test tests/project-media-styles.test.js 2>&1 | Tee-Object <attemptDir>/task-4-project-media-styles-red.log` exits non-zero for missing `.project-media-*` selectors/rules.
  - [ ] After CSS editing, `node --test tests/project-media-styles.test.js` exits 0 and `git diff --check -- client/styles.css tests/project-media-styles.test.js` exits 0.
  - [ ] Tests locate scoped loading/empty/error/offline/noPath/unknown selectors, pressed extension controls, responsive row rules, `min-width: 0`, `minmax(0, 1fr)`, and long-content overflow handling.
  - [ ] The Task-4 diff contains only additive/targeted `.project-media-*` hunks and does not alter existing `.multicam-*`, `.tts-*`, `.library-*`, or `.media-*` rule bodies.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Explorer styles use the existing token system and required states
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="project media styles use tokens|project media states" tests/project-media-styles.test.js`.
    Expected: Token-backed surface/text/line/accent/green/danger rules and loading/empty/error/offline/noPath/other states are all present; no unscoped feature rule is accepted.
    Evidence: <attemptDir>/task-4-project-media-states.txt

  Scenario: Narrow and long-content rules prevent page overflow
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="project media narrow layout" tests/project-media-styles.test.js`.
    Expected: Tests find the <=620px stack, shrinkable grid tracks, `min-width:0`, and overflow-wrap/text-overflow rules needed for 375px and 200+ character names.
    Evidence: <attemptDir>/task-4-project-media-narrow.txt
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`client/styles.css`, `tests/project-media-styles.test.js`]

- [ ] 5. Add the model script, ordered tab, and accessible detail markup with panel tests first

  Owner: Markup worker | Exclusive files: `client/index.html`, `tests/panel-regressions.test.js`

  What to do: In the already-dirty panel regression file, first change the expected tool count from 10 to 11 and add one focused `Project Media Explorer markup is ordered and accessible` test. It must assert model-before-controller script order, nav and detail placement, exact stable IDs, label/control associations, `aria-live`, multi-extension group semantics, and absence of inline fixture rows. Run only the new/affected tests RED. Then make context-anchored HTML insertions: load `project-media-model.js` before `index.js`; insert the nav button between Multicam/TTS; insert a compact explorer detail between their detail panels with `projectMediaSearchInput`, `projectMediaExtensionFilters`, `projectMediaBinFilter`, `projectMediaStatusFilter`, `projectMediaSortInput`, `projectMediaResetButton`, `projectMediaRefreshButton`, `projectMediaSummary`, `projectMediaStatus`, and `projectMediaList`.

  Must NOT do: Do not edit JS/CSS/host files, paste a generated image into the panel, add static demo items, change any existing Multicam/TTS IDs/copy/order, or reformat unrelated HTML/tests. Preserve all pre-existing dirty hunks.

  Parallelization: Can parallel: YES | Wave 2 | Blocks: [6] | Blocked by: [1]

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `client/index.html:8-23` - deferred model scripts before the controller.
  - Pattern:  `client/index.html:75-82` - exact Multicam/TTS nav insertion seam.
  - Pattern:  `client/index.html:1228-1313` - Multicam detail and exact detail insertion seam.
  - Pattern:  `client/index.html:1313-1342` - TTS detail that must remain immediately after the new detail.
  - Pattern:  `client/index.html:1489-1525` - existing search toolbar, filter, status, and empty-list markup conventions.
  - Test:     `tests/panel-regressions.test.js:25-80` - static HTML/CSS/JS regression assertion style and existing tool-count assertion.
  - Pattern:  `DESIGN.md:27-32` - tool button, primary/secondary action, and list conventions.

  Acceptance criteria (agent-executable only):
  - [ ] Before HTML editing, `node --test --test-name-pattern="tool sidebar labels|Project Media Explorer markup" tests/panel-regressions.test.js 2>&1 | Tee-Object <attemptDir>/task-5-project-media-markup-red.log` exits non-zero because the 11th ordered tab/detail/model script is absent.
  - [ ] After HTML editing, the same command exits 0 and saves `<attemptDir>/task-5-project-media-markup-green.log`.
  - [ ] A Node assertion verifies `multicamToolButton < projectMediaToolButton < ttsToolButton` and `multicamDetail < projectMediaDetail < ttsDetail` by string index.
  - [ ] `project-media-model.js` appears exactly once and before `index.js`; every required control ID appears exactly once; the status/list regions have programmatic labels and live/busy semantics.
  - [ ] `git diff --check -- client/index.html tests/panel-regressions.test.js` exits 0, and the diff is limited to the three insertion seams plus focused test hunks/count update.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Tab/detail/script order and required controls are exact
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="Project Media Explorer markup" tests/panel-regressions.test.js`.
    Expected: The test proves script load order, both Multicam < Explorer < TTS orderings, unique IDs, labels, live status, and no fixture rows; exit code is 0.
    Evidence: <attemptDir>/task-5-project-media-markup.txt

  Scenario: Existing navigation count regression is deliberately updated, not bypassed
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="left tool tabs expose" tests/panel-regressions.test.js`.
    Expected: Exactly 11 tool buttons all retain descriptions/tooltips; Multicam and TTS markup is unchanged; exit code is 0.
    Evidence: <attemptDir>/task-5-project-media-nav-count.txt
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`client/index.html`, `tests/panel-regressions.test.js`]

- [ ] 6. Integrate controller state, host refresh, rendering, filters, and tab activation with tests first

  Owner: Controller worker | Exclusive files: `client/index.js`, `tests/project-media-controller.test.js`

  What to do: Create static/VM-friendly controller integration tests first and run RED. Cover model resolution, state shape, all cached IDs, event bindings, `openProjectMediaWorkflow`, the exact `hostJsonCall("listProjectMedia", { limit: 5000 }, ...)`, request/busy/error transitions, DOM-only text rendering, combined filter delegation, multi-extension pressed-state updates, reset without host call, refresh with filter reconciliation, and all three adjacent tool activations. Then make surgical edits to `client/index.js`: resolve `window.TFAgentProjectMediaModel`, add the minimal state/timeout, cache and wire elements, add open/refresh/render/filter/reset handlers, and add projectMedia branches to `setToolDetail`. Use a monotonically increasing refresh token so a stale host response cannot overwrite a later refresh.

  Must NOT do: Do not touch the other Wave-2 files, expose controller internals on `window`, use `innerHTML` for host content, add fixtures, persist filters, call mutation APIs, alter existing Multicam/TTS functions, or refactor unrelated portions of the 28k-line controller.

  Parallelization: Can parallel: NO | Wave 3 | Blocks: [7, 8, 9] | Blocked by: [2, 3, 4, 5]

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `client/index.js:41-60` - browser model resolution at startup.
  - Pattern:  `client/index.js:239-253` - adjacent state-object style for media workflows.
  - Pattern:  `client/index.js:396-449` - DOMContentLoaded cache/wire/render/bootstrap order.
  - Pattern:  `client/index.js:961-1003` - cached nav/detail IDs.
  - Pattern:  `client/index.js:1451-1511` - event binding and adjacent workflow buttons.
  - Pattern:  `client/index.js:5342-5373` - library/media workflow opening and refresh precedent.
  - Pattern:  `client/index.js:7998-8021` - central button/detail activation; preserve all existing branches.
  - API/Type: `client/index.js:8060-8065` - host JSON parse failure behavior.
  - API/Type: `client/index.js:8498-8500` - required `hostJsonCall` seam.
  - API/Type: `client/lib/CSInterface.js:6-13` - real CEP bridge/unavailable fallback.

  Acceptance criteria (agent-executable only):
  - [ ] Before controller editing, `node --test tests/project-media-controller.test.js 2>&1 | Tee-Object <attemptDir>/task-6-project-media-controller-red.log` exits non-zero for absent model/state/cache/wiring/render behaviors.
  - [ ] After controller editing, `node --check client/index.js` and `node --test tests/project-media-controller.test.js` exit 0; save output to `<attemptDir>/task-6-project-media-controller-green.log`.
  - [ ] `node --test --test-name-pattern="Project Media Explorer|left tool tabs expose" tests/panel-regressions.test.js` exits 0.
  - [ ] Tests prove refresh invokes only `listProjectMedia`, stale responses are ignored, reset performs no host call, filter changes perform no host call, and host-derived strings reach the DOM through `textContent`/attributes rather than `innerHTML`.
  - [ ] Tests prove `setToolDetail("projectMedia")`, `setToolDetail("multicam")`, and `setToolDetail("tts")` each keep exactly their corresponding button/detail active and leave the other two inactive.
  - [ ] Error rendering surfaces the host's exact message; loading disables conflicting controls; empty data produces a distinct empty state; successful refresh shows `visible / total` and a truncation notice when applicable.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Opening, filtering, resetting, and refreshing use the normalized boundary
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="project media controller opens|project media controller filters|project media refresh" tests/project-media-controller.test.js`.
    Expected: The exact host call and limit are present; controller delegates all query semantics to the model; reset is local; refresh preserves/reconciles filters; stale request IDs cannot publish.
    Evidence: <attemptDir>/task-6-project-media-controller-happy.txt

  Scenario: Error/unknown states are safe and Multicam/TTS activation remains intact
    Tool:     bash
    Steps:    Run `node --test --test-name-pattern="project media controller renders states|Multicam and TTS remain activatable" tests/project-media-controller.test.js`.
    Expected: Loading/empty/error/offline/noPath/other branches are detectable, host text is not assigned with innerHTML, and all three adjacent tabs have independent activation branches.
    Evidence: <attemptDir>/task-6-project-media-controller-edge.txt
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`client/index.js`, `tests/project-media-controller.test.js`]

- [ ] 7. Execute real-Chrome browser QA with only the CEP boundary mocked

  Owner: Browser QA worker | Exclusive test file: `tests/project_media_explorer_ui_harness.py` | Evidence: `<attemptDir>/task-7-*`

  What to do: Add a focused Python Playwright harness following the repository pattern, but do not route or rewrite `client/index.js` and do not expose controller internals. Before navigation, install only a `window.__adobe_cep__` mock implementing `evalScript`, `getSystemPath`, and `requestOpenExtension`; return fixtures by matching `PremiereAgent.ping()` and `PremiereAgent.listProjectMedia(...)`. Launch installed real Chrome (`channel="chrome"`), serve the repository at `127.0.0.1:5173`, and drive only DOM selectors. Use separate fresh pages/contexts for populated/loading, empty, error, and 375px cases. Produce screenshots plus a JSON result recording host calls, assertions, viewport sizes, and document/detail scroll widths.

  Must NOT do: Do not mock the project-media model/controller/DOM, intercept or replace production JS/CSS/HTML, patch source on failure, use static screenshot comparison as the only assertion, call external networks, or leave the HTTP server/Chrome process running.

  Parallelization: Can parallel: YES | Wave 4 | Blocks: [F1, F3, F4] | Blocked by: [6]

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `tests/sequence_workflow_ui_harness.py:90-125` - CEP boundary fixture structure.
  - Pattern:  `tests/sequence_workflow_ui_harness.py:636-674` - `BASE_URL`, artifact directory, viewport, browser lifecycle, and screenshots.
  - API/Type: `client/lib/CSInterface.js:6-13` - the only permitted host mock boundary.
  - Pattern:  `client/index.html:75-82` - required adjacent nav order.
  - API/Type: `client/index.js:8498-8500` - expected serialized host call form the mock must parse/record.
  - Pattern:  `DESIGN.md:65-75` - responsive and no-overflow expectations.

  Acceptance criteria (agent-executable only):
  - [ ] With a hidden `python -m http.server 5173 --bind 127.0.0.1` process, `BASE_URL=http://127.0.0.1:5173`, `PLAYWRIGHT_HEADLESS=1`, `PLAYWRIGHT_BROWSER_CHANNEL=chrome`, and `HARNESS_ARTIFACT_DIR=<attemptDir>`, `python tests/project_media_explorer_ui_harness.py` exits 0.
  - [ ] C001 passes: the button/detail order is Multicam -> Project Media -> TTS; opening triggers a recorded `listProjectMedia` payload `{limit:5000}`; realistic rows render; query + MP4/MOV multi-select + exact bin + offline + sort combine correctly; reset restores all/default sort without increasing host-call count; refresh increases the call count and renders the changed fixture.
  - [ ] C002 passes: loading is visibly busy, empty and exact host-error states are distinct, offline/noPath/other labels are present, CJK and 200+ character names preserve full `title`, and both `document.documentElement.scrollWidth <= window.innerWidth` and `projectMediaDetail.scrollWidth <= projectMediaDetail.clientWidth` hold at 375x812.
  - [ ] C003 browser portion passes: after Explorer interactions, clicking Multicam activates only `multicamDetail`, and clicking TTS activates only `ttsDetail`.
  - [ ] Screenshots exist at `<attemptDir>/task-7-project-media-populated.png`, `...-combined-filter.png`, `...-empty.png`, `...-error.png`, and `...-375px.png`; `<attemptDir>/task-7-project-media-browser.json` reports every assertion as passed.
  - [ ] The harness always terminates the exact server PID in `finally`; no listener created by the task remains on 5173.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: C001 populated inventory and combined controls
    Tool:     playwright(real Chrome)
    Steps:    Start `python -m http.server 5173 --bind 127.0.0.1`; open `http://127.0.0.1:5173/client/index.html` at 1280x800 with the CEP mock returning MP4/MOV/WAV/PSD/sequence/XYZ items; click #projectMediaToolButton; wait for #projectMediaList populated; enter `여름`, press MP4 and MOV extension buttons, select the Interviews bin, select offline, choose nameDesc, assert one expected MOV row; click reset and assert all rows/default controls/no extra host call; click refresh and assert fixture revision/call count increments.
    Expected: Exact counts, row identity, pressed states, filter AND/OR behavior, sort/reset/refresh semantics, and host call log all pass.
    Evidence: <attemptDir>/task-7-project-media-combined-filter.png

  Scenario: C002 state matrix and 375px overflow guard
    Tool:     playwright(real Chrome)
    Steps:    In fresh contexts, delay the CEP callback to assert loading/disabled controls; return an empty array; return `{ok:false,error:"Premiere Pro project is not open."}`; then open a 375x812 populated fixture containing offline/noPath/other/CJK/long-name rows. Assert exact status text, titles, badges, keyboard focus, document/detail scroll-width inequalities, and capture each state.
    Expected: Loading, empty, error, offline, noPath, unknown, CJK/long-name, and narrow states are visibly distinct and no horizontal overflow occurs.
    Evidence: <attemptDir>/task-7-project-media-375px.png

  Scenario: C003 neighboring tool regression in the real DOM
    Tool:     playwright(real Chrome)
    Steps:    From the populated Explorer page, click #multicamToolButton and assert its button aria-pressed=true and #multicamDetail.active while Explorer/TTS are inactive; then click #ttsToolButton and assert the inverse for TTS.
    Expected: Both legacy tools still activate independently after Explorer use.
    Evidence: <attemptDir>/task-7-project-media-neighbor-tabs.png
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`tests/project_media_explorer_ui_harness.py`, `<attemptDir>/task-7-*`]

- [ ] 8. Run focused and full automated regression verification

  Owner: Regression worker | Exclusive source files: none | Evidence: `<attemptDir>/task-8-project-media-regression.log`

  What to do: From the repository root and without editing files, run syntax checks, every new focused suite, the existing panel suite, then every top-level `tests/*.test.js` file using PowerShell expansion. Record the exact commands, versions, exit codes, elapsed time, and full output. A failure returns to the file owner; this task never fixes or skips it.

  Must NOT do: Do not use package/install/release scripts, update snapshots, edit tests, ignore a failing exit code, run tests from `dist`, or commit.

  Parallelization: Can parallel: YES | Wave 4 | Blocks: [F1, F2] | Blocked by: [6]

  References (executor has NO interview context - be exhaustive):
  - Test:     `tests/panel-regressions.test.js:10-23` - host BOM/syntax baseline.
  - Test:     `tests/media-search-model.test.js:1-23` - built-in Node test runner convention.
  - Pattern:  `client/index.js:1-3` - plain-script syntax target.
  - Pattern:  `host/index.jsx:1-2` - plain ExtendScript/JavaScript syntax target.
  - Pattern:  `AGENTS.md:5-14` - release/package artifacts are outside verification scope.

  Acceptance criteria (agent-executable only):
  - [ ] `node --check client/project-media-model.js` exits 0.
  - [ ] `node --check client/index.js` exits 0.
  - [ ] `node -e "const fs=require('fs'); new Function(fs.readFileSync('host/index.jsx','utf8'));"` exits 0.
  - [ ] `node --test tests/project-media-model.test.js tests/project-media-host.test.js tests/project-media-styles.test.js tests/project-media-controller.test.js` exits 0.
  - [ ] `node --test tests/panel-regressions.test.js` exits 0.
  - [ ] PowerShell `$topLevelTests = @(Get-ChildItem -LiteralPath tests -File -Filter '*.test.js' | ForEach-Object FullName); & node --test @topLevelTests` exits 0 with a non-empty test list.
  - [ ] The evidence log records all commands and zero exit codes; no source hash changes between the start and end of Task 8.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Focused feature and panel suites are green
    Tool:     bash
    Steps:    Run the three syntax commands, the four new Node test files in one `node --test` invocation, then `node --test tests/panel-regressions.test.js`; tee all output and `$LASTEXITCODE` values to the Task-8 log.
    Expected: Every command exits 0; C001-C003 focused assertions and host export/syntax checks are present in the output.
    Evidence: <attemptDir>/task-8-project-media-regression.log

  Scenario: Every top-level JavaScript test remains green
    Tool:     bash
    Steps:    In PowerShell, enumerate only `tests/*.test.js` with `Get-ChildItem -LiteralPath tests -File -Filter '*.test.js'`, assert count > 0, and invoke `& node --test @topLevelTests`.
    Expected: The complete top-level Node suite exits 0 without excluding legacy Multicam, TTS, subtitle, utility, or media tests.
    Evidence: <attemptDir>/task-8-project-media-full-tests.log
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`<attemptDir>/task-8-project-media-regression.log`, `<attemptDir>/task-8-project-media-full-tests.log`]

- [ ] 9. Audit scope, dirty-file preservation, secrets, no-commit state, and cleanup

  Owner: Scope auditor | Exclusive source files: none | Evidence: `<attemptDir>/task-9-project-media-scope.md`

  What to do: Compare the current tree to Task 1's HEAD/status/hash/diff baseline. Confirm every unrelated pre-existing modified/deleted/untracked path is unchanged; manually/agent-review the six overlapping dirty-file diffs to ensure original hunks remain and new hunks are localized. Verify changed feature paths match the plan, release/installer/lockfile areas are untouched, no credentials or machine-specific paths were added, no production mock/fixture exists, no commit occurred, `git diff --check` is clean, and the browser server/Chrome process is gone. Record an explicit PASS/FAIL line for every guardrail.

  Must NOT do: Do not clean, reset, checkout, revert, delete, restore, stash, commit, kill an unidentified process, or modify a file to repair a finding. Report failures to the owning task.

  Parallelization: Can parallel: YES | Wave 4 | Blocks: [F1, F2, F4] | Blocked by: [6]

  References (executor has NO interview context - be exhaustive):
  - Pattern:  `AGENTS.md:7-14` - installer-first release boundary and safe deletion rule.
  - Pattern:  `AGENTS.md:16-37` - optional runtime/secrets boundary.
  - Pattern:  `client/lib/CSInterface.js:6-13` - browser-only mock boundary; no production replacement is permitted.
  - Pattern:  `host/index.jsx:4383-4425` - read-only scan precedent; the new API must remain non-mutating.
  - Pattern:  `<attemptDir>/task-1-working-tree-baseline.json` - exact pre-feature HEAD/status/hash reference.
  - Pattern:  `<attemptDir>/task-1-preexisting-diffs.patch` - pre-feature hunks that must remain intact.

  Acceptance criteria (agent-executable only):
  - [ ] `git rev-parse HEAD` exactly equals Task 1's recorded HEAD.
  - [ ] For every baseline dirty path outside the allowed feature set and `.omo` evidence, current status/existence/hash equals the baseline; no unrelated path was reverted or altered.
  - [ ] Allowed feature product/test paths are only: `DESIGN.md`, `design/project-media-explorer-concepts/concept-a-filterable-inventory.png`, `client/project-media-model.js`, `client/index.html`, `client/index.js`, `client/styles.css`, `host/index.jsx`, `tests/project-media-model.test.js`, `tests/project-media-host.test.js`, `tests/project-media-styles.test.js`, `tests/project-media-controller.test.js`, `tests/project_media_explorer_ui_harness.py`, and the surgical `tests/panel-regressions.test.js` hunks.
  - [ ] `git diff --check` exits 0; `git diff --name-only -- dist installer package-lock.json npm-shrinkwrap.json yarn.lock pnpm-lock.yaml package-premiere-agent.ps1 build-windows-installer.ps1` is empty.
  - [ ] Added feature lines contain no API key/token/private-key pattern or machine-specific user profile; production files contain no `__projectMedia*Mock`, fixture inventory, or external fetch call.
  - [ ] `Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue` shows no listener started by Task 7, and its recorded server PID is no longer running.

  QA scenarios (MANDATORY - task incomplete without these):
  ```
  Scenario: Pre-existing dirty work is preserved and feature scope is exact
    Tool:     bash
    Steps:    Compare current `git status --porcelain=v1`, file hashes, HEAD, and focused diffs to Task-1 baseline; inspect every new hunk in the six dirty files; run `git diff --check` and the release/lockfile path-limited diff command.
    Expected: Original dirty hunks remain, unrelated dirty paths are byte/status identical, only allowlisted feature paths/hunks were added, HEAD is unchanged, and release/installer/lockfile diff is empty.
    Evidence: <attemptDir>/task-9-project-media-scope.md

  Scenario: No secret, production mock, mutation, or leaked QA process remains
    Tool:     bash
    Steps:    Search added feature lines for credential/private-key/profile patterns, `fetch(`, fixture/mock identifiers, and forbidden ProjectItem/timeline mutators; query port 5173 and the recorded server PID.
    Expected: No secret/profile/network/production-mock/mutator finding and no surviving task-owned listener/process; any match is reported as FAIL, not auto-edited.
    Evidence: <attemptDir>/task-9-project-media-safety.md
  ```

  Commit: NO | Message: `N/A - caller did not authorize commits` | Files: [`<attemptDir>/task-9-project-media-scope.md`, `<attemptDir>/task-9-project-media-safety.md`]

## Final verification wave (MANDATORY - after all implementation tasks)
> Runs in PARALLEL. ALL must APPROVE. Surface results to the caller and wait for an explicit "okay" before declaring complete.
- [ ] F1. Plan compliance audit - every task done, every acceptance criterion met
  - Owner: independent `lazycodex-gate-reviewer`; read the plan, Task 1-9 evidence, RED-before-GREEN timestamps, and dependency order. Output `APPROVE` or `REJECT` with exact unmet criterion to `<attemptDir>/final-f1-plan-compliance.md`.
- [ ] F2. Code quality review - diagnostics clean, idioms match, no dead code
  - Owner: independent `lazycodex-code-reviewer`; inspect only the allowlisted feature diff plus full test evidence, verify ES5/ExtendScript compatibility, DOM safety, no mutation/dead code, and preservation of unrelated dirty work. Output to `<attemptDir>/final-f2-code-quality.md`.
- [ ] F3. Real manual QA - every QA scenario executed with evidence captured
  - Owner: independent `lazycodex-qa-executor`; rerun Task 7 against real Chrome and validate all screenshots/JSON/DOM assertions, including 375px overflow and Multicam/TTS activation. Output to `<attemptDir>/final-f3-real-qa.md`.
- [ ] F4. Scope fidelity - nothing extra shipped beyond Must-Have, nothing Must-NOT-Have introduced
  - Owner: independent `lazycodex-gate-reviewer`; compare the approved imagegen concept, `DESIGN.md` contract, host schema, allowlist, and Task 9 audit. Reject any production mock, intrinsic-duration claim, unknown-kind coercion, mutation action, release artifact, or extra feature. Output to `<attemptDir>/final-f4-scope-fidelity.md`.

## Commit strategy
- Current authorization overrides normal workflow: create no commits, tags, branches, or PRs; prove unchanged HEAD in Task 9.
- One logical change per commit. Conventional Commits (`<type>(<scope>): <subject>` body + footer).
- Atomic: every commit builds and passes tests on its own.
- No "WIP" / "fix typo squash later" commits on the final branch - clean up before merge.
- Reference the plan file path in the final commit footer: `Plan: .omo/plans/project-media-explorer.md`.
- The four conventional-commit bullets apply only if the caller later grants explicit commit authorization; until then every task remains `Commit: NO`.

## Success criteria
- C001: real-Chrome evidence proves exact tab/detail order, realistic populated inventory, combined text + multi-extension + bin + availability filtering, all sort choices, local reset, host-backed refresh, and deterministic counts.
- C002: real-Chrome evidence proves loading, empty, exact error, offline, noPath, unknown, CJK, 200+ character filename, keyboard focus, and 375px no-horizontal-overflow states.
- C003: host export/VM contract and both syntax commands pass; real browser proves Multicam and TTS still activate; focused, panel, and every top-level Node test pass.
- The normalized host schema is exactly version 1 above; bins are excluded, sequences retained, unknown is `other`, and only nullable labeled `sourceRange` exists—never an asserted intrinsic duration or undocumented video-presence field.
- All Must-Have shipped; all QA scenarios pass with captured evidence; F1-F4 approved; commit history is unchanged because no commit was authorized.
