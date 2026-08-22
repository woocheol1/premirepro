from __future__ import annotations

import importlib.util
import unittest
from pathlib import Path

from PIL import Image, ImageDraw


REPO_ROOT = Path(__file__).resolve().parents[1]
WORKER_PATH = REPO_ROOT / "client" / "cutout-worker.py"
SPEC = importlib.util.spec_from_file_location("cutout_worker", WORKER_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Unable to load cutout worker module.")
WORKER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(WORKER)


class CutoutWorkerSelectionTests(unittest.TestCase):
    def setUp(self) -> None:
        self.removed = Image.new("RGBA", (120, 72), (0, 0, 0, 0))
        draw = ImageDraw.Draw(self.removed)
        draw.rectangle((8, 12, 45, 62), fill=(220, 60, 40, 255))
        draw.rectangle((72, 8, 112, 66), fill=(40, 150, 230, 255))

    def test_keeps_only_the_marked_foreground_component(self) -> None:
        keep_mask = Image.new("L", self.removed.size, 0)
        ImageDraw.Draw(keep_mask).ellipse((84, 24, 98, 38), fill=255)

        selected, stats = WORKER.select_marked_foreground(self.removed, keep_mask)
        alpha = selected.getchannel("A")

        self.assertEqual(alpha.getpixel((24, 30)), 0)
        self.assertEqual(alpha.getpixel((90, 30)), 255)
        self.assertGreater(stats["markedPixels"], 0)
        self.assertGreater(stats["selectedPixels"], 0)
        self.assertEqual(stats["selectedComponents"], 1)

    def test_rejects_an_empty_keep_mask(self) -> None:
        keep_mask = Image.new("L", self.removed.size, 0)

        with self.assertRaisesRegex(RuntimeError, "Keep mask is empty"):
            WORKER.select_marked_foreground(self.removed, keep_mask)

    def test_rejects_marks_that_do_not_touch_foreground(self) -> None:
        keep_mask = Image.new("L", self.removed.size, 0)
        ImageDraw.Draw(keep_mask).ellipse((55, 28, 64, 37), fill=255)

        with self.assertRaisesRegex(RuntimeError, "did not overlap"):
            WORKER.select_marked_foreground(self.removed, keep_mask)


if __name__ == "__main__":
    unittest.main()
