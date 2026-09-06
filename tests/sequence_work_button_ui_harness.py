# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.55,<2"]
# ///
# ─── How to run ───
# BASE_URL=http://127.0.0.1:8765 uv run tests/sequence_work_button_ui_harness.py

import json
import os
from pathlib import Path
from typing import Final

from playwright.sync_api import Page, sync_playwright

REPO_ROOT: Final = Path(__file__).resolve().parents[1]
INDEX_JS: Final = REPO_ROOT / "client" / "index.js"
BUTTONS: Final = (
    ("connectMaskToMotionSequenceButton", "mask-to-motion", ("maskToMotionToolButton",)),
    ("applyAudioSequenceButton", "audio", ("utilityToolButton", "utilityAudioTabButton")),
    ("applyMulticamSequenceButton", "speaker-camera-cuts", ("multicamToolButton",)),
    ("refreshSubtitleGateButton", "subtitle", ("subtitleToolButton",)),
    ("applySilenceSequenceButton", "silence-removal", ("silenceToolButton",)),
)


def inject_sequence_button_trace(index_js: Path) -> str:
    source = index_js.read_text(encoding="utf-8")
    hook = r"""
  var sequenceWorkButtonTrace = [];
  function sequenceWorkButtonQaSync() {
    document.documentElement.setAttribute("data-sequence-work-trace", JSON.stringify(sequenceWorkButtonTrace));
  }
  function sequenceWorkButtonQaRefresh(workflow) {
    return function (options) {
      sequenceWorkButtonTrace.push({
        workflow: workflow,
        step: "refresh",
        options: { silent: options.silent, preferActive: options.preferActive }
      });
      sequenceWorkButtonQaSync();
      return Promise.resolve([{ sequenceKey: "active-sequence" }]);
    };
  }
  function sequenceWorkButtonQaWork(workflow) {
    return function () {
      sequenceWorkButtonTrace.push({ workflow: workflow, step: "work" });
      sequenceWorkButtonQaSync();
      return Promise.resolve(workflow);
    };
  }
  refreshMaskToMotionSequences = sequenceWorkButtonQaRefresh("mask-to-motion");
  connectSelectedMaskToMotionSequence = sequenceWorkButtonQaWork("mask-to-motion");
  refreshAudioSequences = sequenceWorkButtonQaRefresh("audio");
  applySelectedAudioSequence = sequenceWorkButtonQaWork("audio");
  refreshMulticamSequences = sequenceWorkButtonQaRefresh("speaker-camera-cuts");
  applySelectedMulticamSequence = sequenceWorkButtonQaWork("speaker-camera-cuts");
  refreshSubtitleSequences = sequenceWorkButtonQaRefresh("subtitle");
  applySelectedSubtitleSequenceForced = sequenceWorkButtonQaWork("subtitle");
  refreshSilenceSequences = sequenceWorkButtonQaRefresh("silence-removal");
  refreshSilenceTargets = sequenceWorkButtonQaWork("silence-removal");
  window.__sequenceWorkButtonQa = {
    reset: function () { sequenceWorkButtonTrace.length = 0; sequenceWorkButtonQaSync(); },
    traceJson: function () { return JSON.stringify(sequenceWorkButtonTrace); }
  };
"""
    marker = "\n})();"
    if marker not in source:
        msg = "Unable to inject sequence work button QA hook."
        raise RuntimeError(msg)
    head, tail = source.rsplit(marker, 1)
    return head + "\n" + hook + marker + tail


def verify_button(
    page: Page,
    button_id: str,
    workflow: str,
    activator_ids: tuple[str, ...],
) -> None:
    for activator_id in activator_ids:
        page.locator(f"#{activator_id}").click()
    page.evaluate_handle("window.__sequenceWorkButtonQa.reset()").dispose()
    button = page.locator(f"#{button_id}")
    button.evaluate("element => { element.disabled = false; }")
    button.click()
    _ = page.wait_for_function("JSON.parse(window.__sequenceWorkButtonQa.traceJson()).length === 2")
    trace_json = page.locator("html").get_attribute("data-sequence-work-trace")
    if trace_json is None:
        raise RuntimeError((button_id, "missing sequence work trace"))
    expected = [
        {
            "workflow": workflow,
            "step": "refresh",
            "options": {"silent": True, "preferActive": True},
        },
        {"workflow": workflow, "step": "work"},
    ]
    expected_json = json.dumps(expected, ensure_ascii=False, separators=(",", ":"))
    assert trace_json == expected_json, {"button": button_id, "trace": trace_json}
    print(f"PASS {button_id}: refresh(active) -> existing work")


def main() -> None:
    base_url = os.environ.get("BASE_URL", "http://127.0.0.1:8765")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 980, "height": 820})
        _ = page.route(
            "**/client/index.js",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body=inject_sequence_button_trace(INDEX_JS),
            ),
        )
        _ = page.goto(f"{base_url}/client/index.html")
        _ = page.wait_for_function("window.__sequenceWorkButtonQa")
        for button_id, workflow, activator_ids in BUTTONS:
            verify_button(page, button_id, workflow, activator_ids)
        browser.close()


if __name__ == "__main__":
    main()
