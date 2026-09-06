const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

function functionBody(name, nextName) {
  const pattern = new RegExp(`(?:async )?function ${name}\\([^)]*\\) \\{([\\s\\S]*?)\\n  (?:async )?function ${nextName}`);
  const match = js.match(pattern);
  assert.ok(match, `${name} is missing`);
  return match[1];
}

test("audio utility follows and validates the active nested work sequence", () => {
  assert.match(html, /id="audioSequenceController"[^>]*subtitle-sequence-controller/);
  assert.match(html, /id="audioSequenceSelect"/);
  assert.match(html, /id="audioSequenceState"[^>]*aria-live="polite"/);
  assert.match(html, /id="refreshAudioSequencesButton"[^>]*>시퀀스 목록 갱신</);
  assert.match(html, /id="applyAudioSequenceButton"[^>]*>이 시퀀스로 작업</);

  assert.match(js, /audioProjectSequences:\s*\[\]/);
  assert.match(js, /audioSelectedSequenceKey:\s*""/);
  assert.match(js, /audioCurrentSequenceKey:\s*""/);
  assert.match(js, /audioValidatedSequenceKey:\s*""/);
  assert.match(js, /on\(els\.refreshAudioSequencesButton,\s*"click",\s*refreshAudioSequencesFromButton\)/);
  assert.match(js, /on\(els\.applyAudioSequenceButton,\s*"click",\s*applySelectedAudioSequenceFromButton\)/);
  assert.match(js, /on\(els\.audioSequenceSelect,\s*"change",\s*handleAudioSequenceSelectionChange\)/);

  const refresh = functionBody("refreshAudioSequences", "openSelectedAudioSequence");
  assert.match(refresh, /hostJsonCall\("listProjectSequences", \{ preferTimelineFocus: true \}/);
  assert.match(refresh, /state\.audioProjectSequences = list/);
  assert.match(refresh, /activeChanged/);
  assert.match(refresh, /settings\.preferActive !== false \|\| activeChanged \|\| !selected/);
  assert.match(refresh, /state\.audioValidatedSequenceKey = selected\.sequenceKey/);

  const open = functionBody("openSelectedAudioSequence", "applySelectedAudioSequence");
  assert.match(open, /hostJsonCall\("openProjectSequence"/);
  assert.match(open, /sequenceID:\s*selected\.sequenceID/);
  assert.match(open, /sequenceKey:\s*selected\.sequenceKey/);

  const applySequence = functionBody("applySelectedAudioSequence", "ensureAudioSequenceReadyForAction");
  assert.match(applySequence, /await openSelectedAudioSequence\(\)/);
  assert.match(applySequence, /state\.audioValidatedSequenceKey/);
  assert.match(applySequence, /await refreshAudioSelectionStatus\(\)/);

  const ensureSequence = functionBody("ensureAudioSequenceReadyForAction", "renderAudioSelectionStatus");
  assert.match(ensureSequence, /refreshAudioSequences\(\{ silent: true, preferActive: true \}\)/);

  const renderSequence = functionBody("renderAudioSequenceController", "handleAudioSequenceSelectionChange");
  assert.match(renderSequence, /audioSequenceState/);
  assert.match(renderSequence, /작업 적용 완료/);
  assert.match(renderSequence, /목록 갱신 완료/);

  const applyClip = functionBody("applyAudioSpeedPitchToSelection", "renderAudioResult");
  assert.match(applyClip, /await ensureAudioSequenceReadyForAction\(\)/);
  assert.ok(
    applyClip.indexOf("await ensureAudioSequenceReadyForAction()") < applyClip.indexOf('hostJsonCall("applyActions"'),
    "audio apply must validate the work sequence before mutating a clip"
  );

  const refreshSelection = functionBody("refreshAudioSelectionStatus", "setAudioBusy");
  assert.match(refreshSelection, /result\.selectionMessage/);
  assert.match(refreshSelection, /state\.audioSelectionError/);

  const renderSelection = functionBody("renderAudioSelectionStatus", "audioSelectionSnapshot");
  assert.match(renderSelection, /개 오디오 클립 선택됨/);
  assert.doesNotMatch(renderSelection, /for \(i = 0; i < clips\.length/);
});
