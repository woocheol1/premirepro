# QA Report

Conclusion: source/test changes are ready for manual Premiere verification.

Passes:
- The regression suite passed after the change.
- Host/client/test surfaces agree on the new back-to-front processing contract.
- No installer, CEP cache, or live Premiere location was modified.

Remaining manual checks:
- In Premiere, use a 20-minute or longer sequence at 29.97 or 23.976 fps and verify silence removal cuts the listed silent ranges, not nearby spoken sections.
- Verify linked video remains aligned after multiple removed ranges.
- Verify user-changed `minDuration` and `padding` still force rescan before apply.

Failure taxonomy:
- Original defect class: integration defect across host timeline edit ordering and QE timecode fallback.
- Residual risk: live QE `track.razor()` behavior can vary by sequence display format; static tests cannot fully cover Premiere runtime behavior.

