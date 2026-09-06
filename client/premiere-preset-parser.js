(function (root, factory) {
  "use strict";
  var source = root && root.TFAgentPremierePresetSource;
  var catalog = root && root.TFAgentPremierePresetCatalog;
  var api;
  if (!source && typeof require === "function") {
    source = require("./premiere-preset-source");
  }
  if (!catalog && typeof require === "function") {
    catalog = require("./premiere-preset-catalog");
  }
  api = factory(source, catalog);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentPremierePresetParser = api;
  }
}(typeof window !== "undefined" ? window : globalThis, function (source, catalog) {
  "use strict";

  var TICKS_PER_SECOND = 254016000000;
  var CONTROL_TYPES = {
    1: "number", 2: "number", 3: "number", 4: "boolean", 5: "color",
    6: "normalizedPoint", 7: "enum", 8: "number", 11: "skip", 12: "skip", 16: "skip"
  };
  var TIME_MODES = { 0: "scale", 1: "inPoint", 2: "outPoint" };

  function requiredText(block, name, context) {
    return source.tagText(block, name, context);
  }

  function packedColor(value, context) {
    var decimal = String(value || "");
    var channels = [];
    var quotient;
    var remainder;
    var current;
    var digit;
    var index;
    var word;
    if (!/^\d+$/.test(decimal)) { throw new Error(context + " must be a packed color."); }
    for (word = 0; word < 4; word += 1) {
      quotient = "";
      remainder = 0;
      for (index = 0; index < decimal.length; index += 1) {
        current = remainder * 10 + Number(decimal.charAt(index));
        digit = Math.floor(current / 65536);
        if (quotient || digit) { quotient += String(digit); }
        remainder = current % 65536;
      }
      channels.unshift(Math.floor(remainder / 256));
      decimal = quotient || "0";
    }
    if (decimal !== "0") { throw new Error(context + " exceeds packed color range."); }
    return channels;
  }

  function parsedValue(value, valueType, context) {
    var fields;
    var numbers;
    if (valueType === "skip") { return null; }
    if (valueType === "color") { return packedColor(value, context); }
    if (valueType === "boolean") {
      if (value === "true") { return true; }
      if (value === "false") { return false; }
      throw new Error(context + " must be boolean.");
    }
    if (valueType === "normalizedPoint") {
      fields = value.split(":");
      numbers = fields.map(Number);
      if (fields.length !== 2 || !numbers.every(Number.isFinite)) {
        throw new Error(context + " must be a point.");
      }
      return numbers;
    }
    numbers = Number(value);
    if (!Number.isFinite(numbers)) { throw new Error(context + " must be numeric."); }
    return numbers;
  }

  function keyframe(record, valueType, anchors, context) {
    var fields = record.split(",");
    var sourceTicks = Number(fields[0]);
    var span = anchors.outTicks - anchors.inTicks;
    if (fields.length < 3 || !Number.isFinite(sourceTicks)) {
      throw new Error(context + " is malformed.");
    }
    return {
      sourceTicks: sourceTicks,
      secondsFromIn: (sourceTicks - anchors.inTicks) / TICKS_PER_SECOND,
      secondsFromOut: (sourceTicks - anchors.outTicks) / TICKS_PER_SECOND,
      scaleRatio: span ? (sourceTicks - anchors.inTicks) / span : 0,
      value: parsedValue(fields[1], valueType, context),
      interpolation: Number(fields[2]),
      curve: fields.slice(3).map(Number)
    };
  }

  function parseParameter(document, reference, anchors) {
    var parameter = source.objectById(document, reference.objectId, "preset parameter");
    var index = Number(reference.index);
    var parameterId = Number(requiredText(parameter.text, "ParameterID", parameter.name));
    var controlId;
    var valueType;
    var startText;
    var keyText;
    var isTimeVarying;
    var records;
    if (!Number.isInteger(index) || !Number.isInteger(parameterId)) {
      throw new Error("Unsupported parameter metadata at index " + reference.index + ".");
    }
    if (parameter.name === "ArbVideoComponentParam") {
      return {
        index: index,
        parameterId: parameterId,
        name: source.tagText(parameter.text, "Name") || "",
        valueType: "skip",
        value: null,
        keyframes: [],
        sourceObjectType: parameter.name,
        controlTypeId: null
      };
    }
    if (parameter.name !== "VideoComponentParam" && parameter.name !== "PointComponentParam") {
      throw new Error("Unsupported parameter object " + parameter.name + ".");
    }
    controlId = Number(requiredText(parameter.text, "ParameterControlType", parameter.name));
    valueType = CONTROL_TYPES[controlId];
    startText = requiredText(parameter.text, "StartKeyframe", parameter.name);
    keyText = requiredText(parameter.text, "Keyframes", parameter.name);
    isTimeVarying = requiredText(parameter.text, "IsTimeVarying", parameter.name) === "true";
    records = keyText ? keyText.split(";").filter(Boolean) : [];
    if (!valueType) {
      throw new Error("Unsupported parameter metadata at index " + reference.index + ".");
    }
    if (isTimeVarying && !records.length) {
      throw new Error("Time-varying parameter " + parameterId + " has no keyframes.");
    }
    return {
      index: index,
      parameterId: parameterId,
      name: source.tagText(parameter.text, "Name") || "",
      valueType: valueType,
      value: valueType === "skip" ? null : parsedValue(startText.split(",")[1], valueType, "StartKeyframe"),
      keyframes: records.map(function (record) {
        return keyframe(record, valueType, anchors, "Keyframe");
      }),
      sourceObjectType: parameter.name,
      controlTypeId: controlId
    };
  }

  function publicMatchNames(matchName) {
    return matchName === "AE.ADBE Geometry2"
      ? [matchName, "AE.ADBE Geometry"]
      : [matchName];
  }

  function parseFilter(document, reference) {
    var filter = source.objectById(document, reference.objectId, "FilterPreset");
    var componentRef = source.reference(filter.text, "Component", "FilterPreset");
    var component = source.objectById(document, componentRef.objectId, "filter component");
    var matchName = requiredText(filter.text, "FilterMatchName", "FilterPreset");
    var modeId = Number(requiredText(filter.text, "Type", "FilterPreset"));
    var anchors = {
      inTicks: Number(requiredText(filter.text, "AnchorInPoint", "FilterPreset")),
      outTicks: Number(requiredText(filter.text, "AnchorOutPoint", "FilterPreset"))
    };
    if (component.name !== "VideoFilterComponent" || !TIME_MODES[modeId]) {
      throw new Error("Unsupported filter component or time mode for " + matchName + ".");
    }
    return {
      mediaType: "video",
      matchName: matchName,
      publicMatchNames: publicMatchNames(matchName),
      displayName: requiredText(component.text, "DisplayName", "Component"),
      timeMode: TIME_MODES[modeId],
      anchorInTicks: anchors.inTicks,
      anchorOutTicks: anchors.outTicks,
      parameters: source.references(component.text, "Param").map(function (param) {
        return parseParameter(document, param, anchors);
      }).sort(function (left, right) { return left.index - right.index; })
    };
  }

  function parsePreset(text, treeId, presetPath) {
    var document = source.createDocument(text);
    var tree;
    var dataRef;
    var item;
    var filterRefs;
    var filters;
    var entry;
    try {
      tree = source.objectById(document, String(treeId), "preset tree");
    } catch (_) {
      throw new Error("Expected exactly one preset tree " + treeId + "; found 0.");
    }
    if (tree.name !== "TreeItem") {
      throw new Error("Expected exactly one preset tree " + treeId + "; found 0.");
    }
    dataRef = source.reference(tree.text, "Data", "TreeItem");
    item = source.objectById(document, dataRef.objectId, "TreeItem data");
    filterRefs = source.references(item.text, "FilterPreset");
    if (!filterRefs.length) { throw new Error("Preset tree " + treeId + " has no filters."); }
    filters = filterRefs.map(function (reference) { return parseFilter(document, reference); });
    entry = catalog.listPresetsFromDocument(document, presetPath).filter(function (itemEntry) {
      return itemEntry.treeId === String(treeId);
    })[0];
    return {
      schemaVersion: 2,
      treeId: String(treeId),
      name: requiredText(tree.text, "Name", "TreeItem"),
      categoryPath: entry ? entry.categoryPath : [],
      presetPath: String(presetPath || ""),
      timeMode: filters[0].timeMode,
      filters: filters
    };
  }

  return {
    TICKS_PER_SECOND: TICKS_PER_SECOND,
    listPresets: catalog.listPresets,
    parsePreset: parsePreset
  };
}));
