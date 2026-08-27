# Cutout precision manual QA

Date: 2026-08-24 (Asia/Seoul)

Scope: Cutout UI and worker. Existing evidence was preserved; new harness evidence was written under this attempt directory.

## Verdict

PASS for the requested acceptance scenarios. Precision is the browser default, Fast is selectable, automatic mode runs with brush selection disabled, brush painting is preserved, progress is monotonic through cancellation, and two separately brushed people are retained in both quality modes.

The earlier Fast-toggle failure artifact is superseded: that focused repro routed the controller to `{}` and clicked before initializing a controller. The revised harness initializes the fixture controller before asserting Fast -> Precision toggles.

## surfaceEvidence

| Scenario | Criterion reference | Surface | Exact invocation | Verdict | Artifact refs |
|---|---|---|---|---|---|
| C01 precision default and brush default | precision default; brush checkbox preserves painting | Browser UI, local static panel | `uv run --with playwright python -c "from pathlib import Path; import importlib.util; p=Path('tests/cutout_ui_harness.py').resolve(); s=importlib.util.spec_from_file_location('cutout_ui_harness',p); h=importlib.util.module_from_spec(s); s.loader.exec_module(h); h.EVIDENCE=Path(r'F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-20260824'); h.main()"` | PASS | A01, A02 |
| C02 optional fast | optional fast must be selectable | Browser UI + worker output reports | Initialized browser harness invocation in A15; PowerShell terminal validation of `fast-automatic.png.json` and `fast-brush.png.json` plus their progress sidecars | PASS | A03, A04, A15 |
| C03 visible monotonic progress and cancel | progress must not regress; cancel must stop/reset the run | Browser UI with held fake worker run | Browser invocation above; harness drives 40% object segmentation, then 20% edge refinement and asserts displayed value remains 40 before clicking Cancel | PASS | A01, A05 |
| C04 two separately brushed people retained | disjoint brush regions are retained | Real worker output PNGs and sidecars | Existing real outputs inspected directly; PowerShell validation reads `two-person-regions.json`, `precision-brush-final.png.json`, and `fast-brush.png.json` | PASS | A03, A06, A07 |
| C05 responsive cutout surface | no horizontal overflow and reachable actions at 1280/876/768/375 | Browser UI | `uv run --with playwright python -c "from pathlib import Path; import importlib.util,sys; sys.path.insert(0,str(Path('tests').resolve())); p=Path('tests/cutout_responsive_ui_harness.py').resolve(); s=importlib.util.spec_from_file_location('cutout_responsive_ui_harness',p); h=importlib.util.module_from_spec(s); s.loader.exec_module(h); h.EVIDENCE=Path(r'F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-responsive-20260824'); h.main()"` | PASS | A08, A09 |
| C06 cutout UI/worker contract regression | controls, explicit four mode mappings, worker paths, RGBA verification | Node test surface | `node --test tests/cutout-model.test.js tests/cutout-worker-contract.test.js` | PASS (16/16) | A10 |
| C07 direct Python pipeline and selection suites | supplementary worker-level test execution | Managed Python CLI | `C:\\Users\\PC\\AppData\\Local\\TFAgent\\runtime\\shared-python\\python.exe -m unittest -v tests/test_cutout_precision_pipeline.py tests/test_cutout_worker_selection.py` | PASS (20/20; 14 + 6) | A17 |
| C08 Fast quality toggle | optional fast must be selectable from the UI | Browser UI with initialized fixture controller | `uv run --with playwright python -c "from pathlib import Path; import importlib.util; p=Path('tests/cutout_ui_harness.py').resolve(); s=importlib.util.spec_from_file_location('cutout_ui_harness',p); h=importlib.util.module_from_spec(s); s.loader.exec_module(h); h.EVIDENCE=Path(r'F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-initialized-20260824'); h.main()"` | PASS — harness asserts Fast=true/Precision=false, then Precision=true/Fast=false after initialized `mount_fixture_controller` | A15, A16 |
| C09 automatic without paint | brush checkbox permits automatic processing without paint | Browser UI with fixture controller | `uv run --with playwright python -c "from pathlib import Path; import importlib.util; p=Path('tests/cutout_ui_harness.py').resolve(); s=importlib.util.spec_from_file_location('cutout_ui_harness',p); h=importlib.util.module_from_spec(s); s.loader.exec_module(h); h.EVIDENCE=Path(r'F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-20260824'); h.main()"` (fixture clears selection, unchecks brush, asserts Run enabled) | PASS | A01, A03 |

## adversarialCases

| Scenario | Criterion reference | Adversarial class | Expected behavior | Verdict | Artifact refs |
|---|---|---|---|---|---|
| ADV01 | automatic permitted without paint | missing brush selection | Uncheck “use brush”; Run becomes enabled and automatic processing completes | PASS | A01, A03 |
| ADV02 | brush painting preserved | paint, erase, then toggle selection mode | Painted alpha exists, erasing reduces it without clearing all paint, and mode toggle does not discard the mask | PASS | A01, A02 |
| ADV03 | progress monotonic | out-of-order worker progress (40 then 20) | Display remains at 40; it must not regress | PASS | A01, A05 |
| ADV04 | cancellation | worker held in-flight | Cancel is available, status reports cancellation, and the run control returns to the ready label | PASS | A01, A05 |
| ADV05 | two-person retention | two disjoint brush regions | Both regions remain in final output; sidecars report `selectionMode=brush`, `regionSource=metadata`, and `selectedRegions=2` | PASS | A03, A06, A07 |
| ADV06 | optional fast | Fast control activation | Clicking Fast should make Fast active and Precision inactive | PASS | A15 |
| ADV07 | optional fast | worker/UI parity | Fast worker reports should be reachable through the Fast UI mode | PASS | A03, A04, A15 |
| ADV08 | worker test environment | managed dependencies | Worker-level suites should execute with the managed runtime | PASS (20/20) | A17 |

## artifactRefs

| ID | Kind | Description | Path |
|---|---|---|---|
| A01 | browser action log | UI harness exit-0 receipt for precision default, brush toggle, automatic run, progress regression, cancel, and capture flow | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-harness.log` |
| A02 | browser screenshot | Empty cutout panel showing precision selected and brush checkbox checked | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-20260824\\cutout-empty-1280.png` |
| A03 | worker report | Precision automatic verified RGBA output and complete progress | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\precision-automatic.png.json` |
| A04 | worker report | Fast automatic verified RGBA output and complete progress | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\fast-automatic.png.json` |
| A05 | browser screenshot | Completed narrow UI with visible 100% progress and action controls | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-20260824\\cutout-complete-375-actions.png` |
| A06 | worker report | Precision brush output: two metadata regions retained, verified RGBA | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\precision-brush-final.png.json` |
| A07 | worker report + source fixture | Fast brush output and the two disjoint brush region definitions | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\fast-brush.png.json`; `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\two-person-regions.json` |
| A08 | browser action log | Responsive harness exit-0 receipt at 1280/876/768/375 | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-responsive-harness.log` |
| A09 | browser screenshots | Narrow layout and expanded editor captures | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-responsive-20260824\\cutout-layout-375.png`; `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-responsive-20260824\\cutout-expanded-1280.png` |
| A10 | test transcript | Node cutout model/worker contract tests, 16 pass, 0 fail, 0 skip | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-node-cutout-tests.log` |
| A11 | test transcript | Direct Python suite attempted and blocked at import by missing `typer` | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-python-test-blocker.log` |
| A12 | worker validation log | Four real output reports/progress sidecars validated for mode, selection, RGBA alpha, completion, and two brush regions | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-real-output-validation.log` |
| A13 | browser action log | Focused Fast toggle repro: before/after attributes remain Precision=true, Fast=false | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-fast-toggle-repro.log` |
| A14 | browser screenshots | Same UI surface immediately before and after clicking Fast; selected control does not change | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-fast-20260824\\fast-toggle-before.png`; `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-fast-20260824\\fast-toggle-after.png` |
| A15 | browser action log | Fresh initialized UI harness exit-0 receipt; includes Fast -> Precision toggle assertions and automatic-without-paint flow | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-initialized-harness.log` |
| A16 | browser screenshot | Fresh initialized UI harness screenshot from the same run | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-ui-initialized-20260824\\cutout-empty-1280.png` |
| A17 | test transcript | Managed shared Python runtime: precision pipeline 14/14 and worker selection 6/6, 20/20 total | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\cutout-precision-20260824\\manual-qa-managed-python-suites.log` |

## Blocking findings

No blocking product finding remains after rerunning with the initialized controller. Retained historical artifacts A13/A14 document the invalid pre-initialization repro and are not used for the revised verdict.
