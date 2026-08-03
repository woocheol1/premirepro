# Wave 1: Adobe API

## Findings

- Official ExtendScript documents `Sequence.getSelection`, `TrackItem.isSelected`, component enumeration, `Component.matchName`, and `ComponentParam.setValue`; it does not document arbitrary effect insertion.
- QE insertion is undocumented/unsupported.
- Premiere UXP 25.6+ officially provides `AudioFilterFactory.createComponentByDisplayName` and `AudioComponentChain.createAppendComponentAction` / insert/remove actions.

## Sources

- https://ppro-scripting.docsforadobe.dev/sequence/sequence/
- https://ppro-scripting.docsforadobe.dev/item/trackitem/
- https://ppro-scripting.docsforadobe.dev/sequence/component/
- https://ppro-scripting.docsforadobe.dev/sequence/componentparam/
- https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/audiofilterfactory/
- https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/audiocomponentchain/
- https://github.com/AdobeDocs/uxp-premiere-pro-samples

## EXPAND

- LEAD: inspect UXP TrackItem/audio-chain transaction sequence and pin sample SHA — WHY: confirm the fully supported future path — ANGLE: official API/sample deep-dive.
- DEAD END: no official ExtendScript API for arbitrary effect insertion.

