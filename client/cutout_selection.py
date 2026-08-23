from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Final, TypedDict

from PIL import Image, ImageChops, ImageDraw


SELECTION_CONTEXT_RATIO: Final = 0.1
MIN_IMAGE_CONTEXT_RATIO: Final = 0.05
MAX_SELECTION_EDGE: Final = 1024
MAX_SELECTION_REGIONS: Final = 256


class KeepMaskError(RuntimeError):
    pass


class CutoutSelectionError(RuntimeError):
    pass


class SamPrompt(TypedDict):
    type: str
    label: int
    data: list[int]


class SelectionStats(TypedDict):
    markedPixels: int
    selectedPixels: int
    selectedComponents: int


@dataclass(frozen=True, slots=True)
class BrushRegion:
    bounds: tuple[int, int, int, int]
    point: tuple[int, int]
    marked_pixels: int


def keep_mask_channel(keep_mask: Image.Image) -> Image.Image:
    if "A" in keep_mask.getbands():
        return keep_mask.getchannel("A")
    return keep_mask.convert("L")


def expand_selection_bounds(
    marked_bounds: tuple[int, int, int, int],
    source_size: tuple[int, int],
    context_multiplier: int = 1,
) -> tuple[int, int, int, int]:
    left, top, right, bottom = marked_bounds
    marked_edge = max(right - left, bottom - top)
    base_context = max(
        round(marked_edge * SELECTION_CONTEXT_RATIO),
        round(max(source_size) * MIN_IMAGE_CONTEXT_RATIO),
        1,
    )
    context = base_context * max(1, context_multiplier)
    return (
        max(0, left - context),
        max(0, top - context),
        min(source_size[0], right + context),
        min(source_size[1], bottom + context),
    )


def _first_marked_point(mask: Image.Image, bounds: tuple[int, int, int, int]) -> tuple[int, int]:
    left, top, right, bottom = bounds
    channel = mask.convert("L")
    pixels = channel.tobytes()
    width = channel.width
    for y_position in range(top, bottom):
        for x_position in range(left, right):
            if pixels[y_position * width + x_position] > 0:
                return x_position, y_position
    raise KeepMaskError("Keep region does not contain marked pixels.")


def _parse_bounds(raw_region: list[int], source_size: tuple[int, int]) -> tuple[int, int, int, int]:
    if len(raw_region) != 4 or any(type(value) is not int for value in raw_region):
        raise KeepMaskError("Keep region bounds are invalid.")
    left, top, right, bottom = raw_region
    if not (0 <= left < right <= source_size[0] and 0 <= top < bottom <= source_size[1]):
        raise KeepMaskError("Keep region bounds are outside the input image.")
    return left, top, right, bottom


def parse_brush_regions(
    regions_path: Path,
    keep_mask: Image.Image,
    source_size: tuple[int, int],
) -> list[BrushRegion]:
    if not regions_path.is_file():
        raise FileNotFoundError(f"Keep regions do not exist: {regions_path}")
    try:
        payload = json.loads(regions_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise KeepMaskError("Keep regions JSON is invalid.") from error
    if not isinstance(payload, dict):
        raise KeepMaskError("Keep regions payload is invalid.")
    version = payload.get("version")
    regions = payload.get("regions")
    if not isinstance(regions, list):
        raise KeepMaskError("Keep regions metadata does not match the input image.")
    if (
        version not in (1, 2)
        or payload.get("width") != source_size[0]
        or payload.get("height") != source_size[1]
        or not 0 < len(regions) <= MAX_SELECTION_REGIONS
    ):
        raise KeepMaskError("Keep regions metadata does not match the input image.")
    mask = keep_mask_channel(keep_mask)
    parsed: list[BrushRegion] = []
    for raw_region in regions:
        is_version_two = version == 2
        if is_version_two:
            if not isinstance(raw_region, dict):
                raise KeepMaskError("Keep region payload is invalid.")
            raw_bounds = raw_region.get("bounds")
            raw_point = raw_region.get("point")
            if not isinstance(raw_bounds, list) or not isinstance(raw_point, list):
                raise KeepMaskError("Keep region prompt is invalid.")
        else:
            if not isinstance(raw_region, list):
                raise KeepMaskError("Keep region bounds are invalid.")
            raw_bounds = raw_region
            raw_point = []
        bounds = _parse_bounds(raw_bounds, source_size)
        marked_pixels = sum(mask.crop(bounds).histogram()[1:])
        if marked_pixels <= 0:
            continue
        if is_version_two:
            if len(raw_point) != 2 or any(type(value) is not int for value in raw_point):
                raise KeepMaskError("Keep region point is invalid.")
            point = raw_point[0], raw_point[1]
            if not (bounds[0] <= point[0] < bounds[2] and bounds[1] <= point[1] < bounds[3]):
                raise KeepMaskError("Keep region point is outside its bounds.")
            if mask.crop((point[0], point[1], point[0] + 1, point[1] + 1)).getbbox() is None:
                point = _first_marked_point(mask, bounds)
        else:
            point = _first_marked_point(mask, bounds)
        parsed.append(BrushRegion(bounds, point, marked_pixels))
    if not parsed:
        raise KeepMaskError("Keep regions do not contain any marked pixels.")
    return parsed


def sam_prompt(region: BrushRegion, crop_box: tuple[int, int, int, int]) -> list[SamPrompt]:
    return [{
        "type": "point",
        "label": 1,
        "data": [region.point[0] - crop_box[0], region.point[1] - crop_box[1]],
    }]


def select_marked_foreground(
    removed: Image.Image,
    keep_mask: Image.Image,
) -> tuple[Image.Image, SelectionStats]:
    rgba = removed.convert("RGBA")
    mask = keep_mask_channel(keep_mask)
    if mask.size != rgba.size:
        raise KeepMaskError("Keep mask dimensions do not match the input image.")
    marked_pixels = sum(mask.histogram()[1:])
    if marked_pixels <= 0:
        raise KeepMaskError("Keep mask is empty.")
    scale = min(1.0, MAX_SELECTION_EDGE / max(rgba.size))
    work_size = (
        max(1, round(rgba.width * scale)),
        max(1, round(rgba.height * scale)),
    )
    alpha = rgba.getchannel("A")
    foreground = alpha.point([255 if value > 8 else 0 for value in range(256)])
    marked = mask.point([255 if value > 0 else 0 for value in range(256)])
    if work_size != rgba.size:
        foreground = foreground.resize(work_size, Image.Resampling.NEAREST)
        marked = marked.resize(work_size, Image.Resampling.NEAREST)
    working = foreground.copy()
    working_pixels = working.load()
    marked_pixels_view = marked.load()
    if working_pixels is None or marked_pixels_view is None:
        raise CutoutSelectionError("Foreground selection pixels are unavailable.")
    selected_components = 0
    for y_position in range(work_size[1]):
        for x_position in range(work_size[0]):
            if marked_pixels_view[x_position, y_position] and working_pixels[x_position, y_position] == 255:
                ImageDraw.floodfill(working, (x_position, y_position), 128, thresh=0)
                selected_components += 1
    if selected_components <= 0:
        raise CutoutSelectionError("Keep mask did not overlap a detected foreground subject.")
    selected_mask = working.point([255 if value == 128 else 0 for value in range(256)])
    if selected_mask.size != rgba.size:
        selected_mask = selected_mask.resize(rgba.size, Image.Resampling.NEAREST)
    selected_alpha = ImageChops.multiply(alpha, selected_mask)
    selected_pixels = sum(selected_alpha.histogram()[1:])
    if selected_pixels <= 0:
        raise CutoutSelectionError("No marked foreground pixels remain after selection.")
    rgba.putalpha(selected_alpha)
    return rgba, {
        "markedPixels": marked_pixels,
        "selectedPixels": selected_pixels,
        "selectedComponents": selected_components,
    }
