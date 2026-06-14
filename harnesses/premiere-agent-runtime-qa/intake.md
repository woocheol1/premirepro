# Intake

## Original User Explanation

The user asked to continue harness setup in a Premiere Pro extension workspace after the project-local `harnesses/` root was created.

## Parsed Goal

Create a reusable runtime QA harness for validating extension changes before they are trusted, installed, or released.

## Repeated Output

- regression test report
- static integration review
- installer safety review
- release-readiness checklist
- QA report
- improvement proposal when the harness itself needs a durable change

## Current Process Hypothesis

1. Read the project instructions and root README.
2. Identify whether a change touches client UI, host ExtendScript, bridge server, action schema, installers, managed engines, or tests.
3. Run the Node regression suite.
4. Review integration boundaries that tests may not fully cover.
5. Avoid live installer or Premiere actions unless explicitly requested.
6. Save run artifacts and classify any failures.
7. Patch the smallest durable harness file when a repeated QA failure appears.

## Constraints

- Keep documentation operations separate from the docs harness.
- Do not execute install or uninstall scripts unless the user asks for installation work.
- Do not write to CEP extension install paths or application data during default QA.
- Do not use or store real provider API keys.
- Preserve UTF-8 without BOM where tests require it.
- Keep `after-effects-backup/` out of scope unless explicitly targeted.
- Treat live Premiere Pro verification as optional manual coverage, not a default automated step.

## Examples

- "I changed `client/index.js`; run the runtime QA harness."
- "I added a bridge action; check schema, bridge, host, and client wiring."
- "Review the installer change before I run it."
- "Before installing the panel, tell me what still needs manual Premiere verification."

## Risks

- A test command that works on one shell may fail on Windows if the directory is passed as a test file.
- Static tests can pass while live Premiere CEP behavior still needs manual verification.
- Bridge action changes can drift between server allowlists, JSON schema, host handlers, and client payloads.
- Installer changes can become destructive if run without explicit approval.
- User-facing Korean strings may be encoded incorrectly while tests still pass if expectations match the current bytes.

## Unknowns

No blocking unknowns for report-only runtime QA. Live Premiere verification requires the user to request or perform manual installation/opening.

## First Sample Task

Run the repository regression tests, record the correct Windows-safe test command, and QA the report without modifying runtime extension files.
