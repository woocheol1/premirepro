# Edge keyboard-focus browser receipt

- Frozen CSS hash: `482af440391870c52bd055a57c032892a6278bb4`.
- Harness hash: `63ea7c19021e73264e05f0fef6a72d2f110672ce`.
- Invocation: `BASE_URL=http://127.0.0.1:5191 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario edge`.
- Binary result: exit `0`.
- Temporary server: verified PID `129800`, `python.exe -m http.server 5191 --bind 127.0.0.1`; stopped by exact PID and verified `process_present=False listener_present=False`.
- Focus observable in `edge/overflow.json`: `focused=true`, `focusVisible=true`, `outline=rgb(86, 199, 216) solid 2px`, `border=1px solid rgb(86, 199, 216)`, `background=rgb(43, 48, 49)`, `scrollLeft=458`, `scrollWidth=713`, `clientWidth=255`, chip bounds `141.65625..192.015625` inside scroller `109..366`.
- Fresh screenshot: `edge/extension-chip-focus-375.png` (`257x35`).
- Fresh action record: `edge/actions.json` contains `extension-chip-focus-scroll` with the computed focus style; `edge/page-errors.json` is empty.
