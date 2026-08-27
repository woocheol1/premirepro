# Claim Ledger

| claim | risk | domains | counter-search | primary? | status |
|---|---|---|---|---|---|
| UXP Component/ComponentParam/Keyframe APIs are documented from 25.6 | normal | developer.adobe.com, github.com | searched pre-25.6 docs/sample gates | yes | verified |
| Public Object Mask UXP mutation is unavailable; 26.3 adds presence detection only | high | developer.adobe.com, github.com, community.adobe.com | searched beta types, SDK headers, samples, forums | yes | verified |
| Object Mask/redesigned masks previewed in 25.x beta and shipped in 26.0 | normal | helpx.adobe.com, community.adobe.com | searched stable vs beta chronology | yes | verified |
| 26.2 added Sharp/Smooth and 26.3 added ObjectMaskUtils | normal | helpx.adobe.com, developer.adobe.com | searched release notes and API changelog | yes | verified |
| 26.0 Transform value edits reset custom interpolation; fixed in 26.2 | high | community.adobe.com, helpx.adobe.com | searched later reports and release status | yes (Adobe staff) | verified |
| 26.2.3 new keyframes did not inherit earlier Ease/Bezier; no public fix by 2026-08-25 | high | community.adobe.com, helpx.adobe.com | searched 26.3/26.5 notes and known issues | yes (Adobe staff reproduction) | verified |
| Premiere public scripting/UXP exposes interpolation mode but not velocity/influence/tangents | high | developer.adobe.com, ppro-scripting.docsforadobe.dev, forums.creativeclouddeveloper.com, github.com | searched official APIs, samples, OSS implementations, counterexamples | yes | verified |
| Current repo maps editable keyframe ease and bezier to the same mode 5 | normal | local repository, tests | direct code and executable tests | local primary | verified |
| Current repo has no Premiere-native mask authoring/tracking path | normal | local repository | exhaustive rg/history/call-chain audit | local primary | verified |
| Current cutout output is an RGBA PNG alpha overlay, not Track Matte Key | normal | local repository | controller/host/schema audit | local primary | verified |
| Existing TFZoomEffect provides deterministic plugin-owned fixed curve math | normal | local repository | source/test inspection; JS contract tests | local primary | verified-partial (native C++ executable not run locally) |
| Premiere C++ effect cannot create a host-native mask object | high | developer.adobe.com, community.adobe.com, ae-plugins.docsforadobe.dev | searched Premiere SDK/AEGP distinctions and local headers | primary + staff | verified |
| Clip vs Frame mode can be selected programmatically through a public API | high | developer.adobe.com, helpx.adobe.com, community.adobe.com | searched getters/setters and scripting access | yes | refuted |
| Exact serialized representation of Clip mode and mask curves | high | none | public docs/types/project-format searches | no | unresolved |

