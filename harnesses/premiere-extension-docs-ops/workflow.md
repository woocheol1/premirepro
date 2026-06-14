# Workflow

## Phase 1: Select Operation

Classify the user request into one operation:

- `docs-update`
- `source-check`
- `structure-review`
- `migration-note`
- `qa`

If the request asks to both verify and write, run `source-check` before `docs-update`.

## Phase 2: Load Canonical Context

Always read:

1. `AGENT.md`
2. `README.md`
3. `docs/premiere-pro-extension-plugin-official-docs/README.md`
4. the target topic file under `docs/premiere-pro-extension-plugin-official-docs/`
5. `08-official-source-catalog.md` when checking source coverage

## Phase 3: Apply Source Rules

- Official Adobe sources are authoritative.
- Community mirrors, Reddit, StackOverflow, personal blogs, and informal forum posts are discovery-only.
- Current Adobe platform facts require fresh verification before being written as fact.
- Long verbatim excerpts from Adobe documentation are not allowed.

## Phase 4: Execute Operation

### docs-update

1. Identify the smallest target document.
2. Verify current claims against official sources when the claim is time-sensitive.
3. Write concise Korean summary text with source links.
4. Preserve the existing split-document structure.
5. Update file maps only when the map changed.

### source-check

1. Extract the claim being checked.
2. Locate official Adobe source coverage.
3. Mark each claim as supported, unsupported, stale-risk, or needs login/SDK access.
4. Separate fact from inference.

### structure-review

1. Check whether the requested topic already has a target document.
2. Detect duplicate topic placement.
3. Check whether the README map points to the relevant document.
4. Recommend update, split, merge, or no change.

### migration-note

1. Identify whether the decision concerns CEP, UXP, UXP Hybrid, or C++ SDK.
2. Check official-source status and date sensitivity.
3. Record decision candidates as implementation guidance, not as final business decisions unless the user accepts them.

### qa

1. Use `qa/rubric.md` and `qa/failure-taxonomy.md`.
2. Score the artifact.
3. Classify failures as output defect, harness defect, scope defect, or source-policy defect.
4. Recommend the smallest file to patch.

## Phase 5: Save Run Artifact

For non-trivial docs updates, source checks, structure reviews, migration notes, and QA, save artifacts under `runs/<timestamp>/`.

## Phase 6: Improve Harness

If a repeated failure appears, write an improvement proposal under `improvements/` before editing durable harness files.

## Approval Gates

- Ask before changing this harness scope.
- Ask before deleting or shrinking durable harness rules.
- Ask before editing runtime extension code from this documentation harness.
- Ask before writing claims that require unavailable official sources.

## Stop Conditions

- The target claim requires current Adobe verification but browsing or official source access is unavailable.
- The user asks for runtime implementation outside documentation scope.
- The target document cannot be selected from the request and project context.
- QA finds a source-policy issue that cannot be resolved locally.
