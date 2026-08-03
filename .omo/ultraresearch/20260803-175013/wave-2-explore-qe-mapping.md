# Wave 2: QE Mapping Safety

- `qeAudioClipForTarget` probes direct index, then returns the first scan match, then may return the first generic clip fallback.
- Matching accepts timing or name and does not count/reject duplicates.
- Verdict: deterministic but not ambiguity-safe; a wrong selected clip can be mutated when QE indexing differs or duplicate name/timing candidates exist.
- No focused mapping tests were found.

## EXPAND

none — first-match/fallback behavior and missing ambiguity rejection are proven from source.

