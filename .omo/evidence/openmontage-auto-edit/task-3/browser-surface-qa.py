#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

from __future__ import annotations

import json
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[4]
MODEL = ROOT / "client" / "auto-edit-model.js"
PLANNER = ROOT / "client" / "auto-edit-planner.js"
SCREENSHOT = Path(__file__).with_name("browser-surface.png")


def main() -> None:
    console_errors: list[str] = []
    page_errors: list[str] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=False)
        page = browser.new_page(viewport={"width": 900, "height": 620})
        page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        page.set_content("<main><h1>TF Auto Edit browser acceptance</h1><pre id='result'></pre></main>")
        page.add_script_tag(path=str(MODEL))
        page.add_script_tag(path=str(PLANNER))
        result = page.evaluate(
            """() => {
              Number.isInteger = undefined;
              const model = window.TFAutoEditModel;
              const planner = window.TFAutoEditPlanner;
              const clip = (name, start, end, link, mediaType) => ({
                name: name + (mediaType === "audio" ? " audio" : ""),
                clipNodeId: mediaType + "-" + link,
                projectItemNodeId: "item-" + link,
                occurrenceDiscriminator: "take-" + link,
                timelineStart: start,
                timelineEnd: end,
                sourceIn: 0,
                sourceOut: end - start,
                speed: 1,
                offline: false,
                linkGroupId: link
              });
              const groups = [
                ["Opening", 0, 4, "opening"],
                ["Middle", 5, 9, "middle"],
                ["Ending", 10, 14, "ending"]
              ];
              const analysis = model.analyze({
                version: 1,
                sequence: { key: "id:browser-surface", frameRate: 24, duration: 15 },
                tracks: {
                  video: [{ index: 0, locked: false, clips: groups.map(group => clip(...group, "video")) }],
                  audio: [{ index: 0, locked: false, clips: groups.map(group => clip(...group, "audio")) }]
                },
                signals: [
                  { id: "quiet-natural", type: "silence", start: 1.5, end: 2.5, confidence: 0.95 },
                  { id: "quiet-fast", type: "silence", start: 6, end: 6.6, confidence: 0.78 },
                  { id: "quiet-highlight", type: "silence", start: 11, end: 12.2, confidence: 0.62 }
                ]
              });
              const labels = ["자연스럽게", "빠른 전개", "핵심만"];
              const presets = labels.map(label => {
                const proposal = planner.createProposal(analysis, label);
                return {
                  label,
                  status: proposal.status,
                  operations: proposal.plan.operations.length,
                  removedFrames: proposal.simulation.duration.removedFrames,
                  confirmationEnabled: proposal.confirmationEnabled,
                  hash: proposal.proposalHash
                };
              });
              const direction = "리듬감 있게 핵심 장면은 유지";
              const prepared = planner.prepareSelection(analysis, direction, true);
              const supplied = analysis.candidates.find(candidate => candidate.kind === "remove" && candidate.range.endFrame - candidate.range.startFrame === 24).id;
              const selection = planner.parseSelectionResponse({
                version: 1,
                type: "autoEditCandidateSelection",
                analysisHash: prepared.request.analysisHash,
                requestHash: prepared.request.requestHash,
                rankedCandidateIds: [supplied]
              }, prepared.request, analysis);
              const freeForm = planner.createProposal(analysis, direction, selection);
              const plannerCode = action => {
                try { action(); return null; }
                catch (error) { return error && error.code; }
              };
              const clonedSelectionCode = plannerCode(() => planner.createProposal(analysis, direction, JSON.parse(JSON.stringify(selection))));
              const serializedPlanCode = plannerCode(() => planner.simulatePlan(analysis, JSON.parse(JSON.stringify(freeForm.plan))));
              const malformedReselection = planner.reselect(analysis, freeForm, { candidateId: supplied });
              const unavailable = planner.prepareSelection(analysis, direction, false);
              const output = {
                scenario: "real-chromium-umd-surface",
                globals: { model: !!model, planner: !!planner },
                presets,
                freeForm: { status: freeForm.status, selectedCandidateIds: freeForm.selectedCandidateIds, confirmationEnabled: freeForm.confirmationEnabled },
                authorizationBoundary: {
                  clonedSelectionCode,
                  serializedPlanCode,
                  malformedReselectionCode: malformedReselection.simulation.errors[0].code,
                  malformedConfirmationEnabled: malformedReselection.confirmationEnabled
                },
                es5IntegerBuiltinAbsent: typeof Number.isInteger === "undefined",
                unavailable: { status: unavailable.status, code: unavailable.code, actionable: /Codex/.test(unavailable.action) && /프리셋/.test(unavailable.action) }
              };
              document.getElementById("result").textContent = JSON.stringify(output, null, 2);
              return output;
            }"""
        )
        page.locator("body").evaluate(
            """body => {
              body.style.cssText = "margin:0;padding:32px;background:#111827;color:#e5e7eb;font:16px/1.5 system-ui";
              body.querySelector("h1").style.color = "#86efac";
              body.querySelector("pre").style.cssText = "white-space:pre-wrap;background:#1f2937;padding:20px;border-radius:12px";
            }"""
        )
        page.screenshot(path=str(SCREENSHOT), full_page=True)
        browser.close()

    assert result["globals"] == {"model": True, "planner": True}
    assert [item["status"] for item in result["presets"]] == ["ready", "ready", "ready"]
    assert [item["operations"] for item in result["presets"]] == [1, 2, 3]
    assert result["freeForm"]["status"] == "ready"
    assert result["authorizationBoundary"] == {
        "clonedSelectionCode": "AUTO_EDIT_STALE_SELECTION",
        "serializedPlanCode": "AUTO_EDIT_STALE_SELECTION",
        "malformedReselectionCode": "AUTO_EDIT_INVALID_SELECTION",
        "malformedConfirmationEnabled": False,
    }
    assert result["es5IntegerBuiltinAbsent"] is True
    assert result["unavailable"] == {"status": "unavailable", "code": "AUTO_EDIT_CODEX_UNAVAILABLE", "actionable": True}
    assert not console_errors
    assert not page_errors
    assert SCREENSHOT.is_file() and SCREENSHOT.stat().st_size > 0
    print(json.dumps({**result, "consoleErrors": console_errors, "pageErrors": page_errors, "screenshot": str(SCREENSHOT), "screenshotBytes": SCREENSHOT.stat().st_size}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
