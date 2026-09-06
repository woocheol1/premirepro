#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.13"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"
ARTIFACT_DIR = (
    REPO_ROOT
    / "harnesses"
    / "premiere-agent-runtime-qa"
    / "runs"
    / "subtitle-managed-srt-latest"
)


def inject_harness() -> str:
    source = INDEX_JS.read_text(encoding="utf-8")
    hook = """
  window.__TFAgentManagedSrtHarness = {
    state: state,
    setWorkspaceTab: setWorkspaceTab,
    setToolDetail: setToolDetail,
    setSubtitleStagePanel: setSubtitleStagePanel,
    refreshSubtitleActionAvailability: refreshSubtitleActionAvailability,
    activateSubtitleReviewSource: activateSubtitleReviewSource,
    setNode: function (value) { node = value; },
    openModal: openSubtitleTimelineSrtModal,
    closeModal: closeSubtitleTimelineSrtModal
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise RuntimeError("Unable to inject the managed SRT QA hook.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def cep_mock_script() -> str:
    return """
(() => {
  window.__managedSrtHostCalls = [];
  window.__managedSrtContext = {
    projectPath: "C:/Fixture/브랜드 필름.prproj",
    projectName: "브랜드 필름.prproj",
    activeSequence: {
      sequenceID: "managed-sequence",
      sequenceKey: "id:managed-sequence",
      name: "메인 01"
    }
  };
  window.__adobe_cep__ = {
    getSystemPath: () => "",
    evalScript: (script, callback) => {
      const match = String(script || "").match(/^PremiereAgent\\.([^(]+)\\((.*)\\)$/);
      const name = match ? match[1] : "";
      window.__managedSrtHostCalls.push(name);
      const data = name === "getContext" ? window.__managedSrtContext : {};
      callback(JSON.stringify({ ok: true, data }));
    }
  };
})();
"""


def seed_panel(page) -> None:
    page.evaluate(
        """() => {
          const h = window.__TFAgentManagedSrtHarness;
          const files = Object.create(null);
          const watchers = Object.create(null);
          let clock = Date.now();
          const clean = (value) => String(value || '').replace(/\\\\/g, '/').replace(new RegExp('/+$'), '');
          const pathApi = {
            join: (...parts) => parts.map(clean).filter(Boolean).join('/').replace(new RegExp('/+', 'g'), '/'),
            dirname: (value) => { const text = clean(value); const index = text.lastIndexOf('/'); return index >= 0 ? text.slice(0, index) : ''; },
            basename: (value, extension) => { const text = clean(value); let name = text.slice(text.lastIndexOf('/') + 1); if (extension && name.endsWith(extension)) name = name.slice(0, -extension.length); return name; },
            extname: (value) => { const name = clean(value).slice(clean(value).lastIndexOf('/') + 1); const index = name.lastIndexOf('.'); return index > 0 ? name.slice(index) : ''; }
          };
          const fsApi = {
            statSync: (path) => {
              const key = clean(path);
              if (!Object.prototype.hasOwnProperty.call(files, key)) { const error = new Error('missing'); error.code = 'ENOENT'; throw error; }
              return { size: files[key].text.length, mtimeMs: files[key].mtimeMs };
            },
            readFileSync: (path) => fsApi.statSync(path) && files[clean(path)].text,
            writeFileSync: (path, value) => {
              const key = clean(path);
              files[key] = { text: String(value), mtimeMs: ++clock };
              if (watchers[key]) setTimeout(() => watchers[key](fsApi.statSync(key)), 0);
            },
            existsSync: (path) => Object.prototype.hasOwnProperty.call(files, clean(path)),
            mkdirSync: () => {},
            watchFile: (path, options, listener) => { watchers[clean(path)] = listener; },
            unwatchFile: (path, listener) => { const key = clean(path); if (watchers[key] === listener) delete watchers[key]; }
          };
          h.setNode({
            available: true,
            fs: fsApi,
            path: pathApi,
            os: { homedir: () => 'C:/Fixture/Home' },
            childProcess: { spawn: () => ({ unref: () => {} }) }
          });
          window.__managedSrtFiles = files;
          window.__managedSrtWrite = (text) => fsApi.writeFileSync('C:/Fixture/브랜드-필름__메인-01__timeline-captions.srt', text);
          h.state.hostPremiere = true;
          h.state.subtitleSelectedSequenceKey = 'id:managed-sequence';
          h.state.subtitleSelectedSequenceID = 'managed-sequence';
          h.state.subtitleSelectedSequenceName = '메인 01';
          h.state.subtitleCurrentSequenceKey = 'id:managed-sequence';
          h.state.subtitleCurrentSequenceName = '메인 01';
          h.state.subtitleValidatedSequenceKey = 'id:managed-sequence';
          h.state.subtitleValidatedSequenceID = 'managed-sequence';
          h.state.subtitleTargetSequenceKey = 'id:managed-sequence';
          h.state.subtitleTargets = [{
            id: 'managed-target',
            sequenceID: 'managed-sequence',
            sequenceKey: 'id:managed-sequence',
            sequenceName: '메인 01',
            timelineStart: 0,
            timelineEnd: 10,
            duration: 10
          }];
          h.state.subtitleReviewStore.generated = { id: 'generated-result-kept' };
          h.setWorkspaceTab('tools');
          h.setToolDetail('subtitle');
          h.setSubtitleStagePanel('review');
          document.getElementById('subtitleDetail').classList.remove('sequence-workflow-pending');
          h.activateSubtitleReviewSource('timeline', { load: false });
          h.refreshSubtitleActionAvailability();
          document.getElementById('subtitleDetail').classList.remove('sequence-workflow-pending');
        }"""
    )


def verify_responsive_missing_file_modal(page) -> None:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    for width, height, label in ((375, 820, "mobile"), (768, 820, "tablet"), (1280, 900, "desktop")):
        page.set_viewport_size({"width": width, "height": height})
        page.locator("#refreshTimelineCaptionsButton").click()
        modal = page.locator("#subtitleTimelineSrtModal")
        expect(modal).to_be_visible()
        expect(page.locator("#subtitleTimelineSrtGuidance")).to_contain_text("내보내는 중은 아닙니다")
        expect(page.locator("#cancelSubtitleTimelineSrtWaitButton")).to_be_visible()
        expect(page.locator("#subtitleTimelineSrtPath")).to_contain_text("브랜드-필름__메인-01__timeline-captions.srt")
        expect(page.locator("#closeSubtitleTimelineSrtModalButton")).to_be_focused()
        expect(page.locator("main.shell")).to_have_attribute("inert", "")
        page.keyboard.press("Shift+Tab")
        expect(page.locator("#openSubtitleTimelineSrtFolderButton")).to_be_focused()
        page.keyboard.press("Tab")
        expect(page.locator("#closeSubtitleTimelineSrtModalButton")).to_be_focused()
        metrics = page.locator(".subtitle-timeline-srt-modal").evaluate(
            "(element) => { const rect = element.getBoundingClientRect(); return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }; }"
        )
        assert metrics["left"] >= 0 and metrics["right"] <= width + 1, metrics
        assert metrics["top"] >= 0 and metrics["bottom"] <= height + 1, metrics
        assert metrics["scrollWidth"] <= metrics["clientWidth"] + 1, metrics
        page.screenshot(path=ARTIFACT_DIR / f"{label}-missing-file-modal.png", full_page=False)
        page.locator("#closeSubtitleTimelineSrtModalButton").click()
        expect(modal).to_be_hidden()
        expect(page.locator("main.shell")).not_to_have_attribute("inert", "")
        expect(page.locator("#refreshTimelineCaptionsButton")).to_be_focused()


def verify_long_korean_and_escape(page) -> None:
    page.set_viewport_size({"width": 375, "height": 820})
    page.evaluate(
        """() => {
          const h = window.__TFAgentManagedSrtHarness;
          window.__managedSrtContext.projectPath = 'C:/Fixture/한글 브랜드 캠페인 최종 승인 프로젝트 이름이 매우 깁니다.prproj';
          window.__managedSrtContext.projectName = '한글 브랜드 캠페인 최종 승인 프로젝트 이름이 매우 깁니다.prproj';
          window.__managedSrtContext.activeSequence.name = '메인 인터뷰와 제품 설명을 함께 담은 아주 긴 시퀀스 이름';
          h.state.subtitleSelectedSequenceName = window.__managedSrtContext.activeSequence.name;
          h.state.subtitleCurrentSequenceName = window.__managedSrtContext.activeSequence.name;
        }"""
    )
    page.locator("#refreshTimelineCaptionsButton").click()
    modal = page.locator("#subtitleTimelineSrtModal")
    expect(modal).to_be_visible()
    expect(page.locator("#subtitleTimelineSrtProjectName")).to_contain_text("한글 브랜드 캠페인")
    expect(page.locator("#subtitleTimelineSrtSequenceName")).to_contain_text("아주 긴 시퀀스 이름")
    path_metrics = page.locator("#subtitleTimelineSrtPath").evaluate(
        "(element) => ({ scrollWidth: element.scrollWidth, clientWidth: element.clientWidth })"
    )
    assert path_metrics["scrollWidth"] <= path_metrics["clientWidth"] + 1, path_metrics
    page.screenshot(path=ARTIFACT_DIR / "mobile-long-korean-modal.png", full_page=False)
    page.keyboard.press("Escape")
    expect(modal).to_be_hidden()
    expect(page.locator("main.shell")).not_to_have_attribute("inert", "")
    expect(page.locator("#refreshTimelineCaptionsButton")).to_be_focused()
    page.evaluate(
        """() => {
          const h = window.__TFAgentManagedSrtHarness;
          window.__managedSrtContext.projectPath = 'C:/Fixture/브랜드 필름.prproj';
          window.__managedSrtContext.projectName = '브랜드 필름.prproj';
          window.__managedSrtContext.activeSequence.name = '메인 01';
          h.state.subtitleSelectedSequenceName = '메인 01';
          h.state.subtitleCurrentSequenceName = '메인 01';
        }"""
    )


def verify_wait_cancel_and_timeout(page) -> None:
    page.set_viewport_size({"width": 1280, "height": 900})
    page.locator("#refreshTimelineCaptionsButton").click()
    expect(page.locator("#subtitleReviewResultWorkspace")).to_be_hidden()
    expect(page.locator("#cancelSubtitleTimelineSrtWaitButton")).to_be_visible()
    page.wait_for_timeout(1100)
    expect(page.locator("#subtitleTimelineSrtGuidance")).to_contain_text(re.compile(r"0분 [1-2]초 경과"))
    page.screenshot(path=ARTIFACT_DIR / "desktop-waiting-modal.png", full_page=False)
    page.locator("#cancelSubtitleTimelineSrtWaitButton").click()
    expect(page.locator("#subtitleTimelineSrtGuidance")).to_contain_text("취소")
    expect(page.locator("#cancelSubtitleTimelineSrtWaitButton")).to_be_hidden()
    page.evaluate(
        """() => {
          window.__managedOriginalWait = window.TFAgentSubtitleManagedSrt.waitForSrtChange;
          window.TFAgentSubtitleManagedSrt.waitForSrtChange = () => {
            let timer;
            const promise = new Promise((resolve, reject) => {
              timer = setTimeout(() => {
                const error = new Error('관리 SRT 내보내기 대기 시간이 초과되었습니다.');
                error.code = 'TIMELINE_SRT_WAIT_TIMEOUT';
                reject(error);
              }, 30);
            });
            return { promise, cancel: () => clearTimeout(timer) };
          };
        }"""
    )
    page.locator("#waitSubtitleTimelineSrtButton").click()
    expect(page.locator("#subtitleTimelineSrtGuidance")).to_contain_text("초과", timeout=2000)
    expect(page.locator("#cancelSubtitleTimelineSrtWaitButton")).to_be_hidden()
    page.screenshot(path=ARTIFACT_DIR / "desktop-timeout-modal.png", full_page=False)
    page.evaluate(
        """() => {
          window.TFAgentSubtitleManagedSrt.waitForSrtChange = window.__managedOriginalWait;
          delete window.__managedOriginalWait;
        }"""
    )
    page.locator("#closeSubtitleTimelineSrtModalButton").click()


def verify_existing_file_load(page) -> None:
    page.evaluate(
        """() => window.__managedSrtWrite(
          '1\\n00:00:00,000 --> 00:00:01,500\\n첫 번째 자막\\n\\n' +
          '2\\n00:00:01,500 --> 00:00:03,000\\n두 번째 자막\\n'
        )"""
    )
    page.locator("#refreshTimelineCaptionsButton").click()
    expect(page.locator("#loadExistingSubtitleTimelineSrtButton")).to_be_visible()
    expect(page.locator("#waitSubtitleTimelineSrtButton")).to_have_text("덮어쓰기 대기 시작")
    expect(page.locator("#subtitleTimelineSrtFileState")).to_contain_text("bytes")
    page.screenshot(path=ARTIFACT_DIR / "desktop-existing-file-modal.png", full_page=False)
    page.locator("#loadExistingSubtitleTimelineSrtButton").click()
    expect(page.locator("#subtitleTimelineSrtModal")).to_be_hidden()
    expect(page.locator("#subtitlePreview [data-subtitle-preview-row]")).to_have_count(2)
    expect(page.locator("#subtitleReviewResultWorkspace")).to_be_visible()
    kept = page.evaluate("() => window.__TFAgentManagedSrtHarness.state.subtitleReviewStore.generated.id")
    assert kept == "generated-result-kept", kept
    calls = page.evaluate("() => window.__managedSrtHostCalls")
    assert "readSequenceCaptions" not in calls, calls
    page.screenshot(path=ARTIFACT_DIR / "desktop-managed-srt-loaded.png", full_page=False)


def verify_overwrite_wait(page) -> None:
    page.locator("#refreshTimelineCaptionsButton").click()
    page.locator("#waitSubtitleTimelineSrtButton").click()
    expect(page.locator("#cancelSubtitleTimelineSrtWaitButton")).to_be_visible()
    page.evaluate(
        """() => {
          window.__managedSrtWrite('1\\n00:00:00,000 --> 00:00:00,500\\n작성 중\\n');
          setTimeout(() => window.__managedSrtWrite('1\\n00:00:00,000 --> 00:00:02,000\\n최종 덮어쓰기 자막\\n'), 100);
        }"""
    )
    expect(page.locator("#subtitleTimelineSrtModal")).to_be_hidden(timeout=5000)
    expect(page.locator("#subtitlePreview [data-subtitle-preview-row]")).to_have_count(1)
    expect(page.locator("#subtitlePreview")).to_contain_text("최종 덮어쓰기 자막")
    page.screenshot(path=ARTIFACT_DIR / "desktop-overwrite-loaded.png", full_page=False)


def main() -> None:
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:8765")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.add_init_script(cep_mock_script())
        page.route(
            "**/index.js",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body=inject_harness(),
            ),
        )
        page.goto(f"{base_url}/index.html")
        page.wait_for_load_state("networkidle")
        page.wait_for_function("window.__TFAgentManagedSrtHarness && window.__TFAgentManagedSrtHarness.state")
        seed_panel(page)
        verify_responsive_missing_file_modal(page)
        verify_long_korean_and_escape(page)
        verify_wait_cancel_and_timeout(page)
        page.set_viewport_size({"width": 1280, "height": 900})
        verify_existing_file_load(page)
        verify_overwrite_wait(page)
        browser.close()


if __name__ == "__main__":
    main()
