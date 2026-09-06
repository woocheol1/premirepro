"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");

let engine = {};
try {
  engine = require("../client/premiere-preset-engine");
} catch (_) {}

const fixturePath = path.join(
  __dirname,
  "fixtures",
  "preset-application",
  "personal-video-presets.prfpset",
);

const presetSelectionPath = path.join(
  __dirname,
  "..",
  "host",
  "preset-application-selection.jsx",
);

const presetApplicationPath = path.join(
  __dirname,
  "..",
  "host",
  "preset-application.jsx",
);

function hostCollection(items, countProperty = "numItems") {
  const result = { [countProperty]: items.length };
  items.forEach((item, index) => {
    result[index] = item;
  });
  return result;
}

function loadPresetSelection() {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(presetSelectionPath, "utf8"), sandbox, {
    filename: presetSelectionPath,
  });
  return sandbox.TFAgentPremierePresetApplicationSelection;
}

function createProfile(documentsPath, version, profile) {
  const profilePath = path.join(
    documentsPath,
    "Adobe",
    "Premiere Pro",
    version,
    profile,
  );
  fs.mkdirSync(profilePath, { recursive: true });
  fs.copyFileSync(
    fixturePath,
    path.join(profilePath, "Effect Presets and Custom Items.prfpset"),
  );
}

test("Given Premiere profile folders, When discovered, Then current profile preset files are returned newest first", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tf-preset-engine-"));
  createProfile(root, "25.0", "Profile-Old");
  createProfile(root, "26.0", "Profile-PC");
  fs.mkdirSync(path.join(root, "Adobe", "Premiere Pro", "26.0", "Not-A-Profile"));

  const files = engine.discoverPresetFiles({ documentsPath: root, fs, path });

  assert.deepEqual(files.map((item) => item.version), ["26.0", "25.0"]);
  assert.deepEqual(files.map((item) => item.profile), ["Profile-PC", "Profile-Old"]);
});

test("Given another PC redirects Documents to OneDrive, When profiles are discovered, Then that machine's preset file is returned", (context) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tf-preset-portable-"));
  const redirectedRoot = path.join(root, "Company OneDrive");
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  createProfile(path.join(redirectedRoot, "Documents"), "26.0", "Profile-English");

  const files = engine.discoverPresetFiles({
    fs,
    path,
    os: { homedir() { return path.join(root, "Local User"); } },
    env: { OneDriveCommercial: redirectedRoot },
  });

  assert.equal(files.length, 1);
  assert.equal(files[0].profile, "Profile-English");
  assert.match(files[0].path, /Company OneDrive[\\/]Documents[\\/]Adobe[\\/]Premiere Pro/);
});

test("Given a preset from another Premiere language, When its effect is resolved, Then stable matchName lookup precedes localized displayName fallback", () => {
  const source = fs.readFileSync(presetApplicationPath, "utf8");
  const stableLookup = source.indexOf("getVideoEffectByName(filter.matchName, true)");
  const localizedLookup = source.indexOf("getVideoEffectByName(filter.displayName)");

  assert.notEqual(stableLookup, -1);
  assert.ok(localizedLookup > stableLookup);
});

test("Given an explicit profile file, When listed and parsed, Then the real parser contract is returned", () => {
  const listed = engine.listPresets({ presetPath: fixturePath, fs });
  const parsed = engine.parsePreset({
    presetPath: fixturePath,
    treeId: "tree-transform",
    fs,
  });

  assert.equal(listed.length, 3);
  assert.equal(parsed.name, "Move Smooth");
  assert.equal(parsed.filters[0].parameters[1].keyframes.length, 2);
});

test("Given a preset contains arbitrary component data, When parsed, Then the effect remains applicable and the opaque parameter is explicitly skipped", () => {
  const parser = require("../client/premiere-preset-parser");
  const source = fs.readFileSync(fixturePath, "utf8")
    .replace(
      '<Param Index="8" ObjectRef="param-opacity"/>',
      '<Param Index="8" ObjectRef="param-opacity"/><Param Index="9" ObjectRef="param-arbitrary"/>',
    )
    .replace(
      "</PremiereData>",
      [
        '  <ArbVideoComponentParam ObjectID="param-arbitrary">',
        "    <Name>Opaque Path</Name><IsTimeVarying>true</IsTimeVarying><ParameterID>99</ParameterID>",
        "    <Keyframes>1000000000000,AQ==;1127008000000,Ag==;</Keyframes>",
        "  </ArbVideoComponentParam>",
        "</PremiereData>",
      ].join("\n"),
    );

  const parsed = parser.parsePreset(source, "tree-transform", fixturePath);
  const arbitrary = parsed.filters[0].parameters.find((parameter) => (
    parameter.sourceObjectType === "ArbVideoComponentParam"
  ));

  assert.deepEqual(arbitrary, {
    index: 9,
    parameterId: 99,
    name: "Opaque Path",
    valueType: "skip",
    value: null,
    keyframes: [],
    sourceObjectType: "ArbVideoComponentParam",
    controlTypeId: null,
  });
});

test("Given a Premiere slider uses control type 8, When parsed, Then its numeric preset value remains writable", () => {
  const parser = require("../client/premiere-preset-parser");
  const source = fs.readFileSync(fixturePath, "utf8")
    .replace(
      '<Param Index="8" ObjectRef="param-opacity"/>',
      '<Param Index="8" ObjectRef="param-opacity"/><Param Index="9" ObjectRef="param-slider"/>',
    )
    .replace(
      "</PremiereData>",
      [
        '  <VideoComponentParam ObjectID="param-slider">',
        "    <Name>Duration</Name><ParameterControlType>8</ParameterControlType>",
        "    <Keyframes/><IsTimeVarying>false</IsTimeVarying>",
        "    <StartKeyframe>-1,12.5,0,0,0,0,0,0</StartKeyframe><ParameterID>100</ParameterID>",
        "  </VideoComponentParam>",
        "</PremiereData>",
      ].join("\n"),
    );

  const parsed = parser.parsePreset(source, "tree-transform", fixturePath);
  const slider = parsed.filters[0].parameters.find((parameter) => parameter.index === 9);

  assert.equal(slider.valueType, "number");
  assert.equal(slider.value, 12.5);
  assert.equal(slider.controlTypeId, 8);
});

test("Given a Premiere color parameter uses control type 5, When parsed, Then its packed ARGB value remains exact", () => {
  const parser = require("../client/premiere-preset-parser");
  const source = fs.readFileSync(fixturePath, "utf8")
    .replace(
      '<Param Index="8" ObjectRef="param-opacity"/>',
      '<Param Index="8" ObjectRef="param-opacity"/><Param Index="12" ObjectRef="param-color"/>',
    )
    .replace(
      "</PremiereData>",
      [
        '  <VideoComponentParam ObjectID="param-color">',
        "    <Name>Color</Name><ParameterControlType>5</ParameterControlType>",
        "    <Keyframes/><IsTimeVarying>false</IsTimeVarying>",
        "    <StartKeyframe>-1,18374686479671623680,0,0,0,0,0,0</StartKeyframe><ParameterID>16</ParameterID>",
        "  </VideoComponentParam>",
        "</PremiereData>",
      ].join("\n"),
    );

  const parsed = parser.parsePreset(source, "tree-transform", fixturePath);
  const color = parsed.filters[0].parameters.find((parameter) => parameter.index === 12);

  assert.equal(color.valueType, "color");
  assert.deepEqual(color.value, [255, 0, 0, 0]);
  assert.equal(color.controlTypeId, 5);
});

test("Given one selected video clip with linked audio, When preset selection resolves, Then the video clip is the only target", () => {
  // Given
  const selection = loadPresetSelection();
  const videoClip = {
    nodeId: "video-clip-1",
    start: { ticks: "0" },
    end: { ticks: "254016000000" },
  };
  const linkedAudioClip = {
    nodeId: "audio-clip-1",
    mediaType: "Audio",
    start: { ticks: "0" },
    end: { ticks: "254016000000" },
  };
  const sequence = {
    getSelection() {
      return hostCollection([videoClip, linkedAudioClip]);
    },
    videoTracks: hostCollection([
      { clips: hostCollection([videoClip]) },
    ], "numTracks"),
  };

  // When
  const target = selection.selectedVideoClip(sequence);

  // Then
  assert.equal(target && target.clip, videoClip);
  assert.equal(target && target.trackIndex, 0);
});

test("Given public video tracks expose getTrackAt only, When one video is selected, Then preset selection still resolves it", () => {
  const selection = loadPresetSelection();
  const videoClip = {
    nodeId: "video-method-track",
    name: "scene.mov",
    start: { ticks: "0" },
    end: { ticks: "254016000000" },
  };
  const sequence = {
    getSelection() {
      return hostCollection([videoClip]);
    },
    videoTracks: {
      numTracks: 1,
      getTrackAt(index) {
        return index === 0 ? { clips: hostCollection([videoClip]) } : null;
      },
    },
  };

  const target = selection.selectedVideoClip(sequence);

  assert.equal(target && target.clip, videoClip);
  assert.equal(target && target.trackIndex, 0);
});

test("Given Premiere wraps a selected video with a different node id, When timing and name match, Then linked audio is ignored and the video resolves", () => {
  const selection = loadPresetSelection();
  const trackVideoClip = {
    nodeId: "track-video-node",
    name: "scene.mov",
    start: { ticks: "0" },
    end: { ticks: "254016000000" },
  };
  const selectedVideoClip = {
    nodeId: "selection-video-node",
    name: "scene.mov",
    start: { ticks: "0" },
    end: { ticks: "254016000000" },
  };
  const linkedAudioClip = {
    nodeId: "selection-audio-node",
    name: "scene.mov",
    mediaType: "Audio",
    start: { ticks: "0" },
    end: { ticks: "254016000000" },
  };
  const sequence = {
    getSelection() {
      return hostCollection([selectedVideoClip, linkedAudioClip]);
    },
    videoTracks: hostCollection([
      { clips: hostCollection([trackVideoClip]) },
    ], "numTracks"),
  };

  const target = selection.selectedVideoClip(sequence);

  assert.equal(target && target.clip, trackVideoClip);
  assert.equal(target && target.trackIndex, 0);
});

test("Given a moved and trimmed clip, When an in-point preset is applied, Then keys use clip-local numeric seconds", () => {
  const components = hostCollection([]);
  const propertyValues = new Map();
  const keyTimes = [];
  const property = {
    setTimeVarying() {},
    addKey(seconds) {
      if (typeof seconds !== "number") { return; }
      keyTimes.push(seconds);
    },
    setValueAtKey(seconds, value) {
      if (typeof seconds !== "number") { return; }
      propertyValues.set(Number(seconds), value);
    },
    setInterpolationTypeAtKey(seconds) {
      if (typeof seconds !== "number") {
        throw new Error("Third-party Premiere effects require numeric-second key times.");
      }
    },
    getKeys() {
      return hostCollection(keyTimes.map((seconds) => ({ seconds })));
    },
    getValueAtKey(time) {
      return propertyValues.get(Number(time.seconds));
    },
  };
  const colorValues = [0, 0, 0, 0];
  const colorProperty = {
    setColorValue(alpha, red, green, blue) {
      colorValues.splice(0, colorValues.length, alpha, red, green, blue);
    },
    getColorValue() {
      return colorValues.slice();
    },
  };
  const component = {
    matchName: "ADBE Transform",
    displayName: "Transform",
    properties: hostCollection([property, colorProperty]),
  };
  const videoClip = {
    nodeId: "video-es3",
    name: "scene.mov",
    start: { seconds: 30 },
    end: { seconds: 32 },
    inPoint: { seconds: 10 },
    outPoint: { seconds: 12 },
    duration: { seconds: 2 },
    components,
  };
  const sequence = {
    name: "Preset Test",
    getSelection() {
      return hostCollection([videoClip]);
    },
    videoTracks: hostCollection([
      { clips: hostCollection([videoClip]) },
    ], "numTracks"),
  };
  const qeClip = {
    type: "Clip",
    start: { seconds: 30 },
    end: { seconds: 32 },
    addVideoEffect() {
      components[components.numItems] = component;
      components.numItems += 1;
      return true;
    },
  };
  const sandbox = {
    app: {
      project: { activeSequence: sequence },
      enableQE() {},
    },
    qe: {
      project: {
        getActiveSequence() {
          return { getVideoTrackAt() { return hostCollection([qeClip]); } };
        },
        getVideoEffectByName() {
          return { name: "Transform" };
        },
      },
    },
    Time: function Time() {
      this.seconds = 0;
    },
    File: function File(value) {
      this.fsName = String(value || "");
      this.parent = { fsName: path.dirname(this.fsName) };
      this.exists = true;
    },
    $: {
      fileName: presetApplicationPath,
      evalFile() {},
    },
  };
  vm.runInNewContext("Array.prototype.map = undefined;", sandbox);
  vm.runInNewContext(fs.readFileSync(presetSelectionPath, "utf8"), sandbox, {
    filename: presetSelectionPath,
  });
  vm.runInNewContext(fs.readFileSync(presetApplicationPath, "utf8"), sandbox, {
    filename: presetApplicationPath,
  });

  const result = JSON.parse(sandbox.TFAgentPremierePresetApplication.run(JSON.stringify({
    schemaVersion: 2,
    name: "ES3 Smooth",
    filters: [{
      mediaType: "video",
      displayName: "Transform",
      matchName: "ADBE Transform",
      publicMatchNames: ["ADBE Transform"],
      timeMode: "inPoint",
      parameters: [{
        index: 0,
        valueType: "number",
        keyframes: [
          { secondsFromIn: 0, value: 12, interpolation: 0 },
          { secondsFromIn: 1, value: 42, interpolation: 0 },
        ],
      }, {
        index: 1,
        valueType: "color",
        value: [255, 0, 0, 0],
        keyframes: [],
      }],
    }],
  })));

  assert.equal(result.status, "confirmed", result.message);
  assert.deepEqual(keyTimes, [0, 1]);
  assert.deepEqual(result.filters[0].parameters[0].values, [12, 42]);
  assert.deepEqual(result.filters[0].parameters[1].value, [255, 0, 0, 0]);
});

test("Given a no-op keyframe write, When preset readback differs, Then application is rejected instead of reporting success", () => {
  const components = hostCollection([]);
  const keyTimes = [];
  const property = {
    setTimeVarying() {},
    addKey(time) {
      keyTimes.push({ seconds: Number(time.seconds) });
    },
    setValueAtKey() {},
    setInterpolationTypeAtKey() {},
    getKeys() {
      return hostCollection(keyTimes);
    },
    getValueAtKey() {
      return 0;
    },
  };
  const component = {
    matchName: "ADBE Transform",
    displayName: "Transform",
    properties: hostCollection([property]),
  };
  const videoClip = {
    nodeId: "video-no-op",
    name: "scene.mov",
    start: { seconds: 0 },
    end: { seconds: 2 },
    duration: { seconds: 2 },
    components,
  };
  const sequence = {
    name: "Preset No-op Test",
    getSelection() {
      return hostCollection([videoClip]);
    },
    videoTracks: hostCollection([
      { clips: hostCollection([videoClip]) },
    ], "numTracks"),
  };
  const qeClip = {
    type: "Clip",
    start: { seconds: 0 },
    end: { seconds: 2 },
    addVideoEffect() {
      components[components.numItems] = component;
      components.numItems += 1;
      return true;
    },
  };
  const sandbox = {
    app: {
      project: { activeSequence: sequence },
      enableQE() {},
    },
    qe: {
      project: {
        getActiveSequence() {
          return { getVideoTrackAt() { return hostCollection([qeClip]); } };
        },
        getVideoEffectByName() {
          return { name: "Transform" };
        },
      },
    },
    Time: function Time() {
      this.seconds = 0;
    },
    File: function File(value) {
      this.fsName = String(value || "");
      this.parent = { fsName: path.dirname(this.fsName) };
      this.exists = true;
    },
    $: {
      fileName: presetApplicationPath,
      evalFile() {},
    },
  };
  vm.runInNewContext(fs.readFileSync(presetSelectionPath, "utf8"), sandbox, {
    filename: presetSelectionPath,
  });
  vm.runInNewContext(fs.readFileSync(presetApplicationPath, "utf8"), sandbox, {
    filename: presetApplicationPath,
  });

  const result = JSON.parse(sandbox.TFAgentPremierePresetApplication.run(JSON.stringify({
    schemaVersion: 2,
    name: "No-op Smooth",
    filters: [{
      mediaType: "video",
      displayName: "Transform",
      matchName: "ADBE Transform",
      publicMatchNames: ["ADBE Transform"],
      timeMode: "inPoint",
      parameters: [{
        index: 0,
        valueType: "number",
        keyframes: [
          { secondsFromIn: 0, value: 12, interpolation: 0 },
          { secondsFromIn: 1, value: 42, interpolation: 0 },
        ],
      }],
    }],
  })));

  assert.equal(result.status, "host_write_unavailable");
  assert.match(result.message, /readback.*requested preset/i);
});

test("Given a selected tree preset, When applied, Then only the independent host module is evaluated", async () => {
  let capturedScript = "";
  const result = await engine.applyPreset({
    presetPath: fixturePath,
    treeId: "tree-transform",
    hostModulePath: "C:\\Extension\\host\\preset-application.jsx",
    fs,
    evalScript(source, callback) {
      capturedScript = source;
      callback(JSON.stringify({ status: "confirmed", filters: [] }));
    },
  });

  assert.equal(result.status, "confirmed");
  assert.match(capturedScript, /preset-application\.jsx/);
  assert.match(capturedScript, /TFAgentPremierePresetApplication\.run/);
  assert.doesNotMatch(
    capturedScript,
    /effects\.jsx|PremiereAgent\.applyPremiereEffect|applyPreset|addPreset|importPreset/,
  );
});

test("Given no CEP response, When apply exceeds its bound, Then it rejects with the exact transport failure", async () => {
  await assert.rejects(
    engine.applyPreset({
      presetPath: fixturePath,
      treeId: "tree-transform",
      hostModulePath: "C:\\Extension\\host\\preset-application.jsx",
      fs,
      timeoutMs: 5,
      evalScript() {},
    }),
    /Premiere preset application timed out/,
  );
});

test("Given the built-in effect-only palette, When scripts are inspected, Then personal preset modules are not loaded", () => {
  const panelHtml = fs.readFileSync(path.join(__dirname, "..", "client", "index.html"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "..", "client", "premiere-preset-palette.html"), "utf8");
  const modelIndex = html.indexOf("premiere-preset-palette-model.js");
  const storeIndex = html.indexOf("premiere-preset-palette-store.js");
  const hostIndex = html.indexOf("premiere-preset-palette-host.js");
  const runtimeIndex = html.indexOf("premiere-preset-palette-runtime.js");
  const viewIndex = html.indexOf("premiere-preset-palette-view.js");
  const paletteIndex = html.indexOf("./premiere-preset-palette.js");

  assert.doesNotMatch(panelHtml, /premiere-preset-(?:xml|source|catalog|parser|engine|palette-(?:model|store|host|runtime|view))\.js/);
  assert.doesNotMatch(html, /premiere-preset-(?:xml|source|catalog|parser|engine)\.js/);
  assert.ok(modelIndex >= 0);
  assert.ok(modelIndex < storeIndex);
  assert.ok(storeIndex < hostIndex);
  assert.ok(hostIndex < runtimeIndex);
  assert.ok(runtimeIndex < viewIndex);
  assert.ok(viewIndex < paletteIndex);
});
