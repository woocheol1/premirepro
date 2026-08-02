#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import json
import shutil
import subprocess
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Page, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / ".omo" / "evidence" / "media-search-hover-20260802"
KOREAN_IME_CEF_FLAG = "--disable-features=TSFImeSupport"
KOREAN_IME_GUIDE: dict[str, object] = {
    "issue": "Adobe CEP-3029",
    "symptom": "한글 조합 중 마지막 음절이 입력칸에 표시되지 않고 다음 키 입력 후에야 반영됨",
    "cause": "Premiere CEP 12의 Chromium TSF 입력 경로에서 발생하는 조합 문자열 마무리 문제",
    "improvements": [
        "검색 입력은 type=text와 inputmode=search를 사용",
        "input 및 Enter 처리는 compositionend까지 미루고 isComposing/keyCode 229를 무시",
        "메인 CEP 패널 CEFCommandLine에서 TSFImeSupport를 비활성화해 IMM32 경로 사용",
        "CEF 실행 옵션 적용을 위해 Premiere Pro를 완전히 종료한 뒤 다시 실행",
    ],
    "manifestFlag": KOREAN_IME_CEF_FLAG,
    "restartRequired": True,
    "references": [
        "https://community.adobe.com/questions-729/korean-ime-problem-in-cep-12-panel-1419911",
        "https://chromium.googlesource.com/chromium/src/+/c301827d24af4b3f60178b09db6c8c1f61ad5829/ui/base/ui_base_features.cc",
    ],
}


def verify_korean_ime_configuration() -> dict[str, object]:
    manifest = (ROOT / "CSXS" / "manifest.xml").read_text(encoding="utf-8")
    manifest_configured = f"<Parameter>{KOREAN_IME_CEF_FLAG}</Parameter>" in manifest
    assert manifest_configured, "main CEP panel must select the IMM32 fallback for Adobe CEP-3029"
    return {**KOREAN_IME_GUIDE, "manifestConfigured": manifest_configured}


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def create_preview_fixture() -> None:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg is required to generate the hover-preview QA fixture")
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            ffmpeg,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=320x180:rate=24",
            "-t",
            "6",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(EVIDENCE / "preview.mp4"),
        ],
        check=True,
    )
    subprocess.run(
        [
            ffmpeg,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-ss",
            "0.25",
            "-i",
            str(EVIDENCE / "preview.mp4"),
            "-frames:v",
            "1",
            str(EVIDENCE / "poster.jpg"),
        ],
        check=True,
    )


def init_script(base_url: str) -> str:
    result = {
        "id": "qa-video-1",
        "provider": "pexels",
        "mediaType": "video",
        "title": "Hover preview QA",
        "author": "TF Agent QA",
        "width": 320,
        "height": 180,
        "thumbnailUrl": base_url + "/.omo/evidence/media-search-hover-20260802/poster.jpg",
        "previewUrl": base_url + "/.omo/evidence/media-search-hover-20260802/preview.mp4",
        "downloadUrl": base_url + "/.omo/evidence/media-search-hover-20260802/preview.mp4",
        "sourceUrl": "https://example.invalid/video/qa-video-1",
        "attribution": "QA fixture",
        "authorUrl": "",
    }
    results = [
        {**result, "id": f"qa-video-{index}", "title": f"Hover preview QA {index}"}
        for index in range(1, 5)
    ]
    gif_results = [
        {
            **result,
            "id": f"qa-gif-{index}",
            "mediaType": "gif",
            "title": f"GIF hover preview QA {index}",
            "previewUrl": base_url + "/.omo/evidence/media-search-hover-20260802/poster.jpg",
            "downloadUrl": base_url + "/.omo/evidence/media-search-hover-20260802/poster.jpg",
        }
        for index in range(1, 5)
    ]
    stored = {
        "version": 2,
        "activeProjectKey": "project-unsaved",
        "projects": {
            "project-unsaved": {
                "activeType": "video",
                "providerFilter": "all",
                "types": {
                    "video": {
                        "mediaType": "video",
                        "query": "hover preview",
                        "providerFilter": "all",
                        "page": 1,
                        "results": results,
                        "statusText": "QA video result",
                        "statusError": False,
                    },
                    "gif": {
                        "mediaType": "gif",
                        "query": "gif hover preview",
                        "providerFilter": "all",
                        "page": 1,
                        "results": gif_results,
                        "statusText": "QA GIF result",
                        "statusError": False,
                    }
                },
            }
        },
    }
    return """(() => {
      localStorage.setItem('premiereAgent.mediaSearch', %s);
      localStorage.setItem('premiereAgent.mediaApiKeys', JSON.stringify({pixabay:'qa-pixabay-key'}));
      const ok = data => JSON.stringify({ok:true,data});
      window.__adobe_cep__ = {
        getSystemPath: () => '',
        evalScript: (source, callback) => callback(ok({}))
      };
    })();""" % json.dumps(json.dumps(stored, ensure_ascii=False))


def pixabay_animation_payload(base_url: str) -> dict[str, object]:
    return {
        "total": 4,
        "totalHits": 4,
        "hits": [
            {
                "id": 9000 + index,
                "pageURL": f"https://pixabay.com/videos/qa-animation-{index}/",
                "tags": f"Refreshed GIF animation {index}",
                "user": "TF Agent QA",
                "videos": {
                    "large": {
                        "url": base_url + "/.omo/evidence/media-search-hover-20260802/preview.mp4",
                        "width": 320,
                        "height": 180,
                        "thumbnail": base_url + "/.omo/evidence/media-search-hover-20260802/poster.jpg",
                    },
                    "tiny": {
                        "url": base_url + "/.omo/evidence/media-search-hover-20260802/preview.mp4",
                        "width": 320,
                        "height": 180,
                        "thumbnail": base_url + "/.omo/evidence/media-search-hover-20260802/poster.jpg",
                    },
                },
            }
            for index in range(1, 5)
        ],
    }


def verify_hover_preview(page: Page, width: int, screenshot_prefix: str = "hover") -> dict[str, object]:
    page.set_viewport_size({"width": width, "height": 820})
    card = page.locator("#mediaResultGrid .media-card").first
    card.hover()
    page.wait_for_selector(".media-video-previewing .media-card-hover-video")
    page.wait_for_function(
        """() => {
          const video = document.querySelector('.media-card-hover-video');
          return video && !video.paused && video.currentTime > 0.08;
        }"""
    )
    seek = page.locator(".media-card-video-seek")
    box = seek.bounding_box()
    assert box, "video seek control is not visible"
    assert seek.evaluate("element => getComputedStyle(element).cursor") == "default"
    page.mouse.click(box["x"] + (box["width"] * 0.7), box["y"] + (box["height"] / 2))
    page.wait_for_function(
        """() => {
          const video = document.querySelector('.media-card-hover-video');
          return video && video.duration > 0 && video.currentTime / video.duration > 0.62 && video.currentTime / video.duration < 0.82;
        }"""
    )
    metric = page.eval_on_selector(
        ".media-card-hover-video",
        "video => ({paused: video.paused, muted: video.muted, currentTime: video.currentTime, duration: video.duration, readyState: video.readyState})",
    )
    metric["seekValue"] = seek.input_value()
    metric["seekText"] = seek.get_attribute("aria-valuetext")
    metric["width"] = width
    page.screenshot(path=EVIDENCE / f"{screenshot_prefix}-{width}.png")
    page.locator("#mediaSearchInput").hover()
    page.locator("#mediaSearchInput").focus()
    page.wait_for_function("() => !document.querySelector('.media-card-hover-video')")
    assert page.locator(".media-card-hover-video").count() == 0
    return metric


def set_media_size(page: Page, value: int) -> None:
    page.locator("#mediaCardSizeRange").evaluate(
        "(input, value) => { input.value = String(value); input.dispatchEvent(new Event('input', { bubbles: true })); }",
        value,
    )


def verify_sparse_card_widths(page: Page, selected_size: int = 232) -> dict[str, float]:
    page.set_viewport_size({"width": 1280, "height": 820})
    page.locator("#mediaCardViewButton").click()
    set_media_size(page, selected_size)
    measurements: dict[str, float] = {}
    distributions: dict[str, dict[str, object]] = {}
    for count in (4, 3, 2, 1):
        cards = page.locator("#mediaResultGrid .media-card")
        while cards.count() > count:
            cards.last.evaluate("card => card.remove()")
        width = cards.first.evaluate("card => card.getBoundingClientRect().width")
        measurements[str(count)] = width
        distributions[str(count)] = page.locator("#mediaResultGrid").evaluate(
            "grid => {"
            "const style = getComputedStyle(grid);"
            "const gridRect = grid.getBoundingClientRect();"
            "const cards = Array.from(grid.querySelectorAll(':scope > .media-card'));"
            "const rects = cards.map(card => card.getBoundingClientRect());"
            "const usableLeft = gridRect.left + grid.clientLeft + parseFloat(style.paddingLeft);"
            "const usableRight = gridRect.left + grid.clientLeft + grid.clientWidth - parseFloat(style.paddingRight);"
            "const round = value => Math.round(value * 100) / 100;"
            "return {"
            "left: round(rects[0].left - usableLeft),"
            "right: round(usableRight - rects[rects.length - 1].right),"
            "gaps: rects.slice(1).map((rect, index) => round(rect.left - rects[index].right))"
            "};"
            "}"
        )
        page.screenshot(path=EVIDENCE / f"card-count-{count}-1280.png")
    assert all(abs(width - selected_size) <= 1 for width in measurements.values()), (
        f"media cards expanded instead of keeping the selected {selected_size}px width",
        measurements,
    )
    for count, distribution in distributions.items():
        assert abs(float(distribution["left"]) - float(distribution["right"])) <= 1, (
            "unused width must be balanced outside the media-card group",
            count,
            distribution,
        )
        assert all(abs(float(gap) - 8) <= 1 for gap in distribution["gaps"]), (
            "media cards must keep the design-system 8px internal gap",
            count,
            distribution,
        )
    return measurements


def verify_korean_ime_input(page: Page, selector: str, screenshot_name: str) -> dict[str, str]:
    field = page.locator(selector)
    field.wait_for(state="visible")
    field.fill("")
    field.focus()
    session = page.context.new_cdp_session(page)
    session.send(
        "Input.imeSetComposition",
        {"text": "단", "selectionStart": 1, "selectionEnd": 1},
    )
    first_value = field.input_value()
    session.send(
        "Input.imeSetComposition",
        {"text": "단어", "selectionStart": 2, "selectionEnd": 2},
    )
    completed_value = field.input_value()
    assert first_value == "단", (selector, first_value)
    assert completed_value == "단어", (selector, completed_value)
    page.screenshot(path=EVIDENCE / screenshot_name)
    field.press("Escape")
    session.detach()
    return {"selector": selector, "firstValue": first_value, "completedValue": completed_value}


def verify_hidden_korean_ime_input(page: Page, selector: str) -> dict[str, str]:
    values = page.locator(selector).evaluate(
        "field => {"
        "field.value = '';"
        "field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }));"
        "field.value = '단';"
        "field.dispatchEvent(new InputEvent('input', { bubbles: true, data: '단', inputType: 'insertCompositionText', isComposing: true }));"
        "const firstValue = field.value;"
        "field.value = '단어';"
        "field.dispatchEvent(new InputEvent('input', { bubbles: true, data: '어', inputType: 'insertCompositionText', isComposing: true }));"
        "const completedValue = field.value;"
        "field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '단어' }));"
        "return { firstValue, completedValue };"
        "}"
    )
    assert values["firstValue"] == "단", (selector, values)
    assert values["completedValue"] == "단어", (selector, values)
    return {"selector": selector, **values}


def main() -> None:
    ime_report = verify_korean_ime_configuration()
    create_preview_fixture()
    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    errors: list[str] = []
    observations: list[dict[str, object]] = []
    gif_observations: list[dict[str, object]] = []
    ime_observations: list[dict[str, str]] = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                channel="chrome",
                headless=True,
                args=[KOREAN_IME_CEF_FLAG],
            )
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.set_default_timeout(5000)
            base_url = f"http://127.0.0.1:{server.server_port}"
            page.add_init_script(init_script(base_url))
            page.route("**/favicon.ico", lambda route: route.fulfill(status=204))
            page.route(
                "https://pixabay.com/api/videos/**",
                lambda route: route.fulfill(json=pixabay_animation_payload(base_url)),
            )
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
            page.goto(base_url + "/client/index.html", wait_until="networkidle")
            page.wait_for_selector("body.app-ready")
            page.locator("#mediaToolButton").click()
            page.wait_for_selector("#mediaResultGrid .media-card")
            assert page.locator('[data-media-type="video"][aria-pressed="true"]').count() == 1
            assert page.locator("#mediaResultGrid .media-card").count() == 4
            assert page.locator("#mediaResultGrid").evaluate("grid => grid.classList.contains('view-card')")

            sparse_widths = verify_sparse_card_widths(page)
            page.reload(wait_until="networkidle")
            page.wait_for_selector("body.app-ready")
            page.locator("#mediaToolButton").click()
            page.wait_for_selector("#mediaResultGrid .media-card")

            set_media_size(page, 176)
            small_height = page.locator("#mediaResultGrid .media-card-thumb").first.evaluate("element => element.getBoundingClientRect().height")
            set_media_size(page, 320)
            large_height = page.locator("#mediaResultGrid .media-card-thumb").first.evaluate("element => element.getBoundingClientRect().height")
            assert large_height > small_height + 80, (small_height, large_height)
            for width in (1280, 768, 375):
                page.locator("#mediaCardViewButton").click()
                set_media_size(page, 232)
                observations.append(verify_hover_preview(page, width))
                page.locator("#mediaListViewButton").click()
                set_media_size(page, 240)
                assert page.locator("#mediaResultGrid").evaluate("grid => grid.classList.contains('view-list')")
                assert page.locator("#mediaListViewButton").get_attribute("aria-pressed") == "true"
                layout = page.evaluate("() => ({ viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth })")
                assert layout["documentWidth"] <= layout["viewport"], layout
                assert layout["bodyWidth"] <= layout["viewport"], layout
                page.screenshot(path=EVIDENCE / f"list-{width}.png")

            page.set_viewport_size({"width": 768, "height": 820})
            page.locator("#mediaCardViewButton").click()
            page.locator("[data-media-add-index='0']").focus()
            page.wait_for_selector(".media-video-previewing .media-card-hover-video")
            page.wait_for_function("() => document.querySelector('.media-card-hover-video').currentTime > 0.08")
            seek = page.locator(".media-card-video-seek")
            seek.focus()
            seek.press("Home")
            home_time = page.locator(".media-card-hover-video").evaluate("video => video.currentTime")
            assert home_time < 0.2, home_time
            seek.press("PageUp")
            page.wait_for_function("() => { const video = document.querySelector('.media-card-hover-video'); return video.currentTime / video.duration > 0.08; }")
            page.screenshot(path=EVIDENCE / "focus-768.png")
            page.locator("#mediaSearchInput").focus()
            page.wait_for_function("() => !document.querySelector('.media-card-hover-video')")

            page.locator("#mediaListViewButton").click()
            set_media_size(page, 256)
            page.reload(wait_until="networkidle")
            page.wait_for_selector("body.app-ready")
            page.locator("#mediaToolButton").click()
            page.wait_for_selector("#mediaResultGrid.view-list .media-card")
            assert page.locator("#mediaCardSizeRange").input_value() == "256"
            assert page.locator("#mediaListViewButton").get_attribute("aria-pressed") == "true"
            page.locator("#mediaArchiveViewButton").click()
            assert page.locator("#mediaResultGrid.view-list.empty").count() == 1
            assert page.locator(".media-display-footer").is_visible()
            assert page.locator("#mediaCardSizeRange").input_value() == "256"
            page.locator("#mediaSearchViewButton").click()
            page.locator('[data-media-type="photo"]').click()
            assert page.locator("#mediaResultGrid.view-list.empty").count() == 1
            assert page.locator(".media-display-footer").is_visible()

            page.set_viewport_size({"width": 768, "height": 820})
            ime_observations.append(verify_korean_ime_input(page, "#mediaSearchInput", "ime-media-768.png"))
            page.locator("#libraryToolButton").click()
            ime_observations.append(verify_korean_ime_input(page, "#librarySearchInput", "ime-library-768.png"))
            page.locator("#projectMediaToolButton").click()
            ime_observations.append(verify_korean_ime_input(page, "#projectMediaSearchInput", "ime-project-media-768.png"))
            page.locator("#ttsToolButton").click()
            page.locator('[data-tts-subtab="voice"]').click()
            ime_observations.append(verify_korean_ime_input(page, "#ttsVoiceSearchInput", "ime-tts-768.png"))
            page.locator("#subtitleToolButton").click()
            ime_observations.append(verify_hidden_korean_ime_input(page, "#subtitleWordSearchInput"))

            page.locator("#mediaToolButton").click()
            page.locator("#mediaSearchViewButton").click()
            page.locator('[data-media-type="gif"]').click()
            page.wait_for_selector("#mediaResultGrid .media-card")
            page.wait_for_function(
                "() => document.querySelector('#mediaResultGrid .media-card strong')?.textContent?.startsWith('Refreshed GIF animation')"
            )
            assert page.locator('[data-media-type="gif"][aria-pressed="true"]').count() == 1
            assert page.locator("#mediaResultGrid .media-card").count() == 4
            for width in (1280, 768, 375):
                page.locator("#mediaCardViewButton").click()
                set_media_size(page, 232)
                gif_observations.append(verify_hover_preview(page, width, "gif-card"))
                page.locator("#mediaListViewButton").click()
                gif_observations.append(verify_hover_preview(page, width, "gif-list"))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)

    assert not errors, errors
    (EVIDENCE / "observations.json").write_text(
        json.dumps(observations, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    ime_report["observations"] = ime_observations
    (EVIDENCE / "korean-ime-guide.json").write_text(
        json.dumps(ime_report, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps({"status": "PASS", "sparseWidths": sparse_widths, "observations": observations, "gif": gif_observations, "ime": ime_observations, "koreanIme": ime_report}, ensure_ascii=False))


if __name__ == "__main__":
    main()
