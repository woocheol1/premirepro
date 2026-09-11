# Adobe EvalScript host-load failure

Observed2026-09-09: user reported generic EvalScript error after resolution fix. CEP12-PPRO.log records full host/index.jsx submissions failing AsyncEvalScriptFileCallback error27/resultnull. Installed/workspace files matched SHA prefix981bd235ab480fed; logged source exactly matched workspace lines. This is a file-load failure, not a caught transform-operation error or stale installation.

Compatibility defect: new pixel-aspect regex literals contained unescaped slashes inside character classes at host/index.jsx8165 and8198. ECMA-262 Edition3 section7.8.5 excludes unescaped slash from RegularExpressionChar (including character classes); current JavaScript parsers accept the newer grammar. Escaped both delimiter characters without changing math or parsing semantics.

Evidence: strict ES3 delimiter regression red0pass/2fail, green combined68pass/0fail. Node and Windows JScript both accepted the old source and therefore were insufficient Adobe compatibility gates; this distinction is retained rather than claimed as live Adobe verification.

Primary grammar reference: https://archives.ecma-international.org/1999/TC39WG/ecma262-3.pdf section7.8.5.

Local repair: installed host/index.jsx backed up to installed-before.jsx, then replaced with the tested workspace file after verifying its original hash. Source and installed hash match. No project, timeline, model/runtime pack, installer or public release artifact was changed. This is an internal local repair, not an installer release pass.

Pending: observe a subsequent Adobe script-load callback and/or user result after retrying sequence use. Existing failed CEP engine may require panel reopen. No live success claimed until observed.

Debug artifacts: legacy-slash.js, legacy-host.js and adobe-loaded.jsx were temporary compatibility/source probes and are removed after recording results; installed-before.jsx is the intentional rollback backup.
