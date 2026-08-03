# Wave 1: English/Korean Locale

## Findings

- Adobe documents component `displayName` as localized and `matchName` as the unique plug-in identifier.
- Adobe staff confirmed QE name lookup is locale-sensitive and provides no locale-independent alternative.
- Korean third-party material uses both `피치 변환` and `피치 시프터`; official Korean label evidence is inconclusive, so runtime discovery is required.

## Sources

- https://ppro-scripting.docsforadobe.dev/sequence/component/
- https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/component
- https://community.adobe.com/questions-729/getvideoeffectbyname-localization-1389494
- https://community.adobe.com/questions-729/add-audio-effect-using-script-1353677
- https://newcodingman.tistory.com/961
- https://kkumi-is-dream.tistory.com/248

## EXPAND

- LEAD: exact Korean installed-effect label/matchName remains unknown — WHY: hardcoded English QE lookup can fail — ANGLE: dynamic/browser evidence and runtime enumeration design.

