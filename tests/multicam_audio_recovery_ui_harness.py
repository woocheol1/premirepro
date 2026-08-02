#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / ".omo" / "evidence" / "multicam-audio-recovery-20260801"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


def cep_script() -> str:
    return """(() => {
      const context = {
        sequenceKey: 'id:multicam-audio-recovery',
        sequenceID: 'multicam-audio-recovery',
        sequenceName: 'Interview timeline',
        sequenceEnd: 24,
        videoTracks: { count: 2, tracks: [{ index: 0, name: 'Camera A' }, { index: 1, name: 'Camera B' }] },
        audioTracks: {
          count: 2,
          ignoredTrackCount: 2,
          tracks: [
            { index: 1, name: 'Host voice', clipCount: 1, placedFileAudioClipCount: 1 },
            { index: 3, name: 'Guest voice', clipCount: 1, placedFileAudioClipCount: 1 }
          ]
        }
      };
      const ok = data => JSON.stringify({ ok: true, data });
      window.module = { exports: {} };
      const nodeModules = {
        fs: { existsSync: () => false, mkdirSync: () => {}, readFileSync: () => '', writeFileSync: () => {}, readdirSync: () => [] },
        path: {
          basename: value => String(value || '').split(/[\\\\/]/).pop(),
          dirname: value => String(value || '').replace(/[\\\\/][^\\\\/]*$/, ''),
          extname: value => (String(value || '').match(/(\\.[^.\\\\/]+)$/) || [''])[0],
          join: (...parts) => parts.filter(Boolean).join('/'),
          resolve: (...parts) => parts.filter(Boolean).join('/')
        },
        os: { homedir: () => '', tmpdir: () => '' },
        http: {}, https: {}, crypto: {}, child_process: {}, buffer: { Buffer: { from: () => new Uint8Array(), isBuffer: () => false } }
      };
      window.require = name => {
        if (Object.prototype.hasOwnProperty.call(nodeModules, name)) return nodeModules[name];
        throw new Error('No CommonJS module in the browser fixture: ' + name);
      };
      window.__adobe_cep__ = {
        getSystemPath: () => '',
        evalScript: (script, callback) => {
          const name = (String(script).match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/) || [])[1];
          if (name === 'listMulticamSequence') { callback(ok(context)); return; }
          if (name === 'analyzeMulticamSpeakers') {
            callback(ok({
              type: 'analyzeMulticamSpeakers',
              sequenceKey: context.sequenceKey,
              sequenceName: context.sequenceName,
              segments: [],
              warnings: [],
              engineStatus: 'Mapped audio track clip candidates collected for ffmpeg audio activity analysis.'
            }));
            return;
          }
          callback(ok({}));
        }
      };
    })();"""


def assert_no_overflow(page: Page, width: int) -> None:
    metrics = page.evaluate("""() => ({
      viewport: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      stepperWidth: document.getElementById('multicamWorkflowSteps').scrollWidth,
      stepperClientWidth: document.getElementById('multicamWorkflowSteps').clientWidth
    })""")
    assert metrics["viewport"] == width, metrics
    assert metrics["documentWidth"] <= width, metrics
    assert metrics["bodyWidth"] <= width, metrics
    assert metrics["stepperWidth"] <= metrics["stepperClientWidth"] + 1, metrics


def run(page: Page) -> None:
    page.locator("#multicamToolButton").click()
    page.locator("#refreshMulticamTracksButton").click()
    expect(page.locator("#multicamSequenceStatus")).to_contain_text("V2 / 파일 오디오 A2")
    expect(page.locator("#multicamTrackSummary")).to_contain_text("파일 오디오 2개")
    expect(page.locator("[data-multicam-speaker-field='audioTrackIndex']").first).to_have_value("1")
    expect(page.locator("[data-multicam-speaker-field='audioTrackIndex']").nth(1)).to_have_value("3")

    page.locator("#analyzeMulticamButton").click()
    expect(page.locator("#multicamStatus")).to_contain_text("생성된 컷 후보가 없습니다")
    expect(page.locator("#multicamStatus")).not_to_contain_text("멀티캠 상대 음량 분석 모듈을 불러오지 못했습니다")
    expect(page.locator("#multicamEngineStatus")).to_contain_text("신뢰할 수 있는 우세 화자 구간")

    EVIDENCE.mkdir(parents=True, exist_ok=True)
    for width in (1280, 768, 375):
        page.set_viewport_size({"width": width, "height": 820})
        assert_no_overflow(page, width)
        page.locator("#multicamWorkflowSteps").scroll_into_view_if_needed()
        page.screenshot(path=EVIDENCE / f"multicam-audio-recovery-{width}.png", full_page=True)


def main() -> None:
    audio_model = (ROOT / "client" / "multicam-audio-model.js").read_text(encoding="utf-8")
    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    page_errors: list[str] = []
    audio_load_count = 0

    def route_audio_model(route) -> None:
        nonlocal audio_load_count
        audio_load_count += 1
        route.fulfill(
            status=200,
            content_type="application/javascript; charset=utf-8",
            body="" if audio_load_count == 1 else audio_model,
        )

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.add_init_script(cep_script())
            page.route("**/client/multicam-audio-model.js*", route_audio_model)
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("console", lambda message: page_errors.append(message.text) if message.type == "error" else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html", wait_until="networkidle")
            page.wait_for_selector("body.app-ready")
            run(page)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)
    assert not page_errors, page_errors
    assert audio_load_count == 2, audio_load_count
    print(f"PASS multicam audio recovery UI; screenshots={EVIDENCE}")


if __name__ == "__main__":
    main()
