const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("silence current-selection host error is localized for every supported UI language", () => {
  const i18n = require("../client/i18n.js");
  const key = "silence.error.selectClipForCurrentSelection";

  assert.equal(
    i18n.translate(key, "ko"),
    "오류: 활성 시퀀스에서 클립을 선택한 뒤 ‘현재 선택 클립’을 다시 누르세요."
  );
  assert.equal(
    i18n.translate(key, "en"),
    "Error: Select a clip in the active sequence, then choose the current selection again."
  );
  assert.equal(
    i18n.translate(key, "ja"),
    "エラー: アクティブシーケンスでクリップを選択し、「現在の選択クリップ」をもう一度押してください。"
  );
});

test("photo media search submits plain Enter after Korean IME composition", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const helper = js.match(/function wireImeSafeSearchInput\(element, handleValue, handleEnter\) \{[\s\S]*?\n  \}/);

  assert.ok(helper, "IME-safe search helper is missing");
  assert.match(helper[0], /compositionEnterPending/);
  assert.match(helper[0], /on\(element, "keyup", function \(event\)/);
  assert.match(helper[0], /event\.key !== "Enter"[\s\S]*?handleEnter\(event\)/);
  assert.match(js, /wireImeSafeSearchInput\(els\.mediaSearchInput,[\s\S]*?searchMedia\(true\)/);
});
