from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import TypedDict
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import Page


class LayoutMetrics(TypedDict):
    viewport: int
    documentWidth: int
    panelWidth: int
    panelScrollWidth: int
    listWidth: int
    listScrollWidth: int
    actionsTop: float
    thumbBottom: float
    cardColumnCount: int
    cardWidth: float
    thumbRatio: float
    thumbRatioSpread: float
    sourceRatio: float
    buttonOverflowCount: int
    objectFit: str
    mediaOrientation: str


class NamedLayoutMetrics(LayoutMetrics):
    name: str


@dataclass(frozen=True, slots=True)
class CaptureRequest:
    evidence: Path
    mode: str
    orientation: str


@dataclass(frozen=True, slots=True)
class OrientationQaResult:
    layouts: tuple[NamedLayoutMetrics, ...]
    orientation_total: int
    manual_portrait_count: int


def capture_layout_samples(page: Page, request: CaptureRequest) -> list[NamedLayoutMetrics]:
    layouts: list[NamedLayoutMetrics] = []
    for width, height, viewport_name in (
        (1280, 900, "desktop"),
        (768, 900, "tablet"),
        (375, 760, "mobile"),
    ):
        page.set_viewport_size({"width": width, "height": height})
        page.locator(".sentence-clip-result-row").first.scroll_into_view_if_needed()
        metrics_handle = page.evaluate_handle(
            """() => {
              const root = document.documentElement;
              const panel = document.getElementById('mediaSentenceWorkspacePanel');
              const list = document.getElementById('sentenceClipResultList');
              const rows = [...list.querySelectorAll('.sentence-clip-result-row')];
              const firstRow = rows[0];
              const actions = firstRow.querySelector('.media-card-actions');
              const buttons = [...actions.querySelectorAll('button')];
              const thumb = firstRow.querySelector('.media-card-thumb');
              const image = thumb.querySelector('img');
              const firstTop = firstRow.getBoundingClientRect().top;
              const thumbRect = thumb.getBoundingClientRect();
              const thumbRatios = rows.slice(0, 8).map(row => {
                const rect = row.querySelector('.media-card-thumb').getBoundingClientRect();
                return rect.width / Math.max(1, rect.height);
              });
              root.dataset.qaViewport = String(root.clientWidth);
              root.dataset.qaDocumentWidth = String(root.scrollWidth);
              panel.dataset.qaClientWidth = String(panel.clientWidth);
              panel.dataset.qaScrollWidth = String(panel.scrollWidth);
              list.dataset.qaClientWidth = String(list.clientWidth);
              list.dataset.qaScrollWidth = String(list.scrollWidth);
              firstRow.dataset.qaActionsTop = String(actions.getBoundingClientRect().top);
              firstRow.dataset.qaThumbBottom = String(thumbRect.bottom);
              firstRow.dataset.qaColumnCount = String(rows.filter(row => Math.abs(row.getBoundingClientRect().top - firstTop) < 1).length);
              firstRow.dataset.qaCardWidth = String(firstRow.getBoundingClientRect().width);
              firstRow.dataset.qaThumbRatio = String(thumbRect.width / Math.max(1, thumbRect.height));
              firstRow.dataset.qaThumbRatioSpread = String(Math.max(...thumbRatios) - Math.min(...thumbRatios));
              firstRow.dataset.qaSourceRatio = String(Number(firstRow.dataset.mediaWidth) / Math.max(1, Number(firstRow.dataset.mediaHeight)));
              firstRow.dataset.qaButtonOverflow = String(buttons.filter(button => button.scrollWidth > button.clientWidth + 1 || button.scrollHeight > button.clientHeight + 1).length);
              firstRow.dataset.qaObjectFit = getComputedStyle(image).objectFit;
            }"""
        )
        metrics_handle.dispose()
        root = page.locator("html")
        panel = page.locator("#mediaSentenceWorkspacePanel")
        result_list = page.locator("#sentenceClipResultList")
        first_row = page.locator(".sentence-clip-result-row").first
        layout: LayoutMetrics = {
            "viewport": int(root.get_attribute("data-qa-viewport") or "0"),
            "documentWidth": int(root.get_attribute("data-qa-document-width") or "0"),
            "panelWidth": int(panel.get_attribute("data-qa-client-width") or "0"),
            "panelScrollWidth": int(panel.get_attribute("data-qa-scroll-width") or "0"),
            "listWidth": int(result_list.get_attribute("data-qa-client-width") or "0"),
            "listScrollWidth": int(result_list.get_attribute("data-qa-scroll-width") or "0"),
            "actionsTop": float(first_row.get_attribute("data-qa-actions-top") or "0"),
            "thumbBottom": float(first_row.get_attribute("data-qa-thumb-bottom") or "0"),
            "cardColumnCount": int(first_row.get_attribute("data-qa-column-count") or "0"),
            "cardWidth": float(first_row.get_attribute("data-qa-card-width") or "0"),
            "thumbRatio": float(first_row.get_attribute("data-qa-thumb-ratio") or "0"),
            "thumbRatioSpread": float(first_row.get_attribute("data-qa-thumb-ratio-spread") or "0"),
            "sourceRatio": float(first_row.get_attribute("data-qa-source-ratio") or "0"),
            "buttonOverflowCount": int(first_row.get_attribute("data-qa-button-overflow") or "0"),
            "objectFit": first_row.get_attribute("data-qa-object-fit") or "",
            "mediaOrientation": first_row.get_attribute("data-media-orientation") or "",
        }
        assert layout["documentWidth"] <= layout["viewport"]
        assert layout["panelScrollWidth"] <= layout["panelWidth"]
        assert layout["listScrollWidth"] <= layout["listWidth"]
        assert layout["buttonOverflowCount"] == 0
        assert layout["mediaOrientation"] == request.orientation
        is_card = request.mode == "card"
        if is_card:
            if request.orientation == "portrait":
                assert abs(layout["thumbRatio"] - (9 / 16)) <= 0.03
                assert layout["thumbRatioSpread"] <= 0.01
            else:
                assert abs(layout["thumbRatio"] - layout["sourceRatio"]) <= 0.03
            if width <= 620:
                assert layout["cardColumnCount"] == 1
        else:
            assert layout["objectFit"] == "contain"
            if width <= 620:
                assert layout["actionsTop"] >= layout["thumbBottom"] - 1
        _ = page.screenshot(
            path=request.evidence / f"sentence-clip-{request.orientation}-{request.mode}-{viewport_name}.png",
            full_page=False,
        )
        layouts.append({"name": f"{request.orientation}-{request.mode}-{viewport_name}", **layout})
    return layouts


def run_orientation_qa(page: Page, evidence: Path, requested_urls: list[str]) -> OrientationQaResult:
    result_list = page.locator("#sentenceClipResultList")
    page.locator('[data-sentence-clip-orientation-choice="portrait"]').click()
    assert page.locator('[data-sentence-clip-orientation-choice="portrait"]').get_attribute("aria-pressed") == "true"
    requested_urls.clear()
    page.locator("#searchSentenceClipsButton").click()
    _ = page.wait_for_function(
        "() => document.getElementById('sentenceClipStatus').textContent.includes('세로형 동영상 180개')"
    )
    orientation_total = int(result_list.get_attribute("data-virtual-total") or "0")
    assert orientation_total == 180
    assert int(result_list.get_attribute("data-virtual-mounted-items") or "0") < orientation_total
    request_params = [parse_qs(urlparse(request_url).query) for request_url in requested_urls]
    assert any(params.get("orientation") == ["portrait"] for params in request_params)
    assert not any(
        params.get("orientation")
        for request_url, params in zip(requested_urls, request_params, strict=True)
        if "pixabay.com/api/videos" in request_url
    )
    portrait_layouts = capture_layout_samples(
        page,
        CaptureRequest(evidence=evidence, mode="card", orientation="portrait"),
    )
    page.locator("#sentenceClipListViewButton").click()
    portrait_layouts.extend(
        capture_layout_samples(
            page,
            CaptureRequest(evidence=evidence, mode="list", orientation="portrait"),
        )
    )
    page.locator("#sentenceClipCardViewButton").click()
    page.locator('[data-sentence-clip-orientation-choice="landscape"]').click()
    assert page.locator('[data-sentence-clip-orientation-choice="landscape"]').get_attribute("aria-pressed") == "true"
    requested_urls.clear()
    page.locator("#searchSentenceClipsButton").click()
    _ = page.wait_for_function(
        "() => document.getElementById('sentenceClipStatus').textContent.includes('가로형 동영상 180개')"
    )
    landscape_layouts = capture_layout_samples(
        page,
        CaptureRequest(evidence=evidence, mode="card", orientation="landscape"),
    )
    assert portrait_layouts[0]["cardColumnCount"] > landscape_layouts[0]["cardColumnCount"]
    assert portrait_layouts[0]["cardWidth"] < landscape_layouts[0]["cardWidth"]
    page.locator("#sentenceClipListViewButton").click()
    landscape_layouts.extend(
        capture_layout_samples(
            page,
            CaptureRequest(evidence=evidence, mode="list", orientation="landscape"),
        )
    )
    page.locator("#mediaManualWorkspaceTab").click()
    page.locator('[data-media-type="video"]').click()
    page.locator('[data-media-orientation-choice="portrait"]').click()
    assert page.locator('[data-media-orientation-choice="portrait"]').get_attribute("aria-pressed") == "true"
    page.locator("#mediaSearchInput").fill("여행용 샴푸 소분")
    requested_urls.clear()
    page.locator("#searchMediaButton").click()
    _ = page.wait_for_function(
        "() => document.getElementById('mediaSearchStatus').textContent.includes('27개 결과')"
    )
    media_grid = page.locator("#mediaResultGrid")
    manual_portrait_count = page.locator(
        '#mediaResultGrid .media-card[data-media-orientation="portrait"]'
    ).count()
    assert manual_portrait_count == 27
    request_params = [parse_qs(urlparse(request_url).query) for request_url in requested_urls]
    assert any(params.get("orientation") == ["portrait"] for params in request_params)
    page.set_viewport_size({"width": 1019, "height": 432})
    _ = media_grid.evaluate(
        """grid => {
          const buttons = [...grid.querySelectorAll('.media-card-actions button')];
          grid.dataset.qaButtonOverflow = String(buttons.filter(button => button.scrollWidth > button.clientWidth + 1 || button.scrollHeight > button.clientHeight + 1).length);
          grid.dataset.qaObjectFit = getComputedStyle(grid.querySelector('.media-card-thumb img')).objectFit;
        }"""
    )
    assert int(media_grid.get_attribute("data-qa-button-overflow") or "0") == 0
    assert media_grid.get_attribute("data-media-orientation-filter") == "portrait"
    _ = page.screenshot(path=evidence / "media-manual-portrait-1019x432.png", full_page=False)
    page.locator("#mediaListViewButton").click()
    assert media_grid.get_attribute("data-qa-object-fit") == "contain"
    _ = page.screenshot(path=evidence / "media-manual-portrait-list-1019x432.png", full_page=False)
    return OrientationQaResult(
        layouts=tuple(portrait_layouts + landscape_layouts),
        orientation_total=orientation_total,
        manual_portrait_count=manual_portrait_count,
    )
