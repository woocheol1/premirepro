"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const hostPath = path.resolve(__dirname, "..", "host", "index.jsx");

function collection(items, property = "numItems") {
  const result = { [property]: items.length };
  items.forEach((item, index) => {
    result[index] = item;
  });
  return result;
}

function loadHost({ project = {}, qeProject } = {}) {
  const sandbox = {
    app: {
      project,
      enableQE() {}
    },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: function TimeMock() {}
  };
  if (qeProject) {
    sandbox.qe = { project: qeProject };
  }
  vm.runInNewContext(fs.readFileSync(hostPath, "utf8"), sandbox, { filename: hostPath });
  return sandbox;
}

function listResponse(sandbox) {
  return JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
}

test("Given runtime QE video and audio lists, When Premiere effects are listed, Then only runtime rows retain stable host identity and media type", () => {
  const qeProject = {
    getVideoEffectList() {
      return collection([
        { name: "Runtime Video", category: "Runtime", matchName: "ADBE.Runtime.Video" },
        { name: "Generated Video", category: "Runtime" }
      ]);
    },
    getAudioEffectList() {
      return collection([
        { name: "Runtime Audio", category: "Runtime", matchName: "ADBE.Runtime.Audio" }
      ]);
    }
  };

  // Given: a host whose QE collection methods expose real runtime objects.
  const sandbox = loadHost({ qeProject });

  // When: the public host catalog boundary is invoked.
  const result = listResponse(sandbox);

  // Then: list and match-name identities are stable and media types are truthful.
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data.effects.map((effect) => ({
    name: effect.name,
    effectType: effect.effectType,
    hostRef: effect.hostRef
  })), [
    { name: "Runtime Video", effectType: "video", hostRef: "ADBE.Runtime.Video" },
    { name: "Generated Video", effectType: "video", hostRef: "qe.getVideoEffectList#1" },
    { name: "Runtime Audio", effectType: "audio", hostRef: "ADBE.Runtime.Audio" }
  ]);
  assert.equal(result.data.apiLimited, false);
  assert.equal(result.data.fallbackOnly, false);
});

test("Given empty QE effect and preset scans, When Premiere effects are listed, Then the host returns no invented catalog rows and reports runtime unavailability", () => {
  const qeProject = {
    getVideoEffectList() {
      return collection([]);
    },
    getAudioEffectList() {
      return collection([]);
    },
    getEffectPresetList() {
      return null;
    },
    getPresetList() {
      return null;
    },
    getVideoEffectPresetList() {
      return null;
    },
    getAudioEffectPresetList() {
      return null;
    }
  };

  // Given: QE is present but every runtime enumeration is empty.
  const sandbox = loadHost({ qeProject });

  // When: the public host catalog boundary is invoked.
  const result = listResponse(sandbox);

  // Then: there are no static Crop/Lumetri rows and diagnostics identify the limitation.
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data.effects, []);
  assert.equal(result.data.count, 0);
  assert.equal(result.data.fallbackOnly, false);
  assert.equal(result.data.diagnostics.fallbackUsed, false);
  assert.equal(result.data.diagnostics.qeAvailable, true);
  assert.ok(result.data.diagnostics.effectSources.every((source) => source.added === 0));
  assert.match(result.data.message, /unavailable/i);
  assert.ok(result.data.limitations.some((text) => /runtime|usable|unavailable/i.test(text)));
  assert.doesNotMatch(JSON.stringify(result.data.effects), /Crop|Lumetri Color/);
});

test("Given a listed effect with a hostRef and a localized display name, When the selected clip receives it, Then hostRef resolution precedes name lookup", () => {
  const effectObject = { name: "Internal Runtime Effect", category: "Runtime" };
  const componentState = collection([]);
  const effectCalls = [];
  const selectedClip = {
    name: "Selected Clip",
    mediaType: "Video",
    nodeId: "clip-1",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: componentState,
    isSelected() {
      return true;
    }
  };
  selectedClip.addVideoEffect = function addVideoEffect(effect) {
    effectCalls.push(effect);
    componentState.numItems += 1;
    return true;
  };
  const sequence = {
    name: "Runtime Effect Sequence",
    videoTracks: collection([{ clips: collection([selectedClip]) }], "numTracks"),
    audioTracks: collection([], "numTracks")
  };
  const fallbackCalls = [];
  const qeProject = {
    getVideoEffectList() {
      return collection([effectObject]);
    },
    getAudioEffectList() {
      return collection([]);
    },
    getActiveSequence() {
      return {
        getVideoTrackAt(index) {
          return index === 0 ? {
            numItems: 1,
            getItemAt(itemIndex) {
              return itemIndex === 0 ? Object.assign({ type: "Clip", start: { seconds: 1 }, end: { seconds: 5 } }, selectedClip) : null;
            }
          } : null;
        }
      };
    },
    getVideoEffectByName(name) {
      fallbackCalls.push(name);
      return null;
    }
  };

  // Given: a runtime list row whose display name differs from its internal host object.
  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });

  // When: the application boundary receives the stable list hostRef.
  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "Localized Display Name",
      category: "Runtime",
      effectType: "video",
      itemType: "effect",
      hostRef: "qe.getVideoEffectList#0"
    }
  })));

  // Then: the QE list object is applied and localized name lookup is not attempted first.
  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(result.data.results[0].diagnostics.resolvedMethod, "qe.getVideoEffectList#0");
  assert.equal(fallbackCalls.length, 0);
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0], effectObject);
});
