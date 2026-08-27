# Wave 3: design gate review

- Verdict: REVISE, architecture sound after qualification.
- Required corrections: capability/live-behavior gates, synchronous 26.3-safe transaction scope, typed values and match-name/index schema, RGBA overlay terminology, plugin-owned rather than Premiere-equivalent curves, degraded separate CEP adapter.
- New high-value lead: UXP writes can read back yet fail to appear/render for some clip/time cases; save/reopen and UI/render proof are required.
- Local reporting bug: host always returns matched control points even when native mode is smoothstep or linear.
- Sources: https://github.com/AdobeDocs/uxp-premiere-pro-samples/issues/36 ; https://forums.creativeclouddeveloper.com/t/keyframes-and-componentparam-in-uxp-not-working/11697 ; https://forums.creativeclouddeveloper.com/t/creating-action-object-inside-locked-project/11792
- EXPAND: live matrix feasibility; UXP runtime hazards; true Track Matte scope; native limits.

