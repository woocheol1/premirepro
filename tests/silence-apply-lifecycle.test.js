const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function clientFunction(name, nextName) {
  const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const pattern = new RegExp(`async function ${name}\\(options\\) \\{([\\s\\S]*?)\\n  function ${nextName}`);
  const match = source.match(pattern);
  assert.ok(match, `${name} is missing`);
  return `async function ${name}(options) {${match[1]}`;
}

test("post-commit silence refresh uses a short timeout so follow-up controls unlock promptly", async () => {
  let observedTimeout = 0;
  const sandbox = {
    state: {
      silenceTargetSyncPromise: null,
      silenceBusy: true
    },
    SILENCE_TARGET_TIMEOUT_MS: 5 * 60 * 1000,
    SILENCE_POST_COMMIT_REFRESH_TIMEOUT_MS: 8000,
    isSilenceClipMode() { return false; },
    silenceRemovalPayload() { return {}; },
    async hostJsonCall(_name, _payload, timeout) {
      observedTimeout = timeout;
      throw new Error("simulated post-commit refresh timeout");
    },
    setSilenceStatus() {},
    clearSilenceTargetsForSequenceChange() {}
  };

  vm.runInNewContext(clientFunction("refreshSilenceTargets", "renderSilenceTargets"), sandbox);
  const refreshed = await sandbox.refreshSilenceTargets({ committedRefresh: true, silent: true });

  assert.equal(refreshed, false);
  assert.equal(observedTimeout, 8000);
});
