(function () {
  var selectionFile = new File(new File($.fileName).parent.fsName + "/preset-application-selection.jsx");
  if (!selectionFile.exists) { throw new Error("Preset selection module is missing."); }
  $.evalFile(selectionFile);
}());

var TFAgentPremierePresetApplication = (function (selection) {
  var count = selection.count;
  var itemAt = selection.itemAt;
  var selectedVideoClip = selection.selectedVideoClip;
  var qeClipForTarget = selection.qeClipForTarget;
  var componentArray = selection.componentArray;
  var newComponent = selection.newComponent;
  var clipDuration = selection.clipDuration;

  function keySeconds(key, context) {
    if (context.timeMode === "scale") {
      return context.timelineIn + (context.timelineOut - context.timelineIn) * Number(key.scaleRatio);
    }
    if (context.timeMode === "outPoint") {
      return context.timelineOut + Number(key.secondsFromOut);
    }
    return context.timelineIn + Number(key.secondsFromIn);
  }

  function sameValue(expected, actual) {
    var expectedArray = expected instanceof Array;
    var actualArray = actual instanceof Array;
    var index;
    if (expectedArray || actualArray) {
      if (!expectedArray || !actualArray || expected.length !== actual.length) { return false; }
      for (index = 0; index < expected.length; index += 1) {
        if (!sameValue(expected[index], actual[index])) { return false; }
      }
      return true;
    }
    if (typeof expected === "number" && typeof actual === "number") {
      return Math.abs(expected - actual) <= 0.0001;
    }
    return expected === actual;
  }

  function verifyKeyReadback(readback, keys, context, propertyIndex) {
    var expectedSeconds;
    var index;
    if (readback.length !== keys.length) {
      throw new Error("Property " + propertyIndex + " keyframe readback did not match the requested preset.");
    }
    for (index = 0; index < keys.length; index += 1) {
      expectedSeconds = keySeconds(keys[index], context);
      if (readback[index].seconds === null ||
          Math.abs(readback[index].seconds - expectedSeconds) > 0.001 ||
          !sameValue(keys[index].value, readback[index].value)) {
        throw new Error("Property " + propertyIndex + " keyframe readback did not match the requested preset.");
      }
    }
  }

  function readKeys(property) {
    var keys = typeof property.getKeys === "function" ? property.getKeys() : null;
    var output = [];
    var key;
    var index;
    for (index = 0; index < count(keys); index += 1) {
      key = itemAt(keys, index);
      output.push({
        seconds: key && key.seconds !== undefined ? Number(key.seconds) : null,
        value: typeof property.getValueAtKey === "function" ? property.getValueAtKey(key) : null
      });
    }
    return output;
  }

  function colorArray(value, propertyIndex) {
    var output = [];
    var index;
    if (count(value) !== 4) {
      throw new Error("Property " + propertyIndex + " color readback is invalid.");
    }
    for (index = 0; index < 4; index += 1) {
      output.push(Number(itemAt(value, index)));
    }
    return output;
  }

  function writeParameter(property, parameter, context) {
    var keys = parameter.keyframes || [];
    var time;
    var index;
    var readback;
    var values;
    if (parameter.valueType === "skip") {
      return { index: parameter.index, status: "skipped", keyCount: 0, value: null, values: [] };
    }
    if (!property) { throw new Error("Missing property at index " + parameter.index + "."); }
    if (parameter.valueType === "color") {
      if (keys.length) {
        throw new Error("Property " + parameter.index + " color keyframes are unsupported.");
      }
      if (typeof property.setColorValue !== "function" || typeof property.getColorValue !== "function") {
        throw new Error("Property " + parameter.index + " does not expose color writes.");
      }
      property.setColorValue(
        Number(parameter.value[0]),
        Number(parameter.value[1]),
        Number(parameter.value[2]),
        Number(parameter.value[3]),
        1
      );
      readback = colorArray(property.getColorValue(), parameter.index);
      if (!sameValue(parameter.value, readback)) {
        throw new Error("Property " + parameter.index + " color readback did not match the requested preset.");
      }
      return {
        index: parameter.index,
        status: "written",
        keyCount: 0,
        value: readback,
        values: []
      };
    }
    if (keys.length) {
      if (typeof property.addKey !== "function" || typeof property.setValueAtKey !== "function") {
        throw new Error("Property " + parameter.index + " does not expose keyframe writes.");
      }
      if (typeof property.setTimeVarying === "function") { property.setTimeVarying(true); }
      for (index = 0; index < keys.length; index += 1) {
        time = keySeconds(keys[index], context);
        property.addKey(time);
        property.setValueAtKey(time, keys[index].value, index === keys.length - 1 ? 1 : 0);
        if (typeof property.setInterpolationTypeAtKey === "function") {
          property.setInterpolationTypeAtKey(time, Number(keys[index].interpolation), index === keys.length - 1 ? 1 : 0);
        }
      }
      readback = readKeys(property);
      verifyKeyReadback(readback, keys, context, parameter.index);
      values = [];
      for (index = 0; index < readback.length; index += 1) {
        values.push(readback[index].value);
      }
      return {
        index: parameter.index,
        status: "written",
        keyCount: readback.length,
        value: null,
        values: values
      };
    }
    if (typeof property.setValue !== "function") {
      throw new Error("Property " + parameter.index + " does not expose a static write.");
    }
    property.setValue(parameter.value, true);
    if (typeof property.getValue !== "function" ||
        !sameValue(parameter.value, property.getValue())) {
      throw new Error("Property " + parameter.index + " readback did not match the requested preset.");
    }
    return {
      index: parameter.index,
      status: "written",
      keyCount: 0,
      value: property.getValue(),
      values: []
    };
  }

  function preflight(request, sequence) {
    var target;
    var qeTarget;
    var resolved = [];
    var filter;
    var effect;
    var index;
    if (!request || request.schemaVersion !== 2 || !request.filters || !request.filters.length) {
      return { status: "unsupported_preset_data", message: "Preset IR schema is unsupported." };
    }
    target = selectedVideoClip(sequence);
    if (!target) { return { status: "invalid_test_surface", message: "Exactly one selected video clip is required." }; }
    app.enableQE();
    qeTarget = qeClipForTarget(target);
    if (!qeTarget || typeof qeTarget.addVideoEffect !== "function") {
      return { status: "invalid_test_surface", message: "Selected clip could not be resolved in QE." };
    }
    for (index = 0; index < request.filters.length; index += 1) {
      filter = request.filters[index];
      if (filter.mediaType !== "video" || !filter.matchName || !filter.displayName || !filter.publicMatchNames ||
          (filter.timeMode !== "scale" && filter.timeMode !== "inPoint" && filter.timeMode !== "outPoint")) {
        return { status: "unsupported_preset_data", message: "Filter " + index + " is unsupported." };
      }
      effect = qe.project.getVideoEffectByName(filter.matchName, true);
      if (!effect) { effect = qe.project.getVideoEffectByName(filter.displayName); }
      if (!effect) {
        return { status: "effect_unavailable", message: "Effect is unavailable: " + filter.displayName };
      }
      resolved.push(effect);
    }
    return { status: "ready", target: target, qeTarget: qeTarget, effects: resolved };
  }

  function execute(request) {
    var sequence = app && app.project ? app.project.activeSequence : null;
    var ready;
    var output = [];
    var filter;
    var before;
    var after;
    var component;
    var parameterResults;
    var parameterResult;
    var skippedParameters = 0;
    var timelineIn;
    var timelineOut;
    var index;
    var paramIndex;
    if (!sequence) { return { status: "invalid_test_surface", message: "An active sequence is required." }; }
    ready = preflight(request, sequence);
    if (ready.status !== "ready") { return ready; }
    timelineIn = ready.target.clip.start && ready.target.clip.start.seconds !== undefined
      ? Number(ready.target.clip.start.seconds) : 0;
    timelineOut = ready.target.clip.end && ready.target.clip.end.seconds !== undefined
      ? Number(ready.target.clip.end.seconds) : timelineIn + clipDuration(ready.target.clip);
    for (index = 0; index < request.filters.length; index += 1) {
      filter = request.filters[index];
      before = componentArray(ready.target.clip.components);
      if (ready.qeTarget.addVideoEffect(ready.effects[index]) === false) {
        throw new Error("Premiere rejected effect " + filter.displayName + ".");
      }
      after = componentArray(ready.target.clip.components);
      component = newComponent(before, after, filter.publicMatchNames);
      if (!component) { throw new Error("No unique new component appeared for " + filter.matchName + "."); }
      parameterResults = [];
      for (paramIndex = 0; paramIndex < filter.parameters.length; paramIndex += 1) {
        parameterResult = writeParameter(
          itemAt(component.properties, Number(filter.parameters[paramIndex].index)),
          filter.parameters[paramIndex],
          {
            timeMode: filter.timeMode,
            timelineIn: timelineIn,
            timelineOut: timelineOut
          }
        );
        if (parameterResult.status === "skipped") { skippedParameters += 1; }
        parameterResults.push(parameterResult);
      }
      output.push({
        matchName: String(component.matchName || ""),
        displayName: String(component.displayName || ""),
        parameters: parameterResults
      });
    }
    return {
      status: "confirmed",
      presetName: String(request.name || ""),
      sequenceName: String(sequence.name || ""),
      filters: output,
      skippedParameters: skippedParameters
    };
  }

  return {
    run: function (jsonString) {
      try {
        return JSON.stringify(execute(JSON.parse(jsonString)));
      } catch (error) {
        return JSON.stringify({
          status: "host_write_unavailable",
          message: error && error.message ? String(error.message) : String(error)
        });
      }
    }
  };
}(TFAgentPremierePresetApplicationSelection));
