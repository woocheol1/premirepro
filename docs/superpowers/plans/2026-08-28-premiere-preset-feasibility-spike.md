# Premiere Personal Preset Feasibility Spike Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove or refute that a real Premiere Pro personal Crop preset can be parsed and reconstructed on one selected scratch clip without product UI or guessed preset APIs.

**Architecture:** Export one isolated `TF Feasibility Crop 17` fixture from Premiere 26.3.2, parse it into a small intermediate representation, preflight it as a supported static built-in preset, and execute that representation through a standalone JSX probe loaded only in a live CEP development context. The hidden Effects implementation remains disabled and unreferenced; real Effect Controls observation is the release gate for the spike.

**Tech Stack:** Node.js built-in test runner and filesystem APIs, dependency-free JavaScript XML scanner, Adobe CEP/ExtendScript JSX, live Premiere Pro 2026, Chrome/CEP browser automation, Markdown evidence.

---

## File map

- Create `tests/fixtures/preset-feasibility/tf-feasibility-crop-17.prfpset`: the single exported fixture, inspected to contain no unrelated presets.
- Create `tools/preset-feasibility/xml-document.js`: dependency-free XML tokenizer/tree builder; no Premiere semantics.
- Create `tools/preset-feasibility/preset-parser.js`: resolves Premiere object references into Preset IR.
- Create `tools/preset-feasibility/preset-compatibility.js`: classifies whether the first spike may execute without partial mutation.
- Create `host/preset-feasibility-probe.jsx`: standalone live-Premiere executor and after-state reader.
- Create `tools/preset-feasibility/run-preset-feasibility.js`: development-only CEP driver and evidence writer.
- Create `tests/preset-feasibility-xml.test.js`: XML tokenizer contract.
- Create `tests/preset-feasibility-parser.test.js`: real fixture parsing and compatibility contract.
- Create `tests/preset-feasibility-host-contract.test.js`: static isolation and structured result contract.
- Create `.omo/evidence/preset-feasibility-20260828/manual-qa.md`: artifact-backed real-Premiere verdict.

### Task 1: Acquire one isolated real Premiere fixture

**Files:**
- Create: `tests/fixtures/preset-feasibility/tf-feasibility-crop-17.prfpset`
- Create: `.omo/evidence/preset-feasibility-20260828/fixture-notes.md`

- [ ] **Step 1: Create the scratch surface in Premiere**

Create a new project under `.omo/evidence/preset-feasibility-20260828/preset-feasibility.prproj`. Import the repository `image.png`, create a sequence from it, duplicate the still so one clip is the donor and one is the clean target, and select only the donor.

- [ ] **Step 2: Create the personal preset**

Apply the built-in Crop effect to the donor, set Left to `17.0`, keep Top/Right/Bottom and Edge Feather at `0.0`, keep Zoom disabled, then save it as `TF Feasibility Crop 17` with the Scale preset type.

- [ ] **Step 3: Export only the created preset**

In Effects > Presets, right-click `TF Feasibility Crop 17`, export it to the evidence directory, then copy that exported single-preset file to:

```powershell
New-Item -ItemType Directory -Force -Path 'tests\fixtures\preset-feasibility'
Copy-Item -LiteralPath '.omo\evidence\preset-feasibility-20260828\TF Feasibility Crop 17.prfpset' -Destination 'tests\fixtures\preset-feasibility\tf-feasibility-crop-17.prfpset'
```

- [ ] **Step 4: Prove the fixture is isolated before committing it**

Run:

```powershell
rg -n '<Name>|<FilterMatchName>|<CurrentValue>|<Keyframes>' 'tests\fixtures\preset-feasibility\tf-feasibility-crop-17.prfpset'
```

Expected: one preset tree item named `TF Feasibility Crop 17`, one `AE.ADBE AECrop` filter, six Crop parameters, and no unrelated personal preset names.

- [ ] **Step 5: Record fixture provenance**

Write `fixture-notes.md` with Premiere version `26.3.2`, preset name, source effect, expected values, export time, and the fixture SHA-256 from:

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'tests\fixtures\preset-feasibility\tf-feasibility-crop-17.prfpset'
```

- [ ] **Step 6: Commit the isolated fixture**

```bash
git add tests/fixtures/preset-feasibility/tf-feasibility-crop-17.prfpset
git commit -m "test: add real Premiere Crop preset fixture"
```

### Task 2: Parse XML without regex object reconstruction

**Files:**
- Create: `tools/preset-feasibility/xml-document.js`
- Create: `tests/preset-feasibility-xml.test.js`

- [ ] **Step 1: Write the failing XML tree test**

```js
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseXmlDocument } = require("../tools/preset-feasibility/xml-document");

test("Given referenced Premiere XML objects, When parsed, Then attributes, text, children, and object IDs remain addressable", () => {
  const document = parseXmlDocument(`
    <PremiereData Version="3">
      <FilterPreset ObjectID="10"><Component ObjectRef="11"/></FilterPreset>
      <VideoFilterComponent ObjectID="11"><MatchName>AE.ADBE AECrop</MatchName></VideoFilterComponent>
    </PremiereData>`);
  assert.equal(document.root.name, "PremiereData");
  assert.equal(document.objectsById["10"].children[0].attributes.ObjectRef, "11");
  assert.equal(document.objectsById["11"].children[0].text, "AE.ADBE AECrop");
});
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```bash
node --test tests/preset-feasibility-xml.test.js
```

Expected: FAIL because `tools/preset-feasibility/xml-document.js` does not exist.

- [ ] **Step 3: Implement a stack-based XML scanner**

Implement `parseXmlDocument(text)` with these exact boundaries:

```js
function parseXmlDocument(text) {
  const root = { name: "#document", attributes: {}, children: [], text: "" };
  const stack = [root];
  const objectsById = Object.create(null);
  const tokenPattern = /<!--[\s\S]*?-->|<\?[^>]*\?>|<\/[^>]+>|<[^>]+>|[^<]+/g;
  for (const token of String(text).match(tokenPattern) || []) {
    consumeToken(token, stack, objectsById);
  }
  if (stack.length !== 1 || root.children.length !== 1) {
    throw new Error("Preset XML must contain exactly one balanced root element.");
  }
  return { root: root.children[0], objectsById };
}
```

`consumeToken` must parse quoted attributes, decode the five XML entities, preserve child order, reject mismatched closing tags, and register every node with an `ObjectID`. It must not interpret Premiere tags.

- [ ] **Step 4: Run the XML test and verify GREEN**

Run:

```bash
node --test tests/preset-feasibility-xml.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit the XML boundary**

```bash
git add tools/preset-feasibility/xml-document.js tests/preset-feasibility-xml.test.js
git commit -m "feat: parse Premiere preset XML into an object table"
```

### Task 3: Resolve the real fixture into Preset IR

**Files:**
- Create: `tools/preset-feasibility/preset-parser.js`
- Create: `tests/preset-feasibility-parser.test.js`

- [ ] **Step 1: Write the failing fixture test**

```js
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const { parsePremierePreset } = require("../tools/preset-feasibility/preset-parser");

test("Given the real Crop fixture, When parsed, Then stable effect identity and six static parameters are preserved", () => {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "preset-feasibility", "tf-feasibility-crop-17.prfpset"), "utf8");
  const preset = parsePremierePreset(fixture, "TF Feasibility Crop 17");
  assert.equal(preset.name, "TF Feasibility Crop 17");
  assert.equal(preset.filters.length, 1);
  assert.equal(preset.filters[0].matchName, "AE.ADBE AECrop");
  assert.equal(preset.filters[0].mediaType, "video");
  assert.equal(preset.filters[0].parameters.length, 6);
  assert.equal(preset.filters[0].parameters[0].parameterId, 1);
  assert.equal(preset.filters[0].parameters[0].value, 17);
  assert.equal(preset.filters[0].parameters[0].isTimeVarying, false);
});
```

- [ ] **Step 2: Run the parser test and verify RED**

Run:

```bash
node --test tests/preset-feasibility-parser.test.js
```

Expected: FAIL because `parsePremierePreset` does not exist.

- [ ] **Step 3: Implement object-reference resolution**

Implement `parsePremierePreset(text, presetName)` so it follows this real Premiere graph:

```text
TreeItem.Name == presetName
TreeItem.Data@ObjectRef -> FilterPresetItem
FilterPresetItem.FilterPresets.FilterPreset@ObjectRef -> FilterPreset
FilterPreset.Component@ObjectRef -> VideoFilterComponent
VideoFilterComponent.Component.Params.Param@ObjectRef -> VideoComponentParam
```

Emit this fixed IR shape:

```js
{
  schemaVersion: 1,
  name: "TF Feasibility Crop 17",
  timeMode: "scale",
  filters: [{
    mediaType: "video",
    matchName: "AE.ADBE AECrop",
    parameters: [{
      index: 0,
      parameterId: 1,
      controlType: "number",
      value: 17,
      isTimeVarying: false,
      keyframes: []
    }]
  }]
}
```

Map `ParameterControlType` 2 to `number`, 4 to `boolean`, and 7 to `enum`. Reject missing references, duplicate target names, unknown required control types, and non-empty keyframes in this first fixture.

- [ ] **Step 4: Run parser tests and verify GREEN**

Run:

```bash
node --test tests/preset-feasibility-xml.test.js tests/preset-feasibility-parser.test.js
```

Expected: both files PASS.

- [ ] **Step 5: Commit the real preset parser**

```bash
git add tools/preset-feasibility/preset-parser.js tests/preset-feasibility-parser.test.js
git commit -m "feat: resolve a Premiere Crop preset into IR"
```

### Task 4: Reject unsupported representations before mutation

**Files:**
- Create: `tools/preset-feasibility/preset-compatibility.js`
- Modify: `tests/preset-feasibility-parser.test.js`

- [ ] **Step 1: Write failing compatibility tests**

```js
const { classifyPreset } = require("../tools/preset-feasibility/preset-compatibility");

test("Given one static built-in video filter, When classified, Then it is executable by the feasibility probe", () => {
  assert.deepEqual(classifyPreset(parseFixture()), { status: "candidate", reasons: [] });
});

test("Given keyframes or an opaque control, When classified, Then execution is rejected before host mutation", () => {
  const preset = parseFixture();
  preset.filters[0].parameters[0].isTimeVarying = true;
  assert.deepEqual(classifyPreset(preset), { status: "unsupported_preset_data", reasons: ["time-varying parameter 1"] });
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```bash
node --test tests/preset-feasibility-parser.test.js
```

Expected: FAIL because `classifyPreset` does not exist.

- [ ] **Step 3: Implement the exact first-spike policy**

Return `candidate` only for schema version 1, exactly one video filter, match name `AE.ADBE AECrop`, six static parameters, and control types `number`, `boolean`, or `enum`. Return `unsupported_preset_data` with explicit reasons for every other shape.

- [ ] **Step 4: Run and verify GREEN**

Run:

```bash
node --test tests/preset-feasibility-parser.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit the compatibility gate**

```bash
git add tools/preset-feasibility/preset-compatibility.js tests/preset-feasibility-parser.test.js
git commit -m "feat: gate the first preset reconstruction candidate"
```

### Task 5: Add an isolated live-Premiere executor

**Files:**
- Create: `host/preset-feasibility-probe.jsx`
- Create: `tests/preset-feasibility-host-contract.test.js`

- [ ] **Step 1: Write the failing isolation contract**

```js
const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");

test("Given the feasibility probe, When inspected, Then it is isolated from the hidden Effects implementation and guessed preset APIs", () => {
  const source = fs.readFileSync("host/preset-feasibility-probe.jsx", "utf8");
  assert.doesNotMatch(source, /effects\.jsx|applyPreset|addPreset|importPreset|PREMIERE_EFFECTS_ENABLED/);
  assert.match(source, /TFAgentPresetFeasibilityProbe/);
  assert.match(source, /getVideoEffectList/);
  assert.match(source, /addVideoEffect/);
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```bash
node --test tests/preset-feasibility-host-contract.test.js
```

Expected: FAIL because the standalone JSX probe does not exist.

- [ ] **Step 3: Implement preflight and execution**

Expose only:

```js
TFAgentPresetFeasibilityProbe = {
  run: function (jsonString) { /* returns a JSON string */ }
};
```

`run` must:

1. parse the schema-1 payload;
2. require one active sequence and one selected video clip;
3. enumerate `qe.project.getVideoEffectList()` and resolve exactly one runtime object with match name `AE.ADBE AECrop`;
4. resolve the corresponding selected QE clip by track position plus exact start/end timing;
5. preflight the public clip component count and Crop parameter count;
6. call `addVideoEffect` once;
7. find the newly added public component by match name;
8. set six static values by the preset's parameter index using `setValue(value, true)`;
9. read all six values back and compare numbers with tolerance `0.0001`;
10. return `confirmed`, `partial`, or the exact terminal error from the design.

The script must not fall back to display-name matching for parameters and must not continue after a preflight mismatch.

- [ ] **Step 4: Run the isolation contract and verify GREEN**

Run:

```bash
node --test tests/preset-feasibility-host-contract.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit the standalone host probe**

```bash
git add host/preset-feasibility-probe.jsx tests/preset-feasibility-host-contract.test.js
git commit -m "feat: add isolated Premiere preset reconstruction probe"
```

### Task 6: Add the development-only CEP driver

**Files:**
- Create: `tools/preset-feasibility/run-preset-feasibility.js`
- Create: `tests/preset-feasibility-driver.test.js`

- [ ] **Step 1: Write the failing driver serialization test**

```js
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildEvalScript } = require("../tools/preset-feasibility/run-preset-feasibility");

test("Given a probe path and IR, When the eval script is built, Then both are encoded without executable interpolation", () => {
  const script = buildEvalScript("F:\\repo\\host\\preset-feasibility-probe.jsx", { schemaVersion: 1, name: 'A "quoted" preset' });
  assert.match(script, /^\$\.evalFile\(new File\(/);
  assert.match(script, /TFAgentPresetFeasibilityProbe\.run/);
  assert.doesNotMatch(script, /effects\.jsx|applyPreset/);
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```bash
node --test tests/preset-feasibility-driver.test.js
```

Expected: FAIL because the driver does not exist.

- [ ] **Step 3: Implement safe serialization and evidence recording**

`buildEvalScript(probePath, ir)` must JSON-encode the path and the serialized IR twice so quotes cannot escape into ExtendScript source. The browser entry point must require a live `window.__adobe_cep__.evalScript`, invoke the script, parse its callback JSON, and write `parsed-ir.json` plus `host-result.json` into the explicit evidence directory supplied by the QA operator.

- [ ] **Step 4: Run and verify GREEN**

Run:

```bash
node --test tests/preset-feasibility-driver.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit the driver**

```bash
git add tools/preset-feasibility/run-preset-feasibility.js tests/preset-feasibility-driver.test.js
git commit -m "test: drive the preset probe through a live CEP context"
```

### Task 7: Execute the real Premiere gate

**Files:**
- Create: `.omo/evidence/preset-feasibility-20260828/parsed-ir.json`
- Create: `.omo/evidence/preset-feasibility-20260828/host-result.json`
- Create: `.omo/evidence/preset-feasibility-20260828/before.png`
- Create: `.omo/evidence/preset-feasibility-20260828/after.png`
- Create: `.omo/evidence/preset-feasibility-20260828/manual-qa.md`

- [ ] **Step 1: Prepare the clean target**

In the scratch project, select only the clean target clip and open Effect Controls. Capture `before.png` proving Crop is absent.

- [ ] **Step 2: Execute through the live CEP context**

Use browser automation against the running TF agent CEP page to load `tools/preset-feasibility/run-preset-feasibility.js`, provide the fixture and evidence paths, and await the `evalScript` callback. Do not click or expose a product UI control.

- [ ] **Step 3: Inspect the host result**

Expected `host-result.json` essentials:

```json
{
  "status": "confirmed",
  "effectMatchName": "AE.ADBE AECrop",
  "expectedValues": [17, 0, 0, 0, false, 0],
  "actualValues": [17, 0, 0, 0, false, 0]
}
```

- [ ] **Step 4: Observe Effect Controls**

Capture `after.png` with the selected target clip showing Crop, Left `17.0%`, all other Crop values at the fixture defaults, and no keyframes.

- [ ] **Step 5: Write the manual QA verdict**

`manual-qa.md` must record the Premiere build, fixture hash, project path, selected clip, exact command path, structured result, observed values, screenshot paths, and one verdict: `CONFIRMED`, `PARTIAL`, or `REFUTED`.

- [ ] **Step 6: Run the full non-UI test set**

Run:

```bash
node --test tests/preset-feasibility-xml.test.js tests/preset-feasibility-parser.test.js tests/preset-feasibility-host-contract.test.js tests/preset-feasibility-driver.test.js
```

Expected: all tests PASS. This does not replace the real Premiere verdict.

### Task 8: Close the spike without production UI work

**Files:**
- Create: `.omo/evidence/preset-feasibility-20260828/conclusion.md`
- Modify: `docs/superpowers/specs/2026-08-28-premiere-preset-feasibility-spike-design.md` only if the observed boundary contradicts the design assumption.

- [ ] **Step 1: Write the evidence-backed conclusion**

If `CONFIRMED`, state only that one static built-in Crop preset is reconstructable and list every untested category. If `PARTIAL` or `REFUTED`, name the first failed boundary and preserve all stdout, host JSON, and screenshots.

- [ ] **Step 2: Confirm no production surface changed**

Run:

```bash
git diff --name-only 9b19eca..HEAD
```

Expected: only the fixture, isolated tools, standalone probe, tests, plan/spec, and evidence documentation. No `client/index.*`, `CSXS/manifest.xml`, installer, or hidden `host/effects.jsx` change.

- [ ] **Step 3: Commit the spike result**

```bash
git add tools/preset-feasibility host/preset-feasibility-probe.jsx tests/preset-feasibility-*.test.js tests/fixtures/preset-feasibility .omo/evidence/preset-feasibility-20260828/manual-qa.md .omo/evidence/preset-feasibility-20260828/conclusion.md
git commit -m "test: prove Premiere personal preset reconstruction feasibility"
```
