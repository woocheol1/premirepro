#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright>=1.40"]
# ///

# --- How to run ---
# 1. Install uv (if not installed):
#      curl -LsSf https://astral.sh/uv/install.sh | sh
# 2. Run directly (no venv, no pip install needed):
#      uv run tests/project_media_explorer_ui_harness.py --scenario happy
# 3. Or make executable and run:
#      chmod +x tests/project_media_explorer_ui_harness.py && ./tests/project_media_explorer_ui_harness.py --scenario edge
# -----------------

from __future__ import annotations

import json, os, re, struct, subprocess, sys
from pathlib import Path
from typing import Final, Literal, TypedDict, assert_never
from urllib.parse import urlparse

from playwright.sync_api import Browser, Page, expect, sync_playwright


Scenario = Literal["happy", "edge", "regression"]
ROOT: Final = Path(__file__).resolve().parents[1]; DEFAULT_BASE_URL: Final = "http://127.0.0.1:5173"
ATTEMPT: Final = ROOT / ".omo" / "evidence" / "project-media-followup-20260801"; LONG_NAME: Final = "인터뷰 " + "한글素材·프로젝트·긴이름·" * 16 + ".mp4"
LIBRARY_VIDEO_EXTENSIONS: Final = frozenset((
    "mp4", "mov", "m4v", "avi", "mxf", "mkv", "webm", "3gp", "3g2", "mpg", "mpeg", "mpe",
    "m1v", "m2v", "m2p", "m2t", "m2ts", "mts", "ts", "wmv", "asf", "dv", "vob", "mod", "tod",
    "ogv", "ogm", "r3d", "braw", "crm", "ari", "arx", "insv", "360", "lrv",
)); MUTATED_EXTENSIONS: Final = tuple(sorted(LIBRARY_VIDEO_EXTENSIONS - {"mp4", "mov", "mxf"}))


class Action(TypedDict, total=False):
    action: str; target: str; value: str; count: int; rows: list[str]; ok: bool; details: str


FIXTURES: list[dict[str, str | float | None | bool]] = [
    {"projectItemId": "int-mp4-short", "name": "인터뷰 오프닝.mp4", "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰 오프닝.mp4", "extension": "mp4", "mediaClass": "video", "status": "online", "durationSeconds": 5.0, "durationSource": "source-range"},
    {"projectItemId": "int-mov-long", "name": "인터뷰 메인.MOV", "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰 메인.MOV", "extension": "mov", "mediaClass": "video", "status": "offline", "durationSeconds": 42.0, "durationSource": "source-range"},
    {"projectItemId": "dup-mxf", "name": "A-roll.MXF", "binPath": "한국어/소스", "mediaPath": "C:/Fixture/shared/duplicate.mov", "extension": "mxf", "mediaClass": "video", "status": "online", "durationSeconds": 18.0, "durationSource": "source-range"},
    {"projectItemId": "dup-mov", "name": "B-roll.MOV", "binPath": "한국어/소스", "mediaPath": "C:/Fixture/shared/duplicate.mov", "extension": "mov", "mediaClass": "video", "status": "unknown", "durationSeconds": 30.0, "durationSource": "source-range"},
    {"projectItemId": "travel-mp4", "name": "풍경.mp4", "binPath": "Footage/Travel", "mediaPath": "C:/Fixture/Footage/Travel/풍경.mp4", "extension": "mp4", "mediaClass": "video", "status": "online", "durationSeconds": 12.0, "durationSource": "source-range"},
    {"projectItemId": "null-mxf", "name": "인터뷰 보너스.MXF", "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰 보너스.MXF", "extension": "mxf", "mediaClass": "video", "status": "unknown", "durationSeconds": None, "durationSource": ""},
    {"projectItemId": "cjk-long", "name": LONG_NAME, "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰/" + LONG_NAME, "extension": "mp4", "mediaClass": "video", "status": "offline", "durationSeconds": 55.0, "durationSource": "source-range"},
]
MUTATED_FIXTURES: list[dict[str, str | float | None | bool]] = [
    {**item, "binPath": "Moved/Updated Bin"} if item.get("projectItemId") == "int-mp4-short" else dict(item) for item in FIXTURES
] + [
    {"projectItemId": f"mut-{extension}", "name": f"Library sample.{extension}", "binPath": "Library/Video Formats", "mediaPath": f"C:/Fixture/Library/sample.{extension}", "extension": extension, "mediaClass": "video", "status": "online", "durationSeconds": 60.0 + index, "durationSource": "source-range"} for index, extension in enumerate(MUTATED_EXTENSIONS)
]


def cep_script() -> str:
    fixture_json = json.dumps(FIXTURES, ensure_ascii=False)
    mutated_json = json.dumps(MUTATED_FIXTURES, ensure_ascii=False)
    return f"""(() => {{ const fixtures={fixture_json}; const mutated={mutated_json}; const state={{mode:"happy",delay:0,calls:[],scripts:[],listProjectMediaCalls:0,selectProjectMediaCalls:0,selectedProjectItemId:""}}; const ok=data=>JSON.stringify({{ok:true,data}}), payload=source=>{{try{{const raw=source.slice(source.indexOf("(")+1,-1);return JSON.parse(JSON.parse(raw));}}catch(_){{return {{}};}}}}, result=(name,mode,source)=>{{ if(name==="selectProjectMediaItem"){{const request=payload(source), item=[...fixtures,...mutated].find(value=>value.projectItemId===request.projectItemId); state.selectProjectMediaCalls+=1; state.selectedProjectItemId=request.projectItemId||""; return item?ok({{type:"selectProjectMediaItem",projectItemId:item.projectItemId,name:item.name,binPath:item.binPath}}):JSON.stringify({{ok:false,error:"Fixture item not found"}});}} if(name!=="listProjectMedia") return ok(name==="ping"?{{premiereHost:true}}:name==="listMulticamSequence"?{{sequenceName:"Fixture",videoTracks:{{count:0,tracks:[]}},audioTracks:{{count:0,tracks:[]}}}}:{{}}); if(mode==="error") return JSON.stringify({{ok:false,error:"Fixture host error: Premiere connection lost"}}); const items=mode==="mutated"?mutated:(mode==="mixed"||mode==="happy"?fixtures:[]); return ok({{type:"listProjectMedia",hasProject:mode!=="emptyProject",projectName:mode!=="emptyProject"?"Fixture Project":"",projectPath:"C:/Fixture/fixture.prproj",projectSignature:"fixture-signature",truncated:false,items}}); }}; window.__projectMediaHarness={{state,setMode:mode=>state.mode=mode,setDelay:delay=>state.delay=delay}}; window.__adobe_cep__={{getSystemPath:()=>"",evalScript:(script,callback)=>{{const source=String(script||""); const match=source.match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/); const name=match?match[1]:""; state.scripts.push(source); state.calls.push(name); if(name==="listProjectMedia") state.listProjectMediaCalls+=1; const value=result(name,state.mode,source); const delay=name==="listProjectMedia"?state.delay:0; if(delay) setTimeout(()=>callback(value),delay); else callback(value);}}}}; }})();"""


def artifact_dir(scenario: Scenario) -> Path:
    path = ATTEMPT / scenario; path.mkdir(parents=True, exist_ok=True); return path


def record(actions: list[Action], action: str, **fields: str | int | bool | list[str]) -> None:
    entry: Action = {"action": action}
    for key, value in fields.items():
        match value:
            case str() | bool() | int() | list():
                entry[key] = value
            case unreachable:
                assert_never(unreachable)
    actions.append(entry)


def host_count(page: Page) -> int:
    return int(page.evaluate("() => window.__projectMediaHarness.state.listProjectMediaCalls"))


def row_ids(page: Page) -> list[str]:
    return page.locator("#projectMediaList .project-media-row").evaluate_all("rows => rows.map(row => row.dataset.projectItemId || '')")


def set_mode(page: Page, mode: str, delay: int = 0) -> None:
    page.evaluate("({mode,delay}) => { window.__projectMediaHarness.setMode(mode); window.__projectMediaHarness.setDelay(delay); }", {"mode": mode, "delay": delay})


def refresh_done(page: Page, count: int) -> None:
    page.wait_for_function("count => window.__projectMediaHarness.state.listProjectMediaCalls >= count && document.querySelector('#projectMediaList')?.getAttribute('aria-busy') === 'false'", arg=count)


def save_actions(path: Path, actions: list[Action]) -> None:
    with path.open("w", encoding="utf-8") as handle: json.dump(actions, handle, ensure_ascii=False, indent=2)


def png_size(path: Path) -> str:
    with path.open("rb") as handle: header = handle.read(24)
    width, height = struct.unpack(">II", header[16:24])
    return f"{width}x{height}"


def happy(page: Page, out: Path) -> list[Action]:
    actions: list[Action] = []
    page.set_viewport_size({"width": 1280, "height": 820})
    page.goto(f"{base_url()}/client/index.html", wait_until="networkidle")
    expect(page.locator("#projectMediaToolButton")).to_be_visible()
    nav = page.locator(".tool-nav-button").evaluate_all("items => items.map(item => item.id)")
    assert nav.index("projectMediaToolButton") == nav.index("multicamToolButton") + 1 < nav.index("ttsToolButton"), nav
    page.locator("#projectMediaToolButton").click()
    refresh_done(page, 1)
    expect(page.locator("#projectMediaList .project-media-row")).to_have_count(7)
    assert page.locator("#projectMediaTotalCount").text_content() == "7"; assert page.locator("#projectMediaExtensionCount").text_content() == "3"; assert page.locator("#projectMediaOfflineCount").text_content() == "2"
    expect(page.locator("#projectMediaExtensionFilters button")).to_have_count(3)
    assert {x for x in page.locator("#projectMediaExtensionFilters button").evaluate_all("items => items.map(x => x.dataset.projectMediaExtension)")} == {"mp4", "mov", "mxf"}
    row_data = page.locator("#projectMediaList .project-media-row").evaluate_all("rows => rows.map(row => ({id:row.dataset.projectItemId, path:row.querySelector('.project-media-file strong')?.textContent || '', location:row.querySelector('.project-media-bin strong')?.textContent || '', status:row.querySelector('.project-media-status')?.className || ''}))")
    assert sum(item["path"] == "C:\\Fixture\\shared" for item in row_data) == 2
    assert all("duplicate.mov" not in item["path"] for item in row_data)
    assert any(item["location"] == "\\한국어\\인터뷰" for item in row_data)
    statuses = {item["status"] for item in row_data}
    assert all(any(f"is-{status}" in value for value in statuses) for status in ("online", "offline", "unknown"))
    record(actions, "initial-load", count=host_count(page), rows=row_ids(page))
    page.locator('[data-project-item-id="int-mp4-short"] .project-media-row-action').click()
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-row-action')).to_have_attribute("aria-current", "true")
    expect(page.locator("#projectMediaStatus")).to_contain_text("Premiere 프로젝트 패널에서 선택했습니다")
    selection_state = page.evaluate("() => window.__projectMediaHarness.state")
    assert selection_state["selectProjectMediaCalls"] == 1 and selection_state["selectedProjectItemId"] == "int-mp4-short", selection_state
    record(actions, "select-in-premiere-project-panel", target="int-mp4-short", count=selection_state["selectProjectMediaCalls"], ok=True)
    selection_png = out / "project-panel-selection-1280.png"; page.screenshot(path=selection_png, full_page=False); record(actions, "selection-screenshot", target="int-mp4-short", details=png_size(selection_png))
    page.locator("#projectMediaSearchInput").fill("인터뷰")
    page.locator('[data-project-media-extension="mp4"]').click()
    page.locator('[data-project-media-extension="mov"]').click()
    expect(page.locator('[data-project-media-extension="mp4"][aria-pressed="true"]')).to_have_count(1)
    expect(page.locator('[data-project-media-extension="mov"][aria-pressed="true"]')).to_have_count(1)
    page.locator("#projectMediaSortKeyInput").select_option("duration")
    page.locator("#projectMediaSortDirectionButton").click()
    assert row_ids(page) == ["cjk-long", "int-mov-long", "int-mp4-short"], row_ids(page)
    assert page.locator("#projectMediaVisibleCount").text_content() == "3 / 7"
    record(actions, "search-multi-extension-duration-desc", value="인터뷰 + mp4,mov + duration desc", rows=row_ids(page))
    page.locator("#projectMediaBinFilter").select_option("한국어/인터뷰")
    page.locator("#projectMediaStatusFilter").select_option("offline")
    assert row_ids(page) == ["cjk-long", "int-mov-long"], row_ids(page)
    record(actions, "bin-status-combination", value="한국어/인터뷰 + offline", rows=row_ids(page))
    calls_before_reset = host_count(page)
    page.locator("#projectMediaResetButton").click()
    assert host_count(page) == calls_before_reset
    assert page.locator("#projectMediaSearchInput").input_value() == ""
    assert page.locator("#projectMediaBinFilter").input_value() == "all"
    assert page.locator("#projectMediaStatusFilter").input_value() == "all"
    assert page.locator("#projectMediaSortKeyInput").input_value() == "name"
    expect(page.locator('[data-project-media-extension][aria-pressed="true"]')).to_have_count(0)
    assert page.locator("#projectMediaVisibleCount").text_content() == "7 / 7"
    record(actions, "reset-without-host-call", count=host_count(page), ok=True)
    set_mode(page, "mutated")
    page.locator("#projectMediaRefreshButton").click()
    refresh_done(page, calls_before_reset + 1)
    assert host_count(page) == calls_before_reset + 1
    assert page.locator("#projectMediaTotalCount").text_content() == "39"
    assert page.locator("#projectMediaExtensionCount").text_content() == "35"
    assert page.locator("#projectMediaVisibleCount").text_content() == "39 / 39"
    extension_ids = set(page.locator("#projectMediaExtensionFilters button").evaluate_all("items => items.map(x => x.dataset.projectMediaExtension)"))
    assert extension_ids == LIBRARY_VIDEO_EXTENSIONS, extension_ids
    expect(page.locator("#projectMediaExtensionFilters button")).to_have_count(35)
    expect(page.locator('[data-project-item-id="mut-m4v"]')).to_have_count(1)
    expect(page.locator('[data-project-item-id="int-mp4-short"] .project-media-bin strong')).to_have_text("\\Moved\\Updated Bin")
    record(actions, "refresh-mutation", count=host_count(page), value="35 discovered video extensions", rows=row_ids(page))
    metrics = page.evaluate("""() => { const box = selector => { const node = document.querySelector(selector); const rect = node.getBoundingClientRect(); return {x: rect.x, y: rect.y, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom}; }; const scroller = document.getElementById("projectMediaExtensionFilters"); const buttons = [...scroller.querySelectorAll("button")]; return {viewport: {width: innerWidth, height: innerHeight}, documentScrollWidth: document.documentElement.scrollWidth, workspace: box(".project-media-workspace"), overview: box(".project-media-overview"), controls: box(".project-media-controls"), inventory: box(".project-media-inventory"), extensionScroller: {...box("#projectMediaExtensionFilters"), clientWidth: scroller.clientWidth, scrollWidth: scroller.scrollWidth, clientHeight: scroller.clientHeight, scrollHeight: scroller.scrollHeight, buttonCount: buttons.length, buttonTops: buttons.map(button => Math.round(button.getBoundingClientRect().top))}}; }""")
    scroller = metrics["extensionScroller"]
    assert metrics["documentScrollWidth"] <= 1280, metrics
    assert metrics["inventory"]["height"] > metrics["overview"]["height"] + metrics["controls"]["height"], metrics
    assert scroller["buttonCount"] == 35 and scroller["scrollWidth"] >= scroller["clientWidth"], metrics
    assert scroller["scrollHeight"] <= scroller["clientHeight"] + 1 and len(set(scroller["buttonTops"])) == 1, metrics
    assert scroller["width"] <= metrics["workspace"]["width"] + 1, metrics
    with (out / "layout-metrics.json").open("w", encoding="utf-8") as handle: json.dump(metrics, handle, ensure_ascii=False, indent=2)
    record(actions, "desktop-compact-layout", value="inventory exceeds upper sections; 35 chips in one horizontal scroller", details="layout-metrics.json")
    screenshot = out / "project-media-1280.png"
    page.screenshot(path=screenshot, full_page=False)
    record(actions, "screenshot", target=str(screenshot), details=png_size(screenshot))
    return actions


def edge(page: Page, out: Path) -> list[Action]:
    actions: list[Action] = []
    page.set_viewport_size({"width": 1280, "height": 820})
    page.goto(f"{base_url()}/client/index.html", wait_until="networkidle")
    set_mode(page, "loading", 350)
    page.locator("#projectMediaToolButton").click()
    expect(page.locator(".project-media-workspace")).to_have_attribute("aria-busy", "true")
    loading = out / "loading.png"; page.screenshot(path=loading, full_page=False); record(actions, "loading-before-delayed-callback", details=png_size(loading))
    refresh_done(page, 1)
    set_mode(page, "emptyProject")
    page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 2)
    assert page.evaluate("() => window.__projectMediaHarness.state.mode") == "emptyProject"
    expect(page.locator(".project-media-empty")).to_have_count(1)
    empty = out / "empty.png"; page.screenshot(path=empty, full_page=False); record(actions, "empty-project", details=png_size(empty))
    set_mode(page, "noMedia"); page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 3)
    assert page.evaluate("() => window.__projectMediaHarness.state.mode") == "noMedia"
    expect(page.locator(".project-media-empty")).to_have_count(1)
    no_media = out / "no-media.png"; page.screenshot(path=no_media, full_page=False); record(actions, "empty-project-with-no-media", details=png_size(no_media))
    set_mode(page, "error"); page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 4)
    expect(page.locator("#projectMediaStatus.error-text")).to_contain_text("Fixture host error: Premiere connection lost")
    error = out / "error.png"; page.screenshot(path=error, full_page=False); record(actions, "host-error", value="Fixture host error: Premiere connection lost", details=png_size(error))
    set_mode(page, "mutated"); page.locator("#projectMediaRefreshButton").click(); refresh_done(page, 5)
    for width in (800, 768, 761):
        page.set_viewport_size({"width": width, "height": 720}); metrics = page.evaluate("""() => { const rect = selector => { const node = document.querySelector(selector); const box = node.getBoundingClientRect(); return {left: box.left, right: box.right, width: box.width}; }; return {viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth, inventory: rect(".project-media-inventory"), list: rect("#projectMediaList"), filters: rect("#projectMediaExtensionFilters"), row: rect(".project-media-row"), status: rect(".project-media-status")}; }""")
        assert metrics["document"] <= width and metrics["body"] <= width and metrics["inventory"]["right"] <= width + 1 and all(metrics[target]["left"] >= metrics["inventory"]["left"] - 1 and metrics[target]["right"] <= metrics["inventory"]["right"] + 1 for target in ("list", "filters", "row", "status")), metrics
        layout = out / f"layout-{width}.json"; layout.write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8"); shot = out / f"layout-{width}.png"; page.screenshot(path=shot, full_page=False); record(actions, "intermediate-layout", value=f"{width}px", details=f"{layout.name};{shot.name} {png_size(shot)}")
    page.set_viewport_size({"width": 375, "height": 720})
    expect(page.locator("#projectMediaList .project-media-row")).to_have_count(39)
    expect(page.locator("#projectMediaExtensionFilters button")).to_have_count(35)
    long_row = page.locator('[data-project-item-id="cjk-long"]')
    long_row.scroll_into_view_if_needed(); row_box = long_row.bounding_box(); assert row_box is not None and 0 <= row_box["y"] and row_box["y"] + row_box["height"] <= 720, row_box
    name = long_row.locator(".project-media-name strong").text_content() or ""
    assert len(name) >= 200 and long_row.locator(".project-media-name").get_attribute("title") == name + "\ncjk-long"
    assert long_row.locator(".project-media-file strong").text_content() == "C:\\Fixture\\한국어\\인터뷰"
    assert LONG_NAME not in (long_row.locator(".project-media-file").get_attribute("title") or "")
    assert page.locator('[data-project-item-id="null-mxf"] .project-media-duration strong').text_content() == "—"
    expect(page.locator(".project-media-status.is-offline")).to_have_count(2); expect(page.locator(".project-media-status.is-unknown")).to_have_count(2)
    long_layout = page.evaluate("""() => { const row = document.querySelector('[data-project-item-id="cjk-long"]'); const style = node => { const css = getComputedStyle(node); return {scrollWidth: node.scrollWidth, clientWidth: node.clientWidth, scrollHeight: node.scrollHeight, clientHeight: node.clientHeight, display: css.display, whiteSpace: css.whiteSpace, overflow: css.overflow, textOverflow: css.textOverflow, overflowWrap: css.overflowWrap, lineClamp: css.webkitLineClamp}; }; return {name: style(row.querySelector(".project-media-name strong")), file: style(row.querySelector(".project-media-file strong")), bin: style(row.querySelector(".project-media-bin strong")), document: document.documentElement.scrollWidth, body: document.body.scrollWidth}; }""")
    assert long_layout["name"]["scrollWidth"] > long_layout["name"]["clientWidth"] and long_layout["name"]["whiteSpace"] == "nowrap" and long_layout["name"]["overflow"] == "hidden" and long_layout["name"]["textOverflow"] == "ellipsis" and long_layout["bin"]["whiteSpace"] == "normal" and long_layout["bin"]["overflowWrap"] == "anywhere" and long_layout["file"]["overflowWrap"] == "anywhere" and long_layout["file"]["lineClamp"] == "2", long_layout
    record(actions, "long-text-clamped-wrapped", target="cjk-long", value=f"name-scroll={long_layout['name']['scrollWidth']}/{long_layout['name']['clientWidth']};bin-wrap={long_layout['bin']['overflowWrap']}", details="no-document-overflow")
    row_png = out / "cjk-row-visible-375.png"; long_row.screenshot(path=row_png); record(actions, "cjk-row-visible", target="cjk-long", details=png_size(row_png))
    long_row.locator(".project-media-row-action").focus(); page.keyboard.press("Shift+Tab"); page.keyboard.press("Tab"); expect(long_row.locator(".project-media-row-action")).to_be_focused()
    row_focus = page.evaluate("""() => { const row = document.querySelector('[data-project-item-id="cjk-long"] .project-media-row-action'); const css = getComputedStyle(row); return {focusVisible: row.matches(":focus-visible"), outlineStyle: css.outlineStyle, outlineWidth: css.outlineWidth, outlineColor: css.outlineColor}; }""")
    assert row_focus["focusVisible"] and row_focus["outlineStyle"] == "solid" and row_focus["outlineWidth"] == "2px", row_focus
    row_focus_png = out / "project-media-row-focus-375.png"; long_row.screenshot(path=row_focus_png); record(actions, "row-keyboard-focus", target="cjk-long", value=row_focus["outlineColor"], details=png_size(row_focus_png))
    overflow = {**page.evaluate("() => ({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth})"), "longLayout": long_layout}
    assert overflow["document"] <= 375 and overflow["body"] <= 375 and long_layout["document"] <= 375 and long_layout["body"] <= 375, overflow
    (out / "overflow.json").write_text(json.dumps(overflow, ensure_ascii=False, indent=2), encoding="utf-8")
    cjk = out / "cjk-375.png"; page.screenshot(path=cjk, full_page=False); record(actions, "cjk-mobile-no-overflow", details=png_size(cjk))
    page.locator("#projectMediaBinFilter").focus(); expect(page.locator("#projectMediaBinFilter")).to_be_focused(); page.keyboard.press("Shift+Tab"); chip = page.locator('[data-project-media-extension="wmv"]'); expect(chip).to_be_focused()
    chip_scroll = page.evaluate("""() => { const scroller = document.getElementById("projectMediaExtensionFilters"); const chip = document.querySelector('[data-project-media-extension="wmv"]'); const sr = scroller.getBoundingClientRect(); const cr = chip.getBoundingClientRect(); const css = getComputedStyle(chip); return {focused: document.activeElement === chip, focusVisible: chip.matches(":focus-visible"), outline: css.outline, outlineStyle: css.outlineStyle, outlineWidth: css.outlineWidth, border: css.border, background: css.backgroundColor, scrollLeft: scroller.scrollLeft, clientWidth: scroller.clientWidth, scrollWidth: scroller.scrollWidth, chipLeft: cr.left, chipRight: cr.right, scrollerLeft: sr.left, scrollerRight: sr.right}; }""")
    assert chip_scroll["focused"] and chip_scroll["focusVisible"] and chip_scroll["outlineStyle"] == "solid" and chip_scroll["outlineWidth"] != "0px" and chip_scroll["border"] and chip_scroll["background"] and chip_scroll["scrollWidth"] > chip_scroll["clientWidth"] and chip_scroll["scrollLeft"] > 0 and chip_scroll["chipLeft"] >= chip_scroll["scrollerLeft"] - 1 and chip_scroll["chipRight"] <= chip_scroll["scrollerRight"] + 1, chip_scroll
    chip_png = out / "extension-chip-focus-375.png"; page.locator("#projectMediaExtensionFilters").screenshot(path=chip_png); record(actions, "extension-chip-focus-scroll", target="wmv", value=f"scrollLeft={chip_scroll['scrollLeft']}/{chip_scroll['scrollWidth']};outline={chip_scroll['outline']}", details=f"{png_size(chip_png)};border={chip_scroll['border']};background={chip_scroll['background']}"); overflow["chipScroller"] = chip_scroll; (out / "overflow.json").write_text(json.dumps(overflow, ensure_ascii=False, indent=2), encoding="utf-8")
    selectors = ["#projectMediaSearchInput", '[data-project-media-extension="mp4"]', "#projectMediaBinFilter", "#projectMediaSortDirectionButton", "#projectMediaResetButton", "#projectMediaRefreshButton"]
    for selector in selectors: page.locator(selector).focus(); page.keyboard.press("Tab"); active = page.evaluate("() => document.activeElement?.id || document.activeElement?.getAttribute('data-project-media-extension') || document.activeElement?.tagName || ''"); assert active, selector; record(actions, "keyboard-reachable", target=selector, value=active)
    return actions


def regression(page: Page, out: Path) -> list[Action]:
    actions: list[Action] = []
    page.set_viewport_size({"width": 980, "height": 820}); page.goto(f"{base_url()}/client/index.html", wait_until="networkidle")
    for button, detail in (("#multicamToolButton", "#multicamDetail"), ("#projectMediaToolButton", "#projectMediaDetail"), ("#ttsToolButton", "#ttsDetail")):
        page.locator(button).click()
        if button == "#projectMediaToolButton": refresh_done(page, 1)
        expect(page.locator(button)).to_have_attribute("aria-pressed", "true")
        expect(page.locator(detail)).to_have_class(re.compile(r"(?:^|\s)active(?:\s|$)"))
        assert page.locator(".tool-detail.active").count() == 1
        for other in ("#multicamToolButton", "#projectMediaToolButton", "#ttsToolButton"):
            if other != button: expect(page.locator(other)).to_have_attribute("aria-pressed", "false")
        record(actions, "adjacent-tab", target=button, ok=True)
    screenshot = out / "adjacent-tabs.png"; page.screenshot(path=screenshot, full_page=False); record(actions, "screenshot", target=str(screenshot), details=png_size(screenshot))
    return actions


def base_url() -> str:
    return os.environ.get("BASE_URL", DEFAULT_BASE_URL).rstrip("/")


def server_receipt() -> dict[str, str | int | bool | list[str]]:
    parsed = urlparse(base_url()); port = parsed.port or 80; lines: list[str] = []
    try:
        result = subprocess.run(["netstat", "-ano", "-p", "TCP"], capture_output=True, text=True, check=True)
        lines = [line.strip() for line in result.stdout.splitlines() if f":{port}" in line and "LISTENING" in line]
    except FileNotFoundError:
        lines = ["netstat unavailable"]
    return {"serverStartedByHarness": False, "port": port, "serverListeners": lines, "browserClosed": True}


def action_count(path: Path) -> str:
    if not path.is_file():
        return "not run"
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return "invalid JSON"
    return str(len(value)) if isinstance(value, list) else "invalid JSON"


def write_manifest(scenario: Scenario, actions: list[Action], exit_code: int) -> None:
    manifest = ATTEMPT / "evidence-manifest.md"
    ATTEMPT.mkdir(parents=True, exist_ok=True)
    with manifest.open("w", encoding="utf-8") as handle:
        handle.write("# Project Media Explorer browser evidence\n\n")
        for name in ("happy", "edge", "regression"):
            path = ATTEMPT / name
            screenshots = [f"{file.name} ({png_size(file)})" for file in sorted(path.glob("*.png")) if file.is_file()]
            status = str(exit_code) if (path / "actions.json").is_file() else "not run"
            count = str(len(actions)) if name == scenario else action_count(path / "actions.json")
            handle.write(f"## {name}\n\n- Command: `BASE_URL={base_url()} uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario {name}`\n- Exit: `{status}`\n- Assertions/actions: `{count}`\n- Artifacts: `{path}`\n- Screenshots: `{', '.join(screenshots) or 'none'}`\n\n")
        handle.write(f"## Cleanup\n\n- `{json.dumps(server_receipt(), ensure_ascii=False)}`\n")


def parse_scenario(args: list[str]) -> Scenario:
    if len(args) != 2 or args[0] != "--scenario":
        raise SystemExit("usage: project_media_explorer_ui_harness.py --scenario happy|edge|regression")
    scenarios: dict[str, Scenario] = {"happy": "happy", "edge": "edge", "regression": "regression"}
    try:
        return scenarios[args[1]]
    except KeyError as error:
        raise SystemExit("usage: project_media_explorer_ui_harness.py --scenario happy|edge|regression") from error


def main() -> None:
    scenario = parse_scenario(sys.argv[1:]); out = artifact_dir(scenario); actions: list[Action] = []
    with sync_playwright() as playwright:
        browser: Browser = playwright.chromium.launch(headless=True)
        page: Page = browser.new_page(viewport={"width": 1280, "height": 820})
        page.add_init_script(cep_script())
        page_errors: list[str] = []; page.on("pageerror", lambda error: page_errors.append(str(error))); page.on("console", lambda message: page_errors.append(message.text) if message.type == "error" else None)
        try:
            match scenario:
                case "happy": actions = happy(page, out)
                case "edge": actions = edge(page, out)
                case "regression": actions = regression(page, out)
                case unreachable: assert_never(unreachable)
            related_errors = [error for error in page_errors if "project" in error.lower() or "media" in error.lower()]
            assert not related_errors, related_errors
            record(actions, "console-errors-related-to-project-media", details="none")
            (out / "host-state.json").write_text(json.dumps(page.evaluate("() => window.__projectMediaHarness.state"), ensure_ascii=False, indent=2), encoding="utf-8")
        finally:
            (out / "page-errors.json").write_text(json.dumps(page_errors, ensure_ascii=False, indent=2), encoding="utf-8")
            browser.close()
    save_actions(out / "actions.json", actions); write_manifest(scenario, actions, 0)


if __name__ == "__main__":
    main()
