import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"


def inject_harness(index_js):
    source = index_js.read_text(encoding="utf-8")
    hook = """
  window.__TFAgentPasteHarness = {
    state: state,
    renderPasteImageCandidateList: renderPasteImageCandidateList,
    openPasteImageModal: openPasteImageModal,
    closePasteImageModal: closePasteImageModal,
    openPasteImagePreview: openPasteImagePreview,
    closePasteImagePreview: closePasteImagePreview,
    addSelectedPasteImageToTimeline: addSelectedPasteImageToTimeline,
    setHostJsonCall: function (handler) {
      hostJsonCall = handler;
    }
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise RuntimeError("Unable to inject TF agent paste test harness hook.")
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def seed_paste_candidates(page):
    page.evaluate(
        """() => {
          const h = window.__TFAgentPasteHarness;
          const now = Date.now();
          h.state.hostPremiere = true;
          h.state.pasteBusy = false;
          h.state.pasteLastError = "";
          h.state.pasteImageCandidates = Array.from({ length: 6 }, (_, index) => ({
            id: "candidate-" + index,
            path: "C:\\\\TFAgent\\\\Screenshots\\\\shot-" + (index + 1) + ".png",
            name: "shot-" + (index + 1) + ".png",
            createdAt: new Date(now - index * 1000).toISOString(),
            sourceLabel: "스크린샷"
          }));
          h.state.pasteSelectedCandidateId = "candidate-0";
          h.openPasteImageModal();
          h.renderPasteImageCandidateList();
        }"""
    )


def main():
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:5173")
    artifact_dir = Path(os.environ.get(
        "HARNESS_ARTIFACT_DIR",
        str(REPO_ROOT / "harnesses" / "premiere-agent-runtime-qa" / "runs" / "paste-ui-harness-latest")
    ))
    artifact_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 900, "height": 760})
        page.route(
            "**/client/index.js",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body=inject_harness(INDEX_JS),
            ),
        )
        page.goto(f"{base_url}/client/index.html")
        page.wait_for_load_state("networkidle")
        page.wait_for_function("window.__TFAgentPasteHarness && window.__TFAgentPasteHarness.state")

        seed_paste_candidates(page)
        expect(page.locator("#pasteImageModal")).to_be_visible()
        expect(page.locator(".paste-image-candidate-card")).to_have_count(6)
        expect(page.locator(".paste-image-candidate-preview")).to_have_count(6)

        page.locator(".paste-image-candidate-preview").nth(2).click()
        expect(page.locator("#pasteImagePreviewModal")).to_be_visible()
        expect(page.locator("#pasteImagePreviewImage")).to_have_attribute("src", re.compile(r"shot-3\.png"))
        assert page.evaluate("window.__TFAgentPasteHarness.state.pasteSelectedCandidateId") == "candidate-0"

        page.click("#closePasteImagePreviewButton")
        expect(page.locator("#pasteImagePreviewModal")).to_be_hidden()
        expect(page.locator("#pasteImageModal")).to_be_visible()
        assert page.evaluate("window.__TFAgentPasteHarness.state.pasteSelectedCandidateId") == "candidate-0"

        page.locator(".paste-image-candidate-card").nth(1).click()
        assert page.evaluate("window.__TFAgentPasteHarness.state.pasteSelectedCandidateId") == "candidate-1"
        page.screenshot(path=str(artifact_dir / "paste-modal-preview.png"), full_page=True)

        page.evaluate(
            """() => {
              window.__TFAgentPasteHarness.setHostJsonCall((name, payload) => {
                window.__TFAgentPasteHostCall = { name, payload };
                return Promise.resolve(JSON.stringify({
                  ok: true,
                  data: {
                    path: payload.path,
                    sequenceName: "Harness Sequence",
                    videoTrackIndex: 1,
                    clipAdded: true
                  }
                }));
              });
            }"""
        )
        page.click("#addSelectedPasteImageButton")
        expect(page.locator("#pasteImageModal")).to_be_hidden()
        page.wait_for_function("window.__TFAgentPasteHostCall")
        assert page.evaluate("window.__TFAgentPasteHostCall.name") == "addPastedImageToTimeline"
        assert page.evaluate("window.__TFAgentPasteHarness.state.pasteLastError") == ""
        assert page.evaluate("window.__TFAgentPasteHarness.state.pasteLastResult.path").endswith("shot-2.png")
        browser.close()


if __name__ == "__main__":
    main()
