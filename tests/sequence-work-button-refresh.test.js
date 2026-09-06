const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const client = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

function functionSource(name) {
  const signature = new RegExp(`(?:async )?function ${name}\\([^)]*\\) \\{`);
  const match = signature.exec(client);
  assert.ok(match, `${name} is missing`);
  const start = match.index;
  let depth = 0;
  let opened = false;
  for (let index = start; index < client.length; index += 1) {
    if (client[index] === "{") {
      depth += 1;
      opened = true;
    } else if (client[index] === "}") {
      depth -= 1;
      if (opened && depth === 0) {
        return client.slice(start, index + 1);
      }
    }
  }
  assert.fail(`${name} is not closed`);
}

test("Given an active sequence changed, When work starts, Then refresh completes before the existing action", async () => {
  const source = functionSource("refreshActiveSequenceThenRun");
  const context = { result: null };
  vm.runInNewContext(`${source}\nresult = refreshActiveSequenceThenRun;`, context);
  const calls = [];

  const result = await context.result(
    async (options) => {
      calls.push({ step: "refresh", options });
      return [{ sequenceKey: "active-sequence" }];
    },
    () => {
      calls.push({ step: "work" });
      return "done";
    }
  );

  assert.equal(result, "done");
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    { step: "refresh", options: { silent: true, preferActive: true } },
    { step: "work" }
  ]);
});

test("Given the active sequence refresh finds nothing, When work starts, Then stale work does not run", async () => {
  const source = functionSource("refreshActiveSequenceThenRun");
  const context = { result: null };
  vm.runInNewContext(`${source}\nresult = refreshActiveSequenceThenRun;`, context);
  let workCalls = 0;

  const result = await context.result(async () => [], () => {
    workCalls += 1;
  });

  assert.equal(result, null);
  assert.equal(workCalls, 0);
});

test("every active use-this-sequence button routes through active refresh first", () => {
  const expected = [
    ["connectMaskToMotionSequenceButton", "connectSelectedMaskToMotionSequenceFromButton", "refreshMaskToMotionSequences", "connectSelectedMaskToMotionSequence"],
    ["applyAudioSequenceButton", "applySelectedAudioSequenceFromButton", "refreshAudioSequences", "applySelectedAudioSequence"],
    ["applyMulticamSequenceButton", "applySelectedMulticamSequenceFromButton", "refreshMulticamSequences", "applySelectedMulticamSequence"],
    ["refreshSubtitleGateButton", "applySelectedSubtitleSequenceFromButton", "refreshSubtitleSequences", "applySelectedSubtitleSequenceForced"],
    ["applySilenceSequenceButton", "applySelectedSilenceSequenceFromButton", "refreshSilenceSequences", "refreshSilenceTargets"]
  ];
  const buttonIds = Array.from(html.matchAll(/<button\b[^>]*id="([^"]+)"[^>]*>이 시퀀스로 작업<\/button>/g), (match) => match[1]).sort();

  assert.deepEqual(buttonIds, expected.map((entry) => entry[0]).sort());
  for (const [buttonId, handler, refresh, work] of expected) {
    assert.match(client, new RegExp(`on\\(els\\.${buttonId},\\s*"click",\\s*${handler}\\)`));
    const source = functionSource(handler);
    assert.match(source, new RegExp(`refreshActiveSequenceThenRun\\(${refresh},\\s*${work}\\)`));
  }
});

