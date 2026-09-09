from __future__ import annotations

import json
import importlib.util
import hashlib
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageDraw


REPO_ROOT = Path(__file__).resolve().parents[1]
PIPELINE_PATH = REPO_ROOT / "client" / "cutout_pipeline.py"
SELECTION_PATH = REPO_ROOT / "client" / "cutout_selection.py"
sys.path.insert(0, str(REPO_ROOT / "client"))

import cutout_pipeline as pipeline
import cutout_selection as selection

WORKER_SPEC = importlib.util.spec_from_file_location("precision_cutout_worker", REPO_ROOT / "client" / "cutout-worker.py")
if WORKER_SPEC is None or WORKER_SPEC.loader is None:
    raise RuntimeError("Unable to load cutout worker module.")
WORKER = importlib.util.module_from_spec(WORKER_SPEC)
WORKER_SPEC.loader.exec_module(WORKER)


class FakeSession:
    def __init__(self, model_name: str, sam_mask: Image.Image | None = None) -> None:
        self.model_name = model_name
        self.sam_mask = sam_mask
        self.inner_session = self

    def get_providers(self) -> list[str]:
        return ["CPUExecutionProvider"]

    def predict(self, image: Image.Image, **_kwargs: str) -> list[Image.Image]:
        if self.sam_mask is not None:
            return [self.sam_mask.resize(image.size)]
        mask = Image.new("L", image.size, 0)
        ImageDraw.Draw(mask).rectangle((1, 1, image.width - 2, image.height - 2), fill=255)
        return [mask]


class CutoutPrecisionModuleTests(unittest.TestCase):
    def test_precision_policy_modules_exist_when_pipeline_is_enabled(self) -> None:
        self.assertTrue(PIPELINE_PATH.is_file())
        self.assertTrue(SELECTION_PATH.is_file())

    def test_brush_regions_keep_stable_order_and_skip_fully_erased_strokes(self) -> None:
        mask = Image.new("L", (100, 60), 0)
        draw = ImageDraw.Draw(mask)
        draw.rectangle((10, 10, 24, 24), fill=255)
        draw.rectangle((70, 20, 84, 34), fill=255)

        with tempfile.TemporaryDirectory() as directory:
            metadata_path = Path(directory) / "regions.json"
            metadata_path.write_text(json.dumps({
                "version": 2,
                "width": 100,
                "height": 60,
                "regions": [
                    {"bounds": [10, 10, 25, 25], "point": [18, 18], "markedPixels": 225},
                    {"bounds": [40, 10, 55, 25], "point": [48, 18], "markedPixels": 225},
                    {"bounds": [70, 20, 85, 35], "point": [78, 28], "markedPixels": 225}
                ]
            }), encoding="utf-8")

            regions = selection.parse_brush_regions(metadata_path, mask, mask.size)

        self.assertEqual([region.point for region in regions], [(18, 18), (78, 28)])
        self.assertEqual([region.marked_pixels for region in regions], [225, 225])

    def test_sam_prompt_uses_crop_relative_positive_point(self) -> None:
        region = selection.BrushRegion((30, 20, 51, 41), (40, 30), 100)

        prompt = selection.sam_prompt(region, (20, 10, 80, 60))

        self.assertEqual(prompt, [{"type": "point", "label": 1, "data": [20, 20]}])

    def test_adaptive_crop_doubles_context_twice_then_uses_full_image(self) -> None:
        attempts = pipeline.adaptive_crop_attempts((40, 30, 60, 50), (100, 100))

        self.assertEqual([attempt.crop_box for attempt in attempts], [
            (35, 25, 65, 55),
            (30, 20, 70, 60),
            (20, 10, 80, 70),
            (0, 0, 100, 100)
        ])
        self.assertEqual([attempt.expansion_count for attempt in attempts], [0, 1, 2, 2])
        self.assertEqual([attempt.full_image_fallback for attempt in attempts], [False, False, False, True])

    def test_boundary_detection_ignores_real_source_edges(self) -> None:
        alpha = Image.new("L", (30, 30), 0)
        ImageDraw.Draw(alpha).line((0, 5, 0, 25), fill=255, width=1)

        artificial = pipeline.alpha_touches_artificial_crop_boundary(alpha, (10, 10, 40, 40), (100, 100))
        source_edge = pipeline.alpha_touches_artificial_crop_boundary(alpha, (0, 10, 30, 40), (100, 100))

        self.assertTrue(artificial)
        self.assertFalse(source_edge)

    def test_region_composition_keeps_the_stronger_alpha_without_accumulation(self) -> None:
        base = Image.new("RGBA", (3, 1), (255, 0, 0, 0))
        base.putalpha(Image.new("L", (3, 1), 100))
        layer = Image.new("RGBA", (3, 1), (0, 0, 255, 0))
        layer.putalpha(Image.new("L", (3, 1), 160))

        composed = pipeline.compose_stronger_alpha(base, layer)

        self.assertEqual(list(composed.getchannel("A").tobytes()), [160, 160, 160])
        self.assertEqual(composed.getpixel((1, 0))[:3], (0, 0, 255))

    def test_matting_runs_only_for_the_approved_soft_pixel_ratio(self) -> None:
        eligible = Image.new("L", (1000, 1), 255)
        eligible.putdata([128] * 5 + [255] * 995)
        too_hard = Image.new("L", (1000, 1), 255)
        too_hard.putdata([128] * 4 + [255] * 996)
        too_soft = Image.new("L", (1000, 1), 255)
        too_soft.putdata([128] * 351 + [255] * 649)

        self.assertEqual(pipeline.matting_eligibility(eligible), (True, "eligible"))
        self.assertEqual(pipeline.matting_eligibility(too_hard), (False, "soft-pixel-ratio-below-0.5-percent"))
        self.assertEqual(pipeline.matting_eligibility(too_soft), (False, "soft-pixel-ratio-above-35-percent"))

    def test_matting_safety_rejects_opaque_area_and_bbox_shrinkage(self) -> None:
        before = Image.new("L", (100, 100), 0)
        ImageDraw.Draw(before).rectangle((10, 10, 89, 89), fill=255)
        area_loss = before.copy()
        ImageDraw.Draw(area_loss).rectangle((10, 10, 89, 22), fill=0)
        bbox_loss = Image.new("L", (100, 100), 0)
        ImageDraw.Draw(bbox_loss).rectangle((12, 12, 87, 87), fill=255)

        self.assertEqual(pipeline.matting_safety(before, area_loss), (False, "opaque-area-shrank-over-15-percent"))
        self.assertEqual(pipeline.matting_safety(before, bbox_loss), (False, "alpha-bounds-shrank-over-2-percent"))

    def test_matting_failure_returns_the_unmodified_precision_alpha(self) -> None:
        source = Image.new("RGBA", (20, 20), (200, 100, 50, 255))
        alpha = Image.new("L", (20, 20), 255)
        alpha.putdata([128] * 20 + [255] * 380)
        source.putalpha(alpha)

        refined, applied, reason = pipeline.apply_conditional_matting(
            source,
            source,
            lambda _source, _alpha: (_ for _ in ()).throw(RuntimeError("matting failed"))
        )

        self.assertEqual(refined.tobytes(), source.tobytes())
        self.assertFalse(applied)
        self.assertEqual(reason, "matting-error: matting failed")

    def test_progress_writer_is_monotonic_and_completes_at_one_hundred(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            progress_path = Path(directory) / "cutout-progress.json"
            writer = pipeline.ProgressWriter(progress_path, "precision", "brush")

            writer.update("objectSegmentation", 40, "객체 분리 중", 1, 2)
            writer.update("edgeRefinement", 20, "경계 정밀화 중", 1, 2)
            middle = json.loads(progress_path.read_text(encoding="utf-8"))
            writer.complete("누끼 완료")
            completed = json.loads(progress_path.read_text(encoding="utf-8"))

        self.assertEqual(middle["percent"], 40)
        self.assertEqual(middle["stage"], "edgeRefinement")
        self.assertEqual(completed["percent"], 100)
        self.assertEqual(completed["stage"], "complete")
        self.assertEqual(completed["qualityMode"], "precision")
        self.assertEqual(completed["selectionMode"], "brush")

    def test_worker_dispatches_the_four_approved_mode_combinations(self) -> None:
        cases = [
            ("precision", "brush", ["sam", "birefnet-general-lite"], "sam"),
            ("precision", "automatic", ["birefnet-general-lite"], "automatic"),
            ("fast", "brush", ["u2net"], "u2net-components"),
            ("fast", "automatic", ["u2net"], "automatic"),
        ]

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source_path = root / "source.png"
            mask_path = root / "mask.png"
            regions_path = root / "regions.json"
            source = Image.new("RGBA", (80, 60), (180, 120, 80, 255))
            source.save(source_path)
            mask = Image.new("L", source.size, 0)
            ImageDraw.Draw(mask).ellipse((28, 20, 40, 32), fill=255)
            mask.save(mask_path)
            regions_path.write_text(json.dumps({
                "version": 2,
                "width": 80,
                "height": 60,
                "regions": [{"bounds": [28, 20, 41, 33], "point": [34, 26], "markedPixels": 100}],
            }), encoding="utf-8")

            for quality_mode, selection_mode, expected_models, expected_selection_model in cases:
                created_models: list[str] = []

                def new_session(model_name: str) -> FakeSession:
                    created_models.append(model_name)
                    return FakeSession(model_name)

                def remove(image: Image.Image, session: FakeSession, **_kwargs: bool) -> Image.Image:
                    cutout = image.convert("RGBA")
                    alpha = Image.new("L", image.size, 0)
                    ImageDraw.Draw(alpha).rectangle((1, 1, image.width - 2, image.height - 2), fill=255)
                    cutout.putalpha(alpha)
                    return cutout

                output_path = root / f"{quality_mode}-{selection_mode}.png"
                progress_path = root / f"{quality_mode}-{selection_mode}-progress.json"
                with (
                    patch.object(WORKER, "create_session", side_effect=new_session),
                    patch.object(WORKER, "remove", side_effect=remove),
                ):
                    report = WORKER.process_image(
                        source_path,
                        output_path,
                        mask_path if selection_mode == "brush" else None,
                        root / "models",
                        regions_path if selection_mode == "brush" else None,
                        quality_mode=quality_mode,
                        selection_mode=selection_mode,
                        progress_path=progress_path,
                    )

                self.assertEqual(created_models, expected_models)
                self.assertEqual(report["qualityMode"], quality_mode)
                self.assertEqual(report["selectionMode"], selection_mode)
                self.assertEqual(report["selectionModel"], expected_selection_model)
                self.assertEqual(json.loads(progress_path.read_text(encoding="utf-8"))["percent"], 100)

    def test_precision_brush_fails_the_whole_run_when_sam_finds_no_object(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source_path, mask_path, regions_path = self._write_brush_job(root)

            def new_session(model_name: str) -> FakeSession:
                if model_name == "sam":
                    return FakeSession(model_name, Image.new("L", (80, 60), 0))
                return FakeSession(model_name)

            with patch.object(WORKER, "create_session", side_effect=new_session):
                with self.assertRaisesRegex(RuntimeError, "Region 1.*SAM"):
                    WORKER.process_image(
                        source_path,
                        root / "output.png",
                        mask_path,
                        root / "models",
                        regions_path,
                        quality_mode="precision",
                        selection_mode="brush",
                        progress_path=root / "progress.json",
                    )

    def test_precision_report_exposes_models_provider_refinement_and_durations(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source_path = root / "source.png"
            Image.new("RGBA", (80, 60), (180, 120, 80, 255)).save(source_path)

            def remove(image: Image.Image, **_kwargs) -> Image.Image:
                cutout = image.convert("RGBA")
                alpha = Image.new("L", image.size, 0)
                ImageDraw.Draw(alpha).rectangle((8, 8, 70, 50), fill=255)
                cutout.putalpha(alpha)
                return cutout

            with (
                patch.object(WORKER, "create_session", return_value=FakeSession("birefnet-general-lite")),
                patch.object(WORKER, "remove", side_effect=remove),
            ):
                report = WORKER.process_image(
                    source_path,
                    root / "output.png",
                    None,
                    root / "models",
                    None,
                    quality_mode="precision",
                    selection_mode="automatic",
                    progress_path=root / "progress.json",
                )

        for field in (
            "qualityMode",
            "selectionMode",
            "selectionModel",
            "refinementModel",
            "executionProvider",
            "cropExpansions",
            "fullImageFallbacks",
            "alphaMattingApplied",
            "alphaMattingFallbackReason",
            "stageDurationsMs",
            "totalDurationMs",
        ):
            self.assertIn(field, report)

    def test_report_uses_bound_cpu_when_cuda_is_advertised(self) -> None:
        # Given a CUDA-capable runtime whose actual model bound only to CPU.
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source.png"
            fixture = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
            ImageDraw.Draw(fixture).rectangle((4, 4, 12, 12), fill=(180, 120, 80, 255))
            fixture.save(source)
            with (
                patch.object(WORKER, "create_session", return_value=FakeSession("u2net")),
                patch.object(WORKER, "remove", side_effect=lambda image, **kwargs: image),
                patch("client.cutout_engine.ort.get_device", return_value="GPU"),
                patch("client.cutout_engine.ort.get_available_providers", return_value=["CUDAExecutionProvider", "CPUExecutionProvider"]),
            ):
                # When processing succeeds using the bound session.
                report = WORKER.process_image(source, root / "out.png", None, root / "models", quality_mode="fast", selection_mode="automatic")
        # Then successful CPU work is reported with its GPU fallback.
        self.assertEqual(report["executionProvider"], "CPUExecutionProvider")
        self.assertTrue(report["gpuFallback"])
        self.assertEqual(report["gpuFallbackReason"], "CUDAExecutionProvider was requested, but the model session bound to CPUExecutionProvider.")

    def test_worker_status_and_install_are_individual_model_aware(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            initial = WORKER.model_status(root)
            for path_value in initial["paths"].values():
                model_path = Path(path_value)
                model_path.parent.mkdir(parents=True, exist_ok=True)
                model_path.touch()
            empty_files = WORKER.model_status(root)
            created_models: list[str] = []

            WORKER.install_models(root, "precision", lambda name: created_models.append(name) or FakeSession(name))

        self.assertEqual(initial["models"], {
            "u2net": False,
            "samEncoder": False,
            "samDecoder": False,
            "birefnetGeneralLite": False,
        })
        self.assertEqual(empty_files["models"], initial["models"])
        self.assertEqual(created_models, ["sam", "birefnet-general-lite"])

    def test_model_integrity_rejects_a_one_byte_tamper(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            model_path = Path(directory) / "model.onnx"
            model_path.write_bytes(b"trusted-model")
            expected = hashlib.sha256(b"trusted-model").hexdigest()
            self.assertTrue(WORKER.sha256_matches(model_path, expected))
            model_path.write_bytes(b"trusted-modeL")
            self.assertFalse(WORKER.sha256_matches(model_path, expected))

    def _write_brush_job(self, root: Path) -> tuple[Path, Path, Path]:
        source_path = root / "source.png"
        mask_path = root / "mask.png"
        regions_path = root / "regions.json"
        Image.new("RGBA", (80, 60), (180, 120, 80, 255)).save(source_path)
        mask = Image.new("L", (80, 60), 0)
        ImageDraw.Draw(mask).ellipse((28, 20, 40, 32), fill=255)
        mask.save(mask_path)
        regions_path.write_text(json.dumps({
            "version": 2,
            "width": 80,
            "height": 60,
            "regions": [{"bounds": [28, 20, 41, 33], "point": [34, 26], "markedPixels": 100}],
        }), encoding="utf-8")
        return source_path, mask_path, regions_path


if __name__ == "__main__":
    unittest.main()
