# Wave 1: Compatibility and Failure Modes

## Findings

- Adobe staff says documented DOM objects and QE DOM objects should be treated as incompatible; selection must be resolved into QE independently.
- `setValue` must respect stream type and time-variance; Premiere 14.0 had a fixed New World scripting regression.
- Effect catalogs changed in 24.6 and 26.0; preflight availability.
- CEP is superseded by UXP beginning in 25.6; UXP parity/version gates remain relevant.
- Readback verification is recommended because current releases still document audio mutation defects.

## Sources

- https://community.adobe.com/questions-729/extendscript-premiere-pro-qe-api-find-the-selected-track-1402517?postid=5430351#post5430351
- https://ppro-scripting.docsforadobe.dev/sequence/componentparam/
- https://community.adobe.com/questions-729/setvalue-fails-in-position-property-1357450?postid=5215555#post5215555
- https://community.adobe.com/announcements-732/now-released-obsolete-effects-transitions-and-presets-removed-313883
- https://github.com/Adobe-CEP/Samples/blob/master/PProPanel/ReadMe.md
- https://developer.adobe.com/premiere-pro/uxp/changelog/
- https://helpx.adobe.com/ca/premiere/desktop/whats-new/release-notes.html

## EXPAND

- LEAD: prove repository QE mapping rejects ambiguity — WHY: wrong-clip mutation is the highest-risk failure — ANGLE: static/test audit.
- LEAD: verify actual readback after Pitch setValue — WHY: current code does not prove applied value — ANGLE: executable sandbox and recommended runtime diagnostics.
