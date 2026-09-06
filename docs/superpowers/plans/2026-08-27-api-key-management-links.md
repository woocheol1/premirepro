# API Key Management Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `키 발급/관리` button beside every API credential field in Settings so each official key-management page opens in the system browser.

**Architecture:** Keep link destinations in a controller-owned provider allowlist and place only provider identifiers in the DOM. Reuse the existing `openExternalUrl` bridge, existing settings button styling, and the current i18n system. Add one focused source-contract test because the legacy CEP controller is a browser IIFE without a direct unit-test export.

**Tech Stack:** Vanilla HTML, CSS, ES5-compatible JavaScript, Node.js built-in test runner, TF Agent dev preview.

---

## File Structure

- Create `tests/api-key-management-links.test.js`: focused contract tests for provider buttons, allowlisted URLs, localized labels, event delegation, and responsive layout.
- Modify `client/index.html`: wrap each credential field in a provider row and add five management buttons with provider identifiers and localized accessible names.
- Modify `client/index.js`: define the provider URL allowlist, register `settingsApiPanel`, delegate management-button clicks, and pass the allowlisted URL to `openExternalUrl`.
- Modify `client/i18n.js`: add Korean, English, and Japanese visible and accessible labels.
- Modify `client/styles.css`: align buttons to the right of inputs and stack the row below 620px.

### Task 1: Lock the API-key link contract with a failing test

**Files:**
- Create: `tests/api-key-management-links.test.js`

- [ ] **Step 1: Write the failing source-contract tests**

```js
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const controller = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");
const i18n = fs.readFileSync(path.join(root, "client", "i18n.js"), "utf8");

const providers = [
  ["pexels", "https://www.pexels.com/api/key/"],
  ["unsplash", "https://unsplash.com/oauth/applications"],
  ["pixabay", "https://pixabay.com/api/docs/"],
  ["typecast", "https://studio.typecast.ai/developers/api"],
  ["elevenlabs", "https://elevenlabs.io/app/developers/api-keys"]
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("Given API settings, When rendered, Then every provider exposes one localized key-management button", () => {
  assert.equal((html.match(/data-api-key-management=/g) || []).length, providers.length);
  providers.forEach(([provider]) => {
    assert.match(html, new RegExp(`data-api-key-management=["']${provider}["']`));
    assert.match(html, new RegExp(`data-i18n-aria-label=["']settings\\.manageKey\\.${provider}["']`));
  });
  assert.equal((i18n.match(/["']settings\.manageKey["']\s*:/g) || []).length, 3);
});

test("Given a management button, When clicked, Then only the provider allowlist can reach the external browser", () => {
  const allowlist = controller.match(/var API_KEY_MANAGEMENT_URLS = \{([\s\S]*?)\n  \};/);
  assert.ok(allowlist, "API key management allowlist is missing");
  providers.forEach(([provider, url]) => {
    assert.match(allowlist[1], new RegExp(`${provider}:\\s*["']${escapeRegExp(url)}["']`));
  });
  assert.match(controller, /function openApiKeyManagementPage\(provider\)[\s\S]*API_KEY_MANAGEMENT_URLS\[provider\][\s\S]*openExternalUrl\(url\)/);
  assert.match(controller, /on\(els\.settingsApiPanel, "click", function \(event\)[\s\S]*data-api-key-management/);
  assert.doesNotMatch(html, /data-api-key-management-url=/);
});

test("Given narrow settings, When provider rows wrap, Then fields and actions remain reachable", () => {
  assert.match(styles, /\.api-key-provider-row\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto/);
  assert.match(styles, /@media \(max-width:\s*620px\)[\s\S]*\.api-key-provider-row\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(styles, /\.api-key-provider-actions\s*\{[\s\S]*display:\s*flex/);
});
```

- [ ] **Step 2: Run the new test and confirm the intended failure**

Run:

```powershell
node --test tests/api-key-management-links.test.js
```

Expected: FAIL because `data-api-key-management`, `API_KEY_MANAGEMENT_URLS`, and `.api-key-provider-row` do not exist yet.

### Task 2: Add localized provider-row buttons

**Files:**
- Modify: `client/index.html:2976-3034`
- Modify: `client/i18n.js:118-127,263-272,408-417`

- [ ] **Step 1: Convert each media credential into a provider row**

Replace the three standalone media labels with these complete provider rows:

```html
<div class="api-key-provider-row media-api-provider-row">
  <label class="field media-key-field">
    <span>Pexels API Key <small id="pexelsApiKeyMask" data-i18n-dynamic>미설정</small></span>
    <input id="pexelsApiKeyInput" type="password" placeholder="저장된 키 유지 또는 새 키 입력" data-i18n-placeholder="settings.key.placeholder" autocomplete="off" />
  </label>
  <div class="api-key-provider-actions">
    <button type="button" data-api-key-management="pexels" data-i18n="settings.manageKey" data-i18n-aria-label="settings.manageKey.pexels" aria-label="Pexels API 키 발급 및 관리 페이지 열기">키 발급/관리</button>
  </div>
</div>
<div class="api-key-provider-row media-api-provider-row">
  <label class="field media-key-field">
    <span>Unsplash Access Key <small id="unsplashApiKeyMask" data-i18n-dynamic>미설정</small></span>
    <input id="unsplashApiKeyInput" type="password" placeholder="저장된 키 유지 또는 새 키 입력" data-i18n-placeholder="settings.key.placeholder" autocomplete="off" />
  </label>
  <div class="api-key-provider-actions">
    <button type="button" data-api-key-management="unsplash" data-i18n="settings.manageKey" data-i18n-aria-label="settings.manageKey.unsplash" aria-label="Unsplash API 키 발급 및 관리 페이지 열기">키 발급/관리</button>
  </div>
</div>
<div class="api-key-provider-row media-api-provider-row">
  <label class="field media-key-field">
    <span>Pixabay API Key <small id="pixabayApiKeyMask" data-i18n-dynamic>미설정</small></span>
    <input id="pixabayApiKeyInput" type="password" placeholder="저장된 키 유지 또는 새 키 입력" data-i18n-placeholder="settings.key.placeholder" autocomplete="off" />
  </label>
  <div class="api-key-provider-actions">
    <button type="button" data-api-key-management="pixabay" data-i18n="settings.manageKey" data-i18n-aria-label="settings.manageKey.pixabay" aria-label="Pixabay API 키 발급 및 관리 페이지 열기">키 발급/관리</button>
  </div>
</div>
```

- [ ] **Step 2: Group management and connection actions for Typecast and ElevenLabs**

Keep the existing fields and replace the standalone test buttons with these complete action groups:

```html
<div class="api-key-provider-actions">
  <button type="button" data-api-key-management="typecast" data-i18n="settings.manageKey" data-i18n-aria-label="settings.manageKey.typecast" aria-label="Typecast API 키 발급 및 관리 페이지 열기">키 발급/관리</button>
  <button type="button" data-tts-api-test="typecast" data-i18n="settings.testTypecast">Typecast 연결 확인</button>
</div>
<div class="api-key-provider-actions">
  <button type="button" data-api-key-management="elevenlabs" data-i18n="settings.manageKey" data-i18n-aria-label="settings.manageKey.elevenlabs" aria-label="ElevenLabs API 키 발급 및 관리 페이지 열기">키 발급/관리</button>
  <button type="button" data-tts-api-test="elevenlabs" data-i18n="settings.testElevenLabs">ElevenLabs 연결 확인</button>
</div>
```

- [ ] **Step 3: Add all three locale dictionaries**

Add these entries to Korean:

```js
"settings.manageKey": "키 발급/관리",
"settings.manageKey.pexels": "Pexels API 키 발급 및 관리 페이지 열기",
"settings.manageKey.unsplash": "Unsplash API 키 발급 및 관리 페이지 열기",
"settings.manageKey.pixabay": "Pixabay API 키 발급 및 관리 페이지 열기",
"settings.manageKey.typecast": "Typecast API 키 발급 및 관리 페이지 열기",
"settings.manageKey.elevenlabs": "ElevenLabs API 키 발급 및 관리 페이지 열기",
```

Add these entries to English:

```js
"settings.manageKey": "Manage key",
"settings.manageKey.pexels": "Open the Pexels API key management page",
"settings.manageKey.unsplash": "Open the Unsplash API key management page",
"settings.manageKey.pixabay": "Open the Pixabay API key management page",
"settings.manageKey.typecast": "Open the Typecast API key management page",
"settings.manageKey.elevenlabs": "Open the ElevenLabs API key management page",
```

Add these entries to Japanese:

```js
"settings.manageKey": "キー発行・管理",
"settings.manageKey.pexels": "Pexels APIキーの発行・管理ページを開く",
"settings.manageKey.unsplash": "Unsplash APIキーの発行・管理ページを開く",
"settings.manageKey.pixabay": "Pixabay APIキーの発行・管理ページを開く",
"settings.manageKey.typecast": "Typecast APIキーの発行・管理ページを開く",
"settings.manageKey.elevenlabs": "ElevenLabs APIキーの発行・管理ページを開く",
```

### Task 3: Wire the fixed provider allowlist to the existing browser bridge

**Files:**
- Modify: `client/index.js:8-15,1811-1823,3061-3076,6800-6825`

- [ ] **Step 1: Add the fixed allowlist beside the settings constants**

```js
var API_KEY_MANAGEMENT_URLS = {
  pexels: "https://www.pexels.com/api/key/",
  unsplash: "https://unsplash.com/oauth/applications",
  pixabay: "https://pixabay.com/api/docs/",
  typecast: "https://studio.typecast.ai/developers/api",
  elevenlabs: "https://elevenlabs.io/app/developers/api-keys"
};
```

- [ ] **Step 2: Register the API settings panel element**

Add `"settingsApiPanel"` to the existing `cacheElements` ID array beside `"settingsTabList"`.

- [ ] **Step 3: Add the provider-only opener before `openExternalUrl`**

```js
function openApiKeyManagementPage(provider) {
  var url = API_KEY_MANAGEMENT_URLS[provider];
  if (url) {
    openExternalUrl(url);
  }
}
```

- [ ] **Step 4: Delegate management clicks from the API panel**

Add this next to the existing settings event handlers:

```js
on(els.settingsApiPanel, "click", function (event) {
  var button = event.target && event.target.closest
    ? event.target.closest("[data-api-key-management]")
    : null;
  if (button && els.settingsApiPanel.contains(button)) {
    openApiKeyManagementPage(button.getAttribute("data-api-key-management"));
  }
});
```

The DOM supplies only a provider key. Unknown keys return without calling `openExternalUrl`.

### Task 4: Align buttons with fields and preserve the narrow layout

**Files:**
- Modify: `client/styles.css:15320-15364`

- [ ] **Step 1: Add the shared provider row and action styles**

```css
.api-key-provider-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 8px;
  margin-top: 12px;
}

.media-api-provider-row:first-of-type {
  margin-top: 0;
}

.api-key-provider-row .field {
  min-width: 0;
  margin: 0;
}

.api-key-provider-actions {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.api-key-provider-actions > button {
  width: auto;
}
```

Remove the superseded one-column layout declarations from `.tts-api-provider-row` while retaining TTS-specific status styling.

- [ ] **Step 2: Add the 620px stacking rule**

```css
@media (max-width: 620px) {
  .api-key-provider-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .api-key-provider-actions {
    flex-wrap: wrap;
  }

  .api-key-provider-actions > button {
    flex: 1 1 auto;
  }
}
```

- [ ] **Step 3: Run the focused test until it passes**

Run:

```powershell
node --test tests/api-key-management-links.test.js
```

Expected: 3 tests pass.

### Task 5: Verify regression safety and real UI behavior

**Files:**
- Verify: `client/index.html`
- Verify: `client/index.js`
- Verify: `client/i18n.js`
- Verify: `client/styles.css`

- [ ] **Step 1: Run related settings regression tests**

Run:

```powershell
node --test tests/api-key-management-links.test.js tests/tts-credential-settings.test.js tests/runtime-settings-ui.test.js tests/panel-regressions.test.js
```

Expected: all tests pass. If a failure predates this change, confirm it still fails against the pre-change files and report it without editing unrelated behavior.

- [ ] **Step 2: Validate the production preview inputs**

Run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-dev-preview.ps1 -ValidateOnly -NoBrowser
```

Expected: preview validation succeeds with no missing client references.

- [ ] **Step 3: Perform browser-based design QA**

Start the preview with `start-dev-preview.ps1 -Serve -NoBrowser`, open the reported localhost URL in real Chrome, open Settings, select `API 연결`, and capture screenshots at 375px, 768px, and 1280px widths. Verify:

```text
- All five management buttons are visible.
- Desktop and tablet rows align the button group to the input field.
- At 375px, fields and button groups stack without horizontal overflow.
- Hover and keyboard focus remain visible with existing token colors.
- Clicking each button reaches the exact allowlisted URL through the system-browser bridge.
- Clicking a management button does not close Settings or alter an entered key.
- Browser console contains no new errors.
```

- [ ] **Step 4: Review only the task-owned diff**

Run:

```powershell
git diff -- client/index.html client/index.js client/i18n.js client/styles.css tests/api-key-management-links.test.js
```

Expected: only API-key management button changes appear in the task-owned hunks. Do not stage or commit the already-present unrelated edits in the shared dirty worktree.
