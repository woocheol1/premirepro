# Codex Adapter

Use this adapter when running the harness from Codex.

## Recommended Invocation

If the user invokes `$ultimate-browsing`, follow that skill first for routing. This harness records the Rednote-specific repeated workflow; it does not replace the skill.

## Browser Capture Pattern

Use Playwright or an equivalent browser tool.

For the TFstudio shorts product-search implementation, prefer the app collector instead of a one-off script:

- Backend collector: `backend/app/services/product_search/rednote_collector.py`
- Payload parser: `backend/app/services/product_search/rednote_search.py`
- Profile maintenance: `backend/app/services/product_search/rednote_collector_support.py`
- Frontend panel: `frontend/src/features/product-search/RednoteResearchPanel.tsx`

The app collector uses a user-local persistent profile under the TFstudio app-data directory, opens a visible browser when login must be refreshed, and captures `/api/sns/web/v1/search/` responses for authenticated video cards.

```python
import asyncio, json, sys, urllib.parse
from playwright.async_api import async_playwright

async def capture(keyword):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            viewport={"width": 1366, "height": 900},
            locale="ko-KR",
        )
        seen = []

        async def on_response(resp):
            if "search/recommend" in resp.url:
                seen.append({
                    "url": resp.url,
                    "status": resp.status,
                    "text": await resp.text(),
                })

        page.on("response", on_response)
        await page.goto("https://www.rednote.com/explore", wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(5000)
        target = "https://www.rednote.com/search_result?keyword=" + urllib.parse.quote(keyword) + "&type=51"
        await page.goto(target, wait_until="domcontentloaded", timeout=60000)
        await page.wait_for_timeout(6000)
        await browser.close()
        return seen
```

## Known Signals

- Guest session: `/api/sns/web/v1/login/activate` returns success.
- Suggestion source: `/api/sns/web/v1/search/recommend?keyword=...`.
- Authenticated card source: `/api/sns/web/v1/search/notes`.
- Video cards: `data.items[].note_card.type == "video"`.
- Direct unsigned API failure: `406` with `{"code":-1,"success":false}`.
- Login-gated visible cards: body text includes login/QR/verification wording such as `login`, `QR`, `登录`, or `验证码`.
- Profile locked: Chromium reports the user data directory or process singleton is already in use.

## Profile Storage Maintenance

Safe cleanup targets:

- `Default/Cache`
- `Default/Code Cache`
- `Default/GPUCache`
- `Default/DawnCache`
- `Default/Shared Dictionary`
- `Default/Service Worker/CacheStorage`
- `Default/Service Worker/ScriptCache`
- `GrShaderCache`
- `ShaderCache`
- `GPUPersistentCache`
- `component_crx_cache`
- `extensions_crx_cache`
- `Crashpad/reports`
- `Crashpad/attachments`

Do not clean `Cookies`, `Local Storage`, `IndexedDB`, account data, auth tokens, QR data, phone numbers, or profile preference files.

## Reporting

Report in Korean for Korean users. Include:

- access limitation;
- captured Chinese suggestions;
- authenticated video card titles when captured;
- inferred Korean item labels;
- confidence and follow-up search terms.
