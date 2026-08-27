# Wave 4: live matrix feasibility

- Installed/running Premiere is 26.3.2.2; the only UXP session fixture is stale and pinned to 25.6.3.
- Prior UXP service logs contain repeated connect/disconnect and no successful probe JSON.
- Rebinding a running user session without a disposable project is not safe, so live mutation remains blocked.
- Evidence: `.omo/evidence/keyframe-native-curve-20260825/`, `tests/fixtures/premiere-uxp-speed-probe/.uxprc`, `tmp/uxp-cli-probe/service.err.log`.
- EXPAND closed: requires explicit disposable Premiere session and manual capture.

