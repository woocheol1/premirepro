# Premiere Personal Preset Command Palette Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a production `Ctrl+Space` command palette that searches and applies the current user's Premiere personal presets without using the retired hidden Effects apply path.

**Architecture:** The auto-visible TF agent panel launches a foreground-scoped PowerShell low-level keyboard hook that communicates through local JSON signal files, then requests a new modeless CEP document on `Ctrl+Space`. The modeless palette consumes the fresh first request during startup, reveals beside the pointer, reads the profile file asynchronously, transfers its byte buffer to a CEF Web Worker for list/parse work, and applies the reconstructed preset IR through the verified independent ExtendScript host module.

**Tech Stack:** Adobe CEP/CSInterface, ES5 browser JavaScript, CEF Web Workers, Node filesystem access, PowerShell with Win32 keyboard hook interop, ExtendScript, Node `node:test`.

---

## File map

- `client/premiere-preset-hotkey.js`: panel-side helper lifecycle, file signal, CEP activation.
- `client/premiere-preset-hotkey.ps1`: foreground-scoped `Ctrl+Space` hook and pointer event transport.
- `client/premiere-preset-palette.html`: new modeless command palette document.
- `client/premiere-preset-palette.css`: compact TF agent command-palette styling.
- `client/premiere-preset-palette.js`: search model, keyboard interaction, worker orchestration, apply transport.
- `client/premiere-preset-worker.js`: browser-worker catalog/parse runtime with a testable CommonJS contract.
- `client/premiere-preset-{xml,source,catalog,parser,engine}.js`: verified personal preset discovery and reconstruction engine.
- `host/preset-application-selection.jsx` and `host/preset-application.jsx`: exact-one-clip preflight and effect/property/keyframe writes.
- `client/index.html`: loads only the lightweight hotkey module before the existing main client.
- `client/premiere-preset-palette-lifecycle.js`: fresh first-request consumption, lazy load, repeated reveal/conceal behavior.
- `host/preset-bootstrap.jsx`: minimal modeless host bootstrap that avoids loading the full panel host at startup.
- `CSXS/manifest.xml`: points the existing modeless extension identifier at the new palette document.
- `tests/premiere-preset-command-palette.test.js`: command palette and hotkey behavioral contracts.
- `tests/premiere-preset-engine.test.js` plus fixture: parser/application regression coverage.

### Task 1: Lock the new command palette contract with failing tests

**Files:**
- Create: `tests/premiere-preset-command-palette.test.js`
- Create: `tests/fixtures/preset-application/personal-video-presets.prfpset`
- Create: `tests/premiere-preset-engine.test.js`

- [ ] **Step 1: Write the failing command-palette tests**

```js
test("filters Korean preset names and folder paths", () => {
  const model = require("../client/premiere-preset-palette-model");
  assert.deepEqual(model.filterPresets(items, "이동").map((item) => item.treeId), ["2"]);
});

test("production startup wires a foreground-only Ctrl+Space helper without scanning presets", () => {
  assert.match(panelHtml, /premiere-preset-hotkey\.js/);
  assert.doesNotMatch(hotkeyJs, /listPresets|parsePreset|readFileSync/);
  assert.match(hotkeyPs, /WH_KEYBOARD_LL/);
});
```

- [ ] **Step 2: Run tests and confirm RED**

Run: `node --test tests/premiere-preset-command-palette.test.js tests/premiere-preset-engine.test.js`

Expected: FAIL because the new palette model, worker, hotkey, and engine files are absent from the production tree.

### Task 2: Land the verified preset engine in the production tree

**Files:**
- Create: `client/premiere-preset-xml.js`
- Create: `client/premiere-preset-source.js`
- Create: `client/premiere-preset-catalog.js`
- Create: `client/premiere-preset-parser.js`
- Create: `client/premiere-preset-engine.js`
- Create: `host/preset-application-selection.jsx`
- Create: `host/preset-application.jsx`

- [ ] **Step 1: Add the bounded parser and host modules**

The public engine contract is:

```js
{
  discoverPresetFiles(options),
  listPresets({ presetPath }),
  parsePreset({ presetPath, treeId }),
  buildApplyScript(hostModulePath, preset),
  applyPreset({ presetPath, treeId, hostModulePath, evalScript })
}
```

- [ ] **Step 2: Run engine tests and confirm GREEN**

Run: `node --test tests/premiere-preset-engine.test.js`

Expected: all engine discovery, parse, independent-host, and timeout tests pass.

### Task 3: Implement lazy catalog/search/apply

**Files:**
- Create: `client/premiere-preset-palette-model.js`
- Create: `client/premiere-preset-worker.js`
- Create: `client/premiere-preset-palette.js`
- Create: `client/premiere-preset-palette.html`
- Create: `client/premiere-preset-palette.css`

- [ ] **Step 1: Implement pure search and selection helpers**

```js
function filterPresets(items, query) {
  var needle = normalize(query);
  return items.filter(function (item) {
    return normalize(item.name + " " + (item.categoryPath || []).join(" / ")).indexOf(needle) >= 0;
  });
}
```

- [ ] **Step 2: Implement off-renderer Web Worker work**

```js
// catalog receives a transferred UTF-8 ArrayBuffer and caches decoded XML.
// parse receives treeId and returns schemaVersion 2 preset IR from that cache.
self.onmessage = function (event) { /* post { ok, type, data } */ };
```

- [ ] **Step 3: Implement the palette controller**

The controller starts `catalog` only on palette DOM load, preserves Korean IME composition, updates the listbox on input, moves selection with arrow keys, closes with Escape, and invokes `buildApplyScript()` plus `CSInterface.evalScript()` only after Enter/double-click.

- [ ] **Step 4: Run command-palette tests and confirm GREEN**

Run: `node --test tests/premiere-preset-command-palette.test.js tests/premiere-preset-engine.test.js`

Expected: all targeted tests pass.

### Task 4: Implement the foreground-only global shortcut

**Files:**
- Create: `client/premiere-preset-hotkey.js`
- Create: `client/premiere-preset-hotkey.ps1`
- Modify: `client/index.html`
- Modify: `CSXS/manifest.xml`

- [ ] **Step 1: Add the Windows hook helper**

The hook callback returns a nonzero value only for a new `VK_SPACE` keydown while Ctrl is held and `GetForegroundWindow()` belongs to `Adobe Premiere Pro`. All other input calls `CallNextHookEx`.

- [ ] **Step 2: Add the panel controller**

```js
child = spawn("powershell.exe", args, { windowsHide: true });
child.stdout.on("data", handleJsonLines);
// each event writes effect-palette-open-request.json then calls:
cs.requestOpenExtension("com.dnal.premiereagent.effectPalette", "");
```

- [ ] **Step 3: Wire only the lightweight panel controller at startup**

Add `<script defer src="./premiere-preset-hotkey.js"></script>` before `index.js`. Change the modeless extension `MainPath` to `./client/premiere-preset-palette.html`, use the minimal `host/preset-bootstrap.jsx`, and keep `AutoVisible=false`; the lifecycle consumes the fresh request that triggered its first load and performs no catalog read before that request.

- [ ] **Step 4: Run contract tests and static diagnostics**

Run: `node --test tests/premiere-preset-command-palette.test.js tests/premiere-preset-engine.test.js`

Expected: all tests pass and the LSP reports no diagnostics in changed JavaScript.

### Task 5: Install and manually verify in Premiere

**Files:**
- Update evidence: `.omo/evidence/premiere-preset-command-palette-20260828/`

- [ ] **Step 1: Install the current production source with the existing installer**

Run: `powershell -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1`

Expected: the installed CEP payload contains the new palette, hotkey, worker, parser, and host modules without overwriting unrelated source changes.

- [ ] **Step 2: Verify the real user flow**

Open Premiere without the known heavy QA project, select exactly one video clip, press `Ctrl+Space`, search a known Korean personal preset, press Enter, and observe a `confirmed` status.

- [ ] **Step 3: Verify the resulting clip state**

Read back the selected clip's new component and keyframes through the host bridge and save the result JSON plus screenshots/logs under the evidence directory.

- [ ] **Step 4: Reconcile the plan**

Mark every task complete only after the live surface evidence exists. Report any unrelated pre-existing test failures separately without changing them.
