# Todo 7 final Pass A result

- `AdversarialVerify`: **needs-fix**
- `VISUAL QA PASS A`: **REVISE**
- Full gate report: `.omo/evidence/openmontage-auto-edit-task-7-final-pass-a-gate-review.md`

Blocker: current rendered Korean copy breaks inside eojeols while the harness checks footer lines only. At 360px `시퀀스로` renders as `시퀀스 / 로`; the long textarea also splits `호흡은`, `기존`, and `재배치해`. At 420px it splits `이어지는` and `미디어를`; at 971x1619 it splits `유지하고` as `유지 / 하고`. Evidence: `client/styles.css:7596-7600`, `client/styles.css:7819-7832`, `tests/auto_edit_ui_harness.py:129-139`, `revision/final/layout/layout-preview-minimum-360x520.png`, and `revision/final/layout/layout-long-warning-reference-971x1619.png`.

The prior scroll blocker is independently confirmed fixed: positive ranges at 360x520, 420x760, and 971x620, zero clipping, all required controls/regions reachable, and sticky apply continuously visible. Fresh verifier outputs are in this directory.
