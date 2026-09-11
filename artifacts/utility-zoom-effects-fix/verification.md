# Utility Zoom component detection fix

The old component whitelist rejected unrecognized intrinsic components and all additional effects. Utility Zoom now searches only exact built-in Transform match IDs, normalizing the AE prefix. Other components are neither inspected nor changed. A strict finder is propagated through Transform creation so third-party display names containing Transform cannot select the wrong component. Legacy Zoom/In keeps its existing default finder.

Regression evidence: red.log records failures before the fix; green.log records 71 passing tests across utility host, geometry model, ES3 lexical compatibility, and legacy Zoom/In. Cases cover intrinsic variants, unreadable unrelated effect properties, and third-party Transform names with and without an existing built-in Transform.

Installed host was backed up to installed-before.jsx and replaced on 2026-09-09. Workspace and installed SHA256 both equal 1d5ad0cbd22ddb6b57b86c3ff0e62f02d7d9f2b8b29489479aaad8349d6b4eb1.

Actual Premiere application/render after this patch has not been observed: no native Premiere control surface is available. Reload the panel to load the patched host. Other effects remain intact; geometry coverage does not measure transparency/cropping introduced by those effects. This is a local repair, not a public installer release verification.
