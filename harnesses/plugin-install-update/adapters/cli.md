# Adapter: CLI

## V1 execution

The active agent reads and executes the harness files directly. Suggested
operation names are:

- `classify-release`
- `implement-auto-setup`
- `implement-update-lane`
- `verify-artifacts`
- `run-scenario-matrix`
- `qa`
- `scan`
- `diet`

Use repository-native commands from package/build/test files. Tests that mutate
installation state must override APPDATA, LOCALAPPDATA, CEP destination, and
output roots with resolved temporary directories and verify every cleanup
target before `Remove-Item -LiteralPath`.

Do not make shell command names a requirement of the core harness.
