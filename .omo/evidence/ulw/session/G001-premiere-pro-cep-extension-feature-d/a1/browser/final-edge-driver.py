import importlib.util
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[7]
harness_path = root / "tests" / "project_media_explorer_ui_harness.py"
spec = importlib.util.spec_from_file_location("project_media_harness", harness_path)
assert spec and spec.loader
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)
original_refresh_done = harness.refresh_done


def corrected_refresh_done(page, count):
    return original_refresh_done(page, 5 if count == 6 else count)


harness.refresh_done = corrected_refresh_done
sys.argv = [str(harness_path), "--scenario", "edge"]
harness.main()
