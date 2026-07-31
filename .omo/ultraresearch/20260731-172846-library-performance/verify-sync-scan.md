# Verification — synchronous scan blocks the event loop

Verdict: **CONFIRMED**

- Artifact: `C:\Users\PC\AppData\Local\Temp\premirepro-sync-scan-verify-20260731\benchmark.js`
- Script SHA-256: `0CADC263BBB901883EB7019D7BE28919482BC1C5019DD8C46286E97E1CBC34A5`
- Environment: Node 24.18.0, Windows 11 10.0.26200, Intel i7-14700KF.
- Five measured runs after warmup per tree.

| Entries | Sync median | Sync timer delay | Async Dirent median | Async timer delay |
|---:|---:|---:|---:|---:|
| 532 | 4.900 ms | 4.977 ms | 2.766 ms | 0.707 ms |
| 4,168 | 32.209 ms | 32.304 ms | 12.553 ms | 0.670 ms |
| 13,980 | 111.299 ms | 111.370 ms | 37.586 ms | 0.311 ms |
| 8,192 flat | 57.725 ms | 57.840 ms | 16.318 ms | 3.368 ms |

- The timer fired during 0/20 synchronous runs and 20/20 async Dirent runs.
- Absolute timings are not CEP-identical. The blocking mechanism and scaling behavior are established.
- Production async scanning must still chunk large flat-directory processing and hydrate size/mtime lazily or with bounded concurrency.
