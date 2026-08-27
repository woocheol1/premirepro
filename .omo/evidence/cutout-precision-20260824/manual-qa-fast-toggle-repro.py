from pathlib import Path
import importlib.util
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

HARNESS = Path("tests/cutout_ui_harness.py").resolve()
SPEC = importlib.util.spec_from_file_location("cutout_ui_harness", HARNESS)
assert SPEC and SPEC.loader
HARNESS_MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(HARNESS_MODULE)
ROOT = HARNESS_MODULE.ROOT
EVIDENCE = Path(__file__).resolve().parent / "manual-qa-fast-20260824"
EVIDENCE.mkdir(parents=True, exist_ok=True)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 820})
        page.add_init_script(HARNESS_MODULE.cep_script())
        page.route("**/client/cutout-controller.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body="window.TFAgentCutoutController={};"))
        page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
        page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html")
        page.add_script_tag(path=ROOT / "client" / "cutout-controller.js")
        page.locator("#utilityToolButton").click()
        page.locator("#utilityCutoutTabButton").click()
        before = {
            "precision": page.locator("#cutoutQualityPrecisionButton").get_attribute("aria-pressed"),
            "fast": page.locator("#cutoutQualityFastButton").get_attribute("aria-pressed"),
        }
        page.screenshot(path=EVIDENCE / "fast-toggle-before.png", full_page=True)
        page.locator("#cutoutQualityFastButton").click()
        page.wait_for_timeout(200)
        after = {
            "precision": page.locator("#cutoutQualityPrecisionButton").get_attribute("aria-pressed"),
            "fast": page.locator("#cutoutQualityFastButton").get_attribute("aria-pressed"),
        }
        page.screenshot(path=EVIDENCE / "fast-toggle-after.png", full_page=True)
        print({"before": before, "after": after})
        browser.close()
finally:
    server.shutdown()
    server.server_close()
    thread.join(timeout=5)

