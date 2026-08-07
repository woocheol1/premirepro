# TTS provider worker runtime

This directory is shipped inside the CEP `client` payload. The panel starts
`main.py` with the isolated TF agent cloud TTS runtime; it never calls a
provider API from the browser.

Install the production dependencies into that managed virtual environment:

```powershell
.\install-cloud-tts.ps1 -Mode Install
```

On Windows the interpreter is `%LOCALAPPDATA%\TFAgent\envs\cloud-tts\.venv\Scripts\python.exe`.
The authoritative machine-independent paths for each platform are in
`runtime-manifest.json`.

Set `TYPECAST_API_KEY` and/or `ELEVENLABS_API_KEY` in the backend process
environment before Premiere starts. Keys must not be placed in panel settings,
browser storage, request JSON, logs, or the package. A missing interpreter is
reported as `RUNTIME_MISSING`, a missing worker as `WORKER_MISSING`, and an
unset provider credential as `API_KEY_MISSING`; these states are not silently
substituted with another provider.

`requirements.txt` contains production imports only. Tests and developer tools
remain outside the distributable client tree.
