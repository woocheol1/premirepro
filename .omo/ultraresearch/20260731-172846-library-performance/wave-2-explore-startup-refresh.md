# Wave 2 — Startup refresh expansion

- Startup loads and renders persisted state but does not scan.
- First Library activation scans once only when active folder exists and the asset array is empty.
- Empty folders are rescanned on every tab reopen because "scan completed empty" is indistinguishable from "not scanned".
- Selecting an already-active source folder unconditionally rescans.
- Busy state prevents overlapping scans; normal chooser/connect/path flows each issue one refresh.

## EXPAND

none — refresh call sites and startup/tool activation were exhausted.
