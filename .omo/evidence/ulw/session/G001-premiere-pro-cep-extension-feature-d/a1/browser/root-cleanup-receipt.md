# Root browser QA cleanup receipt

- Final source-frozen browser scenarios: `happy`, `edge`, and `regression`, each exit `0` against `http://127.0.0.1:5174` on 2026-07-31 23:16 KST.
- Final source hashes: `client/index.js` `863169017c606b9eefd9da1043c6b33eb49f7987`, `client/styles.css` `482af440391870c52bd055a57c032892a6278bb4`, and harness `63ea7c19021e73264e05f0fef6a72d2f110672ce` (Git object SHA-1).
- The Playwright harness closed its Chromium browser in every scenario; all three fresh `page-errors.json` files are empty.
- QA server verified before stop: PID `135064`, `python.exe -m http.server 5174 --bind 127.0.0.1`, listening only on `127.0.0.1:5174`.
- QA server stopped by exact verified PID. `Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 5174 -State Listen` returned no listener afterward (`PORT_5174_CLEAN`).
- A final edge-only keyboard-focus recapture ran on verified PID `134228`, `python.exe -m http.server 5176 --bind 127.0.0.1`. Root stopped that exact PID and confirmed `PORT_5176_CLEAN`.
- The exact final harness blob was rerun edge-only on verified PID `64080`, `python.exe -m http.server 5177 --bind 127.0.0.1`; root stopped it and confirmed `PORT_5177_CLEAN`.
- The implementation worker performed the terminal exact-hash edge proof on verified PID `129800`, port 5191, then confirmed `process_present=False` and `listener_present=False`; see `edge-keyboard-final-receipt.md`.
- No Project Media harness bytecode remains under `tests/__pycache__`; no unrelated cache or listener was removed.
