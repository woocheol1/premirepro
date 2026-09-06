(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentMaskToMotionWorkflow = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function sameSignature(left, right) {
    return Boolean(left && right &&
      Number(left.size) === Number(right.size) &&
      Number(left.modified) === Number(right.modified));
  }

  async function awaitStableSnapshot(options) {
    var settings = options || {};
    var readSignature = settings.readSignature;
    var readSnapshot = settings.readSnapshot;
    var delay = settings.delay;
    var now = settings.now;
    var pollMs = Math.max(20, Number(settings.pollMs) || 120);
    var minWaitMs = Math.max(pollMs, Number(settings.minWaitMs) || 240);
    var timeoutMs = Math.max(minWaitMs, Number(settings.timeoutMs) || 5000);
    var startedAt;
    var signature;
    var previousObserved = null;
    var stableObservations = 0;
    var snapshot;
    if (typeof readSignature !== "function" || typeof readSnapshot !== "function" ||
        typeof delay !== "function" || typeof now !== "function") {
      throw new Error("프로젝트 저장 안정화 설정이 올바르지 않습니다.");
    }
    startedAt = now();
    while (now() - startedAt <= timeoutMs) {
      signature = readSignature();
      if (sameSignature(signature, previousObserved)) {
        stableObservations += 1;
      } else {
        stableObservations = 1;
        previousObserved = signature;
      }
      if (stableObservations >= 2 &&
          (!sameSignature(signature, settings.previousSignature) || now() - startedAt >= minWaitMs)) {
        snapshot = readSnapshot();
        if (snapshot && sameSignature(signature, snapshot.signature)) return snapshot;
        previousObserved = null;
        stableObservations = 0;
      }
      await delay(pollMs);
    }
    throw new Error("Premiere 프로젝트 저장이 완료되지 않았습니다. 잠시 후 다시 시도하세요.");
  }

  function targetKey(target) {
    var source = target || {};
    return [source.sequenceID || "", source.trackIndex, source.clipIndex, source.nodeId || ""].join(":");
  }

  return {
    sameSignature: sameSignature,
    awaitStableSnapshot: awaitStableSnapshot,
    targetKey: targetKey
  };
}));
