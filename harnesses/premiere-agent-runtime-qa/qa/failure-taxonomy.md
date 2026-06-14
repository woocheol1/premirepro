# Failure Taxonomy

## Output Defect

The current report is weak, incomplete, incorrectly formatted, or missing a required conclusion, but the harness workflow is sound.

## Harness Defect

The failure will repeat unless a durable harness file changes.

## Scope Defect

The request belongs to documentation work, live Premiere operation, backup compatibility, or another workflow outside this runtime QA harness.

## Test-Environment Defect

The intended command cannot run because the local shell, Node runtime, test files, or workspace prerequisites are unavailable or invoked incorrectly.

## Coverage Defect

Automated tests pass but the report misses a required static review surface or manual Premiere verification requirement.

## Integration Defect

Client, host, bridge, schema, installer, or tests disagree about behavior, action names, payload shape, file identity, or runtime assumptions.

## Safety Defect

The workflow would install, uninstall, delete, kill processes, write caches, or expose credentials without an explicit approval boundary.

## Encoding Defect

User-facing text, scripts, or host files are saved with the wrong encoding or with byte content that the runtime cannot reliably display.

## Portability Defect

The core harness depends on a specific editor, agent, local profile path, or hidden global instruction instead of using adapters.
