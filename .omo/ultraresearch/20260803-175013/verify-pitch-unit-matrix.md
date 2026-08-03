# Verification: Pitch Unit Matrix

## Environment

- OS: Microsoft Windows NT 10.0.26200.0
- Runtime: Node v24.18.0
- Script: `verify-pitch-unit-matrix.js`
- stderr: empty

## Full output

```json
[
  {"speedPercent":50,"currentRawWrite":2,"ratio":2,"semitones":12,"cents":1200},
  {"speedPercent":80,"currentRawWrite":1.25,"ratio":1.25,"semitones":3.86,"cents":386.3},
  {"speedPercent":90,"currentRawWrite":1.11,"ratio":1.1111,"semitones":1.82,"cents":182.4},
  {"speedPercent":100,"currentRawWrite":1,"ratio":1,"semitones":0,"cents":0},
  {"speedPercent":110,"currentRawWrite":0.91,"ratio":0.9091,"semitones":-1.65,"cents":-165},
  {"speedPercent":120,"currentRawWrite":0.83,"ratio":0.8333,"semitones":-3.16,"cents":-315.6},
  {"speedPercent":150,"currentRawWrite":0.67,"ratio":0.6667,"semitones":-7.02,"cents":-702},
  {"speedPercent":200,"currentRawWrite":0.5,"ratio":0.5,"semitones":-12,"cents":-1200}
]
current-110-semitone-error 2.56
current-110-cent-error 165.9
```

## Verdict

CONFIRMED: the reciprocal ratio is correct, but it cannot be written unchanged to semitone or cents properties. Runtime property-unit classification and readback are required.

