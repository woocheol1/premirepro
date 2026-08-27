# Wave 1: Alternatives and prior art

## Findings

- Auto Motion Tracker for Objects and Mask To Transform previously converted regular Premiere Mask Path tracking to Transform position/scale/rotation; compatibility broke in recent Premiere builds.
- Product/source: https://aescripts.com/auto-motion-tracker-for-objects/ · author discussion: https://community.adobe.com/questions-729/new-masking-object-mask-data-in-the-external-file-1419998
- Object Mask's external binary data has no documented public parser. This is separate from the regular tracked masks LucaMotive says it supports.
- After Effects and Mocha have richer mask/path/null/corner-pin interchange, but those APIs/workflows must not be projected onto Premiere.

## EXPAND

- Search Adobe Exchange listing `105713` for archived Mask To Transform metadata, version history, and supported Premiere versions.
- Inspect cached/archived pages for Auto Motion Tracker’s implementation wording (“parser,” “Mask Path,” “Transform effect”) and compare against LucaMotive’s controls.
- Investigate Premiere project files and effect-param serialization to determine whether legacy mask paths remain extractable while Object Mask data is external.
- Compare Mocha’s Premiere mask export payload with Premiere’s native mask-keyframe representation.
- Check Premiere UXP/CEP host APIs for newly added 2026 mask-path accessors.
- Evaluate whether LucaMotive's differentiator is binary extraction, in-Premiere conversion, fidelity, or compatibility.

