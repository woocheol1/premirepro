const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("Mask To Motion panel exposes the compact two-step Utility-native workflow", function () {
  const html = read("client/index.html");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.match(html, /id="maskToMotionToolButton"/);
  assert.ok(panelStart >= 0 && panelEnd > panelStart);
  assert.match(panel, /class="mask-to-motion-stage-index"[^>]*>01<\/span>/);
  assert.match(panel, /class="mask-to-motion-stage-index"[^>]*>02<\/span>/);
  assert.match(panel, /class="mask-to-motion-version"[^>]*>Premiere Pro 26 이상<\/span>/);
  assert.match(panel, /id="maskToMotionReadyBadge" class="sr-only"/);
  assert.doesNotMatch(panel, /id="maskToMotionGuide"/);
  assert.match(panel, /id="loadMaskToMotionButton"[\s\S]*?<strong>마스크 가져오기<\/strong>/);
  assert.match(panel, /id="maskToMotionMaskSelect"/);
  assert.match(panel, /id="maskToMotionPositionCheck"[^>]*checked/);
  assert.match(panel, /id="maskToMotionScaleCheck"/);
  assert.match(panel, /id="maskToMotionRotationCheck"/);
  assert.match(panel, /id="maskToMotionCurrentTimeCheck"/);
  assert.match(panel, /id="maskToMotionReverseCheck"/);
  assert.match(panel, /id="maskToMotionTransformCheck"/);
  assert.match(panel, /id="maskToMotionCornerPinCheck"/);
  assert.doesNotMatch(panel, /class="mask-to-motion-inline-summary"/);
  assert.match(panel, /id="applyMaskToMotionButton"[^>]*disabled[^>]*>모션으로 변환<\/button>/);
  assert.doesNotMatch(panel, /id="maskToMotionManualButton"/);
  assert.equal((panel.match(/class="mask-to-motion-status"/g) || []).length, 1);
  assert.match(panel, /역방향 안정화/);
  assert.match(panel, /Corner Pin/);
  assert.match(panel, /Object Mask 미지원/);
});

test("Given the Mask To Motion conversion screen, When it renders, Then redundant source metadata and target guidance sections stay removed", function () {
  const html = read("client/index.html");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.doesNotMatch(panel, /id="maskToMotionSampleCount"/);
  assert.doesNotMatch(panel, /id="maskToMotionRange"/);
  assert.doesNotMatch(panel, /id="maskToMotionTrackingMode"/);
  assert.doesNotMatch(panel, /id="maskToMotionOutputSummary"/);
  assert.doesNotMatch(panel, /id="maskToMotionSingleTargetPanel"/);
  assert.doesNotMatch(panel, /Premiere에서 대상 클립 선택/);
  assert.doesNotMatch(panel, /따라가기는 선택 클립에 적용하고/);
});

test("Given Mask To Motion modes and outputs, When the selection changes, Then explanations and control states are visually explicit", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const css = read("client/styles.css");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.match(panel, /id="maskToMotionModeExplanation"[^>]*aria-live="polite"/);
  assert.match(panel, /id="maskToMotionModeExplanationTitle"[^>]*>따라가기</);
  assert.match(panel, /그래픽이나 다른 영상이 피사체를 따라가게/);
  assert.match(client, /maskToMotionModeExplanationTitle\.textContent\s*=\s*reverse\s*\?\s*"원본 안정화"\s*:\s*"따라가기"/);
  assert.match(client, /피사체가 화면에 고정된 것처럼/);
  assert.match(css, /label:has\(input:disabled\)/);
  assert.match(css, /:has\(input:checked:not\(:disabled\)\)/);
  assert.match(css, /\.mask-to-motion-stabilize-choice:has\(> button\.is-active\)/);
  assert.match(css, /border-style:\s*dashed/);
  assert.match(css, /box-shadow:\s*inset/);
});

test("Given step 01, When the latest mask is read, Then it tells the user to select the clip that owns the mask", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");

  assert.match(html, /id="loadMaskToMotionButton"[\s\S]*?마스크 적용 클립 선택 후 읽기/);
  assert.match(client, /stepDetail\.textContent\s*=\s*state\.maskToMotionSource\s*\?\s*"마스크 적용 클립 선택 · 최신값 반영"/);
});

test("Given the Utility button system, When Mask Motion renders, Then workflow commands reuse the same visual roles", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.match(panel, /id="loadMaskToMotionButton" class="[^"]*utility-subtab[^"]*"/);
  assert.equal((panel.match(/class="utility-subtab-arrow"/g) || []).length, 2);
  assert.match(panel, /id="refreshMaskToMotionSequencesButton" class="[^"]*tf-button-secondary[^"]*"/);
  assert.match(panel, /id="connectMaskToMotionSequenceButton" class="[^"]*tf-button-input-primary[^"]*"/);
  assert.match(panel, /id="maskToMotionSingleTabButton" class="[^"]*tf-button-segment[^"]*"/);
  assert.match(panel, /id="refreshMaskToMotionLayersButton" class="[^"]*tf-button-secondary[^"]*"/);
  assert.match(panel, /id="applyMaskToMotionButton" class="[^"]*tf-button-primary[^"]*"/);
  assert.match(panel, /id="applyMaskToMotionLayersButton" class="[^"]*tf-button-primary[^"]*"/);
  assert.match(client, /loadMaskToMotionButton\.classList\.toggle\("active",\s*!convertStep\)/);
  assert.match(client, /maskToMotionConvertStepButton\.classList\.toggle\("active",\s*convertStep\)/);
});

test("Mask To Motion browser models load before the panel controller", function () {
  const html = read("client/index.html");
  const projectIndex = html.indexOf('./mask-to-motion-project.js');
  const xmlIndex = html.indexOf('./mask-to-motion-xml.js');
  const pathIndex = html.indexOf('./mask-to-motion-path.js');
  const parserIndex = html.indexOf('./mask-to-motion-parser.js');
  const homographyIndex = html.indexOf('./mask-to-motion-homography.js');
  const modelIndex = html.indexOf('./mask-to-motion-model.js');
  const controllerIndex = html.indexOf('./index.js');

  assert.ok(projectIndex >= 0 && xmlIndex > projectIndex && pathIndex > xmlIndex);
  assert.ok(parserIndex > pathIndex && homographyIndex > parserIndex);
  assert.ok(modelIndex > homographyIndex);
  assert.ok(controllerIndex > modelIndex);
});

test("Given multiple project sequences, When Mask To Motion opens, Then an explicit sequence refresh and connection gate controls source and target actions", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.match(panel, /id="maskToMotionSequenceController"[^>]*subtitle-sequence-controller/);
  assert.match(panel, /id="maskToMotionSequenceSelect"/);
  assert.match(panel, /id="refreshMaskToMotionSequencesButton"[^>]*>시퀀스 목록 갱신<\/button>/);
  assert.match(panel, /id="connectMaskToMotionSequenceButton"[^>]*>이 시퀀스로 작업<\/button>/);
  assert.match(client, /maskToMotionProjectSequences:\s*\[\]/);
  assert.match(client, /maskToMotionSelectedSequenceKey:\s*""/);
  assert.match(client, /maskToMotionCurrentSequenceKey:\s*""/);
  assert.match(client, /maskToMotionValidatedSequenceKey:\s*""/);
  assert.match(client, /on\(els\.refreshMaskToMotionSequencesButton,\s*"click",\s*refreshMaskToMotionSequencesFromButton\)/);
  assert.match(client, /on\(els\.connectMaskToMotionSequenceButton,\s*"click",\s*connectSelectedMaskToMotionSequenceFromButton\)/);
  assert.match(client, /on\(els\.maskToMotionSequenceSelect,\s*"change",\s*handleMaskToMotionSequenceSelectionChange\)/);
  assert.match(client, /hostJsonCall\("listProjectSequences",\s*\{ preferTimelineFocus: true \}/);
  assert.match(client, /hostJsonCall\("openProjectSequence"/);
  assert.match(client, /async function ensureMaskToMotionSequenceReadyForAction\(\)/);
  assert.match(client, /async function loadMaskToMotion\(\)[\s\S]*?await ensureMaskToMotionSequenceReadyForAction\(\)[\s\S]*?hostJsonCall\("inspectMaskToMotionTarget"/);
  assert.match(client, /async function applyMaskToMotion\(\)[\s\S]*?await ensureMaskToMotionSequenceReadyForAction\(\)[\s\S]*?hostJsonCall\("inspectMaskToMotionTarget"/);
});

test("Given Mask To Motion import, When the user declines saving, Then loading cancels before the host save and disk read", function () {
  const client = read("client/index.js");
  const start = client.indexOf("async function loadMaskToMotion()");
  const end = client.indexOf("async function applyMaskToMotion()", start);
  const load = client.slice(start, end);
  const confirmIndex = load.indexOf("window.confirm");
  const saveIndex = load.indexOf('hostJsonCall("saveMaskToMotionProject"');
  const readIndex = load.indexOf("await maskToMotionAwaitStableSourceSnapshot(target)");

  assert.match(load, /if \(!window\.confirm\([\s\S]*?저장하고 계속할까요[\s\S]*?\)\) \{[\s\S]*?마스크 불러오기를 취소했습니다[\s\S]*?return;/);
  assert.ok(confirmIndex >= 0 && saveIndex > confirmIndex && readIndex > saveIndex);
});

test("Given unfamiliar Mask To Motion options, When help is hovered or clicked, Then concise and detailed explanations are available", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  [
    ["CurrentTime", "현재 시간 기준"],
    ["Reverse", "역방향 안정화"],
    ["Transform", "Transform 효과"]
  ].forEach(function (entry) {
    assert.match(panel, new RegExp('id="maskToMotion' + entry[0] + 'HelpButton"[\\s\\S]*?data-mask-motion-help="[^"]+"[\\s\\S]*?aria-controls="maskToMotionOptionHelpPanel"[\\s\\S]*?aria-describedby="maskToMotion' + entry[0] + 'Tooltip"'));
    assert.match(panel, new RegExp('id="maskToMotion' + entry[0] + 'Tooltip"[\\s\\S]*?role="tooltip"[\\s\\S]*?>[^<]+<'));
    assert.match(panel, new RegExp(entry[1]));
  });
  assert.doesNotMatch(panel, /class="mask-to-motion-help-button"[^>]*\stitle=/);
  assert.match(panel, /id="maskToMotionOptionHelpPanel"[^>]*hidden/);
  assert.match(panel, /id="maskToMotionOptionHelpTitle"/);
  assert.match(panel, /id="maskToMotionOptionHelpSummary"/);
  assert.match(panel, /id="maskToMotionOptionHelpWhen"/);
  assert.match(panel, /id="maskToMotionOptionHelpResult"/);
  assert.match(client, /function wireMaskToMotionOptionHelp\(\)/);
  assert.match(client, /aria-expanded/);
  assert.match(client, /재생헤드/);
  assert.match(client, /반대 방향/);
  assert.match(client, /Shutter Angle/);
});

test("Given detected Object Masks, When the mask list renders, Then a persistent unsupported explanation remains visible", function () {
  const html = read("client/index.html");
  const css = read("client/styles.css");
  const client = read("client/index.js");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);
  const renderStart = client.indexOf("function renderMaskToMotionPanel()");
  const renderEnd = client.indexOf("async function loadMaskToMotion()", renderStart);
  const render = client.slice(renderStart, renderEnd);

  assert.match(panel, /id="maskToMotionObjectMaskNotice"(?![^>]*hidden)/);
  assert.match(panel, /class="mask-to-motion-object-mask-icon"[^>]*aria-hidden="true"/);
  assert.match(panel, /class="mask-to-motion-object-mask-frame"/);
  assert.match(panel, /class="mask-to-motion-object-mask-pointer"/);
  assert.match(panel, /class="mask-to-motion-object-mask-status"[^>]*>미지원<\/span>/);
  assert.match(css, /\.mask-to-motion-capability-note\s*\{[^}]*grid-template-columns:\s*28px minmax\(0, 1fr\) 24px/);
  assert.match(css, /\.mask-to-motion-object-mask-blocked\s*\{[^}]*fill:\s*var\(--danger\)/);
  assert.match(panel, /id="maskToMotionObjectMaskCount"/);
  assert.match(panel, /data-mask-motion-help="objectMask"/);
  assert.match(panel, /Object Mask 미지원/);
  assert.match(panel, /Object Mask는 지원하지 않습니다/);
  assert.match(panel, /타원, 사각형, 펜으로 만든 일반 마스크/);
  assert.match(render, /maskToMotionObjectMaskNotice\.hidden\s*=\s*false/);
  assert.doesNotMatch(render, /option\.value\s*=\s*"excluded:/);
  assert.match(render, /Object Mask " \+ excludedMasks\.length \+ "개 제외됨"/);
  assert.match(client, /Object Mask는 불러오거나 변환하지 않습니다/);
  assert.match(client, /타원·사각형·펜/);
});

test("Given supported regular masks, When the capability notice renders, Then ellipse rectangle and pen icons stay visible", function () {
  const html = read("client/index.html");
  const css = read("client/styles.css");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.match(panel, /class="mask-to-motion-supported-masks"[^>]*aria-label="지원하는 일반 마스크"/);
  assert.match(panel, /data-mask-kind="ellipse"[\s\S]*?<span>타원<\/span>/);
  assert.match(panel, /data-mask-kind="rectangle"[\s\S]*?<span>사각형<\/span>/);
  assert.match(panel, /data-mask-kind="pen"[\s\S]*?<span>펜<\/span>/);
  assert.match(css, /\.mask-to-motion-supported-mask svg\s*\{[^}]*stroke:\s*var\(--green\)/);
});

test("Given an imported mask is edited, When conversion starts, Then the project is saved and the original source snapshot is refreshed before target inspection", function () {
  const client = read("client/index.js");
  const start = client.indexOf("async function applyMaskToMotion()");
  const end = client.indexOf("function openZoomInWorkflow()", start);
  const apply = client.slice(start, end);
  const confirmIndex = apply.indexOf("window.confirm");
  const saveIndex = apply.indexOf('hostJsonCall("saveMaskToMotionProject"');
  const refreshIndex = apply.indexOf("await maskToMotionAwaitStableSourceSnapshot(state.maskToMotionSource)");
  const inspectIndex = apply.indexOf('hostJsonCall("inspectMaskToMotionTarget"');
  const writeIndex = apply.indexOf('hostJsonCall("applyMaskToMotion"');

  assert.match(client, /function maskToMotionReadSourceSnapshot\(source\)/);
  assert.match(apply, /if \(!window\.confirm\([\s\S]*?최신 추적값[\s\S]*?\)\) \{[\s\S]*?모션 변환을 취소했습니다[\s\S]*?return;/);
  assert.ok(confirmIndex >= 0 && saveIndex > confirmIndex && refreshIndex > saveIndex);
  assert.ok(inspectIndex > refreshIndex && writeIndex > inspectIndex);
  assert.match(apply.slice(refreshIndex, inspectIndex), /state\.maskToMotionExtraction\s*=\s*refreshed\.extraction/);
  assert.match(apply.slice(refreshIndex, inspectIndex), /이전에 선택한 마스크를 찾지 못했습니다/);
});

test("Mask To Motion browser modules prefer loaded globals in CEP's Node-enabled context", function () {
  const context = vm.createContext({
    module: { exports: {} },
    require: function () {
      throw new Error("CEP browser scripts must not resolve relative CommonJS dependencies");
    }
  });

  [
    "client/mask-to-motion-xml.js",
    "client/mask-to-motion-path.js",
    "client/mask-to-motion-parser.js",
    "client/mask-to-motion-homography.js",
    "client/mask-to-motion-model.js",
    "client/mask-to-motion-workflow.js"
  ].forEach(function (relativePath) {
    vm.runInContext(read(relativePath), context, { filename: relativePath });
  });

  assert.equal(typeof context.TFAgentMaskToMotionParser.extractRegularMaskTracks, "function");
  assert.equal(typeof context.TFAgentMaskToMotionModel.buildMotionTracks, "function");
  assert.equal(typeof context.TFAgentMaskToMotionWorkflow.awaitStableSnapshot, "function");
});

test("Mask To Motion controller reads the saved project and calls both host bridge boundaries", function () {
  const client = read("client/index.js");

  assert.match(client, /TFAgentMaskToMotionProject/);
  assert.match(client, /TFAgentMaskToMotionParser/);
  assert.match(client, /TFAgentMaskToMotionModel/);
  assert.match(client, /node\.fs\.readFileSync\(source\.projectPath\)/);
  assert.match(client, /maskToMotionProject\.decodeProject/);
  assert.match(client, /maskToMotionParser\.extractRegularMaskTracks/);
  assert.doesNotMatch(client, /target\.nodeId\s*&&\s*extraction\.source\.nodeId/);
  assert.match(client, /maskToMotionModel\.buildMotionTracks/);
  assert.match(client, /maskToMotionModel\.motionTracksVary/);
  assert.match(client, /extraction\.excludedMasks/);
  assert.match(client, /hostJsonCall\("inspectMaskToMotionTarget"/);
  assert.match(client, /hostJsonCall\("applyMaskToMotion"/);
  assert.doesNotMatch(client, /function maskToMotionSameTarget/);
  assert.match(client, /trackingMode === "perspective"/);
  assert.match(client, /outputMode:\s*outputMode/);
});

test("Given converted Motion keys, When apply succeeds, Then target deselection and reselection use separate host calls", function () {
  const client = read("client/index.js");
  const start = client.indexOf("async function applyMaskToMotion()");
  const end = client.indexOf("function renderMaskToMotionPanel()", start);
  const apply = client.slice(start, end);
  const conversionIndex = apply.indexOf('hostJsonCall("applyMaskToMotion"');
  const deselectIndex = apply.indexOf('hostJsonCall("setMaskToMotionTargetSelection", {', conversionIndex);
  const reselectIndex = apply.indexOf('hostJsonCall("setMaskToMotionTargetSelection", {', deselectIndex + 1);
  const repaintPauseIndex = apply.indexOf("window.setTimeout(resolve, 120)", deselectIndex);

  assert.ok(conversionIndex >= 0 && deselectIndex > conversionIndex);
  assert.ok(repaintPauseIndex > deselectIndex && reselectIndex > repaintPauseIndex);
  assert.match(apply.slice(deselectIndex, reselectIndex), /selected:\s*false/);
  assert.match(apply.slice(reselectIndex), /selected:\s*true/);
});

test("Mask To Motion styling reuses design tokens without feature-local colors", function () {
  const css = read("client/styles.css");
  const start = css.indexOf(".mask-to-motion-detail");
  const end = css.indexOf("\n:root", start);
  const block = start >= 0 ? css.slice(start, end >= 0 ? end : start + 9000) : "";
  const fullBlock = start >= 0 ? css.slice(start, end >= 0 ? end : undefined) : "";

  assert.ok(block.length > 0);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i);
  assert.match(block, /var\(--surface/);
  assert.match(block, /var\(--accent/);
  assert.match(fullBlock, /:focus-visible/);
  assert.match(fullBlock, /\.mask-to-motion-help-button\[aria-expanded="true"\] \+ \.mask-to-motion-option-tooltip\s*\{[^}]*display:\s*none;[^}]*opacity:\s*0;/);
  assert.match(fullBlock, /\.mask-to-motion-option-tooltip\s*\{[^}]*visibility:\s*hidden/);
  assert.match(fullBlock, /\.mask-to-motion-help-button:focus-visible \+ \.mask-to-motion-option-tooltip\s*\{[^}]*visibility:\s*visible/);
});

test("Given no imported mask, When Mask Motion opens, Then only the import step is disclosed", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.match(panel, /id="maskToMotionStepRail"[^>]*role="tablist"/);
  assert.match(panel, /id="loadMaskToMotionButton"[^>]*role="tab"[^>]*aria-selected="true"[^>]*>\s*<span class="mask-to-motion-stage-index"[^>]*>01<\/span>[\s\S]*?마스크 가져오기/);
  assert.match(panel, /id="maskToMotionConvertStepButton"[^>]*role="tab"[^>]*disabled/);
  assert.match(panel, /id="maskToMotionConvertStage"[^>]*hidden/);
  assert.match(client, /maskToMotionStep:\s*"import"/);
  assert.match(client, /state\.maskToMotionStep\s*=\s*"convert"/);
  assert.match(client, /maskToMotionConvertStage\.hidden\s*=\s*state\.maskToMotionStep\s*!==\s*"convert"/);
});

test("Given an imported source, When conversion is shown, Then reimport remains prominent and target mode tabs are available", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const panelStart = html.indexOf('id="maskToMotionDetail"');
  const panelEnd = html.indexOf('id="silenceDetail"', panelStart);
  const panel = html.slice(panelStart, panelEnd);

  assert.match(panel, /id="maskToMotionSourceSummary"/);
  assert.match(panel, /id="maskToMotionTargetTabs"[^>]*role="tablist"/);
  assert.match(panel, /id="maskToMotionSingleTabButton"[^>]*>단일 클립<\/button>/);
  assert.match(panel, /id="maskToMotionLayersTabButton"[^>]*>레이어 부착<\/button>/);
  assert.match(panel, /id="refreshMaskToMotionLayersButton"/);
  assert.match(panel, /id="maskToMotionLayerList"/);
  assert.match(panel, /id="applyMaskToMotionLayersButton"/);
  assert.match(client, /maskToMotionTargetMode:\s*"single"/);
  assert.match(client, /hostJsonCall\("listMaskToMotionLayerTargets"/);
});

test("Given source stabilization, When target inspection begins, Then the imported source locator is used explicitly", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");

  assert.match(html, /id="maskToMotionFollowModeButton"/);
  assert.match(html, /id="maskToMotionStabilizeModeButton"/);
  assert.match(client, /maskToMotionMotionMode:\s*"follow"/);
  assert.match(client, /state\.maskToMotionMotionMode\s*===\s*"stabilize"/);
  assert.match(client, /inspectMaskToMotionTarget",\s*maskToMotionSourceLocator\(state\.maskToMotionSource\)/);
});

test("Given Transform output, When target inspection begins, Then Transform is ensured before conversion tracks are built", function () {
  const client = read("client/index.js");

  assert.match(client, /ensureTransform:\s*outputMode\s*===\s*"transform"/);
  assert.ok(client.indexOf("ensureTransform: outputMode === \"transform\"") < client.indexOf("maskToMotionModel.buildMotionTracks"));
});

test("Given conversion after mask edits, When the project is saved, Then a stable snapshot gate runs before reparsing", function () {
  const html = read("client/index.html");
  const client = read("client/index.js");

  assert.match(html, /\.\/mask-to-motion-workflow\.js/);
  assert.match(client, /maskToMotionWorkflow\.awaitStableSnapshot/);
  assert.match(client, /readSnapshot:\s*function \(\) \{\s*return maskToMotionReadSourceSnapshot/);
});
