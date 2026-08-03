# Wave 1: Pitch Shifter Semantics

## Findings

- Current Premiere Pitch Shifter controls are Pitch Transpose (Semi-tones, Cents, Ratio), Precision, and Pitch Settings.
- Adobe documents ratio 0.5-2.0, semitones around octave steps, and cents -100..100.
- Current Premiere documentation does not list a Formant control; legacy Premiere Elements and Audition's different Stretch and Pitch effect do.
- No official scripting contract defines the parameter index or encoded value.

## Sources

- https://helpx.adobe.com/ca/premiere/desktop/add-audio-effects/apply-audio-effects/audio-effects-library.html
- https://helpx.adobe.com/audition/desktop/effects-reference/time-pitch-manipulation-effects.html
- https://helpx.adobe.com/archive/en/premiere-elements/14/premiere-elements_reference.pdf
- https://community.adobe.com/questions-729/changing-from-one-pitch-to-another-pitch-in-premiere-pro-1346568

## EXPAND

- LEAD: modern vs legacy effect identity and Formant discrepancy — WHY: wrong control model would set the wrong property — ANGLE: runtime/version matrix.
- LEAD: ratio math is not an Adobe scripting contract — WHY: current host writes the ratio to whichever pitch-like property is found — ANGLE: empirical property inspection/readback.

