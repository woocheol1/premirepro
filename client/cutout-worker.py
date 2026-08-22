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
from pathlib import Path

import typer
from PIL import Image, ImageChops, ImageDraw, ImageOps
from rembg import new_session, remove


app = typer.Typer(add_completion=False, pretty_exceptions_enable=False)
MAX_SELECTION_EDGE = 1024


def configure_model_home(model_home: Path) -> None:
    model_home.mkdir(parents=True, exist_ok=True)
    os.environ["U2NET_HOME"] = str(model_home)
    os.environ["REMBG_HOME"] = str(model_home)


def write_json_atomic(path: Path, payload: dict[str, object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(path.suffix + ".partial")
    partial.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    os.replace(partial, path)


def alpha_report(output_path: Path, result: Image.Image) -> dict[str, object]:
    rgba = result.convert("RGBA")
    alpha = rgba.getchannel("A")
    alpha_min, alpha_max = alpha.getextrema()
    histogram = alpha.histogram()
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


def select_marked_foreground(
    removed: Image.Image, keep_mask: Image.Image
) -> tuple[Image.Image, dict[str, int]]:
    rgba = removed.convert("RGBA")
    mask = keep_mask.convert("L")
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
    foreground = alpha.point(lambda value: 255 if value > 8 else 0)
    marked = mask.point(lambda value: 255 if value > 0 else 0)
    if work_size != rgba.size:
        foreground = foreground.resize(work_size, Image.Resampling.NEAREST)
        marked = marked.resize(work_size, Image.Resampling.NEAREST)

    working = foreground.copy()
    working_pixels = working.load()
    marked_pixels_view = marked.load()
    selected_components = 0
    for y_position in range(work_size[1]):
        for x_position in range(work_size[0]):
            if marked_pixels_view[x_position, y_position] and working_pixels[x_position, y_position] == 255:
                ImageDraw.floodfill(working, (x_position, y_position), 128, thresh=0)
                selected_components += 1
    if selected_components <= 0:
        raise RuntimeError("Keep mask did not overlap a detected foreground subject.")

    selected_mask = working.point(lambda value: 255 if value == 128 else 0)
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
    input_path: Path, output_path: Path, keep_mask_path: Path, model_home: Path
) -> dict[str, object]:
    if not input_path.is_file():
        raise FileNotFoundError(f"Input image does not exist: {input_path}")
    if input_path.resolve() == output_path.resolve():
        raise ValueError("Output path must be different from the input path.")
    configure_model_home(model_home)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    partial = output_path.with_suffix(".partial.png")
    try:
        with Image.open(input_path) as opened:
            source = ImageOps.exif_transpose(opened).convert("RGBA")
        session = new_session("u2net")
        removed = remove(
            source,
            session=session,
            alpha_matting=False,
            alpha_matting_foreground_threshold=240,
            alpha_matting_background_threshold=10,
            alpha_matting_erode_size=10,
            post_process_mask=False,
            decontaminate=True,
        )
        if not isinstance(removed, Image.Image):
            raise RuntimeError("Background removal did not return an image.")
        if not keep_mask_path.is_file():
            raise FileNotFoundError(f"Keep mask does not exist: {keep_mask_path}")
        with Image.open(keep_mask_path) as opened_mask:
            removed, selection_stats = select_marked_foreground(removed, opened_mask)
        report = alpha_report(output_path, removed)
        report.update(selection_stats)
        removed.convert("RGBA").save(partial, format="PNG", optimize=True)
        os.replace(partial, output_path)
        report_path = output_path.with_suffix(output_path.suffix + ".json")
        write_json_atomic(report_path, report)
        return report
    finally:
        if partial.exists():
            partial.unlink()


@app.command()
def main(
    input_path: Path | None = typer.Option(None, "--input", exists=False),
    output_path: Path | None = typer.Option(None, "--output"),
    keep_mask_path: Path | None = typer.Option(None, "--keep-mask"),
    model_home: Path = typer.Option(..., "--model-home"),
    decontaminate: bool = typer.Option(False, "--decontaminate"),
    install_model: bool = typer.Option(False, "--install-model"),
    status: bool = typer.Option(False, "--status"),
) -> None:
    configure_model_home(model_home)
    model_path = model_home / "models" / "u2net" / "u2net.onnx"
    if status:
        payload = {"ok": model_path.is_file(), "modelPath": str(model_path), "model": "u2net"}
        typer.echo(json.dumps(payload, ensure_ascii=False))
        raise typer.Exit(code=0 if payload["ok"] else 1)
    if install_model:
        new_session("u2net")
        typer.echo(json.dumps({"ok": model_path.is_file(), "modelPath": str(model_path)}, ensure_ascii=False))
        raise typer.Exit(code=0 if model_path.is_file() else 1)
    if not decontaminate:
        raise typer.BadParameter("--decontaminate is required for the approved quality path.")
    if input_path is None or output_path is None or keep_mask_path is None:
        raise typer.BadParameter("--input, --output, and --keep-mask are required.")
    report = process_image(input_path, output_path, keep_mask_path, model_home)
    typer.echo(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    app()
