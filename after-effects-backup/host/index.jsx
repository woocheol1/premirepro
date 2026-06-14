/* global app, CompItem, File, ImportOptions, Shape */
(function (global) {
  var EFFECT_ALLOWLIST = {
    "fill": "ADBE Fill",
    "adbe fill": "ADBE Fill",
    "gaussian blur": "ADBE Gaussian Blur 2",
    "gaussian blur 2": "ADBE Gaussian Blur 2",
    "adbe gaussian blur 2": "ADBE Gaussian Blur 2",
    "glow": "ADBE Glo2",
    "adbe glow": "ADBE Glo2",
    "adbe glo2": "ADBE Glo2",
    "drop shadow": "ADBE Drop Shadow",
    "adbe drop shadow": "ADBE Drop Shadow",
    "tint": "ADBE Tint",
    "adbe tint": "ADBE Tint",
    "fast box blur": "ADBE Box Blur2",
    "adbe box blur2": "ADBE Box Blur2",
    "gradient ramp": "ADBE Ramp",
    "adbe ramp": "ADBE Ramp",
    "4-color gradient": "ADBE 4ColorGradient",
    "4 color gradient": "ADBE 4ColorGradient",
    "adbe 4colorgradient": "ADBE 4ColorGradient",
    "fractal noise": "ADBE Fractal Noise",
    "adbe fractal noise": "ADBE Fractal Noise",
    "turbulent displace": "ADBE Turbulent Displace",
    "adbe turbulent displace": "ADBE Turbulent Displace",
    "transform": "ADBE Geometry2",
    "adbe geometry2": "ADBE Geometry2",
    "slider control": "ADBE Slider Control",
    "adbe slider control": "ADBE Slider Control",
    "angle control": "ADBE Angle Control",
    "adbe angle control": "ADBE Angle Control",
    "color control": "ADBE Color Control",
    "adbe color control": "ADBE Color Control",
    "checkbox control": "ADBE Checkbox Control",
    "adbe checkbox control": "ADBE Checkbox Control",
    "point control": "ADBE Point Control",
    "adbe point control": "ADBE Point Control",
    "3d point control": "ADBE Point3D Control",
    "adbe point3d control": "ADBE Point3D Control",
    "dropdown control": "ADBE Dropdown Control",
    "adbe dropdown control": "ADBE Dropdown Control",
    "layer control": "ADBE Layer Control",
    "adbe layer control": "ADBE Layer Control"
  };

  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  }

  function escapeString(value) {
    return String(value)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, "\\\"")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\t/g, "\\t");
  }

  function stringify(value) {
    var i;
    var parts = [];

    if (value === null || value === undefined) {
      return "null";
    }
    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    if (typeof value === "string") {
      return "\"" + escapeString(value) + "\"";
    }
    if (isArray(value)) {
      for (i = 0; i < value.length; i += 1) {
        parts.push(stringify(value[i]));
      }
      return "[" + parts.join(",") + "]";
    }
    for (i in value) {
      if (value.hasOwnProperty(i) && typeof value[i] !== "function") {
        parts.push("\"" + escapeString(i) + "\":" + stringify(value[i]));
      }
    }
    return "{" + parts.join(",") + "}";
  }

  function parseJson(text) {
    if (typeof JSON !== "undefined" && JSON.parse) {
      return JSON.parse(text);
    }
    return eval("(" + text + ")");
  }

  function ok(data) {
    return stringify({ ok: true, data: data || {} });
  }

  function fail(error) {
    return stringify({ ok: false, error: String(error) });
  }

  function hostAppName() {
    try {
      if (typeof app !== "undefined" && app && app.name) {
        return String(app.name);
      }
    } catch (ignored) {}
    return "Adobe host";
  }

  function isAfterEffectsHost() {
    return typeof app !== "undefined" && typeof CompItem !== "undefined";
  }

  function requireAfterEffectsHost(featureName) {
    if (!isAfterEffectsHost()) {
      throw new Error(featureName + "은 현재 After Effects 호스트 API로만 구현되어 있습니다. 이 백업 패널은 After Effects 전용입니다.");
    }
  }

  function unsupportedHostContext() {
    return {
      hostName: hostAppName(),
      hostSupported: false,
      hasProject: false,
      projectName: "",
      projectPath: "",
      numItems: 0,
      activeComp: null,
      compCount: 0,
      footageCount: 0,
      folderCount: 0,
      comps: [],
      footage: [],
      folders: [],
      message: "이 백업 패널은 After Effects 전용입니다."
    };
  }

  function ensureProject() {
    if (!app.project) {
      app.newProject();
    }
    return app.project;
  }

  function activeComp() {
    if (!isAfterEffectsHost()) {
      return null;
    }
    ensureProject();
    if (app.project.activeItem && app.project.activeItem instanceof CompItem) {
      return app.project.activeItem;
    }
    return null;
  }

  function firstSelectedLayer(comp) {
    try {
      if (comp.selectedLayers && comp.selectedLayers.length > 0) {
        return comp.selectedLayers[0];
      }
    } catch (ignored) {}
    return null;
  }

  function layerByRef(comp, ref) {
    var i;
    var text;
    if (!comp) {
      return null;
    }
    if (ref === undefined || ref === null || ref === "") {
      return firstSelectedLayer(comp);
    }
    if (typeof ref === "number") {
      if (ref >= 1 && ref <= comp.numLayers) {
        return comp.layer(ref);
      }
      return null;
    }
    if (typeof ref === "string") {
      text = ref.replace(/^\s+|\s+$/g, "");
      for (i = 1; i <= comp.numLayers; i += 1) {
        if (comp.layer(i).name === ref || comp.layer(i).name === text) {
          return comp.layer(i);
        }
      }
      text = text.toLowerCase();
      for (i = 1; i <= comp.numLayers; i += 1) {
        if (String(comp.layer(i).name).toLowerCase() === text) {
          return comp.layer(i);
        }
      }
    }
    return null;
  }

  function firstValue() {
    var i;
    for (i = 0; i < arguments.length; i += 1) {
      if (arguments[i] !== undefined && arguments[i] !== null && arguments[i] !== "") {
        return arguments[i];
      }
    }
    return null;
  }

  function creationLayerName(action, fallback) {
    return firstValue(action.name, action.layer, action.layerName, action.target, fallback);
  }

  function targetLayerRef(action, allowNameFallback) {
    if (allowNameFallback) {
      return firstValue(action.layer, action.layerName, action.target, action.child, action.childLayer, action.childName, action.name);
    }
    return firstValue(action.layer, action.layerName, action.target, action.child, action.childLayer, action.childName);
  }

  function parentLayerRef(action) {
    return firstValue(action.parent, action.parentLayer, action.parentName);
  }

  function compRef(action) {
    return firstValue(action.comp, action.compName, action.composition, action.compositionName);
  }

  function compCreationName(action) {
    return String(firstValue(action.compName, action.compositionName, action.name, action.comp, action.composition, "AE Agent Comp"));
  }

  function compByRef(ref) {
    var project = ensureProject();
    var text;
    var item;
    var i;
    if (ref === undefined || ref === null || ref === "") {
      return null;
    }
    if (typeof ref === "number") {
      try {
        item = project.item(ref);
        if (item instanceof CompItem) {
          return item;
        }
      } catch (ignored) {}
      return null;
    }
    if (typeof ref === "string") {
      text = ref.replace(/^\s+|\s+$/g, "");
      for (i = project.numItems; i >= 1; i -= 1) {
        item = project.item(i);
        if (item instanceof CompItem && (item.name === ref || item.name === text)) {
          return item;
        }
      }
      text = text.toLowerCase();
      for (i = project.numItems; i >= 1; i -= 1) {
        item = project.item(i);
        if (item instanceof CompItem && String(item.name).toLowerCase() === text) {
          return item;
        }
      }
    }
    return null;
  }

  function compForAction(action) {
    var ref = compRef(action || {});
    if (ref !== undefined && ref !== null && ref !== "") {
      return compByRef(ref);
    }
    return activeComp();
  }

  function clampNumber(value, fallback, min, max) {
    var result = numeric(value, fallback);
    if (result < min) {
      return min;
    }
    if (result > max) {
      return max;
    }
    return result;
  }

  function integerNumber(value, fallback, min, max) {
    return Math.round(clampNumber(value, fallback, min, max));
  }

  function numeric(value, fallback) {
    if (value === undefined || value === null || value === "") {
      return fallback;
    }
    if (isArray(value)) {
      value = value.length ? value[0] : fallback;
    }
    var parsed = Number(value);
    return isNaN(parsed) ? fallback : parsed;
  }

  function arrayValue(value, fallback) {
    return isArray(value) ? value : fallback;
  }

  function numericPair(value, fallback) {
    var source = isArray(value) ? value : fallback;
    return [
      numeric(source && source.length > 0 ? source[0] : null, fallback[0]),
      numeric(source && source.length > 1 ? source[1] : null, fallback[1])
    ];
  }

  function numericPoint(value) {
    var x;
    var y;
    if (isArray(value)) {
      if (value.length < 2) {
        return null;
      }
      x = Number(value[0]);
      y = Number(value[1]);
    } else if (value && typeof value === "object") {
      x = Number(value.x !== undefined ? value.x : value.left);
      y = Number(value.y !== undefined ? value.y : value.top);
    } else {
      return null;
    }
    if (isNaN(x) || isNaN(y)) {
      return null;
    }
    return [x, y];
  }

  function pointList(value) {
    var points = [];
    var point;
    var i;
    var flatPoint;
    if (!isArray(value)) {
      return points;
    }
    if (value.length >= 6 && typeof value[0] !== "object") {
      for (i = 0; i + 1 < value.length; i += 2) {
        flatPoint = numericPoint([value[i], value[i + 1]]);
        if (flatPoint) {
          points.push(flatPoint);
        }
      }
      return points;
    }
    for (i = 0; i < value.length; i += 1) {
      point = numericPoint(value[i]);
      if (point) {
        points.push(point);
      }
    }
    return points;
  }

  function defaultPathPoints(kind, size) {
    var w = 120;
    var h = 100;
    if (isArray(size) && size.length >= 2) {
      w = numeric(size[0], w);
      h = numeric(size[1], h);
    }
    if (String(kind || "").toLowerCase() === "triangle") {
      return [[0, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    }
    return [[-w / 2, -h / 2], [w / 2, 0], [-w / 2, h / 2]];
  }

  function colorValue(value, fallback) {
    var color;
    var result;
    if (typeof value === "string" && /^#?[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/.test(trimText(value))) {
      return hexColorValue(value);
    }
    if (value && typeof value === "object" && !isArray(value)) {
      color = [
        value.r !== undefined ? value.r : value.red,
        value.g !== undefined ? value.g : value.green,
        value.b !== undefined ? value.b : value.blue
      ];
    } else {
      color = arrayValue(value, fallback || [1, 1, 1]);
    }
    result = [Number(color[0]), Number(color[1]), Number(color[2])];
    if (isNaN(result[0]) || isNaN(result[1]) || isNaN(result[2])) {
      color = fallback || [1, 1, 1];
      result = [Number(color[0]), Number(color[1]), Number(color[2])];
    }
    if (result[0] > 1 || result[1] > 1 || result[2] > 1) {
      result[0] = result[0] / 255;
      result[1] = result[1] / 255;
      result[2] = result[2] / 255;
    }
    result[0] = Math.max(0, Math.min(1, result[0]));
    result[1] = Math.max(0, Math.min(1, result[1]));
    result[2] = Math.max(0, Math.min(1, result[2]));
    return result;
  }

  function percentValue(value, fallback) {
    var result = numeric(value, fallback);
    if (result > 0 && result <= 1) {
      result = result * 100;
    }
    if (result < 0) {
      return 0;
    }
    if (result > 100) {
      return 100;
    }
    return result;
  }

  function offsetPoint(point, offset) {
    var normalizedOffset = numericPoint(offset) || [0, 0];
    return [Number(point[0]) + normalizedOffset[0], Number(point[1]) + normalizedOffset[1]];
  }

  function normalizedKey(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function valueForProperty(property, value) {
    var current;
    var result;
    var i;

    if (value === undefined || value === null) {
      return value;
    }
    try {
      current = property.value;
    } catch (ignored) {
      current = null;
    }
    if (isArray(current)) {
      result = [];
      if (isArray(value)) {
        for (i = 0; i < current.length; i += 1) {
          result.push(value[i] !== undefined && value[i] !== null ? numeric(value[i], Number(current[i])) : Number(current[i]));
        }
        return result;
      }
      for (i = 0; i < current.length; i += 1) {
        result.push(numeric(value, Number(current[i])));
      }
      return result;
    }
    if (isArray(value)) {
      return numeric(value, 0);
    }
    if (typeof current === "number") {
      return numeric(value, current);
    }
    return value;
  }

  function setPropertySafely(property, value) {
    if (!property || value === undefined || value === null) {
      return false;
    }
    try {
      property.setValue(valueForProperty(property, value));
      return true;
    } catch (ignored) {}
    return false;
  }

  function setSpatialTransform(transform, baseName, axisNames, value) {
    var property;
    var values;
    var i;
    if (value === undefined || value === null) {
      return;
    }
    property = transform.property(baseName);
    try {
      if (property && property.dimensionsSeparated && isArray(value)) {
        values = value;
        for (i = 0; i < axisNames.length && i < values.length; i += 1) {
          setPropertySafely(transform.property(axisNames[i]), values[i]);
        }
        return;
      }
    } catch (ignored) {}
    setPropertySafely(property, value);
  }

  function setLayerTransform(layer, action) {
    var transform = layer.property("ADBE Transform Group");
    setSpatialTransform(transform, "ADBE Anchor Point", ["ADBE Anchor Point_0", "ADBE Anchor Point_1", "ADBE Anchor Point_2"], action.anchorPoint);
    setSpatialTransform(transform, "ADBE Position", ["ADBE Position_0", "ADBE Position_1", "ADBE Position_2"], action.position);
    setPropertySafely(transform.property("ADBE Scale"), action.scale);
    setPropertySafely(transform.property("ADBE Rotate Z"), action.rotation);
    setPropertySafely(transform.property("ADBE Opacity"), action.opacity === undefined || action.opacity === null ? action.opacity : percentValue(action.opacity, 100));
  }

  function shapeSpecsFromAction(action) {
    var spec;
    if (isArray(action.shapes) && action.shapes.length) {
      return action.shapes;
    }
    if (action.shape && typeof action.shape === "object" && !isArray(action.shape)) {
      return [action.shape];
    }

    spec = {};
    if (typeof action.shape === "string") {
      spec.kind = action.shape;
    }
    spec.name = action.shapeName || null;
    spec.size = action.size || null;
    spec.offset = action.offset || null;
    spec.points = action.points || null;
    spec.closed = action.closed;
    spec.roundness = action.roundness;
    spec.fillColor = action.fillColor;
    spec.fillOpacity = action.fillOpacity;
    spec.strokeColor = action.strokeColor;
    spec.strokeWidth = action.strokeWidth;
    return [spec];
  }

  function keyframesFromAction(action) {
    var frames = [];
    var times;
    var values;
    var i;
    if (isArray(action.keyframes)) {
      return action.keyframes;
    }
    times = action.times;
    values = action.values;
    if (isArray(times) && isArray(values)) {
      for (i = 0; i < times.length && i < values.length; i += 1) {
        frames.push({ time: times[i], value: values[i] });
      }
    }
    return frames;
  }

  function effectSettings(action) {
    if (action.settings && typeof action.settings === "object" && !isArray(action.settings)) {
      return action.settings;
    }
    if (action.parameters && typeof action.parameters === "object" && !isArray(action.parameters)) {
      return action.parameters;
    }
    return {};
  }

  function effectPropertyCandidates(matchName, key) {
    var normalized = normalizedKey(key);
    var candidates = [];
    var map = {
      "ADBE Gaussian Blur 2": {
        blurriness: [1, "Blurriness"],
        blur: [1, "Blurriness"],
        repeatEdgePixels: [2, "Repeat Edge Pixels"],
        repeatedgepixels: [2, "Repeat Edge Pixels"]
      },
      "ADBE Box Blur2": {
        radius: [1, "Blur Radius"],
        blurradius: [1, "Blur Radius"],
        iterations: [2, "Iterations"],
        repeatEdgePixels: [3, "Repeat Edge Pixels"],
        repeatedgepixels: [3, "Repeat Edge Pixels"]
      },
      "ADBE Fill": {
        color: ["Color", 3],
        opacity: ["Opacity", 7]
      },
      "ADBE Drop Shadow": {
        color: ["Shadow Color", "Color", 1],
        shadowcolor: ["Shadow Color", "Color", 1],
        opacity: ["Opacity", 2],
        direction: ["Direction", 3],
        distance: ["Distance", 4],
        softness: ["Softness", 5]
      },
      "ADBE Glo2": {
        threshold: ["Glow Threshold", "Threshold", 1],
        glowthreshold: ["Glow Threshold", "Threshold", 1],
        radius: ["Glow Radius", "Radius", 2],
        glowradius: ["Glow Radius", "Radius", 2],
        intensity: ["Glow Intensity", "Intensity", 3],
        glowintensity: ["Glow Intensity", "Intensity", 3]
      },
      "ADBE Slider Control": {
        value: [1, "Slider", "ADBE Slider Control-0001"],
        slider: [1, "Slider", "ADBE Slider Control-0001"]
      },
      "ADBE Angle Control": {
        value: [1, "Angle", "ADBE Angle Control-0001"],
        angle: [1, "Angle", "ADBE Angle Control-0001"]
      },
      "ADBE Checkbox Control": {
        value: [1, "Checkbox", "ADBE Checkbox Control-0001"],
        checkbox: [1, "Checkbox", "ADBE Checkbox Control-0001"]
      },
      "ADBE Color Control": {
        value: [1, "Color", "ADBE Color Control-0001"],
        color: [1, "Color", "ADBE Color Control-0001"]
      },
      "ADBE Point Control": {
        value: [1, "Point", "ADBE Point Control-0001"],
        point: [1, "Point", "ADBE Point Control-0001"]
      }
    };
    if (map[matchName] && map[matchName][normalized]) {
      candidates = map[matchName][normalized];
    }
    candidates.push(key);
    return candidates;
  }

  function setEffectProperty(effect, key, value) {
    var candidates = effectPropertyCandidates(effect.matchName, key);
    var i;
    var prop;
    var wanted = normalizedKey(key);
    if (wanted.indexOf("color") >= 0) {
      value = colorValue(value, [1, 1, 1]);
    } else if (wanted.indexOf("opacity") >= 0) {
      value = percentValue(value, 100);
    }
    for (i = 0; i < candidates.length; i += 1) {
      try {
        prop = effect.property(candidates[i]);
        if (setPropertySafely(prop, value)) {
          return true;
        }
      } catch (ignored) {}
    }
    for (i = 1; i <= effect.numProperties; i += 1) {
      try {
        prop = effect.property(i);
        if (normalizedKey(prop.name) === wanted || normalizedKey(prop.matchName) === wanted) {
          if (setPropertySafely(prop, value)) {
            return true;
          }
        }
      } catch (ignored2) {}
    }
    return false;
  }

  function applyEffectSettings(effect, action) {
    var settings = effectSettings(action);
    var key;
    var applied = 0;
    for (key in settings) {
      if (settings.hasOwnProperty(key) && setEffectProperty(effect, key, settings[key])) {
        applied += 1;
      }
    }
    return applied;
  }

  function setKeyframesOnProperty(property, propertyName, keyframes) {
    var i;
    var applied = 0;
    if (!property) {
      throw new Error("Unsupported keyframe property: " + propertyName);
    }
    for (i = 0; i < keyframes.length; i += 1) {
      property.setValueAtTime(numeric(keyframes[i].time, 0), valueForProperty(property, keyframeValue(propertyName, keyframes[i].value)));
      applied += 1;
    }
    return applied;
  }

  function separatedAxisValue(axisProperty, propertyName, value, axisIndex) {
    var normalized = keyframeValue(propertyName, value);
    if (isArray(normalized)) {
      if (normalized[axisIndex] !== undefined && normalized[axisIndex] !== null) {
        return valueForProperty(axisProperty, normalized[axisIndex]);
      }
      try {
        return axisProperty.value;
      } catch (ignored) {
        return 0;
      }
    }
    return valueForProperty(axisProperty, normalized);
  }

  function setSeparatedSpatialKeyframes(transform, axisNames, propertyName, keyframes) {
    var i;
    var axis;
    var axisProperty;
    var time;
    for (i = 0; i < keyframes.length; i += 1) {
      time = numeric(keyframes[i].time, 0);
      for (axis = 0; axis < axisNames.length; axis += 1) {
        axisProperty = transform.property(axisNames[axis]);
        if (axisProperty) {
          axisProperty.setValueAtTime(time, separatedAxisValue(axisProperty, propertyName, keyframes[i].value, axis));
        }
      }
    }
    return keyframes.length;
  }

  function setTransformKeyframes(layer, propertyName, keyframes) {
    var transform = layer.property("ADBE Transform Group");
    var key = String(propertyName || "").toLowerCase();
    var baseProperty;
    if (key === "position" || key === "anchorpoint" || key === "anchor point") {
      baseProperty = transform.property(key === "position" ? "ADBE Position" : "ADBE Anchor Point");
      try {
        if (baseProperty && baseProperty.dimensionsSeparated) {
          return setSeparatedSpatialKeyframes(
            transform,
            key === "position"
              ? ["ADBE Position_0", "ADBE Position_1", "ADBE Position_2"]
              : ["ADBE Anchor Point_0", "ADBE Anchor Point_1", "ADBE Anchor Point_2"],
            propertyName,
            keyframes
          );
        }
      } catch (ignored) {}
    }
    return setKeyframesOnProperty(transformProperty(layer, propertyName), propertyName, keyframes);
  }

  function addShapeToLayer(layer, shapeSpec) {
    var spec = shapeSpec || {};
    var contents = layer.property("ADBE Root Vectors Group");
    var group = contents.addProperty("ADBE Vector Group");
    var vectors = group.property("ADBE Vectors Group");
    var kind = String(spec.kind || spec.type || "ellipse").toLowerCase();
    var shapeProp;
    var shape;
    var points;
    var vertices;
    var inTangents;
    var outTangents;
    var i;

    group.name = spec.name || "Shape";

    if (kind === "rect" || kind === "rectangle") {
      shapeProp = vectors.addProperty("ADBE Vector Shape - Rect");
      shapeProp.property("ADBE Vector Rect Size").setValue(numericPair(spec.size, [120, 80]));
      shapeProp.property("ADBE Vector Rect Position").setValue(numericPair(spec.offset, [0, 0]));
      if (spec.roundness !== undefined && spec.roundness !== null) {
        shapeProp.property("ADBE Vector Rect Roundness").setValue(numeric(spec.roundness, 0));
      }
    } else if (kind === "polygon" || kind === "path" || kind === "triangle") {
      points = pointList(spec.points);
      if (points.length < 3) {
        points = defaultPathPoints(kind, spec.size);
      }
      shape = new Shape();
      vertices = [];
      inTangents = [];
      outTangents = [];
      for (i = 0; i < points.length; i += 1) {
        vertices.push(offsetPoint(points[i], spec.offset));
        inTangents.push([0, 0]);
        outTangents.push([0, 0]);
      }
      shape.vertices = vertices;
      shape.inTangents = inTangents;
      shape.outTangents = outTangents;
      shape.closed = spec.closed !== false;
      shapeProp = vectors.addProperty("ADBE Vector Shape - Group");
      shapeProp.property("ADBE Vector Shape").setValue(shape);
    } else {
      shapeProp = vectors.addProperty("ADBE Vector Shape - Ellipse");
      shapeProp.property("ADBE Vector Ellipse Size").setValue(numericPair(spec.size, [120, 90]));
      shapeProp.property("ADBE Vector Ellipse Position").setValue(numericPair(spec.offset, [0, 0]));
    }

    if (spec.fillColor !== null && spec.fillColor !== false) {
      var fill = vectors.addProperty("ADBE Vector Graphic - Fill");
      fill.property("ADBE Vector Fill Color").setValue(colorValue(spec.fillColor, [1, 1, 1]));
      if (spec.fillOpacity !== undefined && spec.fillOpacity !== null) {
        fill.property("ADBE Vector Fill Opacity").setValue(percentValue(spec.fillOpacity, 100));
      }
    }

    if ((spec.strokeColor !== undefined && spec.strokeColor !== null && spec.strokeColor !== false) || numeric(spec.strokeWidth, 0) > 0) {
      var stroke = vectors.addProperty("ADBE Vector Graphic - Stroke");
      stroke.property("ADBE Vector Stroke Color").setValue(colorValue(spec.strokeColor, [1, 1, 1]));
      stroke.property("ADBE Vector Stroke Width").setValue(numeric(spec.strokeWidth, spec.strokeColor ? 2 : 0));
    }
  }

  function createComp(action) {
    action = action || {};
    var project = ensureProject();
    var comp = project.items.addComp(
      compCreationName(action || {}),
      integerNumber(action.width, 1920, 4, 30000),
      integerNumber(action.height, 1080, 4, 30000),
      clampNumber(action.pixelAspect, 1, 0.01, 100),
      clampNumber(action.duration, 6, 0.1, 10800),
      clampNumber(action.frameRate, 30, 1, 240)
    );
    applyCompSettings(comp, action || {}, true);
    try {
      if (action.open !== false && comp.openInViewer) {
        comp.openInViewer();
      }
    } catch (ignored) {}
    return comp;
  }

  function ensureComp(action) {
    var ref = compRef(action || {});
    if (ref) {
      var requestedComp = compByRef(ref);
      if (requestedComp) {
        return requestedComp;
      }
      return createComp({
        compName: ref,
        width: action.width,
        height: action.height,
        pixelAspect: action.pixelAspect,
        duration: action.duration,
        frameRate: action.frameRate,
        bgColor: action.bgColor || action.backgroundColor,
        open: action.open
      });
    }
    if (action && action.type === "ensureComp" && action.name) {
      var namedComp = compByRef(action.name);
      if (namedComp) {
        return namedComp;
      }
      return createComp(action);
    }
    var comp = activeComp();
    if (comp) {
      return comp;
    }
    return createComp({ compName: "AE Agent Comp" });
  }

  function applyCompSettings(comp, action, skipDimensions) {
    if (!comp) {
      throw new Error("Composition not found for settings change.");
    }
    if (action.name && action.type === "setCompSettings") {
      comp.name = String(action.name);
    }
    if (action.newName) {
      comp.name = String(action.newName);
    }
    if (!skipDimensions) {
      if (action.width !== undefined && action.width !== null) {
        comp.width = integerNumber(action.width, comp.width, 4, 30000);
      }
      if (action.height !== undefined && action.height !== null) {
        comp.height = integerNumber(action.height, comp.height, 4, 30000);
      }
      if (action.pixelAspect !== undefined && action.pixelAspect !== null) {
        comp.pixelAspect = clampNumber(action.pixelAspect, comp.pixelAspect, 0.01, 100);
      }
      if (action.duration !== undefined && action.duration !== null) {
        comp.duration = clampNumber(action.duration, comp.duration, 0.1, 10800);
      }
      if (action.frameRate !== undefined && action.frameRate !== null) {
        comp.frameRate = clampNumber(action.frameRate, comp.frameRate, 1, 240);
      }
    }
    if (action.bgColor !== undefined && action.bgColor !== null) {
      comp.bgColor = colorValue(action.bgColor, comp.bgColor || [0, 0, 0]);
    } else if (action.backgroundColor !== undefined && action.backgroundColor !== null) {
      comp.bgColor = colorValue(action.backgroundColor, comp.bgColor || [0, 0, 0]);
    }
    if (action.workAreaStart !== undefined && action.workAreaStart !== null) {
      comp.workAreaStart = clampNumber(action.workAreaStart, comp.workAreaStart || 0, 0, Math.max(0, comp.duration - 0.1));
    }
    if (action.workAreaDuration !== undefined && action.workAreaDuration !== null) {
      comp.workAreaDuration = clampNumber(action.workAreaDuration, comp.workAreaDuration || comp.duration, 0.1, Math.max(0.1, comp.duration - comp.workAreaStart));
    }
    if (action.displayStartTime !== undefined && action.displayStartTime !== null) {
      try {
        comp.displayStartTime = numeric(action.displayStartTime, comp.displayStartTime || 0);
      } catch (ignored) {}
    }
    return comp;
  }

  function createShapeLayer(action) {
    var comp = ensureComp(action);
    var layer = comp.layers.addShape();
    var shapes = shapeSpecsFromAction(action);
    var i;

    try {
      layer.name = creationLayerName(action, "AE Agent Shape");
      for (i = 0; i < shapes.length; i += 1) {
        addShapeToLayer(layer, shapes[i]);
      }
      setLayerTransform(layer, action);
    } catch (error) {
      try {
        layer.remove();
      } catch (ignored) {}
      throw error;
    }
    return { type: "createShapeLayer", layer: layer.name, index: layer.index };
  }

  function createTextLayer(action) {
    var comp = ensureComp(action);
    var layer = comp.layers.addText(action.text || "Text");
    layer.name = creationLayerName(action, "AE Agent Text");
    setLayerTransform(layer, action);
    return { type: "createTextLayer", layer: layer.name, index: layer.index };
  }

  function createNullLayer(action) {
    var comp = ensureComp(action);
    var layer = comp.layers.addNull();
    layer.name = creationLayerName(action, "AE Agent Null");
    setLayerTransform(layer, action);
    return { type: "createNullLayer", layer: layer.name, index: layer.index };
  }

  function transformProperty(layer, propertyName) {
    var transform = layer.property("ADBE Transform Group");
    var key = String(propertyName || "").toLowerCase();
    if (key === "position") return transform.property("ADBE Position");
    if (key === "scale") return transform.property("ADBE Scale");
    if (key === "rotation" || key === "rotate") return transform.property("ADBE Rotate Z");
    if (key === "opacity") return transform.property("ADBE Opacity");
    if (key === "anchorpoint" || key === "anchor point") return transform.property("ADBE Anchor Point");
    throw new Error("Unsupported keyframe property: " + propertyName);
  }

  function keyframeValue(propertyName, value) {
    var key = String(propertyName || "").toLowerCase();
    if (key === "opacity") {
      return percentValue(isArray(value) ? value[0] : value, 100);
    }
    if ((key === "rotation" || key === "rotate") && isArray(value)) {
      return numeric(value[0], 0);
    }
    return value;
  }

  function applyAction(action) {
    var comp;
    var layer;
    var effectName;
    var keyframes;
    var property;
    var i;

    if (!action || !action.type) {
      throw new Error("Action is missing type.");
    }

    comp = compForAction(action);

    if (action.type === "ensureComp") {
      comp = ensureComp(action);
      return { type: action.type, comp: comp.name };
    }

    if (action.type === "createComp") {
      comp = createComp(action);
      return { type: action.type, comp: comp.name, width: comp.width, height: comp.height, duration: comp.duration, frameRate: comp.frameRate };
    }

    if (action.type === "setCompSettings") {
      comp = compForAction(action);
      if (!comp) {
        throw new Error("Composition not found for action: " + action.type);
      }
      applyCompSettings(comp, action, false);
      return { type: action.type, comp: comp.name, width: comp.width, height: comp.height, duration: comp.duration, frameRate: comp.frameRate };
    }

    if (action.type === "createShapeLayer") {
      return createShapeLayer(action);
    }

    if (action.type === "createTextLayer") {
      return createTextLayer(action);
    }

    if (action.type === "createNullLayer") {
      return createNullLayer(action);
    }

    comp = comp || ensureComp({});
    layer = layerByRef(comp, targetLayerRef(action, action.type !== "addEffect"));
    if (!layer) {
      throw new Error("Layer not found for action: " + action.type);
    }

    if (action.type === "setLayerTransform") {
      setLayerTransform(layer, action);
      return { type: action.type, layer: layer.name };
    }

    if (action.type === "setParent") {
      var parentRef = parentLayerRef(action);
      var parentLayer = parentRef ? layerByRef(comp, parentRef) : null;
      if (parentRef && !parentLayer) {
        throw new Error("Parent layer not found for action: " + action.type + " (" + parentRef + ")");
      }
      if (parentLayer && parentLayer.index === layer.index) {
        throw new Error("Layer cannot parent to itself: " + layer.name);
      }
      if (action.preserveTransform === false && layer.setParentWithJump) {
        layer.setParentWithJump(parentLayer);
      } else {
        layer.parent = parentLayer;
      }
      return { type: action.type, layer: layer.name, parent: layer.parent ? layer.parent.name : null };
    }

    if (action.type === "addEffect") {
      effectName = EFFECT_ALLOWLIST[String(action.effect || "").toLowerCase()];
      if (!effectName) {
        throw new Error("Effect is not allowlisted: " + action.effect);
      }
      var effect = layer.property("ADBE Effect Parade").addProperty(effectName);
      if (action.name) {
        effect.name = action.name;
      }
      return { type: action.type, layer: layer.name, effect: effect.matchName || effectName, settingsApplied: applyEffectSettings(effect, action) };
    }

    if (action.type === "setKeyframes") {
      keyframes = keyframesFromAction(action);
      var appliedKeyframes = setTransformKeyframes(layer, action.property, keyframes);
      return { type: action.type, layer: layer.name, property: action.property, keyframes: appliedKeyframes };
    }

    throw new Error("Unsupported action type: " + action.type);
  }

  function trimText(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function hexColorValue(value) {
    var text = trimText(value).replace(/^#/, "");
    var r;
    var g;
    var b;
    if (/^[0-9a-fA-F]{3}$/.test(text)) {
      text = text.charAt(0) + text.charAt(0) + text.charAt(1) + text.charAt(1) + text.charAt(2) + text.charAt(2);
    }
    if (!/^[0-9a-fA-F]{6}$/.test(text)) {
      text = "ffffff";
    }
    r = parseInt(text.substr(0, 2), 16) / 255;
    g = parseInt(text.substr(2, 2), 16) / 255;
    b = parseInt(text.substr(4, 2), 16) / 255;
    return [r, g, b];
  }

  function keywordList(value) {
    var raw = String(value || "logo, 로고").split(/[,;\n]/);
    var result = [];
    var item;
    var i;
    for (i = 0; i < raw.length; i += 1) {
      item = trimText(raw[i]).toLowerCase();
      if (item) {
        result.push(item);
      }
    }
    if (!result.length) {
      result.push("logo");
      result.push("로고");
    }
    return result;
  }

  function layerSourceName(layer) {
    try {
      return layer.source && layer.source.name ? String(layer.source.name) : "";
    } catch (ignored) {}
    return "";
  }

  function textDocumentProperty(layer) {
    var textProps;
    try {
      textProps = layer.property("ADBE Text Properties");
      if (textProps) {
        return textProps.property("ADBE Text Document");
      }
    } catch (ignored) {}
    try {
      return layer.property("Source Text");
    } catch (ignored2) {}
    return null;
  }

  function updateTextBrand(layer, payload, color, stats) {
    var sourceText = textDocumentProperty(layer);
    var documentValue;
    var changedFont = false;
    var changedColor = false;
    if (!sourceText) {
      return;
    }
    try {
      documentValue = sourceText.value;
      if (payload.updateFont && payload.fontName) {
        documentValue.font = String(payload.fontName);
        changedFont = true;
      }
      if (payload.updateTextColor) {
        documentValue.applyFill = true;
        documentValue.fillColor = color;
        changedColor = true;
      }
      if (changedFont || changedColor) {
        sourceText.setValue(documentValue);
        if (changedFont) {
          stats.fonts += 1;
        }
        if (changedColor) {
          stats.textColors += 1;
        }
      }
    } catch (error) {
      stats.errors.push("Text layer skipped: " + layer.name + " (" + error + ")");
    }
  }

  function updateVectorBrandColors(group, color, stats) {
    var property;
    var colorProperty;
    var i;
    if (!group || !group.numProperties) {
      return;
    }
    for (i = 1; i <= group.numProperties; i += 1) {
      property = group.property(i);
      if (!property) {
        continue;
      }
      if (property.matchName === "ADBE Vector Graphic - Fill") {
        colorProperty = property.property("ADBE Vector Fill Color");
        if (setPropertySafely(colorProperty, color)) {
          stats.shapeFills += 1;
        }
      } else if (property.matchName === "ADBE Vector Graphic - Stroke") {
        colorProperty = property.property("ADBE Vector Stroke Color");
        if (setPropertySafely(colorProperty, color)) {
          stats.shapeStrokes += 1;
        }
      }
      updateVectorBrandColors(property, color, stats);
    }
  }

  function updateShapeBrand(layer, payload, color, stats) {
    var vectors;
    if (!payload.updateShapeColor) {
      return;
    }
    try {
      vectors = layer.property("ADBE Root Vectors Group");
      if (vectors) {
        updateVectorBrandColors(vectors, color, stats);
      }
    } catch (error) {
      stats.errors.push("Shape layer skipped: " + layer.name + " (" + error + ")");
    }
  }

  function containsLogoKeyword(layer, keywords) {
    var text = (String(layer.name || "") + " " + layerSourceName(layer)).toLowerCase();
    var i;
    for (i = 0; i < keywords.length; i += 1) {
      if (keywords[i] && text.indexOf(keywords[i]) >= 0) {
        return true;
      }
    }
    return false;
  }

  function importLogoItem(filePath) {
    var file = new File(filePath);
    var options;
    if (!file.exists) {
      throw new Error("Logo file does not exist: " + filePath);
    }
    options = new ImportOptions(file);
    return app.project.importFile(options);
  }

  function selectedCompLayers(comp) {
    var layers = [];
    var i;
    try {
      for (i = 0; i < comp.selectedLayers.length; i += 1) {
        layers.push(comp.selectedLayers[i]);
      }
    } catch (ignored) {}
    return layers;
  }

  function brandTargets(scope) {
    var targetScope = String(scope || "project");
    var comp;
    var comps = [];
    var i;
    ensureProject();
    if (targetScope === "activeComp" || targetScope === "selectedLayers") {
      comp = activeComp();
      if (!comp) {
        throw new Error("활성 컴포지션이 없습니다.");
      }
      comps.push(comp);
      return { comps: comps, selectedOnly: targetScope === "selectedLayers" };
    }
    for (i = 1; i <= app.project.numItems; i += 1) {
      if (app.project.item(i) instanceof CompItem) {
        comps.push(app.project.item(i));
      }
    }
    return { comps: comps, selectedOnly: false };
  }

  function replaceLogoLayer(layer, logoItem, keywords, stats) {
    if (!logoItem || !containsLogoKeyword(layer, keywords)) {
      return;
    }
    try {
      if (layer.replaceSource) {
        layer.replaceSource(logoItem, false);
        stats.logos += 1;
      }
    } catch (error) {
      stats.errors.push("Logo layer skipped: " + layer.name + " (" + error + ")");
    }
  }

  function replaceBrandAssets(payload) {
    var options = payload || {};
    var color = hexColorValue(options.colorHex);
    var keywords = keywordList(options.logoKeywords);
    var targets;
    var logoItem = null;
    var stats = {
      comps: 0,
      layers: 0,
      fonts: 0,
      textColors: 0,
      shapeFills: 0,
      shapeStrokes: 0,
      logos: 0,
      errors: []
    };
    var comp;
    var layers;
    var layer;
    var i;
    var j;

    targets = brandTargets(options.scope);
    app.beginUndoGroup("One Touch Brand Replace");
    try {
      if (options.updateLogo && options.logoPath) {
        logoItem = importLogoItem(options.logoPath);
      }
      for (i = 0; i < targets.comps.length; i += 1) {
        comp = targets.comps[i];
        stats.comps += 1;
        layers = targets.selectedOnly ? selectedCompLayers(comp) : null;
        if (targets.selectedOnly) {
          for (j = 0; j < layers.length; j += 1) {
            layer = layers[j];
            stats.layers += 1;
            updateTextBrand(layer, options, color, stats);
            updateShapeBrand(layer, options, color, stats);
            replaceLogoLayer(layer, logoItem, keywords, stats);
          }
        } else {
          for (j = 1; j <= comp.numLayers; j += 1) {
            layer = comp.layer(j);
            stats.layers += 1;
            updateTextBrand(layer, options, color, stats);
            updateShapeBrand(layer, options, color, stats);
            replaceLogoLayer(layer, logoItem, keywords, stats);
          }
        }
      }
    } finally {
      app.endUndoGroup();
    }
    stats.errors = stats.errors.slice(0, 12);
    return stats;
  }

  function audioLayerCandidate(layer) {
    try {
      return !!layer.hasAudio;
    } catch (ignored) {}
    return false;
  }

  function findAudioReferenceLayer(comp, scope) {
    var selected;
    var i;
    var targetScope = String(scope || "selectedOrFirst");
    if (!comp) {
      return null;
    }
    selected = selectedCompLayers(comp);
    if (targetScope === "selectedOnly" || targetScope === "selectedOrFirst") {
      for (i = 0; i < selected.length; i += 1) {
        if (audioLayerCandidate(selected[i])) {
          return selected[i];
        }
      }
      if (targetScope === "selectedOnly") {
        return null;
      }
    }
    for (i = 1; i <= comp.numLayers; i += 1) {
      if (audioLayerCandidate(comp.layer(i))) {
        return comp.layer(i);
      }
    }
    return null;
  }

  function selectedLayerIndexes(comp) {
    var indexes = [];
    var i;
    if (!comp) {
      return indexes;
    }
    try {
      for (i = 1; i <= comp.numLayers; i += 1) {
        if (comp.layer(i).selected) {
          indexes.push(i);
        }
      }
    } catch (ignored) {}
    return indexes;
  }

  function selectOnlyLayer(comp, layer) {
    var i;
    if (!comp || !layer) {
      return;
    }
    for (i = 1; i <= comp.numLayers; i += 1) {
      try {
        comp.layer(i).selected = false;
      } catch (ignored) {}
    }
    try {
      layer.selected = true;
    } catch (ignored2) {}
  }

  function restoreLayerSelection(comp, indexes) {
    var i;
    var j;
    if (!comp || !indexes) {
      return;
    }
    for (i = 1; i <= comp.numLayers; i += 1) {
      try {
        comp.layer(i).selected = false;
      } catch (ignored) {}
    }
    for (j = 0; j < indexes.length; j += 1) {
      try {
        if (indexes[j] >= 1 && indexes[j] <= comp.numLayers) {
          comp.layer(indexes[j]).selected = true;
        }
      } catch (ignored2) {}
    }
  }

  function convertAudioCommandId() {
    var names = [
      "Convert Audio to Keyframes",
      "Convert Audio To Keyframes"
    ];
    var id;
    var i;
    for (i = 0; i < names.length; i += 1) {
      try {
        id = app.findMenuCommandId(names[i]);
        if (id) {
          return id;
        }
      } catch (ignored) {}
    }
    return 0;
  }

  function sliderFromAudioEffect(effect) {
    var candidates = ["ADBE Slider Control-0001", "Slider", 1];
    var prop;
    var i;
    if (!effect) {
      return null;
    }
    for (i = 0; i < candidates.length; i += 1) {
      try {
        prop = effect.property(candidates[i]);
        if (prop) {
          return prop;
        }
      } catch (ignored) {}
    }
    return null;
  }

  function audioAmplitudeSlider(layer) {
    var effects;
    var effect;
    var name;
    var slider;
    var fallback = null;
    var i;
    try {
      effects = layer.property("ADBE Effect Parade");
    } catch (ignored) {
      effects = null;
    }
    if (!effects || !effects.numProperties) {
      return null;
    }
    for (i = 1; i <= effects.numProperties; i += 1) {
      effect = effects.property(i);
      slider = sliderFromAudioEffect(effect);
      if (!slider) {
        continue;
      }
      name = String(effect.name || "").toLowerCase();
      if (name.indexOf("both") >= 0 || name.indexOf("양쪽") >= 0 || name.indexOf("stereo") >= 0) {
        return slider;
      }
      fallback = slider;
    }
    return fallback;
  }

  function findAudioAmplitudeLayer(comp) {
    var layer;
    var slider;
    var i;
    for (i = 1; i <= comp.numLayers; i += 1) {
      layer = comp.layer(i);
      slider = audioAmplitudeSlider(layer);
      if (slider) {
        return { layer: layer, slider: slider };
      }
    }
    return null;
  }

  function createAudioAmplitudeLayer(comp, sourceLayer) {
    var commandId = convertAudioCommandId();
    var result;
    if (!commandId) {
      throw new Error("After Effects의 Convert Audio to Keyframes 명령을 찾지 못했습니다.");
    }
    selectOnlyLayer(comp, sourceLayer);
    app.executeCommand(commandId);
    result = findAudioAmplitudeLayer(comp);
    if (!result || !result.slider) {
      throw new Error("Audio Amplitude 레이어를 만들지 못했습니다.");
    }
    try {
      result.layer.name = "__AE Agent Audio Analysis";
    } catch (ignored) {}
    return result;
  }

  function dbFromAmplitude(value) {
    var normalized = Number(value) / 100;
    if (isNaN(normalized) || normalized <= 0.00001) {
      return -100;
    }
    return 20 * Math.log(normalized) / Math.LN10;
  }

  function pushSilenceRange(ranges, start, end, minDuration, padding, compDuration) {
    var trimmedStart = Math.max(0, start + padding);
    var trimmedEnd = Math.min(compDuration, end - padding);
    var duration = trimmedEnd - trimmedStart;
    if (duration >= minDuration) {
      ranges.push({
        start: trimmedStart,
        end: trimmedEnd,
        duration: duration
      });
    }
  }

  function detectSilenceRanges(slider, thresholdDb, minDuration, padding, compDuration) {
    var ranges = [];
    var silentStart = null;
    var time;
    var value;
    var db;
    var i;
    if (!slider || !slider.numKeys) {
      throw new Error("분석할 오디오 키프레임이 없습니다.");
    }
    for (i = 1; i <= slider.numKeys; i += 1) {
      time = slider.keyTime(i);
      value = slider.keyValue(i);
      db = dbFromAmplitude(value);
      if (db <= thresholdDb) {
        if (silentStart === null) {
          silentStart = time;
        }
      } else if (silentStart !== null) {
        pushSilenceRange(ranges, silentStart, time, minDuration, padding, compDuration);
        silentStart = null;
      }
    }
    if (silentStart !== null) {
      pushSilenceRange(ranges, silentStart, compDuration, minDuration, padding, compDuration);
    }
    return ranges;
  }

  function shiftLayerEarlier(layer, seconds) {
    var startTime = layer.startTime;
    var inPoint = layer.inPoint;
    var outPoint = layer.outPoint;
    layer.startTime = startTime - seconds;
    layer.inPoint = inPoint - seconds;
    layer.outPoint = outPoint - seconds;
  }

  function cutLayerRange(layer, start, end, seconds, stats) {
    var inPoint;
    var outPoint;
    var later;
    if (!layer) {
      return;
    }
    try {
      if (layer.locked) {
        stats.lockedLayers += 1;
        return;
      }
      inPoint = layer.inPoint;
      outPoint = layer.outPoint;
      if (outPoint <= start) {
        return;
      }
      if (inPoint >= end) {
        shiftLayerEarlier(layer, seconds);
        stats.shiftedLayers += 1;
        stats.layersTouched += 1;
        return;
      }
      if (inPoint >= start && outPoint <= end) {
        layer.remove();
        stats.deletedLayers += 1;
        stats.layersTouched += 1;
        return;
      }
      if (inPoint < start && outPoint > end) {
        later = layer.duplicate();
        later.inPoint = end;
        later.outPoint = outPoint;
        shiftLayerEarlier(later, seconds);
        layer.outPoint = start;
        stats.splitLayers += 1;
        stats.layersTouched += 1;
        return;
      }
      if (inPoint < start && outPoint > start) {
        layer.outPoint = start;
        stats.trimmedLayers += 1;
        stats.layersTouched += 1;
        return;
      }
      if (inPoint < end && outPoint > end) {
        layer.inPoint = end;
        shiftLayerEarlier(layer, seconds);
        stats.trimmedLayers += 1;
        stats.shiftedLayers += 1;
        stats.layersTouched += 1;
      }
    } catch (error) {
      stats.errors.push(String(layer.name || "Layer") + ": " + String(error));
    }
  }

  function removeRangesFromComp(comp, ranges, ripple) {
    var stats = {
      removedRanges: 0,
      removedDuration: 0,
      layersTouched: 0,
      shiftedLayers: 0,
      trimmedLayers: 0,
      splitLayers: 0,
      deletedLayers: 0,
      lockedLayers: 0,
      errors: []
    };
    var range;
    var layers;
    var i;
    var j;
    var duration;
    if (!ripple) {
      return stats;
    }
    for (i = ranges.length - 1; i >= 0; i -= 1) {
      range = ranges[i];
      duration = range.end - range.start;
      if (duration <= 0) {
        continue;
      }
      layers = [];
      for (j = 1; j <= comp.numLayers; j += 1) {
        layers.push(comp.layer(j));
      }
      for (j = layers.length - 1; j >= 0; j -= 1) {
        cutLayerRange(layers[j], range.start, range.end, duration, stats);
      }
      try {
        comp.duration = Math.max(0.1, comp.duration - duration);
      } catch (ignored) {}
      stats.removedRanges += 1;
      stats.removedDuration += duration;
    }
    stats.errors = stats.errors.slice(0, 12);
    return stats;
  }

  function removeSilentSections(payload) {
    var options = payload || {};
    var comp = activeComp();
    var selectedIndexes;
    var audioLayer;
    var analysis = null;
    var thresholdDb = clampNumber(options.thresholdDb, -35, -70, -10);
    var minDuration = clampNumber(options.minDuration, 0.35, 0.05, 10);
    var padding = clampNumber(options.padding, 0.08, 0, 3);
    var maxRanges = integerNumber(options.maxRanges, 180, 1, 1000);
    var ranges;
    var stats;
    var truncated = false;
    if (!comp) {
      throw new Error("활성 컴포지션이 없습니다.");
    }
    audioLayer = findAudioReferenceLayer(comp, options.scope);
    if (!audioLayer) {
      throw new Error("분석할 오디오 레이어를 찾지 못했습니다. 오디오 레이어를 선택한 뒤 다시 실행하세요.");
    }
    selectedIndexes = selectedLayerIndexes(comp);
    app.beginUndoGroup("Remove Silent Sections");
    try {
      analysis = createAudioAmplitudeLayer(comp, audioLayer);
      ranges = detectSilenceRanges(analysis.slider, thresholdDb, minDuration, padding, comp.duration);
      if (ranges.length > maxRanges) {
        ranges = ranges.slice(0, maxRanges);
        truncated = true;
      }
      if (options.cleanupAnalysisLayer !== false && analysis.layer) {
        try {
          analysis.layer.remove();
        } catch (ignored) {}
      }
      stats = removeRangesFromComp(comp, ranges, options.ripple !== false);
      stats.thresholdDb = thresholdDb;
      stats.minDuration = minDuration;
      stats.padding = padding;
      stats.detectedRanges = ranges.length;
      stats.sourceLayer = audioLayer.name;
      stats.truncated = truncated;
    } finally {
      try {
        restoreLayerSelection(comp, selectedIndexes);
      } catch (ignored2) {}
      app.endUndoGroup();
    }
    return stats;
  }

  function safeValue(fn, fallback) {
    try {
      return fn();
    } catch (ignored) {}
    return fallback;
  }

  function propertyValue(prop) {
    var value;
    var i;
    var result;
    if (!prop) {
      return null;
    }
    try {
      value = prop.value;
    } catch (ignored) {
      return null;
    }
    if (isArray(value)) {
      result = [];
      for (i = 0; i < value.length; i += 1) {
        result.push(value[i]);
      }
      return result;
    }
    if (typeof value === "number" || typeof value === "boolean" || typeof value === "string") {
      return value;
    }
    return null;
  }

  function transformContext(layer) {
    var transform = safeValue(function () { return layer.property("ADBE Transform Group"); }, null);
    if (!transform) {
      return {};
    }
    return {
      anchorPoint: propertyValue(transform.property("ADBE Anchor Point")),
      position: propertyValue(transform.property("ADBE Position")),
      scale: propertyValue(transform.property("ADBE Scale")),
      rotation: propertyValue(transform.property("ADBE Rotate Z")),
      opacity: propertyValue(transform.property("ADBE Opacity"))
    };
  }

  function effectContext(effect) {
    var props = [];
    var i;
    var prop;
    var value;
    var maxProps = 12;
    for (i = 1; effect && i <= effect.numProperties && props.length < maxProps; i += 1) {
      try {
        prop = effect.property(i);
        value = propertyValue(prop);
        props.push({
          index: i,
          name: prop.name,
          matchName: prop.matchName,
          value: value
        });
      } catch (ignored) {}
    }
    return {
      index: effect.propertyIndex,
      name: effect.name,
      matchName: effect.matchName,
      enabled: safeValue(function () { return !!effect.enabled; }, true),
      active: safeValue(function () { return !!effect.active; }, true),
      properties: props,
      truncatedProperties: effect && effect.numProperties > maxProps
    };
  }

  function layerEffectsContext(layer) {
    var effects = [];
    var parade = safeValue(function () { return layer.property("ADBE Effect Parade"); }, null);
    var i;
    if (!parade) {
      return effects;
    }
    for (i = 1; i <= parade.numProperties; i += 1) {
      try {
        effects.push(effectContext(parade.property(i)));
      } catch (ignored) {}
    }
    return effects;
  }

  function textContext(layer) {
    var sourceText = textDocumentProperty(layer);
    var doc;
    if (!sourceText) {
      return null;
    }
    try {
      doc = sourceText.value;
      return {
        text: String(doc.text || "").slice(0, 500),
        font: String(doc.font || ""),
        fontSize: doc.fontSize,
        fillColor: doc.fillColor || null,
        applyFill: !!doc.applyFill,
        applyStroke: !!doc.applyStroke
      };
    } catch (ignored) {}
    return null;
  }

  function sourceContext(layer) {
    var source;
    try {
      source = layer.source;
      if (!source) {
        return null;
      }
      return {
        name: source.name,
        typeName: source.typeName || "",
        width: source.width || null,
        height: source.height || null,
        duration: source.duration || null
      };
    } catch (ignored) {}
    return null;
  }

  function layerContext(layer) {
    return {
      index: layer.index,
      name: layer.name,
      matchName: layer.matchName,
      typeName: safeValue(function () { return layer.source ? "AVLayer" : layer.matchName; }, layer.matchName),
      selected: !!layer.selected,
      enabled: !!layer.enabled,
      nullLayer: !!layer.nullLayer,
      shy: safeValue(function () { return !!layer.shy; }, false),
      locked: safeValue(function () { return !!layer.locked; }, false),
      solo: safeValue(function () { return !!layer.solo; }, false),
      parent: safeValue(function () { return layer.parent ? layer.parent.name : null; }, null),
      inPoint: safeValue(function () { return layer.inPoint; }, null),
      outPoint: safeValue(function () { return layer.outPoint; }, null),
      startTime: safeValue(function () { return layer.startTime; }, null),
      transform: transformContext(layer),
      source: sourceContext(layer),
      text: textContext(layer),
      effects: layerEffectsContext(layer),
      maskCount: safeValue(function () {
        var masks = layer.property("ADBE Mask Parade");
        return masks ? masks.numProperties : 0;
      }, 0)
    };
  }

  function compContext(comp) {
    var layers = [];
    var selectedLayerIndexes = [];
    var i;
    for (i = 1; i <= comp.numLayers; i += 1) {
      layers.push(layerContext(comp.layer(i)));
      if (safeValue(function () { return !!comp.layer(i).selected; }, false)) {
        selectedLayerIndexes.push(i);
      }
    }
    return {
      index: safeValue(function () { return comp.itemIndex; }, null),
      name: comp.name,
      width: comp.width,
      height: comp.height,
      duration: comp.duration,
      frameRate: comp.frameRate,
      pixelAspect: comp.pixelAspect,
      bgColor: safeValue(function () { return comp.bgColor; }, null),
      workAreaStart: safeValue(function () { return comp.workAreaStart; }, null),
      workAreaDuration: safeValue(function () { return comp.workAreaDuration; }, null),
      displayStartTime: safeValue(function () { return comp.displayStartTime; }, null),
      numLayers: comp.numLayers,
      selectedLayerIndexes: selectedLayerIndexes,
      layers: layers
    };
  }

  function projectContext() {
    if (!isAfterEffectsHost()) {
      return unsupportedHostContext();
    }
    var comp = activeComp();
    var comps = [];
    var footage = [];
    var folders = [];
    var item;
    var i;
    var project = ensureProject();
    for (i = 1; i <= project.numItems; i += 1) {
      item = project.item(i);
      if (item instanceof CompItem) {
        comps.push(compContext(item));
      } else {
        try {
          if (item.typeName === "Folder") {
            folders.push({ index: i, name: item.name, numItems: item.numItems || 0 });
          } else {
            footage.push({
              index: i,
              name: item.name,
              typeName: item.typeName || "",
              width: item.width || null,
              height: item.height || null,
              duration: item.duration || null
            });
          }
        } catch (ignored) {}
      }
    }
    return {
      hasProject: !!app.project,
      projectName: safeValue(function () { return project.file ? project.file.name : ""; }, ""),
      projectPath: safeValue(function () { return project.file ? project.file.fsName : ""; }, ""),
      numItems: project.numItems,
      activeComp: comp ? {
        name: comp.name,
        width: comp.width,
        height: comp.height,
        duration: comp.duration,
        frameRate: comp.frameRate,
        pixelAspect: comp.pixelAspect,
        bgColor: safeValue(function () { return comp.bgColor; }, null),
        workAreaStart: safeValue(function () { return comp.workAreaStart; }, null),
        workAreaDuration: safeValue(function () { return comp.workAreaDuration; }, null),
        displayStartTime: safeValue(function () { return comp.displayStartTime; }, null),
        numLayers: comp.numLayers
      } : null,
      compCount: comps.length,
      footageCount: footage.length,
      folderCount: folders.length,
      comps: comps,
      footage: footage,
      folders: folders
    };
  }

  global.AEAgent = {
    ping: function () {
      return ok({
        message: "AEAgent host script is loaded.",
        hostName: hostAppName(),
        afterEffectsHost: isAfterEffectsHost()
      });
    },

    chooseLogoFile: function () {
      try {
        var file = File.openDialog("새 로고 파일 선택");
        if (!file) {
          return ok({ path: "", name: "" });
        }
        return ok({ path: file.fsName, name: file.name });
      } catch (error) {
        return fail(error);
      }
    },

    getContext: function () {
      try {
        return ok(projectContext());
      } catch (error) {
        return fail(error);
      }
    },

    applyActions: function (jsonString) {
      var payload;
      var actions;
      var results = [];
      var errors = [];
      var i;
      try {
        requireAfterEffectsHost("편집 액션 실행");
        payload = parseJson(jsonString);
        actions = payload && payload.actions ? payload.actions : payload;
        if (!isArray(actions)) {
          throw new Error("Expected an action array or an object with actions.");
        }
        app.beginUndoGroup("AE Agent Actions");
        try {
          for (i = 0; i < actions.length; i += 1) {
            try {
              results.push(applyAction(actions[i]));
            } catch (actionError) {
              errors.push({
                index: i,
                type: actions[i] && actions[i].type ? String(actions[i].type) : "",
                layer: targetLayerRef(actions[i] || {}, true) || creationLayerName(actions[i] || {}, ""),
                error: String(actionError)
              });
            }
          }
        } finally {
          app.endUndoGroup();
        }
        return ok({ applied: results.length, failed: errors.length, errors: errors, results: results });
      } catch (error) {
        return fail(error);
      }
    },

    replaceBrandAssets: function (jsonString) {
      try {
        requireAfterEffectsHost("전역 브랜드 교체");
        return ok(replaceBrandAssets(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    },

    removeSilentSections: function (jsonString) {
      try {
        requireAfterEffectsHost("무음 구간 제거");
        return ok(removeSilentSections(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    }
  };
})(this);
