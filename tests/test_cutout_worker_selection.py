from __future__ import annotations

import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path
from typing import final
from unittest.mock import patch

from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parents[1]
WORKER_PATH = REPO_ROOT / "client" / "cutout-worker.py"
sys.path.insert(0, str(REPO_ROOT / "client"))

import cutout_selection as selection

SPEC = importlib.util.spec_from_file_location("cutout_worker", WORKER_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Unable to load cutout worker module.")
WORKER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(WORKER)


class CpuSession:
    def __init__(self) -> None:
        self.inner_session = self

    def get_providers(self) -> list[str]:
        return ["CPUExecutionProvider"]


@final
class CutoutWorkerSelectionTests(unittest.TestCase):
    removed: Image.Image

    def __init__(self, methodName: str = "runTest") -> None:
        super().__init__(methodName)
        self.removed = Image.new("RGBA", (1, 1), (0, 0, 0, 0))

    def setUp(self) -> None:
        self.removed = Image.new("RGBA", (120, 72), (0, 0, 0, 0))
        draw = ImageDraw.Draw(self.removed)
        draw.rectangle((8, 12, 45, 62), fill=(220, 60, 40, 255))
        draw.rectangle((72, 8, 112, 66), fill=(40, 150, 230, 255))

    def test_keeps_only_the_marked_foreground_component(self) -> None:
        keep_mask = Image.new("L", self.removed.size, 0)
        ImageDraw.Draw(keep_mask).ellipse((84, 24, 98, 38), fill=255)

        selected, stats = selection.select_marked_foreground(self.removed, keep_mask)
        alpha = selected.getchannel("A")

        self.assertEqual(alpha.getpixel((24, 30)), 0)
        self.assertEqual(alpha.getpixel((90, 30)), 255)
        self.assertGreater(stats["markedPixels"], 0)
        self.assertGreater(stats["selectedPixels"], 0)
        self.assertEqual(stats["selectedComponents"], 1)

    def test_rejects_an_empty_keep_mask(self) -> None:
        keep_mask = Image.new("L", self.removed.size, 0)

        with self.assertRaisesRegex(RuntimeError, "Keep mask is empty"):
            selection.select_marked_foreground(self.removed, keep_mask)

    def test_rejects_marks_that_do_not_touch_foreground(self) -> None:
        keep_mask = Image.new("L", self.removed.size, 0)
        ImageDraw.Draw(keep_mask).ellipse((55, 28, 64, 37), fill=255)

        with self.assertRaisesRegex(RuntimeError, "did not overlap"):
            selection.select_marked_foreground(self.removed, keep_mask)

    def test_brush_position_defines_a_distinct_model_region(self) -> None:
        def fake_remove(image: Image.Image) -> Image.Image:
            removed = Image.new("RGBA", image.size, (0, 0, 0, 0))
            ImageDraw.Draw(removed).rectangle(
                (1, 1, image.width - 2, image.height - 2),
                fill=(255, 255, 255, 255),
            )
            return removed

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source_path = root / "source.png"
            Image.new("RGBA", (120, 72), (255, 255, 255, 255)).save(source_path)
            alpha_boxes: list[tuple[int, int, int, int] | None] = []

            with (
                patch.object(WORKER, "create_session", return_value=CpuSession()),
                patch.object(
                    WORKER,
                    "remove",
                    side_effect=lambda image, **_: fake_remove(image),
                ),
            ):
                for name, x_position in (("left", 20), ("right", 100)):
                    keep_mask_path = root / f"{name}-mask.png"
                    output_path = root / f"{name}-output.png"
                    keep_mask = Image.new("L", (120, 72), 0)
                    ImageDraw.Draw(keep_mask).ellipse(
                        (x_position - 4, 30, x_position + 4, 38),
                        fill=255,
                    )
                    keep_mask.save(keep_mask_path)
                    WORKER.process_image(
                        source_path,
                        output_path,
                        keep_mask_path,
                        root / "models",
                    )
                    with Image.open(output_path) as output:
                        alpha_boxes.append(output.getchannel("A").getbbox())

        self.assertNotEqual(
            alpha_boxes[0],
            alpha_boxes[1],
            "painting different subjects must change the model region and output alpha",
        )

    def test_keeps_two_separately_marked_subjects_when_joint_inference_drops_one(
        self,
    ) -> None:
        inference_sizes: list[tuple[int, int]] = []

        def fake_remove(image: Image.Image) -> Image.Image:
            inference_sizes.append(image.size)
            removed = Image.new("RGBA", image.size, (0, 0, 0, 0))
            left = image.width // 2 if image.width > 50 else 1
            ImageDraw.Draw(removed).rectangle(
                (left, 1, image.width - 2, image.height - 2),
                fill=(255, 255, 255, 255),
            )
            return removed

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source_path = root / "source.png"
            keep_mask_path = root / "keep-mask.png"
            keep_regions_path = root / "keep-regions.json"
            output_path = root / "output.png"
            Image.new("RGBA", (120, 72), (255, 255, 255, 255)).save(source_path)
            keep_mask = Image.new("L", (120, 72), 0)
            mask_draw = ImageDraw.Draw(keep_mask)
            mask_draw.ellipse((16, 28, 24, 36), fill=255)
            mask_draw.ellipse((96, 28, 104, 36), fill=255)
            mask_draw.line((24, 32, 96, 32), fill=255, width=1)
            keep_mask.save(keep_mask_path)
            keep_regions_path.write_text(
                json.dumps({
                    "version": 1,
                    "width": 120,
                    "height": 72,
                    "regions": [[16, 28, 25, 37], [96, 28, 105, 37]],
                }),
                encoding="utf-8",
            )

            with (
                patch.object(WORKER, "create_session", return_value=CpuSession()),
                patch.object(
                    WORKER,
                    "remove",
                    side_effect=lambda image, **_: fake_remove(image),
                ),
            ):
                report = WORKER.process_image(
                    source_path,
                    output_path,
                    keep_mask_path,
                    root / "models",
                    keep_regions_path,
                )

            with Image.open(output_path) as output:
                alpha = output.getchannel("A")
                self.assertGreater(alpha.getpixel((20, 32)), 0)
                self.assertGreater(alpha.getpixel((100, 32)), 0)

        self.assertEqual(len(inference_sizes), 2)
        self.assertEqual(report["selectedRegions"], 2)
        self.assertEqual(report["regionSource"], "metadata")

    def test_preserves_overlapping_brush_strokes_as_separate_model_regions(self) -> None:
        keep_mask = Image.new("L", (120, 72), 0)
        ImageDraw.Draw(keep_mask).rectangle((16, 12, 108, 64), fill=255)

        with tempfile.TemporaryDirectory() as directory:
            regions_path = Path(directory) / "keep-regions.json"
            regions_path.write_text(
                json.dumps({
                    "version": 1,
                    "width": 120,
                    "height": 72,
                    "regions": [[16, 16, 69, 61], [52, 12, 109, 65]],
                }),
                encoding="utf-8",
            )
            crop_boxes = selection.parse_brush_regions(
                regions_path,
                keep_mask,
                keep_mask.size,
            )

        self.assertEqual(len(crop_boxes), 2)


if __name__ == "__main__":
    unittest.main()
