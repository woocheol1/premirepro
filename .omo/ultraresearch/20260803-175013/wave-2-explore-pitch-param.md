# Wave 2: Pitch Parameter Verification

- `findPitchParameter` selects the first English `Semi-tones`, `Cents`, `Transpose`, or pitch-like property.
- `Transpose Ratio` is incorrectly classified as semitones.
- Proper Korean `반음` / `센트` labels are not recognized by current source text.
- `setPitchComponentValue` writes raw `100/speedPercent` to any selected property with no unit conversion.
- Verdict: Ratio properties receive the intended numeric ratio; semitone/cents properties receive wrong values. Existing tests do not cover this boundary.

## EXPAND

- LEAD: unit-aware conversion and Korean-name fake-component verification — WHY: current code can silently apply the wrong pitch — ANGLE: executable math/property matrix.

