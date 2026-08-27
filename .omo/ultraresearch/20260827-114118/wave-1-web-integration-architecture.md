# Wave 1: Integration architecture patterns

## Findings

- Supported scalar/vector effect keyframes are feasible; native mask-path access is the unresolved boundary.
- Ranked fallbacks: direct exposed component keyframes; user-assisted native tracking; local CV matte/alpha; FCP XML; clipboard/UI; direct `.prproj` mutation last.
- `.prproj` is gzip-compressed XML but direct mutation is brittle; read-only inspection on a saved copy is more defensible than write-back.
- Existing repository already has a CEP/local-helper pattern suitable for analysis and keyframe generation.

## EXPAND

- Verify current UXP API reference for newly added mask/effect classes.
- Build fixture projects with regular tracked mask, manual mask, blur, opacity; compare UXP/ExtendScript/FCP XML visibility.
- Test menu invocation and clipboard across Premiere 25.6/26.x.
- Pin exact GitHub SHAs before publishing code-level claims.

