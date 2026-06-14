# Run Notes

Operation: static-contract-review plus regression-test for silence removal timing.

Impacted surfaces:
- `client/index.js`
- `host/index.jsx`
- `tests/panel-regressions.test.js`

Root-cause findings:
- `applySilenceRanges` processed silence ranges front-to-back and subtracted a cumulative `removedOffset`. Long timelines with repeated razor/remove/manual ripple operations can drift when later cut coordinates depend on accumulated earlier edits.
- QE razor fallback `manualTimecode` used `Math.round(fps)`, which drifts on non-integer rates such as 29.97 or 23.976. The drift grows with timeline length, matching the long-video symptom.

Changes:
- Added RED tests for back-to-front silence removal and non-rounded fallback timecode.
- Changed silence apply normalization to process ranges back-to-front.
- Removed `removedOffset` correction from silence apply; each range is cut at original snapped timeline time.
- Kept manual ripple by shifting later items after each back-to-front removal.
- Added `sequenceFrameDurationSeconds()` and changed `manualTimecode()` to derive total frames from exact frame duration.
- Updated client progress text to say removal is done from the back.

Verification:
- `node --check .\client\index.js`: pass
- `node --test .\tests\panel-regressions.test.js`: pass, 89 tests
- `node --test .\tests\*.test.js`: pass, 145 tests
- Direct `node --check .\host\index.jsx`: not supported by Node for `.jsx`; repository host syntax validation passed through `tests/panel-regressions.test.js`.

Manual Premiere verification:
- Not run by design. Harness boundary for this request prohibited live Premiere execution and CEP install writes.

