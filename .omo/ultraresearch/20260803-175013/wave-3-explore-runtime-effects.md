# Wave 3: Runtime Effect Enumeration

- The generic effect palette already enumerates QE audio effects and assigns `qe.getAudioEffectList#<index>` hostRefs.
- Generic apply resolves hostRef before name, and a test proves this for a localized video effect.
- The dedicated speed/pitch path bypasses this resolver and hardcodes English `Pitch Shifter` / `PitchShifter` names.
- A bilingual implementation must share the enumerated audio-effect resolver, prefer live matchName when available, and use localized aliases only as bounded fallback.
- A localized audio-list regression test is missing.

## EXPAND

none — the exact bypass and reusable resolver are traced; live Korean runtime capture remains a manual QA gate, not an unchecked research lead.

