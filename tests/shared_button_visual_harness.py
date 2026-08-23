#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

# ─── How to run ───
# 1. Install uv: https://docs.astral.sh/uv/getting-started/installation/
# 2. Start the repository at http://127.0.0.1:5173.
# 3. Run: uv run tests/shared_button_visual_harness.py
# ──────────────────

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Final, TypedDict

from playwright.sync_api import Page, sync_playwright


class ButtonMetrics(TypedDict):
    height: float
    clientWidth: float
    scrollWidth: float
    clientHeight: float
    scrollHeight: float
    background: str
    border: str
    opacity: float
    outlineStyle: str
    outlineWidth: float
    clipped: bool


class LayoutMetrics(TypedDict):
    viewport: float
    documentWidth: float
    bodyWidth: float


class Observation(TypedDict):
    surface: str
    width: int
    buttons: dict[str, ButtonMetrics]
    layout: LayoutMetrics


@dataclass(frozen=True, slots=True)
class Surface:
    name: str
    target: str
    show: tuple[str, ...]
    hide: tuple[str, ...]
    buttons: tuple[str, ...]
    selected: tuple[str, str] | None
    hover: str
    focus: str
    disabled: str | None


ROOT: Final = Path(__file__).resolve().parents[1]
EVIDENCE: Final = ROOT / ".omo" / "evidence" / "shared-button-system-20260823"
URL: Final = "http://127.0.0.1:5173/client/index.html"
VIEWPORT_WIDTHS: Final = (1280, 768, 375)
SURFACES: Final = (
    Surface(
        "folder",
        "#utilityDetail",
        ("#utilityFolderPanel",),
        ("#utilityAudioPanel", "#utilityCutoutPanel"),
        (
            "#openUtilityOrganizationMethodButton",
            "#scanUtilityProjectButton",
            "#utilityFolderCriteriaTabButton",
            "#utilityFolderPreviewTabButton",
            "#previewUtilityOrganizationButton",
        ),
        ("#utilityFolderCriteriaTabButton", "#utilityFolderPreviewTabButton"),
        "#openUtilityOrganizationMethodButton",
        "#scanUtilityProjectButton",
        None,
    ),
    Surface(
        "audio",
        "#utilityDetail",
        ("#utilityAudioPanel",),
        ("#utilityFolderPanel", "#utilityCutoutPanel"),
        (
            "#refreshAudioSequencesButton",
            "#applyAudioSequenceButton",
            ".audio-speed-preset[data-audio-speed-preset='100']",
            ".audio-speed-preset[data-audio-speed-preset='90']",
            "#applyAudioSpeedPitchButton",
            "#toggleAudioPitchGuideButton",
        ),
        (
            ".audio-speed-preset[data-audio-speed-preset='100']",
            ".audio-speed-preset[data-audio-speed-preset='90']",
        ),
        "#refreshAudioSequencesButton",
        "#refreshAudioSequencesButton",
        None,
    ),
    Surface(
        "frame-ai",
        "#frameAiDetail",
        (),
        (),
        (
            "#addFrameAiReferenceButton",
            "#generateFrameAiImageButton",
            "#captureFrameAiSourceButton",
            "#addFrameAiImageButton",
        ),
        None,
        "#addFrameAiReferenceButton",
        "#captureFrameAiSourceButton",
        "#generateFrameAiImageButton",
    ),
    Surface(
        "media",
        "#mediaDetail",
        ("#mediaManualWorkspacePanel", "#mediaSearchPanel"),
        ("#mediaSentenceWorkspacePanel",),
        (
            "#mediaManualWorkspaceTab",
            "#mediaSentenceWorkspaceTab",
            "#mediaSearchViewButton",
            ".media-type-button[data-media-type='photo']",
            "#mediaOrientationFilter [data-media-orientation-choice='landscape']",
            "#searchMediaButton",
            "#mediaCardViewButton",
        ),
        ("#mediaManualWorkspaceTab", "#mediaSentenceWorkspaceTab"),
        "#mediaArchiveViewButton",
        "#searchMediaButton",
        None,
    ),
    Surface(
        "paste",
        "#pasteImageModal",
        ("#pasteImageModal",),
        (),
        (
            "#closePasteImageModalButton",
            "#refreshPasteImageCandidatesButton",
            "#addSelectedPasteImageButton",
        ),
        None,
        "#refreshPasteImageCandidatesButton",
        "#closePasteImageModalButton",
        "#addSelectedPasteImageButton",
    ),
)


def prepare_surface(page: Page, surface: Surface) -> None:
    page.evaluate(
        """config => {
          document.body.classList.add("app-ready");
          document.querySelector("#bootFallback").style.display = "none";
          document.querySelectorAll(".tool-detail").forEach(node => {
            node.classList.remove("active");
            node.style.display = "none";
          });
          const target = document.querySelector(config.target);
          target.classList.add("active");
          target.hidden = false;
          target.style.display = config.target === "#pasteImageModal" ? "grid" : "block";
          config.show.forEach(selector => {
            const node = document.querySelector(selector);
            node.hidden = false;
            node.style.display = selector === "#pasteImageModal" ? "grid" : "block";
          });
          config.hide.forEach(selector => {
            document.querySelector(selector).style.display = "none";
          });
        }""",
        {"target": surface.target, "show": surface.show, "hide": surface.hide},
    )


def button_metrics(page: Page, selector: str) -> ButtonMetrics:
    return page.locator(selector).first.evaluate(
        """node => {
          const css = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          return {
            height: rect.height,
            clientWidth: node.clientWidth,
            scrollWidth: node.scrollWidth,
            clientHeight: node.clientHeight,
            scrollHeight: node.scrollHeight,
            background: css.backgroundColor,
            border: css.borderColor,
            opacity: Number.parseFloat(css.opacity),
            outlineStyle: css.outlineStyle,
            outlineWidth: Number.parseFloat(css.outlineWidth),
            clipped: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1
          };
        }"""
    )


def verify_surface(page: Page, surface: Surface, width: int) -> Observation:
    # Given: the requested surface is visible at a representative panel width.
    page.set_viewport_size({"width": width, "height": 820})
    prepare_surface(page, surface)
    page.wait_for_timeout(180)

    # When: shared command metrics and interaction states are sampled.
    metrics: dict[str, ButtonMetrics] = {}
    for selector in surface.buttons:
        result = button_metrics(page, selector)
        assert 27.5 <= result["height"] <= 30.5, (surface.name, selector, result)
        assert not result["clipped"], (surface.name, width, selector, result)
        metrics[selector] = result

    if surface.selected is not None:
        active = button_metrics(page, surface.selected[0])
        inactive = button_metrics(page, surface.selected[1])
        assert active["background"] != inactive["background"] or active["border"] != inactive["border"]

    page.mouse.move(0, 0)
    page.wait_for_timeout(180)
    before_hover = button_metrics(page, surface.hover)
    page.locator(surface.hover).first.hover(force=True)
    page.wait_for_timeout(180)
    after_hover = button_metrics(page, surface.hover)
    assert before_hover["background"] != after_hover["background"] or before_hover["border"] != after_hover["border"], (
        surface.name,
        width,
        before_hover,
        after_hover,
    )

    page.keyboard.press("Tab")
    page.locator(surface.focus).first.focus()
    focused = button_metrics(page, surface.focus)
    assert focused["outlineStyle"] != "none" and focused["outlineWidth"] >= 1, (surface.name, width, focused)

    if surface.disabled is not None:
        disabled_before = button_metrics(page, surface.disabled)
        page.locator(surface.disabled).first.hover(force=True)
        page.wait_for_timeout(180)
        disabled_after = button_metrics(page, surface.disabled)
        assert disabled_before["opacity"] < 1
        assert disabled_before["background"] == disabled_after["background"]
        assert disabled_before["border"] == disabled_after["border"]

    layout: LayoutMetrics = page.evaluate(
        """() => ({
          viewport: innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth
        })"""
    )

    # Then: the controls remain dense, legible, stateful, and horizontally contained.
    assert layout["documentWidth"] <= layout["viewport"], (surface.name, width, layout)
    assert layout["bodyWidth"] <= layout["viewport"], (surface.name, width, layout)
    page.screenshot(path=EVIDENCE / f"{surface.name}-{width}.png", full_page=False)
    return {"surface": surface.name, "width": width, "buttons": metrics, "layout": layout}


def main() -> None:
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    observations: list[Observation] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 820})
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_selector("link[href*='button-system.css']", state="attached")
        page.wait_for_timeout(500)
        for surface in SURFACES:
            for width in VIEWPORT_WIDTHS:
                observations.append(verify_surface(page, surface, width))
        browser.close()

    metrics_path = EVIDENCE / "metrics.json"
    metrics_path.write_text(json.dumps(observations, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"status": "PASS", "observations": len(observations), "evidence": str(EVIDENCE)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
