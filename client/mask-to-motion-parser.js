(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentMaskToMotionParser = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VIDEO_MEDIA_TYPE = "228cda18-3625-4d2d-951e-348879e4ed93";

  function parserError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
  }

  function escapePattern(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function decodeXmlEntities(value) {
    return String(value || "")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  }

  function parseAttributes(source) {
    var attributes = {};
    var pattern = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    var match;
    while ((match = pattern.exec(source || ""))) {
      attributes[match[1]] = decodeXmlEntities(match[2] !== undefined ? match[2] : match[3]);
    }
    return attributes;
  }

  function elements(source, tagName) {
    var escapedName = escapePattern(tagName);
    var pattern = new RegExp("<" + escapedName + "\\b([^>]*?)(?:\\/\\s*>|>([\\s\\S]*?)<\\/" + escapedName + "\\s*>)", "g");
    var found = [];
    var match;
    while ((match = pattern.exec(source || ""))) {
      found.push({
        attributes: parseAttributes(match[1]),
        inner: match[2] || "",
        raw: match[0]
      });
    }
    return found;
  }

  function firstElement(source, tagName) {
    var found = elements(source, tagName);
    return found.length ? found[0] : null;
  }

  function textValue(source, tagName) {
    var escapedName = escapePattern(tagName);
    var pattern = new RegExp("<" + escapedName + "\\b[^>]*>([\\s\\S]*?)<\\/" + escapedName + "\\s*>");
    var match = pattern.exec(source || "");
    return match ? decodeXmlEntities(match[1]).replace(/\s+/g, " ").trim() : "";
  }

  function mapByAttribute(items, name) {
    var mapped = {};
    items.forEach(function (item) {
      var key = item.attributes[name];
      if (key !== undefined && key !== "") mapped[key] = item;
    });
    return mapped;
  }

  function objectReferences(source, tagName, attributeName) {
    return elements(source, tagName).map(function (item) {
      return {
        index: item.attributes.Index,
        reference: item.attributes[attributeName]
      };
    }).filter(function (item) { return item.reference !== undefined && item.reference !== ""; });
  }

  function chooseByIndex(items, requestedIndex, errorCode, errorMessage) {
    var requested = requestedIndex;
    var matches;
    if (requested !== undefined && requested !== null) {
      matches = items.filter(function (item) { return String(item.index) === String(requested); });
      if (matches.length === 1) return matches[0];
      throw parserError(errorCode, errorMessage);
    }
    if (items.length === 1) return items[0];
    throw parserError(errorCode, errorMessage);
  }

  function referencedElement(reference, map, code, message) {
    var value = reference && map[reference];
    if (!value) throw parserError(code, message);
    return value;
  }

  function numericText(source, tagName, defaultValue) {
    var value = textValue(source, tagName);
    var parsed;
    if (value === "" && defaultValue !== undefined) return defaultValue;
    parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      throw parserError("MASK_SCHEMA_UNSUPPORTED", "Premiere 프로젝트의 숫자 필드 형식을 해석할 수 없습니다.");
    }
    return parsed;
  }

  function parameterValue(parameter) {
    var fields = textValue(parameter.inner, "StartKeyframe").split(",");
    return fields.length > 1 ? Number(fields[1]) : NaN;
  }

  function parsePoint(value) {
    var fields = String(value || "").split(":");
    var x = Number(fields[0]);
    var y = Number(fields[1]);
    if (fields.length !== 2 || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return [x, y];
  }

  function parsePositionSamples(parameter) {
    var keyframes = textValue(parameter.inner, "Keyframes");
    var samples = [];
    if (keyframes) {
      keyframes.split(";").forEach(function (entry) {
        var fields;
        var ticks;
        var point;
        if (!entry.trim()) return;
        fields = entry.split(",");
        ticks = Number(fields[0]);
        point = parsePoint(fields[1]);
        if (Number.isFinite(ticks) && point) samples.push({ ticks: ticks, points: [point] });
      });
    } else {
      var startFields = textValue(parameter.inner, "StartKeyframe").split(",");
      var startPoint = parsePoint(startFields[1]);
      if (startPoint) samples.push({ ticks: 0, points: [startPoint] });
    }
    samples.sort(function (left, right) { return left.ticks - right.ticks; });
    if (!samples.length) {
      throw parserError("MASK_SCHEMA_UNSUPPORTED", "일반 마스크의 위치 키프레임을 해석할 수 없습니다.");
    }
    return samples;
  }

  function findParameter(component, parameterMaps, parameterId) {
    var references = objectReferences(component.inner, "Param", "ObjectRef");
    var index;
    var parameter;
    for (index = 0; index < references.length; index += 1) {
      parameter = parameterMaps[references[index].reference];
      if (parameter && textValue(parameter.inner, "ParameterID") === String(parameterId)) return parameter;
    }
    return null;
  }

  function extractMasks(rootComponent, componentsById, parameterMaps) {
    var masks = [];
    var subcomponents = objectReferences(rootComponent.inner, "SubComponent", "ObjectRef");
    subcomponents.forEach(function (reference) {
      var component = componentsById[reference.reference];
      var typeParameter;
      var positionParameter;
      var maskType;
      var instanceName;
      if (!component || textValue(component.inner, "MatchName") !== "AE.ADBE AEMask2") return;
      typeParameter = findParameter(component, parameterMaps, 22);
      if (!typeParameter) return;
      maskType = parameterValue(typeParameter);
      if (maskType === 4) return;
      if (maskType !== 2) return;
      positionParameter = findParameter(component, parameterMaps, 9);
      if (!positionParameter) {
        throw parserError("MASK_SCHEMA_UNSUPPORTED", "일반 마스크 위치 파라미터를 찾을 수 없습니다.");
      }
      instanceName = textValue(component.inner, "InstanceName");
      masks.push({
        id: component.attributes.ObjectID,
        name: "Rectangle Mask" + (instanceName ? " " + instanceName : ""),
        kind: "rectangle",
        trackingMode: "position",
        samples: parsePositionSamples(positionParameter)
      });
    });
    return masks;
  }

  function extractRegularMaskTracks(xml, selector) {
    var source = String(xml || "");
    var options = selector || {};
    var premiereData = firstElement(source, "PremiereData");
    var buildVersion = textValue(source, "MZ.BuildVersion.Modified");
    var premiereVersion = buildVersion.split(/\s+/)[0];
    var sequences;
    var sequence;
    var videoGroupReference;
    var groupById;
    var group;
    var trackChoice;
    var tracksByUid;
    var track;
    var clipChoice;
    var clipsById;
    var clip;
    var selectionLink;
    var chainsById;
    var chain;
    var components;
    var componentsById;
    var rootComponent;
    var parameterMaps;
    var masks;
    var subClipLink;
    var subClipsById;
    var subClip;
    var masterClip;

    if (!premiereData || premiereData.attributes.Version !== "3" || !/^26\./.test(premiereVersion)) {
      throw parserError("MASK_SCHEMA_UNSUPPORTED", "이 Premiere 프로젝트 버전의 마스크 스키마는 아직 지원하지 않습니다.");
    }

    sequences = elements(source, "Sequence").filter(function (item) {
      return Boolean(item.attributes.ObjectUID);
    });
    if (options.sequenceId !== undefined) {
      sequences = sequences.filter(function (item) { return item.attributes.ObjectUID === String(options.sequenceId); });
    }
    if (sequences.length !== 1) {
      throw parserError("MASK_TARGET_AMBIGUOUS", "대상 시퀀스를 하나로 특정할 수 없습니다.");
    }
    sequence = sequences[0];

    elements(sequence.inner, "TrackGroup").some(function (candidate) {
      var second;
      if (textValue(candidate.inner, "First") !== VIDEO_MEDIA_TYPE) return false;
      second = firstElement(candidate.inner, "Second");
      videoGroupReference = second && second.attributes.ObjectRef;
      return Boolean(videoGroupReference);
    });
    groupById = mapByAttribute(elements(source, "VideoTrackGroup"), "ObjectID");
    group = referencedElement(videoGroupReference, groupById, "MASK_CLIP_LINK_MISSING", "시퀀스의 비디오 트랙 연결을 찾을 수 없습니다.");
    trackChoice = chooseByIndex(
      objectReferences(group.inner, "Track", "ObjectURef"),
      options.trackIndex,
      "MASK_TARGET_AMBIGUOUS",
      "대상 비디오 트랙을 하나로 특정할 수 없습니다."
    );
    tracksByUid = mapByAttribute(elements(source, "VideoClipTrack"), "ObjectUID");
    track = referencedElement(trackChoice.reference, tracksByUid, "MASK_CLIP_LINK_MISSING", "대상 비디오 트랙 데이터를 찾을 수 없습니다.");
    clipChoice = chooseByIndex(
      objectReferences(track.inner, "TrackItem", "ObjectRef"),
      options.clipIndex,
      "MASK_TARGET_AMBIGUOUS",
      "대상 클립을 하나로 특정할 수 없습니다."
    );
    clipsById = mapByAttribute(elements(source, "VideoClipTrackItem"), "ObjectID");
    clip = referencedElement(clipChoice.reference, clipsById, "MASK_CLIP_LINK_MISSING", "대상 클립 데이터를 찾을 수 없습니다.");

    selectionLink = firstElement(clip.inner, "SelectionComponents");
    chainsById = mapByAttribute(elements(source, "VideoComponentChain"), "ObjectID");
    chain = referencedElement(
      selectionLink && selectionLink.attributes.ObjectRef,
      chainsById,
      "MASK_CLIP_LINK_MISSING",
      "클립의 효과 구성요소 연결을 찾을 수 없습니다."
    );
    components = elements(source, "VideoFilterComponent");
    componentsById = mapByAttribute(components, "ObjectID");
    objectReferences(chain.inner, "Component", "ObjectRef").some(function (reference) {
      var candidate = componentsById[reference.reference];
      if (candidate && textValue(candidate.inner, "MatchName") === "AE.ADBE AEMask2" && elements(candidate.inner, "SubComponent").length) {
        rootComponent = candidate;
        return true;
      }
      return false;
    });
    if (!rootComponent) throw parserError("MASK_NOT_FOUND", "선택한 클립에서 일반 마스크를 찾지 못했습니다.");

    parameterMaps = mapByAttribute(
      elements(source, "PointComponentParam").concat(elements(source, "VideoComponentParam")),
      "ObjectID"
    );
    masks = extractMasks(rootComponent, componentsById, parameterMaps);
    if (!masks.length) throw parserError("MASK_NOT_FOUND", "선택한 클립에서 지원되는 일반 마스크를 찾지 못했습니다.");

    subClipLink = firstElement(clip.inner, "SubClip");
    subClipsById = mapByAttribute(elements(source, "SubClip"), "ObjectID");
    subClip = referencedElement(
      subClipLink && subClipLink.attributes.ObjectRef,
      subClipsById,
      "MASK_CLIP_LINK_MISSING",
      "대상 클립의 원본 연결을 찾을 수 없습니다."
    );
    masterClip = firstElement(subClip.inner, "MasterClip");
    if (!masterClip || !masterClip.attributes.ObjectURef) {
      throw parserError("MASK_CLIP_LINK_MISSING", "대상 클립의 마스터 클립 식별자를 찾을 수 없습니다.");
    }

    return {
      premiereVersion: premiereVersion,
      source: {
        sequenceId: sequence.attributes.ObjectUID,
        trackIndex: Number(trackChoice.index),
        clipId: clip.attributes.ObjectID,
        nodeId: masterClip.attributes.ObjectURef,
        startTicks: numericText(clip.inner, "Start", 0),
        endTicks: numericText(clip.inner, "End")
      },
      effect: {
        componentId: rootComponent.attributes.ObjectID,
        displayName: textValue(rootComponent.inner, "DisplayName")
      },
      masks: masks
    };
  }

  return {
    extractRegularMaskTracks: extractRegularMaskTracks
  };
}));
