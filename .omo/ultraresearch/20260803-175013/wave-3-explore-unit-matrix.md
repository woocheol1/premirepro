# Wave 3: Unit Conversion Matrix

- Executed `verify-pitch-unit-matrix.js` on Node v24.18.0 / Windows NT 10.0.26200.0.
- Verified formulas: `ratio=100/speed`, `semitones=12*log2(ratio)`, `cents=1200*log2(ratio)`.
- At 110% speed the current raw write is `0.91`; correct equivalents are ratio `0.9091`, semitones `-1.65`, or cents `-165.0`.
- No Adobe parameter ID is inferred; the result only proves unit conversion once the runtime property unit is known.

## EXPAND

none — formulas, current behavior, and representative values are executed and captured.

