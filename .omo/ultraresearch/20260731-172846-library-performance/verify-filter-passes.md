# Verification — filter and extension derivation cost

Verdict: **REFUTED as a primary bottleneck**

- Artifact: `C:\Users\PC\AppData\Local\Temp\premiere-library-derivation-bench.js`
- SHA-256: `5FF356590951943B6DEAC954B354C2309D4B24ACE3707D2614167F0CEB1CB4B9`
- Environment: Node 24.18.0 / V8 13.6, Windows 11, 41 interleaved samples after warmup.

At the real 1,200-asset cap:

- no-query legacy two-pass median: 0.0285 ms;
- Korean query + video/mp4 median: 0.3620 ms;
- indexed reuse: 0.0318 ms, but index construction itself costs 0.3552 ms.

The absolute saving is about 0.33–0.35 ms per queried derivation and does not explain freezes. Filesystem traversal, DOM/card construction, and media work are much higher-priority targets.
