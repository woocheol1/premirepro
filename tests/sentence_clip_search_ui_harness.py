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
from sentence_clip_qa_metrics import run_orientation_qa


class StartupState(TypedDict):
    ready: bool
    title: str
    message: str


def main(
    url: Annotated[str, typer.Option()],
    evidence_dir: Annotated[Path, typer.Option()],
) -> None:
    evidence = evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    landscape_thumbnail = (
        "data:image/svg+xml;charset=utf-8,"
        "%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'%3E"
        "%3Crect width='640' height='360' fill='%23242829'/%3E"
        "%3Crect x='210' y='66' width='220' height='228' rx='20' fill='%23f2f0ea'/%3E"
        "%3Crect x='250' y='24' width='140' height='76' rx='18' fill='%2356c7d8'/%3E"
        "%3C/svg%3E"
    )
    portrait_thumbnail = (
        "data:image/svg+xml;charset=utf-8,"
        "%3Csvg xmlns='http://www.w3.org/2000/svg' width='360' height='640' viewBox='0 0 360 640'%3E"
        "%3Crect width='360' height='640' fill='%23242829'/%3E"
        "%3Crect x='70' y='146' width='220' height='348' rx='20' fill='%23f2f0ea'/%3E"
        "%3Crect x='110' y='84' width='140' height='96' rx='18' fill='%2356c7d8'/%3E"
        "%3C/svg%3E"
    )
    pexels_items = [
        {
            "id": index,
            "width": 1080 if index % 2 == 0 else 1920,
            "height": (2336 if index % 4 == 2 else 1920) if index % 2 == 0 else 1080,
            "duration": 8,
            "url": f"https://www.pexels.com/video/{index}/",
            "image": portrait_thumbnail if index % 2 == 0 else landscape_thumbnail,
            "user": {"name": "Pexels QA"},
            "video_files": [
                {
                    "id": index * 10,
                    "quality": "sd",
                    "file_type": "video/mp4",
                    "width": 360 if index % 2 == 0 else 640,
                    "height": 640 if index % 2 == 0 else 360,
                    "link": f"https://video.test/pexels-{index}-sd.mp4",
                },
                {
                    "id": index * 10 + 1,
                    "quality": "hd",
                    "file_type": "video/mp4",
                    "width": 1080 if index % 2 == 0 else 1920,
                    "height": (2336 if index % 4 == 2 else 1920) if index % 2 == 0 else 1080,
                    "link": f"https://video.test/pexels-{index}-hd.mp4",
                },
            ],
        }
        for index in range(1, 161)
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
                    "width": 360 if index % 2 == 0 else 640,
                    "height": 640 if index % 2 == 0 else 360,
                    "thumbnail": portrait_thumbnail if index % 2 == 0 else landscape_thumbnail,
                },
                "large": {
                    "url": f"https://video.test/pixabay-{index}-large.mp4",
                    "width": 1080 if index % 2 == 0 else 1920,
                    "height": 1920 if index % 2 == 0 else 1080,
                    "thumbnail": portrait_thumbnail if index % 2 == 0 else landscape_thumbnail,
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
            r"""window.process = { platform: "win32", env: {} };
            window.require = name => {
              if (name === "fs") return { existsSync: () => false, mkdirSync: () => {}, readFileSync: () => "", writeFileSync: () => {}, readdirSync: () => [], statSync: () => ({ size: 0, mtime: new Date(0) }) };
              if (name === "path") return { sep: "/", join: (...parts) => parts.filter(Boolean).join("/"), resolve: (...parts) => parts.filter(Boolean).join("/").replace(/\\/g, "/"), isAbsolute: value => /^(?:[A-Za-z]:[\\/]|\/)/.test(String(value || "")), relative: (base, target) => String(target || "").replace(String(base || "").replace(/[\\\/]$/, "") + "/", ""), dirname: value => String(value || "").replace(/[\\\/][^\\\/]*$/, ""), basename: value => String(value || "").split(/[\\\/]/).pop() || "", extname: value => { const match = String(value || "").match(/(\.[^.]*)$/); return match ? match[1] : ""; } };
              if (name === "os") return { tmpdir: () => "C:/Temp", homedir: () => "C:/Fixture" };
              if (name === "buffer") return { Buffer: Uint8Array };
              return {};
            };
            window.localStorage.setItem(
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
            params = parse_qs(urlparse(route.request.url).query)
            orientation = params.get("orientation", ["all"])[0]
            items = {
                "portrait": pexels_items[1::2],
                "landscape": pexels_items[0::2],
                "all": pexels_items,
            }.get(orientation, pexels_items)
            limit = int(params.get("per_page", ["80"])[0])
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"videos": items[:limit]}))

        def fulfill_pixabay(route: Route) -> None:
            requested_urls.append(route.request.url)
            params = parse_qs(urlparse(route.request.url).query)
            limit = int(params.get("per_page", ["200"])[0])
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"hits": pixabay_items[:limit]}))

        _ = page.route("https://api.pexels.com/**", fulfill_pexels)
        _ = page.route("https://pixabay.com/api/videos/**", fulfill_pixabay)
        _ = page.route(
            "https://video.test/**",
            lambda route: route.fulfill(status=200, content_type="video/mp4", body=b""),
        )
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
        assert page.locator('[data-media-orientation-choice="landscape"]').get_attribute("aria-pressed") == "true"
        page.locator("#mediaSentenceWorkspaceTab").click()
        assert page.locator('[data-sentence-clip-orientation-choice="landscape"]').get_attribute("aria-pressed") == "true"
        page.locator('[data-sentence-clip-orientation-choice="all"]').click()

        assert page.locator("#sentenceClipResultList").text_content() == "검색 결과가 여기에 표시됩니다."
        assert page.locator("#sentenceClipCapacity").text_content() == "Pexels 80 · Pixabay 200"
        assert page.locator("#sentenceClipCardViewButton").get_attribute("aria-pressed") == "true"
        sentence = "여행용 작은 병에 샴푸를 나눠 담는 모습"
        page.locator("#sentenceClipSearchInput").fill(sentence)
        page.locator("#searchSentenceClipsButton").click()
        _ = page.wait_for_function(
            "() => document.getElementById('sentenceClipStatus').textContent.includes('동영상 280개')"
        )

        result_list = page.locator("#sentenceClipResultList")
        virtual_total = int(result_list.get_attribute("data-virtual-total") or "0")
        initial_mounted = int(result_list.get_attribute("data-virtual-mounted-items") or "0")
        assert virtual_total == 280
        assert 0 < initial_mounted < virtual_total
        assert page.locator(".sentence-clip-virtual-batch").count() == 12
        assert page.locator(".sentence-clip-result-row").first.locator(".media-card-actions button").count() == 4
        assert page.locator("#sentenceClipSearchInput").input_value() == sentence
        request_params = [parse_qs(urlparse(request_url).query) for request_url in requested_urls]
        assert any(params.get("per_page") == ["80"] for params in request_params)
        assert any(params.get("per_page") == ["200"] for params in request_params)
        assert not any("api.unsplash.com" in request_url for request_url in requested_urls)

        _ = result_list.evaluate("element => { element.scrollTop = element.scrollHeight; }")
        _ = page.wait_for_function(
            """() => {
              const batches = document.querySelectorAll('.sentence-clip-virtual-batch');
              return batches[0].dataset.virtualMounted === 'false'
                && batches[batches.length - 1].dataset.virtualMounted === 'true';
            }"""
        )
        assert int(result_list.get_attribute("data-virtual-mounted-items") or "0") < virtual_total
        _ = result_list.evaluate("element => { element.scrollTop = 0; }")
        _ = page.wait_for_function(
            "() => document.querySelector('.sentence-clip-virtual-batch').dataset.virtualMounted === 'true'"
        )

        orientation_qa = run_orientation_qa(page, evidence, requested_urls)

        assert not console_errors, console_errors
        assert not page_errors, page_errors
        _ = (evidence / "qa-result.json").write_text(
            json.dumps(
                {
                    "passed": True,
                    "totalCount": virtual_total,
                    "orientationTotalCount": orientation_qa.orientation_total,
                    "manualPortraitCount": orientation_qa.manual_portrait_count,
                    "initialMountedCount": initial_mounted,
                    "requestedUrls": requested_urls,
                    "layouts": orientation_qa.layouts,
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
