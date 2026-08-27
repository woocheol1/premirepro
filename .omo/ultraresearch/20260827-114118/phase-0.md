# Phase 0: Research decomposition

- Core question: Determine exactly how LucaMotive Mask to Motion works, its full feature and button/state structure, how it uses Premiere Pro 26 mask tracking, and what is technically required to add an equivalent workflow to this repository's plugin.
- Axis 1: Direct video evidence — timestamped transcript plus every extracted frame; reconstruct demonstrated workflow and visible UI.
- Axis 2: LucaMotive product page — claims, requirements, compatibility, pricing/licensing, documentation, screenshots, FAQ.
- Axis 3: Exact panel interaction model — controls, buttons, input/output states, validation, failure/edge states.
- Axis 4: Adobe Premiere Pro 26 mask-tracking feature — official release notes, supported operations, user workflow, limitations.
- Axis 5: Adobe scripting/API surface — whether CEP/ExtendScript or UXP can read/create masks, tracking keyframes, motion/effect keyframes, and sequence state.
- Axis 6: Premiere project-file and interchange formats — possible data paths when direct scripting APIs are insufficient.
- Axis 7: Product behavior chronology — what is new, version dates, dependency on Premiere 26, and conflicting version-number terminology.
- Axis 8: Independent demonstrations/reviews — corroborate real behavior beyond vendor copy.
- Axis 9: Comparable tools and prior art — alternative plugins/workflows that convert tracking or mask data to motion.
- Axis 10: Current repository UI architecture — where an equivalent panel and controls would fit.
- Axis 11: Current repository host bridge — existing CEP/ExtendScript/native/daemon capabilities and constraints.
- Axis 12: Current repository data model and execution pipeline — how commands, effects, keyframes, masks, and progress/errors are represented.
- Axis 13: Integration architecture options — lowest-risk implementation paths, prerequisites, failure modes, testable milestones.
- Axis 14: Legal/redistribution and product-design boundary — replicate behavior without copying protected assets/code; distinguish observable workflow from implementation.
- Codebase relevant: yes
- External research: yes
- Dynamic browsing: yes
- Empirical verification likely: yes
- Requested report: no separate formatted report; cited synthesis and audit journal only

