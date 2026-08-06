from __future__ import annotations

from playwright.sync_api import Page


def host_count(page: Page) -> int:
    return int(page.evaluate("() => window.__projectMediaHarness.state.listProjectMediaCalls"))


def row_ids(page: Page) -> list[str]:
    return page.locator("#projectMediaList .project-media-row").evaluate_all("rows => rows.map(row => row.dataset.projectItemId || '')")


def set_mode(page: Page, mode: str, delay: int = 0) -> None:
    page.evaluate("({mode,delay}) => { window.__projectMediaHarness.setMode(mode); window.__projectMediaHarness.setDelay(delay); }", {"mode": mode, "delay": delay})


def refresh_done(page: Page, count: int) -> None:
    page.wait_for_function("count => window.__projectMediaHarness.state.listProjectMediaCalls >= count && document.querySelector('#projectMediaList')?.getAttribute('aria-busy') === 'false'", arg=count)
