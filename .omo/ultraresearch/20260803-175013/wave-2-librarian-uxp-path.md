# Wave 2: Official UXP Path

- Adobe sample SHA `4c0defe3c81a750895a200dd643a671d169c2082` demonstrates audio clip selection/component chain, filter creation/insertion in a transaction, and parameter action/readback.
- `AudioFilterFactory` creates by display name only; unlike video filters, no matchName creator is documented.
- Thus UXP 25.6+ removes QE dependence but does not by itself solve English/Korean effect-name or parameter-index discovery.

## Sources

- https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/4c0defe3c81a750895a200dd643a671d169c2082/sample-panels/premiere-api/src/effects.ts#L57-L91
- https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/4c0defe3c81a750895a200dd643a671d169c2082/sample-panels/premiere-api/src/effects.ts#L171-L198
- https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/4c0defe3c81a750895a200dd643a671d169c2082/sample-panels/premiere-api/src/keyframe.ts#L93-L139

## EXPAND

- LEAD: repository runtime effect enumeration can compensate for display-name-only creation — WHY: bilingual compatibility remains open — ANGLE: inspect existing `listPremiereEffects` host refs and apply resolution.

