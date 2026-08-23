from __future__ import annotations

import json
import os
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Literal, TypedDict

from PIL import Image, ImageChops

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from client.cutout_selection import expand_selection_bounds


QualityMode = Literal["precision", "fast"]
SelectionMode = Literal["brush", "automatic"]
ProgressStage = Literal[
    "modelPreparation",
    "selectionAnalysis",
    "objectSegmentation",
    "edgeRefinement",
    "alphaComposition",
    "verification",
    "complete",
    "cancelled",
    "error",
]


class ProgressPayload(TypedDict, total=False):
    version: int
    stage: ProgressStage
    percent: int
    currentRegion: int
    totalRegions: int
    selectionMode: SelectionMode
    qualityMode: QualityMode
    message: str
    errorStep: str
    errorDetail: str


@dataclass(frozen=True, slots=True)
class CropAttempt:
    crop_box: tuple[int, int, int, int]
    expansion_count: int
    full_image_fallback: bool


def adaptive_crop_attempts(
    marked_bounds: tuple[int, int, int, int],
    source_size: tuple[int, int],
) -> tuple[CropAttempt, CropAttempt, CropAttempt, CropAttempt]:
    return (
        CropAttempt(expand_selection_bounds(marked_bounds, source_size, 1), 0, False),
        CropAttempt(expand_selection_bounds(marked_bounds, source_size, 2), 1, False),
        CropAttempt(expand_selection_bounds(marked_bounds, source_size, 4), 2, False),
        CropAttempt((0, 0, source_size[0], source_size[1]), 2, True),
    )


def alpha_touches_artificial_crop_boundary(
    alpha: Image.Image,
    crop_box: tuple[int, int, int, int],
    source_size: tuple[int, int],
) -> bool:
    channel = alpha.convert("L").point([255 if value > 8 else 0 for value in range(256)])
    left, top, right, bottom = crop_box
    width, height = channel.size
    left_hit = left > 0 and channel.crop((0, 0, 1, height)).getbbox() is not None
    top_hit = top > 0 and channel.crop((0, 0, width, 1)).getbbox() is not None
    right_hit = right < source_size[0] and channel.crop((width - 1, 0, width, height)).getbbox() is not None
    bottom_hit = bottom < source_size[1] and channel.crop((0, height - 1, width, height)).getbbox() is not None
    return left_hit or top_hit or right_hit or bottom_hit


def compose_stronger_alpha(base: Image.Image, layer: Image.Image) -> Image.Image:
    base_rgba = base.convert("RGBA")
    layer_rgba = layer.convert("RGBA")
    stronger_alpha = ImageChops.subtract(
        layer_rgba.getchannel("A"),
        base_rgba.getchannel("A"),
    ).point([255 if value > 0 else 0 for value in range(256)])
    return Image.composite(layer_rgba, base_rgba, stronger_alpha)


def matting_eligibility(alpha: Image.Image) -> tuple[bool, str]:
    histogram = alpha.convert("L").histogram()
    nontransparent_pixels = sum(histogram[1:])
    if nontransparent_pixels <= 0:
        return False, "no-nontransparent-pixels"
    soft_ratio = sum(histogram[1:255]) / nontransparent_pixels
    if soft_ratio < 0.005:
        return False, "soft-pixel-ratio-below-0.5-percent"
    if soft_ratio > 0.35:
        return False, "soft-pixel-ratio-above-35-percent"
    return True, "eligible"


def matting_safety(before: Image.Image, after: Image.Image) -> tuple[bool, str]:
    before_alpha = before.convert("L")
    after_alpha = after.convert("L")
    before_opaque = before_alpha.histogram()[255]
    after_opaque = after_alpha.histogram()[255]
    if before_opaque > 0 and after_opaque / before_opaque < 0.85:
        return False, "opaque-area-shrank-over-15-percent"
    before_bounds = before_alpha.getbbox()
    after_bounds = after_alpha.getbbox()
    if before_bounds is None or after_bounds is None:
        return False, "alpha-bounds-missing"
    before_width = before_bounds[2] - before_bounds[0]
    before_height = before_bounds[3] - before_bounds[1]
    after_width = after_bounds[2] - after_bounds[0]
    after_height = after_bounds[3] - after_bounds[1]
    if (
        before_width > 0
        and after_width / before_width < 0.98
        or before_height > 0
        and after_height / before_height < 0.98
    ):
        return False, "alpha-bounds-shrank-over-2-percent"
    return True, "safe"


def apply_conditional_matting(
    source: Image.Image,
    base_cutout: Image.Image,
    matting: Callable[[Image.Image, Image.Image], Image.Image],
) -> tuple[Image.Image, bool, str]:
    base_rgba = base_cutout.convert("RGBA")
    base_alpha = base_rgba.getchannel("A")
    eligible, reason = matting_eligibility(base_alpha)
    if not eligible:
        return base_rgba, False, reason
    try:
        refined = matting(source, base_alpha).convert("RGBA")
    except (RuntimeError, ValueError) as error:
        return base_rgba, False, f"matting-error: {error}"
    safe, reason = matting_safety(base_alpha, refined.getchannel("A"))
    if not safe:
        return base_rgba, False, reason
    return refined, True, "applied"


class ProgressWriter:
    path: Path
    quality_mode: QualityMode
    selection_mode: SelectionMode
    percent: int

    def __init__(
        self,
        path: Path,
        quality_mode: QualityMode,
        selection_mode: SelectionMode,
    ) -> None:
        self.path = path
        self.quality_mode = quality_mode
        self.selection_mode = selection_mode
        self.percent = 0

    def update(
        self,
        stage: ProgressStage,
        percent: int,
        message: str,
        current_region: int = 0,
        total_regions: int = 0,
        error_step: str = "",
        error_detail: str = "",
    ) -> None:
        self.percent = max(self.percent, min(100, max(0, round(percent))))
        payload = ProgressPayload(
            version=1,
            stage=stage,
            percent=self.percent,
            currentRegion=current_region,
            totalRegions=total_regions,
            selectionMode=self.selection_mode,
            qualityMode=self.quality_mode,
            message=message,
        )
        if error_step:
            payload["errorStep"] = error_step
        if error_detail:
            payload["errorDetail"] = error_detail
        self.path.parent.mkdir(parents=True, exist_ok=True)
        partial = self.path.with_suffix(self.path.suffix + ".partial")
        partial.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        os.replace(partial, self.path)

    def complete(self, message: str) -> None:
        self.update("complete", 100, message)

    def error(self, stage: str, detail: str) -> None:
        self.update("error", self.percent, "누끼 처리 중 오류가 발생했습니다.", error_step=stage, error_detail=detail)

    def cancelled(self, message: str = "누끼 작업을 취소했습니다.") -> None:
        self.update("cancelled", self.percent, message)
