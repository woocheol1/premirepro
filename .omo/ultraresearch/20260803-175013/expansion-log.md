# Expansion Log

## Phase 0

- Core question: Can the Utility > Audio values drive Adobe Premiere Pro's Pitch Shifter effect on the currently selected clip, with reliable English and Korean application support?
- Axis A: Existing Utility/Audio UI state and event flow in `client/`.
- Axis B: Existing selected-clip and effect/component automation in `host/index.jsx` and tests.
- Axis C: Adobe-supported Premiere scripting APIs for effect insertion and component parameter updates.
- Axis D: Pitch Shifter effect identity, parameters, ranges, units, and UI semantics.
- Axis E: Locale independence and English/Korean display-name behavior.
- Axis F: Real-world/open-source implementations and undocumented QE DOM behavior.
- Axis G: Version compatibility, failure modes, and feasible implementation architecture.
- Codebase relevant: yes
- External research: yes
- Browser research: yes
- Verification likely: yes
- Report requested: no; `SYNTHESIS.md` is the deliverable.

## Wave 1

- Workers: repository audio UI; repository host/effects; Adobe APIs; Pitch Shifter semantics; English/Korean localization; QE implementations; compatibility/failures; dynamic label capture.
- Markers gained: client apply envelope; untested Pitch `setValue`; fragile locale heuristic; QE mapping ambiguity; UXP 25.6 supported path; modern/legacy Formant discrepancy; exact runtime matchName/property names.
- Closed as duplicates: generic `setValue` pattern and locale-safe `matchName` leads were raised by multiple lanes.

## Wave 2

- Opened: exact `applyActions` envelope and result shape.
- Opened: executable Pitch parameter-selection/ratio-write verification.
- Opened: QE audio target mapping and ambiguity audit.
- Opened: official UXP audio-filter transaction and parameter path.
- Opened: modern/legacy Pitch Shifter identity and Formant controls.
- Still running from Wave 1: dynamic English/Korean label capture.
- Closed: generic bridge envelope and nested result shape.
- Closed: QE matching is first-match/fallback and not ambiguity-safe.
- Closed: current vs legacy Formant control discrepancy.
- New leads: unit-aware Pitch value matrix; reuse existing runtime effect enumeration for bilingual lookup.

## Wave 3

- Pending: executable unit/value conversion matrix.
- Pending: repository effect enumeration/hostRef capability for locale-safe application.
- Closed: unit/value conversion matrix executed with no new lead.
- Closed: generic effect-list hostRef resolver can be reused; dedicated pitch action bypass is identified.
- Closed: current official Korean effect/control wording verified; the current application parent-group wording is an explicitly unresolved, nonblocking label detail.

## Convergence

- Expansion waves completed: 2 (Wave 2 and Wave 3).
- Unchecked actionable leads: 0.
- Convergence reason: every implementation-affecting lead was investigated or closed; remaining uncertainty is limited to a nonessential Korean parent-group display string and a live-runtime matchName that the implementation must discover rather than hardcode.
