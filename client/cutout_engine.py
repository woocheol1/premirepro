from __future__ import annotations

import json
import os
from pathlib import Path
from time import perf_counter
from typing import Protocol, TypedDict

import onnxruntime as ort
from PIL import Image, ImageChops, ImageOps
from rembg.bg import alpha_matting_cutout
from rembg.sessions.base import BaseSession

from client.cutout_pipeline import (
    ProgressWriter,
    QualityMode,
    SelectionMode,
    adaptive_crop_attempts,
    alpha_touches_artificial_crop_boundary,
    apply_conditional_matting,
    compose_stronger_alpha,
)
from client.cutout_selection import (
    BrushRegion,
    KeepMaskError,
    SelectionStats,
    keep_mask_channel,
    parse_brush_regions,
    sam_prompt,
    select_marked_foreground,
)


class SessionFactory(Protocol):
    def __call__(self, model_name: str) -> BaseSession: ...


class RemoveBackground(Protocol):
    def __call__(
        self,
        image: Image.Image,
        *,
        session: BaseSession,
        alpha_matting: bool,
        alpha_matting_foreground_threshold: int,
        alpha_matting_background_threshold: int,
        alpha_matting_erode_size: int,
        post_process_mask: bool,
        decontaminate: bool,
    ) -> Image.Image: ...


class StageDurations(TypedDict, total=False):
    modelPreparation: int
    selectionAnalysis: int
    objectSegmentation: int
    edgeRefinement: int
    alphaComposition: int
    verification: int


class CutoutReport(TypedDict, total=False):
    ok: bool
    outputPath: str
    format: str
    mode: str
    width: int
    height: int
    alphaMin: int
    alphaMax: int
    transparentPixels: int
    opaquePixels: int
    model: str
    decontaminate: bool
    markedPixels: int
    selectedPixels: int
    selectedComponents: int
    selectedRegions: int
    regionSource: str
    qualityMode: QualityMode
    selectionMode: SelectionMode
    selectionModel: str
    refinementModel: str
    executionProvider: str
    gpuFallback: bool
    gpuFallbackReason: str
    cropExpansions: int
    fullImageFallbacks: int
    alphaMattingApplied: bool
    alphaMattingFallbackReason: str
    stageDurationsMs: StageDurations
    totalDurationMs: int


class CutoutProcessingError(RuntimeError):
    pass


def parse_quality_mode(value: str) -> QualityMode:
    if value == "precision":
        return "precision"
    if value == "fast":
        return "fast"
    raise CutoutProcessingError(f"Unsupported quality mode: {value}")


def parse_selection_mode(value: str) -> SelectionMode:
    if value == "brush":
        return "brush"
    if value == "automatic":
        return "automatic"
    raise CutoutProcessingError(f"Unsupported selection mode: {value}")


def _elapsed_ms(started_at: float) -> int:
    return max(0, round((perf_counter() - started_at) * 1000))


def _remove(image: Image.Image, session: BaseSession, remove_background: RemoveBackground) -> Image.Image:
    removed = remove_background(
        image,
        session=session,
        alpha_matting=False,
        alpha_matting_foreground_threshold=240,
        alpha_matting_background_threshold=10,
        alpha_matting_erode_size=10,
        post_process_mask=False,
        decontaminate=True,
    )
    if not isinstance(removed, Image.Image):
        raise CutoutProcessingError("Background removal did not return an image.")
    return removed.convert("RGBA")


def _precision_region(
    source_crop: Image.Image,
    crop_box: tuple[int, int, int, int],
    region: BrushRegion,
    sam_session: BaseSession,
    refinement_session: BaseSession,
    remove_background: RemoveBackground,
    region_number: int,
) -> tuple[Image.Image, bool, str]:
    masks = sam_session.predict(source_crop, sam_prompt=sam_prompt(region, crop_box))
    if not masks or masks[0].getbbox() is None:
        raise CutoutProcessingError(f"Region {region_number}: SAM did not find an object.")
    refined = _remove(source_crop, refinement_session, remove_background)
    prompt_mask = masks[0].convert("L").resize(source_crop.size, Image.Resampling.NEAREST)
    intersection = ImageChops.multiply(refined.getchannel("A"), prompt_mask)
    if intersection.getbbox() is None:
        raise CutoutProcessingError(f"Region {region_number}: SAM and BiRefNet did not overlap.")
    refined.putalpha(intersection)
    return apply_conditional_matting(
        source_crop,
        refined,
        lambda image, alpha: alpha_matting_cutout(image, alpha, 240, 10, 10),
    )


def _automatic_cutout(
    source: Image.Image,
    session: BaseSession,
    remove_background: RemoveBackground,
    quality_mode: QualityMode,
) -> tuple[Image.Image, bool, str]:
    removed = _remove(source, session, remove_background)
    if removed.getchannel("A").getbbox() is None:
        raise CutoutProcessingError("Automatic selection found no foreground.")
    if quality_mode == "precision":
        return apply_conditional_matting(
            source,
            removed,
            lambda image, alpha: alpha_matting_cutout(image, alpha, 240, 10, 10),
        )
    return removed, False, "fast-mode"


def _alpha_report(output_path: Path, result: Image.Image) -> CutoutReport:
    rgba = result.convert("RGBA")
    histogram = rgba.getchannel("A").histogram()
    alpha_min = next((index for index, count in enumerate(histogram) if count), 0)
    alpha_max = 255 - next((index for index, count in enumerate(reversed(histogram)) if count), 255)
    transparent_pixels = sum(histogram[:255])
    opaque_pixels = histogram[255]
    if alpha_min >= 255 or transparent_pixels <= 0:
        raise CutoutProcessingError("No transparent background pixels were produced.")
    if alpha_max <= 0 or opaque_pixels <= 0:
        raise CutoutProcessingError("No opaque subject pixels remain after background removal.")
    return {
        "ok": True,
        "outputPath": str(output_path),
        "format": "PNG",
        "mode": "RGBA",
        "width": rgba.width,
        "height": rgba.height,
        "alphaMin": alpha_min,
        "alphaMax": alpha_max,
        "transparentPixels": transparent_pixels,
        "opaquePixels": opaque_pixels,
        "decontaminate": True,
    }


def _write_report(path: Path, report: CutoutReport) -> None:
    partial = path.with_suffix(path.suffix + ".partial")
    partial.write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
    os.replace(partial, path)


def process_image(
    input_path: Path,
    output_path: Path,
    keep_mask_path: Path | None,
    model_home: Path,
    keep_regions_path: Path | None,
    quality_mode: QualityMode,
    selection_mode: SelectionMode,
    progress_path: Path,
    session_factory: SessionFactory,
    remove_background: RemoveBackground,
) -> CutoutReport:
    if not input_path.is_file():
        raise FileNotFoundError(f"Input image does not exist: {input_path}")
    if input_path.resolve() == output_path.resolve():
        raise CutoutProcessingError("Output path must be different from the input path.")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    partial = output_path.with_suffix(".partial.png")
    writer = ProgressWriter(progress_path, quality_mode, selection_mode)
    durations = StageDurations()
    total_started = perf_counter()
    current_stage = "modelPreparation"
    try:
        with Image.open(input_path) as opened:
            source = ImageOps.exif_transpose(opened).convert("RGBA")
        writer.update("modelPreparation", 4, "누끼 모델을 준비하고 있습니다.")
        started = perf_counter()
        sam_session = session_factory("sam") if quality_mode == "precision" and selection_mode == "brush" else None
        refinement_name = "birefnet-general-lite" if quality_mode == "precision" else "u2net"
        refinement_session = session_factory(refinement_name)
        durations["modelPreparation"] = _elapsed_ms(started)

        current_stage = "selectionAnalysis"
        writer.update("selectionAnalysis", 12, "선택 영역을 분석하고 있습니다.")
        started = perf_counter()
        keep_mask = None
        regions: list[BrushRegion] = []
        if selection_mode == "brush":
            if keep_mask_path is None:
                raise KeepMaskError("Brush selection requires a keep mask.")
            with Image.open(keep_mask_path) as opened_mask:
                keep_mask = opened_mask.copy()
            if keep_regions_path is not None:
                regions = parse_brush_regions(keep_regions_path, keep_mask, source.size)
            else:
                mask_channel = keep_mask_channel(keep_mask)
                bounds = mask_channel.getbbox()
                if bounds is None:
                    raise KeepMaskError("Keep mask is empty.")
                mask_bytes = mask_channel.convert("L").tobytes()
                mask_width = mask_channel.width
                point = next((
                    (x_position, y_position)
                    for y_position in range(bounds[1], bounds[3])
                    for x_position in range(bounds[0], bounds[2])
                    if mask_bytes[y_position * mask_width + x_position] > 0
                ), None)
                if point is None:
                    raise KeepMaskError("Keep mask is empty.")
                regions = [BrushRegion(bounds, point, sum(mask_channel.histogram()[1:]))]
        durations["selectionAnalysis"] = _elapsed_ms(started)

        current_stage = "objectSegmentation"
        writer.update("objectSegmentation", 20, "전경 객체를 분리하고 있습니다.", 0, len(regions))
        started = perf_counter()
        crop_expansions = 0
        full_image_fallbacks = 0
        selected_components = 0
        matting_applied = False
        matting_reasons: list[str] = []
        if selection_mode == "automatic":
            result, applied, reason = _automatic_cutout(source, refinement_session, remove_background, quality_mode)
            matting_applied = applied
            matting_reasons.append(reason)
            selected_components = 1
        else:
            if keep_mask is None:
                raise KeepMaskError("Keep mask is unavailable.")
            result = Image.new("RGBA", source.size, (0, 0, 0, 0))
            for region_index, region in enumerate(regions, start=1):
                accepted = None
                applied = False
                reason = "fast-mode"
                for attempt in adaptive_crop_attempts(region.bounds, source.size):
                    crop = source.crop(attempt.crop_box)
                    if quality_mode == "precision":
                        if sam_session is None:
                            raise CutoutProcessingError("SAM session is unavailable.")
                        candidate, applied, reason = _precision_region(
                            crop, attempt.crop_box, region, sam_session, refinement_session,
                            remove_background, region_index,
                        )
                        component_count = 1
                    else:
                        removed_crop = _remove(crop, refinement_session, remove_background)
                        candidate, stats = select_marked_foreground(removed_crop, keep_mask.crop(attempt.crop_box))
                        component_count = stats["selectedComponents"]
                    if not attempt.full_image_fallback and alpha_touches_artificial_crop_boundary(
                        candidate.getchannel("A"), attempt.crop_box, source.size,
                    ):
                        continue
                    accepted = candidate, attempt, component_count
                    break
                if accepted is None:
                    raise CutoutProcessingError(f"Region {region_index}: no adaptive crop result was accepted.")
                candidate, attempt, component_count = accepted
                crop_expansions += attempt.expansion_count
                full_image_fallbacks += int(attempt.full_image_fallback)
                selected_components += component_count
                matting_applied = matting_applied or applied
                matting_reasons.append(reason)
                layer = Image.new("RGBA", source.size, (0, 0, 0, 0))
                layer.alpha_composite(candidate, attempt.crop_box[:2])
                result = compose_stronger_alpha(result, layer)
                percent = 20 + round(50 * region_index / len(regions))
                writer.update("objectSegmentation", percent, "선택한 객체를 분리하고 있습니다.", region_index, len(regions))
        durations["objectSegmentation"] = _elapsed_ms(started)

        current_stage = "edgeRefinement"
        writer.update("edgeRefinement", 80, "알파 경계를 정밀화하고 있습니다.", len(regions), len(regions))
        durations["edgeRefinement"] = 0
        current_stage = "alphaComposition"
        writer.update("alphaComposition", 90, "여러 객체의 알파를 합성하고 있습니다.", len(regions), len(regions))
        durations["alphaComposition"] = 0
        current_stage = "verification"
        writer.update("verification", 96, "RGBA 결과를 검증하고 있습니다.")
        started = perf_counter()
        execution_provider = refinement_session.inner_session.get_providers()[0]
        gpu_fallback = (
            execution_provider == "CPUExecutionProvider"
            and ort.get_device() == "GPU"
            and "CUDAExecutionProvider" in ort.get_available_providers()
        )
        report = _alpha_report(output_path, result)
        report.update({
            "model": refinement_name,
            "markedPixels": sum(keep_mask_channel(keep_mask).histogram()[1:]) if keep_mask is not None else 0,
            "selectedPixels": sum(result.getchannel("A").histogram()[1:]),
            "selectedComponents": selected_components,
            "selectedRegions": len(regions) if regions else 1,
            "regionSource": "metadata" if regions else "automatic",
            "qualityMode": quality_mode,
            "selectionMode": selection_mode,
            "selectionModel": "sam" if sam_session is not None else ("u2net-components" if selection_mode == "brush" else "automatic"),
            "refinementModel": refinement_name,
            "executionProvider": execution_provider,
            "gpuFallback": gpu_fallback,
            "gpuFallbackReason": "CUDAExecutionProvider was requested, but the model session bound to CPUExecutionProvider." if gpu_fallback else "",
            "cropExpansions": crop_expansions,
            "fullImageFallbacks": full_image_fallbacks,
            "alphaMattingApplied": matting_applied,
            "alphaMattingFallbackReason": "; ".join(dict.fromkeys(matting_reasons)),
            "stageDurationsMs": durations,
            "totalDurationMs": _elapsed_ms(total_started),
        })
        result.save(partial, format="PNG", optimize=True)
        os.replace(partial, output_path)
        durations["verification"] = _elapsed_ms(started)
        report["stageDurationsMs"] = durations
        report["totalDurationMs"] = _elapsed_ms(total_started)
        _write_report(output_path.with_suffix(output_path.suffix + ".json"), report)
        writer.complete("누끼 PNG 생성과 알파 검증이 완료되었습니다.")
        return report
    except KeyboardInterrupt:
        writer.cancelled()
        raise
    except (CutoutProcessingError, KeepMaskError, FileNotFoundError, OSError, RuntimeError, ValueError) as error:
        writer.error(current_stage, str(error))
        raise
    finally:
        if partial.exists():
            partial.unlink()
