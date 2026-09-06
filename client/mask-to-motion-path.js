(function (root, factory) {
  "use strict";
  var xmlTools = root && root.TFAgentMaskToMotionXml;
  var api;
  if (!xmlTools && typeof module === "object" && module && module.exports && typeof require === "function") {
    xmlTools = require("./mask-to-motion-xml.js");
  }
  api = factory(xmlTools || {});
  if (root) root.TFAgentMaskToMotionPath = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function (xmlTools) {
  "use strict";

  var textValue = xmlTools.textValue;

  function parserError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
  }

  function base64Bytes(value) {
    var source = String(value || "");
    var binary;
    var bytes;
    var index;
    if (typeof Buffer !== "undefined" && Buffer && typeof Buffer.from === "function") {
      return Buffer.from(source, "base64");
    }
    if (typeof atob !== "function") {
      throw parserError("MASK_SCHEMA_UNSUPPORTED", "마스크 경로 base64 데이터를 해석할 수 없습니다.");
    }
    binary = atob(source);
    bytes = new Uint8Array(binary.length);
    for (index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  function decodeMaskPath(value) {
    var bytes = base64Bytes(value);
    var view = new DataView(bytes.buffer, bytes.byteOffset || 0, bytes.byteLength || bytes.length);
    var count;
    var expectedLength;
    var offset = 25;
    var vertices = [];
    var index;
    var values;
    if (bytes.length < 30 || view.getUint32(0, true) !== 2) {
      throw parserError("MASK_SCHEMA_UNSUPPORTED", "Premiere 마스크 경로 헤더를 해석할 수 없습니다.");
    }
    count = view.getUint32(17, true);
    expectedLength = 25 + (count * 24) + (Math.max(0, count - 1) * 4) + 1;
    if (!count || count > 2048 || bytes.length !== expectedLength) {
      throw parserError("MASK_SCHEMA_UNSUPPORTED", "Premiere 마스크 경로 꼭짓점 구조를 해석할 수 없습니다.");
    }
    for (index = 0; index < count; index += 1) {
      values = [];
      while (values.length < 6) {
        values.push(view.getFloat32(offset, true));
        offset += 4;
      }
      vertices.push({
        incoming: [values[0], values[1]],
        anchor: [values[2], values[3]],
        outgoing: [values[4], values[5]]
      });
      if (index < count - 1) offset += 4;
    }
    return { vertices: vertices, closed: bytes[bytes.length - 1] === 1 };
  }

  function parsePoint(value) {
    var fields = String(value || "").split(",")[0].split(":");
    var x = Number(fields[0]);
    var y = Number(fields[1]);
    if (fields.length !== 2 || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return [x, y];
  }

  function keyframeSeries(parameter, parseValue, fallbackValue, fallbackTag) {
    var keyframes = parameter ? textValue(parameter.inner, "Keyframes") : "";
    var samples = [];
    var startValue;
    if (keyframes) {
      keyframes.split(";").forEach(function (entry) {
        var separator;
        var ticks;
        var value;
        if (!entry.trim()) return;
        separator = entry.indexOf(",");
        ticks = Number(entry.slice(0, separator));
        value = parseValue(entry.slice(separator + 1));
        if (separator > 0 && Number.isFinite(ticks) && value !== null) samples.push({ ticks: ticks, value: value });
      });
    }
    if (!samples.length && parameter) {
      startValue = fallbackTag === "StartKeyframeValue"
        ? textValue(parameter.inner, "StartKeyframeValue")
        : textValue(parameter.inner, "StartKeyframe").split(",")[1];
      if (startValue) {
        startValue = parseValue(startValue);
        if (startValue !== null) samples.push({ ticks: 0, value: startValue });
      }
    }
    if (!samples.length && fallbackValue !== undefined) samples.push({ ticks: 0, value: fallbackValue });
    samples.sort(function (left, right) { return left.ticks - right.ticks; });
    return samples;
  }

  function parseNumber(value) {
    var number = Number(String(value || "").split(",")[0]);
    return Number.isFinite(number) ? number : null;
  }

  function parsePath(value) {
    try {
      return decodeMaskPath(String(value || "").split(",")[0]);
    } catch (_) {
      return null;
    }
  }

  function parseTrackerTransform(value) {
    var bytes;
    var view;
    var matrix = [];
    var index;
    try {
      bytes = base64Bytes(value);
      if (bytes.length !== 104) return null;
      view = new DataView(bytes.buffer, bytes.byteOffset || 0, bytes.byteLength || bytes.length);
      if (view.getUint32(0, true) !== 1) return null;
      for (index = 0; index < 9; index += 1) {
        matrix.push(view.getFloat32(4 + (index * 4), true));
      }
      return matrix.every(function (number) { return Number.isFinite(number); }) ? matrix : null;
    } catch (_) {
      return null;
    }
  }

  function transformPoint(matrix, point) {
    var denominator = (point[0] * matrix[2]) + (point[1] * matrix[5]) + matrix[8];
    if (!Number.isFinite(denominator) || Math.abs(denominator) < 0.000000000001) return point;
    return [
      ((point[0] * matrix[0]) + (point[1] * matrix[3]) + matrix[6]) / denominator,
      ((point[0] * matrix[1]) + (point[1] * matrix[4]) + matrix[7]) / denominator
    ];
  }

  function interpolateTrackerTransform(left, right, amount) {
    return left.map(function (value, index) {
      return interpolateNumber(value, right[index], amount);
    });
  }

  function interpolateNumber(left, right, amount) {
    return left + ((right - left) * amount);
  }

  function interpolatePoint(left, right, amount) {
    return [interpolateNumber(left[0], right[0], amount), interpolateNumber(left[1], right[1], amount)];
  }

  function interpolatePath(left, right, amount) {
    var vertices = [];
    var index;
    if (!left || !right || left.vertices.length !== right.vertices.length) return left || right;
    for (index = 0; index < left.vertices.length; index += 1) {
      vertices.push({
        incoming: interpolatePoint(left.vertices[index].incoming, right.vertices[index].incoming, amount),
        anchor: interpolatePoint(left.vertices[index].anchor, right.vertices[index].anchor, amount),
        outgoing: interpolatePoint(left.vertices[index].outgoing, right.vertices[index].outgoing, amount)
      });
    }
    return { vertices: vertices, closed: left.closed && right.closed };
  }

  function valueAt(series, ticks, interpolate) {
    var previous = series[0];
    var next;
    var index;
    if (ticks <= previous.ticks) return previous.value;
    for (index = 1; index < series.length; index += 1) {
      next = series[index];
      if (ticks === next.ticks) return next.value;
      if (ticks < next.ticks) return interpolate(previous.value, next.value, (ticks - previous.ticks) / (next.ticks - previous.ticks));
      previous = next;
    }
    return previous.value;
  }

  function timelineTicks(seriesList) {
    var unique = {};
    seriesList.forEach(function (series) {
      series.forEach(function (sample) { unique[String(sample.ticks)] = sample.ticks; });
    });
    return Object.keys(unique).map(function (key) { return unique[key]; }).sort(function (left, right) { return left - right; });
  }

  function pathCorners(path) {
    return path ? path.vertices.map(function (vertex) { return vertex.anchor; }) : [];
  }

  function similarityResidual(reference, current) {
    var sourceX;
    var sourceY;
    var targetX;
    var targetY;
    var denominator;
    var real;
    var imaginary;
    var translateX;
    var translateY;
    var maximum = 0;
    var index;
    var predictedX;
    var predictedY;
    var deltaX;
    var deltaY;
    if (!reference || !current || reference.length !== 4 || current.length !== 4) return Infinity;
    sourceX = reference[1][0] - reference[0][0];
    sourceY = reference[1][1] - reference[0][1];
    targetX = current[1][0] - current[0][0];
    targetY = current[1][1] - current[0][1];
    denominator = (sourceX * sourceX) + (sourceY * sourceY);
    if (denominator < 0.000000000001) return Infinity;
    real = ((targetX * sourceX) + (targetY * sourceY)) / denominator;
    imaginary = ((targetY * sourceX) - (targetX * sourceY)) / denominator;
    translateX = current[0][0] - ((real * reference[0][0]) - (imaginary * reference[0][1]));
    translateY = current[0][1] - ((imaginary * reference[0][0]) + (real * reference[0][1]));
    for (index = 0; index < 4; index += 1) {
      predictedX = (real * reference[index][0]) - (imaginary * reference[index][1]) + translateX;
      predictedY = (imaginary * reference[index][0]) + (real * reference[index][1]) + translateY;
      deltaX = predictedX - current[index][0];
      deltaY = predictedY - current[index][1];
      maximum = Math.max(maximum, Math.sqrt((deltaX * deltaX) + (deltaY * deltaY)));
    }
    return maximum;
  }

  function hasProjectiveChange(samples) {
    var reference = samples.length ? samples[0].corners : [];
    var index;
    if (reference.length !== 4) return false;
    for (index = 1; index < samples.length; index += 1) {
      if (similarityResidual(reference, samples[index].corners) > 0.0001) return true;
    }
    return false;
  }

  return {
    decodeMaskPath: decodeMaskPath,
    parsePoint: parsePoint,
    keyframeSeries: keyframeSeries,
    parseNumber: parseNumber,
    parsePath: parsePath,
    parseTrackerTransform: parseTrackerTransform,
    transformPoint: transformPoint,
    interpolateTrackerTransform: interpolateTrackerTransform,
    interpolateNumber: interpolateNumber,
    interpolatePoint: interpolatePoint,
    interpolatePath: interpolatePath,
    valueAt: valueAt,
    timelineTicks: timelineTicks,
    pathCorners: pathCorners,
    hasProjectiveChange: hasProjectiveChange
  };
}));
