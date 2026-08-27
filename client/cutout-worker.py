#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = [
#   "rembg==2.0.81",
#   "onnxruntime==1.29.0",
#   "Pillow==12.3.0",
#   "typer==0.27.1",
# ]
# ///

from __future__ import annotations

import json
import os
import sys
import hashlib
from pathlib import Path
from collections.abc import Callable
from typing import Final, TypedDict

import typer
from PIL import Image, ImageChops, ImageDraw, ImageOps
from rembg import new_session, remove
from rembg.sessions.base import BaseSession

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from client.cutout_engine import CutoutReport, parse_quality_mode, parse_selection_mode
from client.cutout_engine import process_image as process_cutout_image

app = typer.Typer(add_completion=False, pretty_exceptions_enable=False)
MAX_SELECTION_EDGE: Final = 1024
SELECTION_CONTEXT_RATIO: Final = 0.1
MIN_IMAGE_CONTEXT_RATIO: Final = 0.05
MAX_SELECTION_REGIONS: Final = 256
MODEL_RELATIVE_PATHS: Final = {
    "u2net": Path("models/u2net/u2net.onnx"),
    "samEncoder": Path("models/sam/sam_vit_b_01ec64.encoder.onnx"),
    "samDecoder": Path("models/sam/sam_vit_b_01ec64.decoder.onnx"),
    "birefnetGeneralLite": Path("models/birefnet-general-lite/birefnet-general-lite.onnx"),
}
SESSION_MODEL_KEYS: Final = {
    "u2net": ("u2net",),
    "sam": ("samEncoder", "samDecoder"),
    "birefnet-general-lite": ("birefnetGeneralLite",),
}


class KeepMaskError(RuntimeError):
    pass


class CutoutProcessingError(RuntimeError):
    pass


class ModelReadiness(TypedDict):
    u2net: bool
    samEncoder: bool
    samDecoder: bool
    birefnetGeneralLite: bool


class ModelPaths(TypedDict):
    u2net: str
    samEncoder: str
    samDecoder: str
    birefnetGeneralLite: str


class ModelStatusPayload(TypedDict):
    ok: bool
    models: ModelReadiness
    paths: ModelPaths


def configure_model_home(model_home: Path) -> None:
    model_home.mkdir(parents=True, exist_ok=True)
    os.environ["U2NET_HOME"] = str(model_home)
    os.environ["REMBG_HOME"] = str(model_home)


def approved_model_hashes() -> dict[str, str]:
    lock_path = PROJECT_ROOT / "runtime-lock.json"
    try:
        payload = json.loads(lock_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise CutoutProcessingError(f"Cutout runtime lock is unavailable: {error}") from error
    raw_hashes = payload.get("cutout_models") if isinstance(payload, dict) else None
    if not isinstance(raw_hashes, dict):
        raise CutoutProcessingError("Cutout model hashes are missing from runtime-lock.json.")
    hashes: dict[str, str] = {}
    for key in MODEL_RELATIVE_PATHS:
        value = raw_hashes.get(key)
        if not isinstance(value, str) or len(value) != 64:
            raise CutoutProcessingError(f"Approved SHA-256 is invalid for {key}.")
        hashes[key] = value.lower()
    return hashes


def model_paths(model_home: Path) -> dict[str, Path]:
    return {key: model_home / relative for key, relative in MODEL_RELATIVE_PATHS.items()}


def sha256_matches(path: Path, expected: str) -> bool:
    if not path.is_file():
        return False
    digest = hashlib.sha256()
    try:
        with path.open("rb") as source:
            for chunk in iter(lambda: source.read(1024 * 1024), b""):
                digest.update(chunk)
    except OSError:
        return False
    return digest.hexdigest() == expected


def session_models_ready(model_home: Path, model_name: str) -> bool:
    keys = SESSION_MODEL_KEYS.get(model_name)
    if keys is None:
        raise CutoutProcessingError(f"Unsupported cutout model session: {model_name}")
    hashes = approved_model_hashes()
    paths = model_paths(model_home)
    return all(sha256_matches(paths[key], hashes[key]) for key in keys)


def create_session(model_name: str) -> BaseSession:
    model_home_value = os.environ.get("REMBG_HOME")
    if not model_home_value:
        raise CutoutProcessingError("Cutout model home is not configured.")
    if not session_models_ready(Path(model_home_value), model_name):
        raise CutoutProcessingError(f"Cutout model integrity verification failed: {model_name}")
    return new_session(model_name)


def remove_background(
    image: Image.Image,
    *,
    session: BaseSession,
    alpha_matting: bool,
    alpha_matting_foreground_threshold: int,
    alpha_matting_background_threshold: int,
    alpha_matting_erode_size: int,
    post_process_mask: bool,
    decontaminate: bool,
) -> Image.Image:
    result = remove(
        image,
        session=session,
        alpha_matting=alpha_matting,
        alpha_matting_foreground_threshold=alpha_matting_foreground_threshold,
        alpha_matting_background_threshold=alpha_matting_background_threshold,
        alpha_matting_erode_size=alpha_matting_erode_size,
        post_process_mask=post_process_mask,
        decontaminate=decontaminate,
    )
    if not isinstance(result, Image.Image):
        raise CutoutProcessingError("Background removal did not return an image.")
    return result


def write_json_atomic(path: Path, payload: dict[str, object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(path.suffix + ".partial")
    partial.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    os.replace(partial, path)


def alpha_report(output_path: Path, result: Image.Image) -> dict[str, object]:
    rgba = result.convert("RGBA")
    alpha = rgba.getchannel("A")
    histogram = alpha.histogram()
    alpha_min = next((index for index, count in enumerate(histogram) if count), 0)
    alpha_max = 255 - next(
        (index for index, count in enumerate(reversed(histogram)) if count), 255
    )
    transparent_pixels = sum(histogram[:255])
    opaque_pixels = histogram[255]
    if alpha_min >= 255 or transparent_pixels <= 0:
        raise RuntimeError("No transparent background pixels were produced.")
    if alpha_max <= 0 or opaque_pixels <= 0:
        raise RuntimeError("No opaque subject pixels remain after background removal.")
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
        "model": "u2net",
        "decontaminate": True,
    }


def keep_mask_channel(keep_mask: Image.Image) -> Image.Image:
    if "A" in keep_mask.getbands():
        return keep_mask.getchannel("A")
    return keep_mask.convert("L")


def selection_crop_box(
    keep_mask: Image.Image, source_size: tuple[int, int]
) -> tuple[int, int, int, int]:
    mask = keep_mask_channel(keep_mask)
    if mask.size != source_size:
        raise KeepMaskError("Keep mask dimensions do not match the input image.")
    marked_bounds = mask.getbbox()
    if marked_bounds is None:
        raise KeepMaskError("Keep mask is empty.")
    return expand_selection_bounds(marked_bounds, source_size)


def expand_selection_bounds(
    marked_bounds: tuple[int, int, int, int], source_size: tuple[int, int]
) -> tuple[int, int, int, int]:
    left, top, right, bottom = marked_bounds
    marked_edge = max(right - left, bottom - top)
    context = max(
        round(marked_edge * SELECTION_CONTEXT_RATIO),
        round(max(source_size) * MIN_IMAGE_CONTEXT_RATIO),
        1,
    )
    return (
        max(0, left - context),
        max(0, top - context),
        min(source_size[0], right + context),
        min(source_size[1], bottom + context),
    )


def selection_crop_boxes(
    keep_mask: Image.Image, source_size: tuple[int, int]
) -> list[tuple[int, int, int, int]]:
    mask = keep_mask_channel(keep_mask)
    if mask.size != source_size:
        raise KeepMaskError("Keep mask dimensions do not match the input image.")
    crop_boxes: list[tuple[int, int, int, int]] = []
    working = mask.point([255 if value > 0 else 0 for value in range(256)])
    working_pixels = working.load()
    if working_pixels is None:
        raise CutoutProcessingError("Keep mask pixels are unavailable.")
    for y_position in range(source_size[1]):
        for x_position in range(source_size[0]):
            if working_pixels[x_position, y_position] != 255:
                continue
            ImageDraw.floodfill(working, (x_position, y_position), 128, thresh=0)
            component = working.point(
                [255 if value == 128 else 0 for value in range(256)]
            )
            crop_boxes.append(selection_crop_box(component, source_size))
            working = working.point(
                [0 if value == 128 else value for value in range(256)]
            )
            working_pixels = working.load()
            if working_pixels is None:
                raise CutoutProcessingError("Keep mask pixels are unavailable.")
    if not crop_boxes:
        raise KeepMaskError("Keep mask is empty.")
    return crop_boxes


def metadata_crop_boxes(
    regions_path: Path, keep_mask: Image.Image, source_size: tuple[int, int]
) -> list[tuple[int, int, int, int]]:
    if not regions_path.is_file():
        raise FileNotFoundError(f"Keep regions do not exist: {regions_path}")
    try:
        payload = json.loads(regions_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise KeepMaskError("Keep regions JSON is invalid.") from error
    if not isinstance(payload, dict):
        raise KeepMaskError("Keep regions payload is invalid.")
    regions = payload.get("regions")
    if (
        payload.get("version") != 1
        or payload.get("width") != source_size[0]
        or payload.get("height") != source_size[1]
        or not isinstance(regions, list)
        or not 0 < len(regions) <= MAX_SELECTION_REGIONS
    ):
        raise KeepMaskError("Keep regions metadata does not match the input image.")
    mask = keep_mask_channel(keep_mask)
    crop_boxes: list[tuple[int, int, int, int]] = []
    for region in regions:
        if (
            not isinstance(region, list)
            or len(region) != 4
            or any(type(value) is not int for value in region)
        ):
            raise KeepMaskError("Keep region bounds are invalid.")
        left, top, right, bottom = region
        if not (0 <= left < right <= source_size[0] and 0 <= top < bottom <= source_size[1]):
            raise KeepMaskError("Keep region bounds are outside the input image.")
        if mask.crop((left, top, right, bottom)).getbbox() is None:
            continue
        crop_box = expand_selection_bounds((left, top, right, bottom), source_size)
        if crop_box not in crop_boxes:
            crop_boxes.append(crop_box)
    if not crop_boxes:
        raise KeepMaskError("Keep regions do not contain any marked pixels.")
    return crop_boxes


def select_marked_foreground(
    removed: Image.Image, keep_mask: Image.Image
) -> tuple[Image.Image, dict[str, int]]:
    rgba = removed.convert("RGBA")
    mask = keep_mask_channel(keep_mask)
    if mask.size != rgba.size:
        raise RuntimeError("Keep mask dimensions do not match the input image.")
    marked_pixels = sum(mask.histogram()[1:])
    if marked_pixels <= 0:
        raise RuntimeError("Keep mask is empty.")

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
        raise CutoutProcessingError("Foreground selection pixels are unavailable.")
    selected_components = 0
    for y_position in range(work_size[1]):
        for x_position in range(work_size[0]):
            if marked_pixels_view[x_position, y_position] and working_pixels[x_position, y_position] == 255:
                ImageDraw.floodfill(working, (x_position, y_position), 128, thresh=0)
                selected_components += 1
    if selected_components <= 0:
        raise RuntimeError("Keep mask did not overlap a detected foreground subject.")

    selected_mask = working.point(
        [255 if value == 128 else 0 for value in range(256)]
    )
    if selected_mask.size != rgba.size:
        selected_mask = selected_mask.resize(rgba.size, Image.Resampling.NEAREST)
    selected_alpha = ImageChops.multiply(alpha, selected_mask)
    selected_pixels = sum(selected_alpha.histogram()[1:])
    if selected_pixels <= 0:
        raise RuntimeError("No marked foreground pixels remain after selection.")
    rgba.putalpha(selected_alpha)
    return rgba, {
        "markedPixels": marked_pixels,
        "selectedPixels": selected_pixels,
        "selectedComponents": selected_components,
    }


def process_image(
    input_path: Path,
    output_path: Path,
    keep_mask_path: Path | None,
    model_home: Path,
    keep_regions_path: Path | None = None,
    quality_mode: str = "fast",
    selection_mode: str = "brush",
    progress_path: Path | None = None,
) -> CutoutReport:
    configure_model_home(model_home)
    return process_cutout_image(
        input_path=input_path,
        output_path=output_path,
        keep_mask_path=keep_mask_path,
        model_home=model_home,
        keep_regions_path=keep_regions_path,
        quality_mode=parse_quality_mode(quality_mode),
        selection_mode=parse_selection_mode(selection_mode),
        progress_path=progress_path or output_path.parent / "cutout-progress.json",
        session_factory=create_session,
        remove_background=remove_background,
    )


def model_status(model_home: Path) -> ModelStatusPayload:
    hashes = approved_model_hashes()
    resolved_paths = model_paths(model_home)
    paths = ModelPaths(
        u2net=str(resolved_paths["u2net"]),
        samEncoder=str(resolved_paths["samEncoder"]),
        samDecoder=str(resolved_paths["samDecoder"]),
        birefnetGeneralLite=str(resolved_paths["birefnetGeneralLite"]),
    )
    models = ModelReadiness(
        u2net=sha256_matches(resolved_paths["u2net"], hashes["u2net"]),
        samEncoder=sha256_matches(resolved_paths["samEncoder"], hashes["samEncoder"]),
        samDecoder=sha256_matches(resolved_paths["samDecoder"], hashes["samDecoder"]),
        birefnetGeneralLite=sha256_matches(resolved_paths["birefnetGeneralLite"], hashes["birefnetGeneralLite"]),
    )
    return ModelStatusPayload(ok=all(models.values()), models=models, paths=paths)


def install_models(
    model_home: Path,
    quality: str,
    session_factory: Callable[[str], BaseSession] | None = None,
) -> None:
    configure_model_home(model_home)
    if quality not in ("precision", "fast", "all"):
        raise CutoutProcessingError(f"Unsupported model install quality: {quality}")
    names = []
    if quality in ("fast", "all"):
        names.append("u2net")
    if quality in ("precision", "all"):
        names.extend(["sam", "birefnet-general-lite"])
    if session_factory is not None:
        for name in names:
            session_factory(name)
        return
    hashes = approved_model_hashes()
    paths = model_paths(model_home)
    for name in names:
        for key in SESSION_MODEL_KEYS[name]:
            path = paths[key]
            if path.is_file() and not sha256_matches(path, hashes[key]):
                path.unlink()
        new_session(name)
        if not session_models_ready(model_home, name):
            raise CutoutProcessingError(f"Downloaded model integrity verification failed: {name}")


@app.command()
def main(
    input_path: Path | None = typer.Option(None, "--input", exists=False),
    output_path: Path | None = typer.Option(None, "--output"),
    keep_mask_path: Path | None = typer.Option(None, "--keep-mask"),
    keep_regions_path: Path | None = typer.Option(None, "--keep-regions"),
    model_home: Path = typer.Option(..., "--model-home"),
    quality: str = typer.Option("fast", "--quality"),
    selection: str = typer.Option("brush", "--selection"),
    progress_path: Path | None = typer.Option(None, "--progress"),
    decontaminate: bool = typer.Option(False, "--decontaminate"),
    install_model: bool = typer.Option(False, "--install-model"),
    status: bool = typer.Option(False, "--status"),
) -> None:
    configure_model_home(model_home)
    if status:
        payload = model_status(model_home)
        if quality == "precision":
            payload["ok"] = payload["models"]["samEncoder"] and payload["models"]["samDecoder"] and payload["models"]["birefnetGeneralLite"]
        elif quality == "fast":
            payload["ok"] = payload["models"]["u2net"]
        typer.echo(json.dumps(payload, ensure_ascii=False))
        raise typer.Exit(code=0 if payload["ok"] else 1)
    if install_model:
        install_models(model_home, quality)
        payload = model_status(model_home)
        if quality == "precision":
            payload["ok"] = payload["models"]["samEncoder"] and payload["models"]["samDecoder"] and payload["models"]["birefnetGeneralLite"]
        elif quality == "fast":
            payload["ok"] = payload["models"]["u2net"]
        typer.echo(json.dumps(payload, ensure_ascii=False))
        raise typer.Exit(code=0 if payload["ok"] else 1)
    if not decontaminate:
        raise typer.BadParameter("--decontaminate is required for the approved quality path.")
    if input_path is None or output_path is None:
        raise typer.BadParameter("--input and --output are required.")
    if selection == "brush" and keep_mask_path is None:
        raise typer.BadParameter("--keep-mask is required for brush selection.")
    report = process_image(
        input_path,
        output_path,
        keep_mask_path,
        model_home,
        keep_regions_path,
        quality,
        selection,
        progress_path,
    )
    typer.echo(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    app()
