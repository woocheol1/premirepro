# CLI Adapter

Use when a shell-only run is needed.

## Checks

```powershell
Get-Command python -ErrorAction SilentlyContinue
Get-Command playwright -ErrorAction SilentlyContinue
Get-Command xhs -ErrorAction SilentlyContinue
```

## Rules

- Do not install missing tools without approval.
- If `xhs` is unavailable, use browser-driven capture.
- If PowerShell cannot print Unicode cleanly, set Python stdout to UTF-8 with `sys.stdout.reconfigure(encoding="utf-8", errors="replace")`.

## Expected Artifacts

- Save command summaries and parsed suggestion rows to `runs/<timestamp>/`.
- Do not save auth cookies or QR login responses.
