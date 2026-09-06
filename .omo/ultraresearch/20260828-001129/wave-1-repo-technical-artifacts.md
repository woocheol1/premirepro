# Wave 1: technical artifacts

## Key findings

- Dagger appears closed-source.
- Open-source analogue FX-Premiere shows effect enumeration and preset parsing are separate mechanisms; preset application reconstructs effects/parameters: https://github.com/DanielGutierrezB/FX-Premiere/tree/aa7736e6a9b77fc51d60cfefa5f2125ed52ac3fb
- Adobe CEP sample copies a `.prfpset` file but exposes no native preset API: https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/index.html#L47-L70

## EXPAND (verbatim)

- LEAD: Search proprietary Dagger binaries/install payloads if the user can provide a lawful public download - WHY: could reveal private preset handling - ANGLE: inspect public installer only.
- LEAD: Test parser compatibility against current Premiere 26.x `.prfpset` files - WHY: analogous approaches may break - ANGLE: empirical fixture testing.
- LEAD: Investigate coordinate/UI automation tools such as Preset Pilot for an independent application path - WHY: alternate solution - ANGLE: compare mechanisms.
