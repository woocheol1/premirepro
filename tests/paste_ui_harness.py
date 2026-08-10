import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[1]
INDEX_JS = REPO_ROOT / "client" / "index.js"


class HarnessInjectionError(RuntimeError):
    pass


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
    updateLibraryViewSettings: updateLibraryViewSettings,
    setHostJsonCall: function (handler) {
      hostJsonCall = handler;
    }
  };
"""
    marker = "\n})();"
    if marker not in source:
        raise HarnessInjectionError("Unable to inject TF agent paste test harness hook.")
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


def show_library_size(page, size, fit_mode):
    return page.evaluate(
        """async options => {
          const size = options.size;
          const h = window.__TFAgentPasteHarness;
          document.querySelectorAll('.tool-detail').forEach(node => node.classList.remove('active'));
          const detail = document.querySelector('#libraryDetail');
          const grid = document.querySelector('#libraryAssetGrid');
          const range = document.querySelector('#libraryThumbSizeRange');
          detail.classList.add('active');
          range.value = String(size);
          h.updateLibraryViewSettings();
          grid.classList.remove('empty');
          const widePreview = 'data:image/svg+xml,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#126f91"/><circle cx="800" cy="450" r="260" fill="#ffb03a"/></svg>'
          );
          const tallPreview = 'data:image/svg+xml,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="1800"><rect width="400" height="1800" fill="#532b88"/><rect x="80" y="180" width="240" height="1440" fill="#56c7d8"/></svg>'
          );
          grid.innerHTML = Array.from({ length: 12 }, (_, index) => {
            const video = index % 4 > 1;
            const previewClass = video ? 'asset-video-preview' : 'asset-image-preview';
            const kind = video ? 'video' : 'image';
            return `
            <div class="asset-card" role="button" tabindex="0" data-kind="${kind}" data-file-theme="${kind}">
              <span class="asset-thumb has-frame"><img class="${previewClass}" src="${index % 2 ? tallPreview : widePreview}" alt="">${video ? '<video class="asset-hover-video" muted></video>' : ''}<span class="asset-kind">${video ? 'MP4' : 'PNG'}</span></span>
              <span class="asset-info"><strong>미리보기-${index + 1}</strong><em>${video ? 'MP4' : 'PNG'} / 120 KB</em></span>
            </div>`;
          }).join('');
          document.querySelector(options.fitMode === 'cover' ? '#libraryCoverPreviewButton' : '#libraryContainPreviewButton').click();
          const previews = Array.from(grid.querySelectorAll('.asset-image-preview, .asset-video-preview'));
          await Promise.all(previews.map(image => image.decode()));
          const cards = grid.querySelectorAll('.asset-card');
          const wideCard = cards[0];
          const tallCard = cards[1];
          const wideVideoCard = cards[2];
          const tallVideoCard = cards[3];
          const wideThumb = wideCard.querySelector('.asset-thumb');
          const tallThumb = tallCard.querySelector('.asset-thumb');
          const wideImage = wideCard.querySelector('.asset-image-preview');
          const tallImage = tallCard.querySelector('.asset-image-preview');
          const rect = node => { const box = node.getBoundingClientRect(); return { width: box.width, height: box.height }; };
          return {
            stateSize: h.state.libraryThumbSize,
            rangeValue: Number(range.value),
            rangeMin: Number(range.min),
            rangeMax: Number(range.max),
            cardMin: grid.style.getPropertyValue('--asset-card-min'),
            thumbHeight: grid.style.getPropertyValue('--asset-thumb-h'),
            wideCard: rect(wideCard),
            wideThumb: rect(wideThumb),
            wideImage: rect(wideImage),
            tallCard: rect(tallCard),
            tallThumb: rect(tallThumb),
            tallImage: rect(tallImage),
            wideVideoThumb: rect(wideVideoCard.querySelector('.asset-thumb')),
            wideVideo: rect(wideVideoCard.querySelector('.asset-video-preview')),
            tallVideoThumb: rect(tallVideoCard.querySelector('.asset-thumb')),
            tallVideo: rect(tallVideoCard.querySelector('.asset-video-preview')),
            previewObjectFit: getComputedStyle(wideImage).objectFit,
            videoObjectFit: getComputedStyle(wideVideoCard.querySelector('.asset-video-preview')).objectFit,
            hoverVideoObjectFit: getComputedStyle(wideVideoCard.querySelector('.asset-hover-video')).objectFit,
            badgeZIndex: Number(getComputedStyle(wideVideoCard.querySelector('.asset-kind')).zIndex),
            hoverVideoZIndex: Number(getComputedStyle(wideVideoCard.querySelector('.asset-hover-video')).zIndex),
            previewFit: h.state.libraryPreviewFit,
            storedPreviewFit: JSON.parse(localStorage.getItem('premiereAgent.libraryView') || '{}').previewFit,
            documentWidth: document.documentElement.scrollWidth,
            viewportWidth: innerWidth
          };
        }""",
        {"size": size, "fitMode": fit_mode},
    )


def main():
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:5173")
    artifact_dir = Path(os.environ.get(
        "HARNESS_ARTIFACT_DIR",
        str(REPO_ROOT / "harnesses" / "premiere-agent-runtime-qa" / "runs" / "paste-ui-harness-latest")
    ))
    artifact_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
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

        for width in (1280, 768, 375):
            page.set_viewport_size({"width": width, "height": 760})
            first_card = page.locator(".paste-image-candidate-card").first
            first_card.scroll_into_view_if_needed()
            metrics = first_card.evaluate(
                """card => {
                  const row = card.querySelector('.paste-image-candidate-title-row');
                  const title = row.querySelector('strong');
                  const preview = row.querySelector('.paste-image-candidate-preview');
                  const rect = node => { const box = node.getBoundingClientRect(); return { left:box.left, right:box.right, top:box.top, bottom:box.bottom, width:box.width, height:box.height }; };
                  return { row:rect(row), title:rect(title), preview:rect(preview), documentWidth:document.documentElement.scrollWidth, viewportWidth:innerWidth };
                }"""
            )
            assert metrics["documentWidth"] <= metrics["viewportWidth"], metrics
            assert metrics["title"]["right"] <= metrics["preview"]["left"], metrics
            assert metrics["preview"]["right"] <= metrics["row"]["right"], metrics
            assert metrics["preview"]["top"] >= metrics["row"]["top"], metrics
            assert metrics["preview"]["bottom"] <= metrics["row"]["bottom"], metrics
            page.screenshot(path=str(artifact_dir / f"paste-title-preview-{width}.png"), full_page=True)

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

        for width, size, expected_thumb_height in ((1280, 300, 204), (768, 220, 150), (375, 68, 52)):
            page.set_viewport_size({"width": width, "height": 760})
            metrics = show_library_size(page, size, "contain")
            assert metrics["rangeMin"] == 68 and metrics["rangeMax"] == 300, metrics
            assert metrics["stateSize"] == size and metrics["rangeValue"] == size, metrics
            assert metrics["cardMin"] == f"{size}px", metrics
            assert metrics["thumbHeight"] == f"{expected_thumb_height}px", metrics
            wide_ratio = metrics["wideImage"]["width"] / metrics["wideImage"]["height"]
            tall_ratio = metrics["tallImage"]["width"] / metrics["tallImage"]["height"]
            assert abs(wide_ratio - (16 / 9)) < 0.02, metrics
            assert abs(tall_ratio - (2 / 9)) < 0.02, metrics
            expected_wide_height = metrics["wideThumb"]["width"] * 9 / 16
            expected_tall_height = expected_thumb_height * 2
            assert abs(metrics["wideThumb"]["height"] - expected_wide_height) <= 1, metrics
            assert abs(metrics["wideImage"]["height"] - expected_wide_height) <= 1, metrics
            assert abs(metrics["tallThumb"]["height"] - expected_tall_height) <= 1, metrics
            assert abs(metrics["tallImage"]["height"] - expected_tall_height) <= 1, metrics
            assert metrics["wideVideo"] == metrics["wideImage"], metrics
            assert metrics["tallVideo"] == metrics["tallImage"], metrics
            assert metrics["wideCard"]["height"] < metrics["tallCard"]["height"], metrics
            assert metrics["previewObjectFit"] == metrics["videoObjectFit"] == metrics["hoverVideoObjectFit"] == "contain", metrics
            assert metrics["badgeZIndex"] > metrics["hoverVideoZIndex"], metrics
            assert metrics["previewFit"] == metrics["storedPreviewFit"] == "contain", metrics
            assert metrics["documentWidth"] <= metrics["viewportWidth"], metrics
            page.screenshot(path=str(artifact_dir / f"library-size-{size}-{width}.png"), full_page=True)
            cover = show_library_size(page, size, "cover")
            assert cover["wideThumb"]["height"] == cover["tallThumb"]["height"] == expected_thumb_height, cover
            assert cover["wideImage"] == cover["wideThumb"] and cover["tallImage"] == cover["tallThumb"], cover
            assert cover["wideVideo"] == cover["wideVideoThumb"] and cover["tallVideo"] == cover["tallVideoThumb"], cover
            assert cover["previewObjectFit"] == cover["videoObjectFit"] == cover["hoverVideoObjectFit"] == "cover", cover
            assert cover["previewFit"] == cover["storedPreviewFit"] == "cover", cover
            assert cover["documentWidth"] <= cover["viewportWidth"], cover
            page.screenshot(path=str(artifact_dir / f"library-cover-{size}-{width}.png"), full_page=True)
        page.click("#libraryListViewButton")
        expect(page.locator("#libraryContainPreviewButton")).to_be_disabled()
        expect(page.locator("#libraryCoverPreviewButton")).to_be_disabled()
        page.click("#libraryCardViewButton")
        expect(page.locator("#libraryContainPreviewButton")).to_be_enabled()
        expect(page.locator("#libraryCoverPreviewButton")).to_be_enabled()
        page.click("#libraryContainPreviewButton")
        assert page.evaluate("JSON.parse(localStorage.getItem('premiereAgent.libraryView')).previewFit") == "contain"
        browser.close()


if __name__ == "__main__":
    main()
