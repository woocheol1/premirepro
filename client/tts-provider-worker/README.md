# TTS provider worker runtime

This directory is shipped inside the CEP `client` payload. The panel starts
`main.py` with the shared TF agent managed Python runtime; it never calls a
provider API from the browser.

Install the production dependencies into that managed virtual environment:

```powershell
.\install-cloud-tts.ps1 -Mode Install
```

On macOS/Linux the managed interpreter is
`$HOME/Library/Application Support/TFAgent/tools/python/.venv/bin/python` or
`$HOME/.local/share/TFAgent/tools/python/.venv/bin/python`. The authoritative,
machine-independent paths are in `runtime-manifest.json`.

Set `TYPECAST_API_KEY` and/or `ELEVENLABS_API_KEY` in the backend process
environment before Premiere starts. Keys must not be placed in panel settings,
browser storage, request JSON, logs, or the package. A missing interpreter is
reported as `RUNTIME_MISSING`, a missing worker as `WORKER_MISSING`, and an
unset provider credential as `API_KEY_MISSING`; these states are not silently
substituted with another provider.

`requirements.txt` contains production imports only. Tests and developer tools
remain outside the distributable client tree.
