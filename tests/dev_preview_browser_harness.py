#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "playwright>=1.40",
# ]
# ///

from __future__ import annotations

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


def main() -> int:
    parser = argparse.ArgumentParser(description="Exercise the browser-only TF agent development preview.")
    parser.add_argument("--url", required=True)
    parser.add_argument("--evidence-dir", type=Path, required=True)
    parser.add_argument("--headless", action="store_true")
    args = parser.parse_args()

    evidence = args.evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    console_errors: list[str] = []
    page_errors: list[str] = []
    request_failures: list[dict[str, object]] = []
    http_failures: list[dict[str, object]] = []
    responses: list[dict[str, object]] = []
    state: dict[str, object] = {}
    failure = ""

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="chrome", headless=args.headless)
            try:
                page = browser.new_page(viewport={"width": 420, "height": 760})
                page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
                page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
                page.on("pageerror", lambda error: page_errors.append(str(error)))
                page.on(
                    "requestfailed",
                    lambda request: request_failures.append({"url": request.url, "error": str(request.failure or "")}),
                )

                def capture_response(response: object) -> None:
                    status = int(getattr(response, "status"))
                    row = {"status": status, "url": str(getattr(response, "url"))}
                    responses.append(row)
                    if status >= 400:
                        http_failures.append(row)

                page.on("response", capture_response)
                page.goto(args.url, wait_until="networkidle")
                page.wait_for_selector("body.app-ready")
                page.locator("#autoEditToolButton").click()
                page.wait_for_function(
                    "() => document.getElementById('autoEditDetail').classList.contains('active')"
                )
                state = page.evaluate(
                    """() => ({
                      appReady: document.body.classList.contains('app-ready'),
                      devPreview: window.__TF_AGENT_DEV_PREVIEW__ === true,
                      badge: document.getElementById('tfAgentDevPreviewBadge')?.textContent || '',
                      heading: document.querySelector('#autoEditDetail h2')?.textContent || '',
                      instructionValue: document.getElementById('autoEditInstructionInput')?.value || '',
                      instructionPlaceholder: document.getElementById('autoEditInstructionInput')?.placeholder || '',
                      characterSet: document.characterSet,
                      autoEditPressed: document.getElementById('autoEditToolButton').getAttribute('aria-pressed'),
                      autoEditActive: document.getElementById('autoEditDetail').classList.contains('active'),
                      timelineInventoryModel: typeof window.TFAgentTimelineInventoryModel?.createStore === 'function',
                      scriptOrder: Array.from(document.scripts, node => node.src.split('/').pop())
                    })"""
                )
                page.screenshot(path=evidence / "dev-preview-auto-edit.png", full_page=True)
            finally:
                browser.close()
    except Exception as error:
        failure = str(error)

    passed = bool(
        not failure
        and state.get("appReady")
        and state.get("devPreview")
        and state.get("autoEditActive")
        and state.get("autoEditPressed") == "true"
        and state.get("timelineInventoryModel")
        and "timeline-inventory-model.js" in state.get("scriptOrder", [])
        and state.get("scriptOrder", []).index("timeline-inventory-model.js")
        < state.get("scriptOrder", []).index("index.js")
        and "DEV PREVIEW" in str(state.get("badge", ""))
        and state.get("heading") == "자동 편집"
        and state.get("instructionValue") == ""
        and "불필요한 구간" in str(state.get("instructionPlaceholder", ""))
        and state.get("characterSet") == "UTF-8"
        and not console_errors
        and not page_errors
        and not request_failures
        and not http_failures
    )
    summary = {
        "passed": passed,
        "url": args.url,
        "headed": not args.headless,
        "failure": failure,
        "state": state,
        "consoleErrors": console_errors,
        "pageErrors": page_errors,
        "requestFailures": request_failures,
        "httpFailures": http_failures,
        "responses": responses,
    }
    (evidence / "browser-events.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "passed": passed,
                "state": state,
                "consoleErrors": len(console_errors),
                "pageErrors": len(page_errors),
                "requestFailures": len(request_failures),
                "httpFailures": len(http_failures),
                "responses": len(responses),
            },
            ensure_ascii=False,
        )
    )
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
