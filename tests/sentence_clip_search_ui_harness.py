#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "playwright>=1.40",
#   "typer>=0.12",
# ]
# ///
# ─── How to run ───
# uv run tests/sentence_clip_search_ui_harness.py --url http://127.0.0.1:41737/index.html --evidence-dir .omo/evidence/sentence-clip-search-20260820

from __future__ import annotations

import json
from pathlib import Path
from typing import Annotated, TypedDict
from urllib.parse import parse_qs, urlparse

import typer
from playwright.sync_api import Route, sync_playwright


class StartupState(TypedDict):
    ready: bool
    title: str
    message: str


class LayoutMetrics(TypedDict):
    viewport: int
    documentWidth: int
    panelWidth: int
    panelScrollWidth: int
    listWidth: int
    listScrollWidth: int
    actionsTop: float
    thumbBottom: float


class NamedLayoutMetrics(LayoutMetrics):
    name: str


def main(
    url: Annotated[str, typer.Option()],
    evidence_dir: Annotated[Path, typer.Option()],
) -> None:
    evidence = evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    thumbnail = (
        "data:image/svg+xml;charset=utf-8,"
        "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 360'%3E"
        "%3Crect width='640' height='360' fill='%23242829'/%3E"
        "%3Crect x='210' y='66' width='220' height='228' rx='20' fill='%23f2f0ea'/%3E"
        "%3Crect x='250' y='24' width='140' height='76' rx='18' fill='%2356c7d8'/%3E"
        "%3C/svg%3E"
    )
    pexels_items = [
        {
            "id": index,
            "width": 1920,
            "height": 1080,
            "duration": 8,
            "url": f"https://www.pexels.com/video/{index}/",
            "image": thumbnail,
            "user": {"name": "Pexels QA"},
            "video_files": [
                {
                    "id": index * 10,
                    "quality": "sd",
                    "file_type": "video/mp4",
                    "width": 640,
                    "height": 360,
                    "link": f"https://video.test/pexels-{index}-sd.mp4",
                },
                {
                    "id": index * 10 + 1,
                    "quality": "hd",
                    "file_type": "video/mp4",
                    "width": 1920,
                    "height": 1080,
                    "link": f"https://video.test/pexels-{index}-hd.mp4",
                },
            ],
        }
        for index in range(1, 81)
    ]
    pixabay_items = [
        {
            "id": 10_000 + index,
            "pageURL": f"https://pixabay.com/videos/id-{10_000 + index}/",
            "tags": f"여행용 샴푸 소분 {index}",
            "user": "Pixabay QA",
            "duration": 7,
            "videos": {
                "tiny": {
                    "url": f"https://video.test/pixabay-{index}-tiny.mp4",
                    "width": 640,
                    "height": 360,
                    "thumbnail": thumbnail,
                },
                "large": {
                    "url": f"https://video.test/pixabay-{index}-large.mp4",
                    "width": 1920,
                    "height": 1080,
                    "thumbnail": thumbnail,
                },
            },
        }
        for index in range(1, 201)
    ]
    requested_urls: list[str] = []
    console_errors: list[str] = []
    page_errors: list[str] = []

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        _ = context.add_init_script(
            """window.localStorage.setItem(
              'premiereAgent.mediaApiKeys',
              JSON.stringify({ pexels: 'qa-pexels', unsplash: 'qa-unsplash', pixabay: 'qa-pixabay' })
            );"""
        )
        page = context.new_page()
        _ = page.on(
            "console",
            lambda message: console_errors.append(message.text)
            if message.type == "error"
            else None,
        )
        _ = page.on("pageerror", lambda error: page_errors.append(str(error)))

        def fulfill_pexels(route: Route) -> None:
            requested_urls.append(route.request.url)
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"videos": pexels_items}))

        def fulfill_pixabay(route: Route) -> None:
            requested_urls.append(route.request.url)
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"hits": pixabay_items}))

        _ = page.route("https://api.pexels.com/**", fulfill_pexels)
        _ = page.route("https://pixabay.com/api/videos/**", fulfill_pixabay)
        _ = page.goto(url, wait_until="networkidle")
        _ = page.wait_for_function(
            "() => document.body.classList.contains('app-ready') || document.getElementById('bootFallback').classList.contains('error')"
        )
        startup: StartupState = {
            "ready": "app-ready" in (page.locator("body").get_attribute("class") or "").split(),
            "title": page.locator("#bootFallbackTitle").text_content() or "",
            "message": page.locator("#bootFallbackMessage").text_content() or "",
        }
        assert startup["ready"], startup
        page.locator("#mediaToolButton").click()
        page.locator("#mediaSentenceWorkspaceTab").click()

        assert page.locator("#sentenceClipResultList").text_content() == "검색 결과가 여기에 리스트로 표시됩니다."
        assert page.locator("#sentenceClipCapacity").text_content() == "Pexels 80 · Pixabay 200"
        sentence = "여행용 작은 병에 샴푸를 나눠 담는 모습"
        page.locator("#sentenceClipSearchInput").fill(sentence)
        page.locator("#searchSentenceClipsButton").click()
        _ = page.wait_for_function(
            "() => document.getElementById('sentenceClipStatus').textContent.includes('동영상 280개')"
        )

        assert page.locator(".sentence-clip-result-row:not(.media-card-skeleton)").count() == 280
        assert page.locator(".sentence-clip-result-row").first.locator(".media-card-actions button").count() == 4
        assert page.locator("#sentenceClipSearchInput").input_value() == sentence
        request_params = [parse_qs(urlparse(request_url).query) for request_url in requested_urls]
        assert any(params.get("per_page") == ["80"] for params in request_params)
        assert any(params.get("per_page") == ["200"] for params in request_params)
        assert not any("api.unsplash.com" in request_url for request_url in requested_urls)

        layout_results: list[NamedLayoutMetrics] = []
        for width, height, name in (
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
                  const firstRow = list.querySelector('.sentence-clip-result-row');
                  const actions = firstRow.querySelector('.media-card-actions');
                  const thumb = firstRow.querySelector('.media-card-thumb');
                  root.dataset.qaViewport = String(root.clientWidth);
                  root.dataset.qaDocumentWidth = String(root.scrollWidth);
                  panel.dataset.qaClientWidth = String(panel.clientWidth);
                  panel.dataset.qaScrollWidth = String(panel.scrollWidth);
                  list.dataset.qaClientWidth = String(list.clientWidth);
                  list.dataset.qaScrollWidth = String(list.scrollWidth);
                  actions.dataset.qaTop = String(actions.getBoundingClientRect().top);
                  thumb.dataset.qaBottom = String(thumb.getBoundingClientRect().bottom);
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
                "actionsTop": float(first_row.locator(".media-card-actions").get_attribute("data-qa-top") or "0"),
                "thumbBottom": float(first_row.locator(".media-card-thumb").get_attribute("data-qa-bottom") or "0"),
            }
            assert layout["documentWidth"] <= layout["viewport"]
            assert layout["panelScrollWidth"] <= layout["panelWidth"]
            assert layout["listScrollWidth"] <= layout["listWidth"]
            if width <= 620:
                assert layout["actionsTop"] >= layout["thumbBottom"] - 1
            _ = page.screenshot(path=evidence / f"sentence-clip-{name}.png", full_page=False)
            layout_results.append({"name": name, **layout})

        assert not console_errors
        assert not page_errors
        _ = (evidence / "qa-result.json").write_text(
            json.dumps(
                {
                    "passed": True,
                    "rowCount": 280,
                    "requestedUrls": requested_urls,
                    "layouts": layout_results,
                    "consoleErrors": console_errors,
                    "pageErrors": page_errors,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        browser.close()


if __name__ == "__main__":
    typer.run(main)
