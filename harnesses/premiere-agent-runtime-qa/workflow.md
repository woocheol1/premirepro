# Workflow

## Phase 1: Select Operation

Classify the request into one operation:

- `change-intake`
- `regression-test`
- `static-contract-review`
- `bridge-action-review`
- `installer-safety-review`
- `ui-regression-review`
- `release-readiness`
- `qa`

If the request asks whether a change is ready, run `regression-test` before readiness unless the user asks for review-only output.

## Phase 2: Load Canonical Context

Always read:

1. `AGENT.md`
2. `README.md`
3. the target files named by the request
4. relevant tests under `tests/`

When the touched surface is unclear, inspect these entry points:

- `CSXS/manifest.xml`
- `client/index.html`
- `client/index.js`
- `client/styles.css`
- `host/index.jsx`
- `bridge/server.js`
- the bridge action schema JSON file
- install and uninstall scripts

## Phase 3: Map Impacted Surfaces

Classify the change into one or more surfaces:

- CEP manifest and packaging
- client HTML, CSS, or panel behavior
- host ExtendScript bridge
- local bridge server
- action schema and allowlists
- installer, uninstaller, or managed engine setup
- tests and test fixtures
- documentation-only work

Route documentation-only work to the docs harness instead of this runtime harness.

## Phase 4: Execute Operation

### change-intake

1. Identify changed files or requested target surfaces.
2. List required checks and any manual Premiere verification.
3. Record approval gates before any install, uninstall, or cache write.

### regression-test

1. Use the shell-specific test command from `adapters/cli.md`.
2. Record command, exit code, pass/fail count, and notable stderr/stdout.
3. If tests fail, preserve the first failing assertion and classify it with `qa/failure-taxonomy.md`.

### static-contract-review

1. Check that manifest identity, host target, and required files match README and installers.
2. Check that client controls, host functions, bridge routes, and tests describe the same behavior.
3. Check for accidental scope drift into `after-effects-backup/`.

### bridge-action-review

1. Compare bridge supported action types with the JSON schema.
2. Check that host handlers exist for new actions.
3. Check that client payload builders and UI affordances match the schema.
4. Confirm unsupported edit requests still return a plan or safe failure.

### installer-safety-review

1. Review install and uninstall scripts as text by default.
2. Verify removal paths are constrained to expected install roots.
3. Verify engine installers avoid global environment mutation unless explicitly intended.
4. Do not execute scripts without explicit user approval.

### ui-regression-review

1. Run relevant tests.
2. Review HTML/CSS/JS for fixed panel constraints, readable controls, and no layout overlap in known static structures.
3. Mark live CEP visual checks as manual unless a browser-testable local target exists.

### release-readiness

1. Run regression tests.
2. Run targeted static reviews for changed surfaces.
3. List manual Premiere checks that remain.
4. Provide a ready / not-ready conclusion with blocking issues first.

### qa

1. Use `qa/rubric.md` and `qa/failure-taxonomy.md`.
2. Score the artifact.
3. Classify failures as output defect, harness defect, scope defect, test-environment defect, coverage defect, integration defect, safety defect, or encoding defect.
4. Recommend the smallest file to patch.

## Phase 5: Save Run Artifact

For non-trivial runs, save command input, intermediate findings, final output, and QA notes under `runs/<timestamp>/`.

## Phase 6: Improve Harness

If a repeated failure appears, write an improvement proposal under `improvements/` before editing durable harness files.

## Approval Gates

- Ask the user before changing the harness scope.
- Ask the user before deleting durable rules.
- Ask the user before applying high-risk maintenance diet changes.
- Ask before executing install or uninstall scripts.
- Ask before writing to CEP extension install paths or application data.
- Ask before using real provider API keys or credentials.

## Stop Conditions

- Required local test tools are unavailable.
- The request requires live Premiere verification but Premiere access is unavailable and no manual result is provided.
- The user rejects the process hypothesis.
- QA finds a safety issue that cannot be resolved by a local harness change.
