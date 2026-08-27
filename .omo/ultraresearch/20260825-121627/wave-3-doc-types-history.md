# Wave 3: type/runtime enum resolution

- `@adobe/premierepro` is type-only; its implicit enum ordinals are misleading metadata but are not substituted when code reads the host runtime object.
- Safe JS: `require("premierepro").Constants.InterpolationMode.BEZIER`.
- Safe TS: `import type` plus host `require`; never value-import the type-only package or infer numbers from its enum order.
- Source: https://github.com/adobe/premierepro-types/blob/0ef644c92f422b4f01cddffd9d2be01dba6660a7/README.md#L20-L45
- EXPAND: none.

