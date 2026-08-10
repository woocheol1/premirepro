import base64
import io
import json
import math
import os
import socket
import subprocess
import time
import urllib.request
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = ROOT / "client" / "index.js"
EVIDENCE = ROOT / ".omo" / "evidence" / "library-audio-preview-20260810"


def available_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return int(probe.getsockname()[1])


def audio_data_url(duration: float, frequency: float, pattern: int, extension: str) -> str:
    sample_rate = 22050
    frames = bytearray()
    for index in range(int(sample_rate * duration)):
        second = index / sample_rate
        segment = int(second * (5 + pattern))
        envelope = (0.18 + 0.72 * abs(math.sin(second * math.pi * (0.7 + pattern * 0.13))))
        if segment % (3 + pattern) == 0:
            envelope *= 0.22
        sample = math.sin(2 * math.pi * frequency * second) * envelope
        frames.extend(int(max(-1, min(1, sample)) * 32767).to_bytes(2, "little", signed=True))
    output = io.BytesIO()
    with wave.open(output, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes(bytes(frames))
    audio_bytes = output.getvalue()
    mime = "audio/wav"
    if extension == "mp3":
        converted = subprocess.run(
            [
                "ffmpeg.exe",
                "-nostdin",
                "-loglevel",
                "error",
                "-i",
                "pipe:0",
                "-vn",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "128k",
                "-f",
                "mp3",
                "pipe:1",
            ],
            input=audio_bytes,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            check=True,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        audio_bytes = converted.stdout
        mime = "audio/mpeg"
    return f"data:{mime};base64," + base64.b64encode(audio_bytes).decode("ascii")


def inject_harness(source: str) -> str:
    hook = "\n".join((
        "  window.__TFAgentLibraryAudioHarness = {",
        "    state: state,",
        "    libraryAssetButton: libraryAssetButton,",
        "    hydrateLibraryAudioWaveforms: hydrateLibraryAudioWaveforms,",
        "    applyLibraryViewSettings: applyLibraryViewSettings,",
        "    updateLibraryViewSettings: updateLibraryViewSettings,",
        "    stopAllLibraryCardAudioPreviews: stopAllLibraryCardAudioPreviews",
        "  };",
    ))
    marker = "\n})();"
    if marker not in source:
        raise RuntimeError("Unable to inject the Library audio QA hook.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def wait_for_server(url: str) -> None:
    deadline = time.time() + 20
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url + "/__tf_agent_preview_health", timeout=1) as response:
                if response.status == 200:
                    return
        except Exception:
            time.sleep(0.15)
    raise RuntimeError("Development preview server did not become ready.")


def seed_cards(page, sources: list[dict[str, str]]) -> None:
    page.evaluate(
        "\n".join((
            "sources => {",
            "  const h = window.__TFAgentLibraryAudioHarness;",
            "  const detail = document.querySelector('#libraryDetail');",
            "  const grid = document.querySelector('#libraryAssetGrid');",
            "  document.querySelectorAll('.tool-detail').forEach(node => node.classList.remove('active'));",
            "  detail.classList.add('active');",
            "  h.state.libraryThumbSize = 220;",
            "  h.state.libraryViewMode = 'thumb';",
            "  h.state.libraryAudioWaveforms = {};",
            "  h.state.libraryAudioPreviewPositions = {};",
            "  h.updateLibraryViewSettings();",
            "  const assets = sources.map((source, index) => ({",
            "    path: source.url,",
            "    name: ['호흡이 있는 내레이션', '짧은 효과음', '인터뷰 응답'][index],",
            "    relativePath: ['Voice/호흡이 있는 내레이션.mp3', 'SFX/짧은 효과음.wav', 'Voice/인터뷰 응답.wav'][index],",
            "    ext: source.ext,",
            "    kind: 'audio',",
            "    size: 74820 + index * 1200,",
            "    modifiedAt: '2026-08-10T12:00:0' + index + '.000Z'",
            "  }));",
            "  grid.innerHTML = '';",
            "  grid.classList.remove('empty', 'has-library-state', 'view-list');",
            "  assets.forEach(asset => grid.appendChild(h.libraryAssetButton(asset)));",
            "  h.hydrateLibraryAudioWaveforms(assets);",
            "}",
        )),
        sources,
    )
    page.wait_for_function(
        "() => document.querySelectorAll('.asset-card[data-kind=\"audio\"] .waveform-loading').length === 0"
    )


def audio_state(page, index: int) -> dict:
    return page.locator('.asset-card[data-kind="audio"]').nth(index).evaluate(
        "\n".join((
            "card => {",
            "  const media = card._libraryAudioMedia;",
            "  return {",
            "    currentTime: media ? media.currentTime : 0,",
            "    duration: media ? media.duration : 0,",
            "    paused: media ? media.paused : true,",
            "    playing: card.classList.contains('audio-previewing'),",
            "    complete: card.classList.contains('audio-preview-complete')",
            "  };",
            "}",
        ))
    )


def main() -> None:
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    port = available_port()
    base_url = f"http://127.0.0.1:{port}"
    creation_flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    server = subprocess.Popen(
        [
            "powershell.exe",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(ROOT / "start-dev-preview.ps1"),
            "-Serve",
            "-NoBrowser",
            "-Port",
            str(port),
        ],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=creation_flags,
    )
    observations = {}
    try:
        wait_for_server(base_url)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page_errors = []
            console_errors = []
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
            injected = inject_harness(INDEX_JS.read_text(encoding="utf-8"))
            page.route(
                "**/index.js",
                lambda route: route.fulfill(status=200, content_type="application/javascript", body=injected),
            )
            page.goto(base_url + "/index.html", wait_until="networkidle")
            page.locator("#libraryToolButton").click()
            sources = [
                {"url": audio_data_url(1.35, 196, 1, "mp3"), "ext": "mp3"},
                {"url": audio_data_url(2.1, 330, 2, "wav"), "ext": "wav"},
                {"url": audio_data_url(2.65, 247, 3, "wav"), "ext": "wav"},
            ]
            seed_cards(page, sources)
            cards = page.locator('.asset-card[data-kind="audio"]')
            assert cards.count() == 3
            assert page.locator(".asset-audio-waveform canvas").count() == 3
            assert page.locator(".asset-audio-replay-button").count() == 3
            page.screenshot(path=str(EVIDENCE / "audio-waveforms-1280.png"), full_page=True)

            first = cards.nth(0)
            first.hover()
            page.wait_for_timeout(700)
            first_probe = first.evaluate(
                "card => ({ classes: card.className, media: card._libraryAudioMedia ? { currentTime: card._libraryAudioMedia.currentTime, paused: card._libraryAudioMedia.paused, readyState: card._libraryAudioMedia.readyState, error: card._libraryAudioMedia.error ? card._libraryAudioMedia.error.code : 0 } : null })"
            )
            if not first_probe["media"] or first_probe["media"]["currentTime"] <= 0.22:
                raise RuntimeError("Initial hover playback did not advance: " + json.dumps(first_probe))
            page.locator("#librarySearchInput").hover()
            page.wait_for_function(
                "() => document.querySelector('.asset-card[data-kind=\"audio\"]')._libraryAudioMedia?.paused === true"
            )
            paused_at = audio_state(page, 0)["currentTime"]
            assert paused_at > 0.2
            first.hover()
            page.wait_for_function(
                "saved => document.querySelector('.asset-card[data-kind=\"audio\"]')._libraryAudioMedia?.currentTime > saved + 0.12",
                arg=paused_at,
            )
            resumed = audio_state(page, 0)["currentTime"]
            assert resumed >= paused_at
            page.locator("#librarySearchInput").hover()

            waveform = first.locator(".asset-audio-waveform")
            box = waveform.bounding_box()
            assert box
            page.mouse.click(box["x"] + box["width"] * 0.7, box["y"] + box["height"] * 0.5)
            page.wait_for_timeout(140)
            sought = audio_state(page, 0)
            assert 0.64 <= sought["currentTime"] / sought["duration"] <= 0.86

            second = cards.nth(1)
            second.hover()
            page.wait_for_function(
                "() => document.querySelectorAll('.asset-card.audio-previewing').length === 1 && document.querySelectorAll('.asset-card[data-kind=\"audio\"]')[1]._libraryAudioMedia?.currentTime > 0.12"
            )
            first_after_switch = audio_state(page, 0)
            assert first_after_switch["paused"] is True
            assert page.locator(".asset-card.audio-previewing").count() == 1
            page.locator("#librarySearchInput").hover()

            first.locator(".asset-audio-replay-button").click()
            page.wait_for_function(
                "() => { const media = document.querySelector('.asset-card[data-kind=\"audio\"]')._libraryAudioMedia; return media && !media.paused && media.currentTime < 0.45; }"
            )
            replay_state = audio_state(page, 0)
            assert replay_state["currentTime"] < 0.45
            page.wait_for_function(
                "() => document.querySelector('.asset-card[data-kind=\"audio\"]').classList.contains('audio-preview-complete')",
                timeout=4000,
            )
            ended = audio_state(page, 0)
            assert ended["paused"] is True
            assert ended["complete"] is True
            page.wait_for_timeout(180)
            ended_same_hover = audio_state(page, 0)
            assert ended_same_hover["paused"] is True
            assert ended_same_hover["playing"] is False
            assert ended_same_hover["currentTime"] >= ended_same_hover["duration"] - 0.08
            page.locator("#librarySearchInput").hover()
            first.hover()
            page.wait_for_function(
                "() => { const media = document.querySelector('.asset-card[data-kind=\"audio\"]')._libraryAudioMedia; return media && !media.paused && media.currentTime > 0.08 && media.currentTime < 0.55; }"
            )
            completed_rehover = audio_state(page, 0)
            assert completed_rehover["playing"] is True
            assert completed_rehover["currentTime"] < 0.55
            page.locator("#librarySearchInput").hover()

            page.evaluate(
                "() => { const h = window.__TFAgentLibraryAudioHarness; h.state.libraryViewMode = 'list'; h.applyLibraryViewSettings(); }"
            )
            page.wait_for_function(
                "() => document.querySelector('#libraryAssetGrid')?.classList.contains('view-list')"
            )
            list_waveform_widths = []
            list_hover_filename_widths = []
            for width in (1280, 768, 375):
                page.set_viewport_size({"width": width, "height": 760})
                page.wait_for_timeout(100)
                first_waveform_box = first.locator(".asset-audio-waveform").bounding_box()
                assert first_waveform_box
                assert first_waveform_box["width"] >= 120
                list_waveform_widths.append(round(first_waveform_box["width"]))
                first.hover()
                hover_actions = first.evaluate(
                    "card => { const filename = card.querySelector('.asset-action-filename'); const full = card.querySelector('.timeline-add-label-full'); const short = card.querySelector('.timeline-add-label-short'); return { filename: filename?.textContent || '', filenameWidth: filename?.getBoundingClientRect().width || 0, filenameDisplay: filename ? getComputedStyle(filename).display : 'none', fullDisplay: full ? getComputedStyle(full).display : 'none', shortDisplay: short ? getComputedStyle(short).display : 'none' }; }"
                )
                assert hover_actions["filename"] == "호흡이 있는 내레이션"
                assert hover_actions["filenameDisplay"] != "none"
                assert hover_actions["filenameWidth"] >= 20, json.dumps(
                    {"viewport": width, "hoverActions": hover_actions}, ensure_ascii=False
                )
                assert hover_actions["fullDisplay"] == "none"
                assert hover_actions["shortDisplay"] != "none"
                list_hover_filename_widths.append(round(hover_actions["filenameWidth"]))
                page.screenshot(path=str(EVIDENCE / f"audio-waveforms-list-hover-{width}.png"), full_page=True)
                page.locator("#librarySearchInput").hover()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

            observations = {
                "waveformCards": cards.count(),
                "pausedAt": round(paused_at, 3),
                "resumedAt": round(resumed, 3),
                "seekRatio": round(sought["currentTime"] / sought["duration"], 3),
                "singlePlayback": page.locator(".asset-card.audio-previewing").count() <= 1,
                "endedWithoutLoop": ended_same_hover["paused"] and not ended_same_hover["playing"],
                "completedRehoverRestarted": completed_rehover["playing"] and completed_rehover["currentTime"] < 0.55,
                "replayStartedNearZero": replay_state["currentTime"] < 0.45,
                "viewports": [1280, 768, 375],
                "listWaveformWidths": list_waveform_widths,
                "listHoverFilenameWidths": list_hover_filename_widths,
                "formats": [source["ext"] for source in sources],
                "pageErrors": page_errors,
                "consoleErrors": console_errors,
            }
            assert not page_errors
            assert not console_errors
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()
    (EVIDENCE / "observations.json").write_text(
        json.dumps(observations, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps(observations, ensure_ascii=False))


if __name__ == "__main__":
    main()
