# Wave 2: compatibility tiers

- CEP/ExtendScript already supports multi-sequence `importSequences`; UXP is not required for the core restore function.
- UXP 25.6 baseline adds async project operations; 26.2 adds `isProject` and converters; 26.3 adds optional capabilities. Feature/version gates are mandatory.
- Sources: https://github.com/Adobe-CEP/Samples/blob/e60d6a22ef44d8eb4cca3904c35a0c050576b697/PProPanel/jsx/PPRO/Premiere.jsx#L2717-L2732 , https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/project , https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/apis/
- Suggested tiers: CEP legacy 14–25.5; UXP baseline 25.6–26.1; enhanced UXP 26.2; latest 26.3+. CEP removal timing is a plan, not a confirmed fact.

## EXPAND

- LEAD: current live host minimum versions and exact import error semantics require empirical matrix testing.

