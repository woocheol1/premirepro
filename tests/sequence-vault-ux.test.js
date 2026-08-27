const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

test("sequence vault host operations wait for Adobe without a PC-dependent deadline", () => {
  const controller = read("client/sequence-vault-controller.js");
  const index = read("client/index.js");
  const hostJsonCall = index.match(/function hostJsonCall\(name, payload, timeoutMs\)[\s\S]*?\n  function loadLibraryFolders/);
  const sequenceVaultInit = index.match(/function initializeSequenceVault\(\)[\s\S]*?\n  function openSequenceVaultWorkflow/);

  assert.ok(hostJsonCall, "shared host JSON bridge is missing");
  assert.ok(sequenceVaultInit, "sequence vault initialization is missing");
  assert.doesNotMatch(controller, /HOST_TIMEOUT_MS|hostData\(name, payload, timeoutMs\)/);
  assert.match(controller, /deps\.hostCall\(name, payload \|\| \{\}\)/);
  assert.match(hostJsonCall[0], /timeoutMs === 0 \? 0 : \(timeoutMs \|\| HOST_ACTION_TIMEOUT_MS\)/);
  assert.match(sequenceVaultInit[0], /hostCall:\s*function \(name, payload\)\s*\{[\s\S]*?hostJsonCall\(name, payload, HOST_DIALOG_TIMEOUT_MS\)/);
});

test("sequence vault explains both save modes and exposes staged save progress", () => {
  const html = read("client/index.html");
  const controller = read("client/sequence-vault-controller.js");
  const css = read("client/styles.css");
  const design = read("DESIGN.md");

  assert.match(html, /id="sequenceVaultProjectModeButton"[\s\S]*?<strong>원본 링크 유지<\/strong>[\s\S]*?<span>빠른 저장/);
  assert.match(html, /id="sequenceVaultMediaModeButton"[\s\S]*?<strong>원본 미디어 복사<\/strong>[\s\S]*?<span>다른 PC로 이동/);
  assert.match(html, /<progress id="sequenceVaultSaveProgressMeter"[\s\S]*?max="7"[\s\S]*?aria-valuetext="저장 대기"/);
  assert.match(controller, /sequenceVaultSaveProgressMeter\.setAttribute\("aria-valuetext", current \+ " \/ " \+ SAVE_PROGRESS_STEPS/);
  assert.match(html, /id="sequenceVaultSaveProgressLabel"/);
  assert.match(html, /id="sequenceVaultSaveProgressDetail"/);
  assert.match(controller, /setSaveProgress\(1, "시퀀스 정보 확인"/);
  assert.match(controller, /setSaveProgress\(4, state\.saveMode === "media" \? "원본 미디어 복사" : "시퀀스 프로젝트 저장"/);
  assert.match(controller, /setSaveProgress\(7, "저장 완료"/);
  assert.match(css, /\.sequence-vault-save-progress\s*\{/);
  assert.match(design, /Sequence Vault.*7단계/);
});

test("sequence vault Browse reports its pending dialog and compact layout removes the hard catalog floor", () => {
  const controller = read("client/sequence-vault-controller.js");
  const css = read("client/styles.css");
  const chooseRoot = controller.match(/async function chooseRoot\(\)[\s\S]*?\n    function applyTypedRoot/);
  const compact = css.match(/@media \(max-width: 640px\) \{[\s\S]*?\n\}/);

  assert.ok(chooseRoot, "sequence vault Browse handler is missing");
  assert.ok(compact, "sequence vault compact breakpoint is missing");
  assert.match(chooseRoot[0], /setStatus\("보관 위치 선택 창을 열었습니다\. 폴더를 선택하면 자동으로 연결됩니다\."\)[\s\S]*?await deps\.chooseFolder\(\)/);
  assert.match(chooseRoot[0], /setBusy\(true\)[\s\S]*?finally\s*\{[\s\S]*?setBusy\(false\)/);
  assert.match(compact[0], /\.sequence-vault-workspace\s*\{[\s\S]*?grid-template-rows:\s*auto;[\s\S]*?grid-auto-rows:\s*auto;/);
});

test("Given a short 641-900px panel, When the inspector uses two columns, Then its poster stays inside the poster column", () => {
  const css = read("client/styles.css");
  const design = read("DESIGN.md");
  const responsive = css.match(/@media \(max-width: 900px\) \{[\s\S]*?(?=\n@media \(max-width: 640px\))/);

  assert.ok(responsive, "sequence vault intermediate breakpoint is missing");
  assert.match(responsive[0], /\.sequence-vault-inspector-poster\s*\{\s*grid-column:\s*1;\s*min-height:\s*0;\s*width:\s*100%;\s*\}/);
  assert.match(design, /Sequence Vault.*641-900px.*poster/i);
});
