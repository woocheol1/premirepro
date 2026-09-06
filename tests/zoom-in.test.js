const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const model = require(path.join(root, "client", "zoom-in-model.js"));
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("Zoom/In geometry keeps the target inside the frame", () => {
  const drawn = model.squareSelectionFromDrag({ x: 0.9, y: 0.9 }, { x: 1, y: 1 });
  const moved = model.moveSelection(drawn, 0.5, 0.5);
  const resized = model.resizeSelection(moved, "nw", { x: 0.2, y: 0.15 });

  [drawn, moved, resized].forEach((selection) => {
    assert.ok(selection.x >= 0 && selection.y >= 0);
    assert.ok(selection.x + selection.width <= 1);
    assert.ok(selection.y + selection.height <= 1);
    assert.ok(selection.width >= model.MIN_SIZE);
    assert.ok(selection.height >= model.MIN_SIZE);
  });
});

test("Zoom/In target transform centers the selected region and honors maximum scale", () => {
  const transform = model.targetTransform({ x: 0.6, y: 0.1, width: 0.2, height: 0.2 }, 400);

  assert.equal(transform.scale, 400);
  assert.equal(transform.centerX, 0.7);
  assert.equal(transform.centerY, 0.2);
  assert.ok(transform.positionX < 0.5);
  assert.ok(transform.positionY > 0.5);
});

test("Zoom/In clamps capped pan positions so the scaled frame never exposes empty margins", () => {
  const topLeft = model.targetTransform({ x: 0, y: 0, width: 0.2, height: 0.2 }, 150);
  const bottomRight = model.targetTransform({ x: 0.8, y: 0.8, width: 0.2, height: 0.2 }, 150);

  assert.equal(topLeft.scale, 150);
  assert.equal(topLeft.positionX, 0.75);
  assert.equal(topLeft.positionY, 0.75);
  assert.equal(bottomRight.positionX, 0.25);
  assert.equal(bottomRight.positionY, 0.25);
});

test("Zoom/In keeps frame targeting controls while its navigation tab is hidden", () => {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const i18n = read("client/i18n.js");

  assert.doesNotMatch(html, /id="zoomInToolButton"/);
  assert.match(html, /<!-- Zoom\/In 탭은 현재 숨김 처리되었습니다\. 기능 코드는 유지합니다\. -->/);
  assert.match(html, /id="zoomInPreviewStage"/);
  assert.match(html, /data-zoom-mode="in"/);
  assert.match(html, /data-zoom-mode="out"/);
  assert.match(html, /id="undoZoomInButton"/);
  assert.match(html, /id="zoomOutTo100Button"/);
  assert.match(html, /id="zoomInRecentList"/);
  assert.match(html, /id="zoomInHoldDurationInput"[^>]*value="1"/);
  assert.match(html, /id="zoomOutDurationInput"[^>]*value="0\.5"/);
  assert.match(html, /id="zoomOutTimingControls"[^>]*hidden/);
  assert.match(html, /id="zoomOutInterpolationControl"[^>]*hidden/);
  assert.match(html, /id="zoomOutInterpolationSelect"[\s\S]*?value="ease"[^>]*selected[\s\S]*?value="bezier"[\s\S]*?value="linear"/);
  assert.match(html, /감속 프레임[\s\S]*가속 프레임/);
  assert.match(html, /id="zoomInMaxScaleInput"[^>]*value="150"/);
  assert.match(html, /id="zoomInKeyframeEngineSelect"[\s\S]*?value="auto"[^>]*selected[\s\S]*?value="keyframes"[\s\S]*?value="native"/);
  assert.match(html, /id="zoomInExistingKeyframesSelect"[\s\S]*?value="replace-range"[^>]*selected[\s\S]*?value="replace-all"/);
  assert.match(html, /id="refreshZoomInTargetButton"[^>]*>↻ 현재 화면 적용<\/button>/);
  assert.doesNotMatch(html, /DIRECT TRANSFORM|화면에서 영역을 지정해 줌과 패닝을 적용합니다/);
  assert.doesNotMatch(html, /zoom-in-target-card|id="zoomInClipName"|선택 클립<\/span>/);
  assert.match(html, /id="applyZoomInButton"/);
  assert.match(client, /hostJsonCall\("inspectZoomInTarget"/);
  assert.match(client, /hostJsonCall\("applyZoomInTransform"/);
  assert.match(client, /zoomInDurationSeconds:/);
  assert.match(client, /holdDurationSeconds:/);
  assert.match(client, /zoomOutDurationSeconds:/);
  assert.match(client, /interpolationMode:/);
  assert.match(client, /keyframeEngine:/);
  assert.match(client, /existingKeyframes:/);
  assert.match(client, /node\.path\.join\(node\.path\.dirname\(state\.zoomInTarget\.projectPath\), "\.tf-agent", "cache"\)/);
  assert.match(client, /function undoZoomInSelection\(/);
  assert.match(client, /function rememberZoomInRecent\(/);
  assert.equal((i18n.match(/"nav\.zoomIn\.title"/g) || []).length, 3);
});

test("Zoom/In host adds Transform and writes Position and Scale keyframes", () => {
  const host = read("host/index.jsx");

  assert.match(host, /function inspectZoomInTarget\(/);
  assert.match(host, /getVideoEffectByName\(names\[i\]\)/);
  assert.match(host, /function setZoomInKeyframes\(/);
  assert.match(host, /function removeZoomInKeyframes\(/);
  assert.match(host, /function neutralizeZoomInNativeComponent\(/);
  assert.match(host, /keyframeEngine === "auto" && editableKeysPresent/);
  assert.match(host, /replace-range/);
  assert.match(host, /function setZoomInUniformScale\(/);
  assert.match(host, /property\.setTimeVarying\(true\)/);
  assert.doesNotMatch(host, /zoomInIntermediateValue|midTime|midValue/);
  assert.match(host, /property\.setValueAtKey\(keyframe\.time, keyframe\.value/);
  assert.match(host, /setInterpolationTypeAtKey/);
  assert.doesNotMatch(host, /interpolationResult\s*!==\s*0/);
  assert.match(host, /spatialInterpolation:\s*"premiere-auto-bezier-default"/);
  assert.match(host, /inspectZoomInTarget:\s*function/);
  assert.match(host, /applyZoomInTransform:\s*function/);
});

test("Zoom/In prefers the native TF Agent Zoom curve engine", () => {
  const host = read("host/index.jsx");

  assert.match(host, /getVideoEffectByName\("TF Agent Zoom"\)/);
  assert.match(host, /curveEngine:\s*"native-tf-agent-zoom"/);
  assert.match(host, /"Curve Mode": interpolationMode === "linear" \? 2 : \(interpolationMode === "bezier" \? 1 : 0\)/);
  assert.match(host, /"Zoom In Frames"/);
  assert.match(host, /"Zoom Out Frames"/);
  assert.match(host, /"Target X"/);
  assert.match(host, /"Target Y"/);
});

test("Zoom/In host inspects the real sequence identity without an undefined helper", () => {
  const clip = {
    name: "Interview_A_03.mp4",
    mediaType: "Video",
    start: { seconds: 10 },
    end: { seconds: 28 },
    components: { numItems: 0 },
    isSelected() { return false; }
  };
  const clips = { 0: clip, numItems: 1 };
  const videoTracks = { 0: { clips }, numTracks: 1 };
  const sequence = {
    name: "Zoom Runtime Sequence",
    sequenceID: "zoom-runtime-sequence",
    videoTracks,
    audioTracks: { numTracks: 0 },
    getSelection() { return []; },
    getPlayerPosition() { return { seconds: 14.5 }; },
    getSettings() {
      return { videoFrameWidth: 1920, videoFrameHeight: 1080, videoFrameRate: { seconds: 1 / 30 } };
    }
  };
  const sandbox = {
    app: { project: { activeSequence: sequence, path: "C:\\Projects\\Zoom\\zoom.prproj" } },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: function TimeMock() {}
  };
  vm.runInNewContext(read("host/index.jsx"), sandbox);
  const response = JSON.parse(sandbox.PremiereAgent.inspectZoomInTarget("{}"));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.sequenceID, "zoom-runtime-sequence");
  assert.equal(response.data.clipName, "Interview_A_03.mp4");
  assert.equal(response.data.frameWidth, 1920);
  assert.equal(response.data.projectPath, "C:\\Projects\\Zoom\\zoom.prproj");
});

test("Zoom/In never calls unavailable QE preset import APIs", () => {
  const host = read("host/index.jsx");

  assert.doesNotMatch(host, /importPreset|importPresets|importEffectPreset/);
  assert.doesNotMatch(host, /getVideoEffectPresetByName|getEffectPresetByName|getPresetByName/);
  assert.doesNotMatch(host, /TF Agent Zoom Curve|tf-zoom-transform\.prfpset/);
});

test("Zoom/In retries the localized Transform after an English QE no-op", () => {
  const keyframes = [];
  const interpolations = [];
  const directValues = [];
  const removedKeyRanges = [];
  const removedKeys = [];
  const effectAttempts = [];
  const keyframeOperations = [];
  const parameter = (displayName, initialValue) => {
    let value = initialValue;
    const propertyKeys = displayName === "Position" || displayName === "Scale"
      ? [{ seconds: 2 }, { seconds: 15 }, { seconds: 25 }]
      : [];
    return {
      displayName,
      name: displayName,
      matchName: `ADBE ${displayName}`,
      getValue() { return value; },
      isTimeVarying() { return displayName === "Position" || displayName === "Scale"; },
      getValueAtTime() {
        if (displayName === "Position") {
          return [0.2, 0.8];
        }
        if (displayName === "Scale") {
          return 200;
        }
        return value;
      },
      setTimeVarying() {},
      addKey(time) {
        if (!propertyKeys.some((key) => key.seconds === time.seconds)) {
          propertyKeys.push({ seconds: time.seconds });
        }
      },
      getKeys() {
        return propertyKeys.slice();
      },
      removeKey(time) {
        removedKeys.push({ displayName, time: time.seconds });
        const index = propertyKeys.findIndex((key) => key.seconds === time.seconds);
        if (index >= 0) {
          propertyKeys.splice(index, 1);
        }
      },
      removeKeyRange(startTime, endTime) {
        removedKeyRanges.push({ displayName, start: startTime.seconds, end: endTime.seconds });
      },
      setValueAtKey(time, nextValue) {
        value = nextValue;
        keyframes.push({ displayName, time: time.seconds, value: nextValue });
        keyframeOperations.push({ displayName, operation: "value" });
      },
      setInterpolationTypeAtKey(time, interpolation, updateUI) {
        interpolations.push({ displayName, time: time.seconds, interpolation, updateUI });
        keyframeOperations.push({ displayName, operation: "interpolation" });
      },
      setValue(nextValue) {
        value = nextValue;
        directValues.push({ displayName, value: nextValue });
      }
    };
  };
  const transform = {
    displayName: "Transform",
    name: "Transform",
    matchName: "ADBE Transform",
    properties: [
      parameter("Position", [0.5, 0.5]),
      parameter("Uniform Scale", false),
      parameter("Scale", 100),
      parameter("Shutter Angle", 180)
    ]
  };
  const clip = {
    name: "Interview_A_03.mp4",
    mediaType: "Video",
    start: { seconds: 10 },
    end: { seconds: 28 },
    components: [],
    isSelected() { return true; }
  };
  const sequence = {
    name: "Zoom Apply Sequence",
    sequenceID: "zoom-apply-sequence",
    videoTracks: [{ clips: [clip] }],
    audioTracks: [],
    getSelection() { return [clip]; },
    getPlayerPosition() { return { seconds: 14.5 }; },
    getSettings() {
      return { videoFrameWidth: 1920, videoFrameHeight: 1080, videoFrameRate: { seconds: 1001 / 30000 } };
    }
  };
  const qeClip = {
    type: "Clip",
    start: { seconds: 10 },
    end: { seconds: 28 },
    addVideoEffect(effect) {
      effectAttempts.push(effect.name);
      if (effect.name === "변형") {
        clip.components.push(transform);
      }
      return false;
    }
  };
  function TimeMock() {
    this.seconds = 0;
  }
  Object.defineProperty(TimeMock.prototype, "ticks", {
    get() { return this._ticks || "0"; },
    set(value) {
      this._ticks = String(value);
      this.seconds = Number(value) / 254016000000;
    }
  });
  const sandbox = {
    app: { project: { activeSequence: sequence }, enableQE() {} },
    qe: {
      project: {
        getActiveSequence() {
          return { getVideoTrackAt() { return { numItems: 1, getItemAt() { return qeClip; } }; } };
        },
        getVideoEffectByName(name) {
          return name === "Transform" || name === "변형" || name === "TF Agent Zoom" ? { name } : null;
        }
      }
    },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: TimeMock
  };
  vm.runInNewContext(read("host/index.jsx"), sandbox);
  const response = JSON.parse(sandbox.PremiereAgent.applyZoomInTransform(JSON.stringify({
    mode: "out",
    selection: { x: 0.58, y: 0.1, width: 0.32, height: 0.32 },
    zoomInDurationSeconds: 0.8,
    holdDurationSeconds: 1.2,
    zoomOutDurationSeconds: 0.6,
    keyframeEngine: "keyframes",
    existingKeyframes: "replace-range",
    shutterAngle: 225,
    maxScale: 150
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.transformAdded, true);
  assert.equal(response.data.mode, "out");
  assert.equal(response.data.durationFrames, 78);
  assert.equal(response.data.durationSeconds, 2.603);
  assert.equal(response.data.zoomInDurationFrames, 24);
  assert.equal(response.data.holdDurationFrames, 36);
  assert.equal(response.data.zoomOutDurationFrames, 18);
  assert.equal(response.data.interpolationMode, "ease");
  assert.equal(response.data.curveEngine, "premiere-transform-keyframes");
  assert.equal(response.data.existingKeyframes, "replace-range");
  assert.equal(response.data.preservedKeyframeCount, 4);
  assert.equal(response.data.removedKeyframeCount, 2);
  assert.deepEqual(Array.from(response.data.interpolationTypes), [5, 5, 5, 5]);
  assert.equal(response.data.keyframeCount, 4);
  assert.equal(response.data.spatialInterpolation, "premiere-auto-bezier-default");
  assert.equal(response.data.shutterAngle, 225);
  assert.equal(response.data.uniformScale, true);
  assert.equal(response.data.maxScale, 150);
  assert.equal(response.data.scale, 150);
  assert.deepEqual(Array.from(response.data.position), [0.25, 0.75]);
  assert.deepEqual(effectAttempts, ["Transform", "변형"]);
  assert.equal(clip.components.length, 1);
  assert.equal(keyframes.length, 8);
  assert.deepEqual(removedKeys, [
    { displayName: "Position", time: 15 },
    { displayName: "Scale", time: 15 }
  ]);
  assert.deepEqual(removedKeyRanges, []);
  assert.equal(interpolations.length, 8);
  assert.deepEqual(interpolations.filter((item) => item.displayName === "Position").map((item) => item.interpolation), [5, 5, 5, 5]);
  assert.deepEqual(interpolations.filter((item) => item.displayName === "Scale").map((item) => item.interpolation), [5, 5, 5, 5]);
  assert.deepEqual(interpolations.map((item) => item.updateUI), [0, 0, 0, 1, 0, 0, 0, 1]);
  assert.deepEqual(keyframeOperations.filter((item) => item.displayName === "Position").map((item) => item.operation), [
    "value", "value", "value", "value", "interpolation", "interpolation", "interpolation", "interpolation"
  ]);
  assert.deepEqual(keyframeOperations.filter((item) => item.displayName === "Scale").map((item) => item.operation), [
    "value", "value", "value", "value", "interpolation", "interpolation", "interpolation", "interpolation"
  ]);
  assert.equal(response.data.positionKeyframeCount, 4);
  assert.equal(response.data.scaleKeyframeCount, 4);
  const positionKeys = keyframes.filter((item) => item.displayName === "Position");
  const scaleKeys = keyframes.filter((item) => item.displayName === "Scale");
  assert.equal(positionKeys.length, 4);
  assert.equal(scaleKeys.length, 4);
  assert.deepEqual(Array.from(positionKeys[0].value), [0.2, 0.8]);
  assert.equal(scaleKeys[0].value, 200);
  assert.equal(scaleKeys[1].value, 150);
  assert.equal(scaleKeys[2].value, 150);
  assert.equal(scaleKeys[3].value, 200);
  assert.deepEqual(positionKeys.map((item) => item.time), scaleKeys.map((item) => item.time));
  assert.deepEqual(directValues, [
    { displayName: "Uniform Scale", value: true },
    { displayName: "Shutter Angle", value: 225 }
  ]);

  const autoResponse = JSON.parse(sandbox.PremiereAgent.applyZoomInTransform(JSON.stringify({
    mode: "out",
    selection: { x: 0.58, y: 0.1, width: 0.32, height: 0.32 },
    zoomInDurationSeconds: 0.8,
    holdDurationSeconds: 1.2,
    zoomOutDurationSeconds: 0.6,
    keyframeEngine: "auto",
    existingKeyframes: "replace-range",
    shutterAngle: 225,
    maxScale: 150
  })));
  assert.equal(autoResponse.ok, true, autoResponse.error);
  assert.equal(autoResponse.data.requestedEngine, "auto");
  assert.equal(autoResponse.data.curveEngine, "premiere-transform-keyframes");
  assert.equal(clip.components.length, 1);

  const bezierInterpolationStart = interpolations.length;
  const bezierResponse = JSON.parse(sandbox.PremiereAgent.applyZoomInTransform(JSON.stringify({
    mode: "out",
    interpolationMode: "bezier",
    selection: { x: 0.58, y: 0.1, width: 0.32, height: 0.32 },
    zoomInDurationSeconds: 0.8,
    holdDurationSeconds: 1.2,
    zoomOutDurationSeconds: 0.6,
    keyframeEngine: "keyframes",
    existingKeyframes: "replace-range",
    shutterAngle: 225,
    maxScale: 150
  })));
  assert.equal(bezierResponse.ok, true, bezierResponse.error);
  assert.equal(bezierResponse.data.interpolationMode, "bezier");
  assert.deepEqual(Array.from(bezierResponse.data.interpolationTypes), [5, 5, 5, 5]);
  assert.deepEqual(interpolations.slice(bezierInterpolationStart).map((item) => item.interpolation), [5, 5, 5, 5, 5, 5, 5, 5]);

  const linearInterpolationStart = interpolations.length;
  const linearResponse = JSON.parse(sandbox.PremiereAgent.applyZoomInTransform(JSON.stringify({
    mode: "out",
    interpolationMode: "linear",
    selection: { x: 0.58, y: 0.1, width: 0.32, height: 0.32 },
    zoomInDurationSeconds: 0.8,
    holdDurationSeconds: 1.2,
    zoomOutDurationSeconds: 0.6,
    keyframeEngine: "keyframes",
    existingKeyframes: "replace-range",
    shutterAngle: 225,
    maxScale: 150
  })));
  assert.equal(linearResponse.ok, true, linearResponse.error);
  assert.equal(linearResponse.data.interpolationMode, "linear");
  assert.deepEqual(Array.from(linearResponse.data.interpolationTypes), [0, 0, 0, 0]);
  assert.deepEqual(interpolations.slice(linearInterpolationStart).map((item) => item.interpolation), [0, 0, 0, 0, 0, 0, 0, 0]);
});

test("Zoom/In targets the topmost video clip under the playhead without requiring selection", () => {
  const host = read("host/index.jsx");

  assert.match(host, /function zoomInPlayheadTarget\(/);
  assert.match(host, /playhead >= start - tolerance && playhead <= end \+ tolerance/);
  assert.match(host, /for \(trackIndex = trackCount - 1; trackIndex >= 0; trackIndex -= 1\)/);
});

test("Zoom/In reuses one playhead preview cache image instead of accumulating captures", () => {
  const client = read("client/index.js");
  const host = read("host/index.jsx");
  const openWorkflow = client.match(/function openZoomInWorkflow\(\) \{([\s\S]*?)\n  \}/);

  assert.ok(openWorkflow, "openZoomInWorkflow is missing");
  assert.doesNotMatch(openWorkflow[1], /refreshZoomInTarget\(\)/);
  assert.match(openWorkflow[1], /clearZoomInPreviewCache\(\)/);
  assert.match(client, /function clearZoomInPreviewCache\(\)/);
  assert.match(client, /\/\^tf-zoom-in-preview\.\*\\\.png\(\?:\\\.png\)\?\$\/i/);
  assert.match(client, /node\.fs\.unlinkSync\(candidate\)/);
  assert.match(client, /node\.path\.join\(node\.path\.dirname\(state\.zoomInTarget\.projectPath\), "\.tf-agent", "cache"\)/);
  assert.doesNotMatch(client, /outputPath = node\.path\.join\(frameAiSourceDir\(\), "tf-zoom-in-preview\.png"\)/);
  assert.match(host, /removeFrameExportFiles\(outputPath\)/);
  assert.match(host, /playheadTime:\s*seconds/);
});

test("Zoom/In has an observable development-preview fixture", () => {
  const mock = read("tests/fixtures/dev-preview-cep-mock.js");

  assert.match(mock, /zoomQa=1/);
  assert.match(mock, /Interview_A_03\.mp4/);
  assert.match(mock, /name === "captureCurrentFrameImage"/);
  assert.match(mock, /name === "applyZoomInTransform"/);
});
