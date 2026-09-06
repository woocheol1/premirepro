(function (root, factory) {
  "use strict";
  var xmlTools = root && root.TFAgentMaskToMotionXml;
  var pathTools = root && root.TFAgentMaskToMotionPath;
  var api;
  if (typeof module === "object" && module && module.exports && typeof require === "function") {
    if (!xmlTools) xmlTools = require("./mask-to-motion-xml.js");
    if (!pathTools) pathTools = require("./mask-to-motion-path.js");
  }
  api = factory(xmlTools || {}, pathTools || {});
  if (root) root.TFAgentMaskToMotionParser = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function (xmlTools, pathTools) {
  "use strict";

  var VIDEO_MEDIA_TYPE = "228cda18-3625-4d2d-951e-348879e4ed93";
  var elements = xmlTools.elements;
  var firstElement = xmlTools.firstElement;
  var textValue = xmlTools.textValue;
  var mapByAttribute = xmlTools.mapByAttribute;
  var objectReferences = xmlTools.objectReferences;
  var chooseByIndex = xmlTools.chooseByIndex;
  var referencedElement = xmlTools.referencedElement;
  var numericText = xmlTools.numericText;
  var keyframeSeries = pathTools.keyframeSeries;
  var parsePoint = pathTools.parsePoint;
  var parsePath = pathTools.parsePath;
  var parseNumber = pathTools.parseNumber;
  var parseTrackerTransform = pathTools.parseTrackerTransform;
  var transformPoint = pathTools.transformPoint;
  var timelineTicks = pathTools.timelineTicks;
  var valueAt = pathTools.valueAt;
  var interpolatePoint = pathTools.interpolatePoint;
  var interpolatePath = pathTools.interpolatePath;
  var interpolateNumber = pathTools.interpolateNumber;
  var interpolateTrackerTransform = pathTools.interpolateTrackerTransform;
  var pathCorners = pathTools.pathCorners;
  var hasProjectiveChange = pathTools.hasProjectiveChange;

  function parserError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
  }

  function parameterValue(parameter) {
    var fields = textValue(parameter.inner, "StartKeyframe").split(",");
    return fields.length > 1 ? Number(fields[1]) : NaN;
  }

  function maskKind(maskType) {
    if (maskType === 2) return "rectangle";
    if (maskType === 1) return "ellipse";
    return "pen";
  }

  function maskKindLabel(kind) {
    if (kind === "rectangle") return "Rectangle Mask";
    if (kind === "ellipse") return "Ellipse Mask";
    return "Pen Mask";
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

  function pointCenter(points) {
    var total = [0, 0];
    if (!points.length) return null;
    points.forEach(function (point) {
      total[0] += point[0];
      total[1] += point[1];
    });
    return [total[0] / points.length, total[1] / points.length];
  }

  function trackerScale(matrix, frameAspect) {
    var aspect = frameAspect > 0 ? frameAspect : 1;
    var horizontal = Math.sqrt((matrix[0] * matrix[0]) + ((matrix[1] / aspect) * (matrix[1] / aspect)));
    var vertical = Math.sqrt(((matrix[3] * aspect) * (matrix[3] * aspect)) + (matrix[4] * matrix[4]));
    return Math.sqrt(Math.max(0, horizontal * vertical));
  }

  function trackerRotation(matrix, frameAspect) {
    return Math.atan2(matrix[1] / (frameAspect > 0 ? frameAspect : 1), matrix[0]) * 180 / Math.PI;
  }

  function clipFrameAspect(clip) {
    var fields = textValue(clip.inner, "FrameRect").split(",").map(Number);
    var width = fields.length === 4 ? fields[2] - fields[0] : 0;
    var height = fields.length === 4 ? fields[3] - fields[1] : 0;
    return width > 0 && height > 0 ? width / height : 1;
  }

  function hasProjectiveGeometryChange(samples, frameAspect) {
    var aspect = frameAspect > 0 ? frameAspect : 1;
    return hasProjectiveChange(samples.map(function (sample) {
      return {
        corners: sample.corners.map(function (point) {
          return [point[0] * aspect, point[1]];
        })
      };
    }));
  }

  function extractMasks(rootComponent, componentsById, parameterMaps, excludedMasks, sourceInTicks, frameAspect) {
    var masks = [];
    var regularMaskCount = 0;
    var subcomponents = objectReferences(rootComponent.inner, "SubComponent", "ObjectRef");
    subcomponents.forEach(function (reference) {
      var component = componentsById[reference.reference];
      var typeParameter;
      var positionParameter;
      var trackerParameter;
      var pathParameter;
      var heightParameter;
      var widthParameter;
      var rotationParameter;
      var maskType;
      var kind;
      var instanceName;
      var positionSeries;
      var trackerSeries;
      var trackerTransforms;
      var pathSeries;
      var heightSeries;
      var widthSeries;
      var rotationSeries;
      var ticks;
      var samples;
      var perspective;
      if (!component || textValue(component.inner, "MatchName") !== "AE.ADBE AEMask2") return;
      typeParameter = findParameter(component, parameterMaps, 22);
      if (!typeParameter) return;
      maskType = parameterValue(typeParameter);
      instanceName = textValue(component.inner, "InstanceName");
      if (maskType === 4) {
        excludedMasks.push({
          id: component.attributes.ObjectID,
          name: "Object Mask" + (instanceName ? " " + instanceName : ""),
          reason: "objectMask"
        });
        return;
      }
      regularMaskCount += 1;
      positionParameter = findParameter(component, parameterMaps, 9);
      if (!positionParameter) throw parserError("MASK_SCHEMA_UNSUPPORTED", "일반 마스크 위치 파라미터를 찾을 수 없습니다.");
      trackerParameter = findParameter(component, parameterMaps, 6);
      pathParameter = findParameter(component, parameterMaps, 7);
      heightParameter = findParameter(component, parameterMaps, 26);
      widthParameter = findParameter(component, parameterMaps, 27);
      rotationParameter = findParameter(component, parameterMaps, 12);
      positionSeries = keyframeSeries(positionParameter, parsePoint);
      trackerSeries = keyframeSeries(trackerParameter, function () { return true; });
      trackerTransforms = keyframeSeries(trackerParameter, parseTrackerTransform);
      pathSeries = keyframeSeries(pathParameter, parsePath, null, "StartKeyframeValue");
      heightSeries = keyframeSeries(heightParameter, parseNumber, 100);
      widthSeries = keyframeSeries(widthParameter, parseNumber, 100);
      rotationSeries = keyframeSeries(rotationParameter, parseNumber, 0);
      if (trackerSeries.length < 2) return;
      ticks = trackerTransforms.length >= 2
        ? timelineTicks([trackerSeries])
        : timelineTicks([trackerSeries, positionSeries, pathSeries, heightSeries, widthSeries, rotationSeries]);
      samples = ticks.map(function (sampleTicks) {
        var center = valueAt(positionSeries, sampleTicks, interpolatePoint);
        var path = valueAt(pathSeries, sampleTicks, interpolatePath);
        var corners = pathCorners(path);
        var scale = [
          valueAt(widthSeries, sampleTicks, interpolateNumber) / 100,
          valueAt(heightSeries, sampleTicks, interpolateNumber) / 100
        ];
        var rotation = valueAt(rotationSeries, sampleTicks, interpolateNumber);
        var transform;
        var ratio;
        if (trackerTransforms.length >= 2) {
          transform = valueAt(trackerTransforms, sampleTicks, interpolateTrackerTransform);
          corners = corners.map(function (point) { return transformPoint(transform, point); });
          center = corners.length ? pointCenter(corners) : transformPoint(transform, center);
          ratio = trackerScale(transform, frameAspect);
          scale = [scale[0] * ratio, scale[1] * ratio];
          rotation += trackerRotation(transform, frameAspect);
        }
        return {
          ticks: sampleTicks - sourceInTicks,
          center: center,
          points: [center],
          scale: scale,
          rotation: rotation,
          corners: corners
        };
      });
      perspective = hasProjectiveGeometryChange(samples, frameAspect);
      kind = maskKind(maskType);
      masks.push({
        id: component.attributes.ObjectID,
        name: maskKindLabel(kind) + (instanceName ? " " + instanceName : ""),
        kind: kind,
        trackingMode: perspective ? "perspective" : "similarity",
        tracked: true,
        keyframeCount: ticks.length,
        availableOutputs: perspective
          ? { position: false, scale: false, rotation: false, cornerPin: true }
          : { position: true, scale: true, rotation: true, cornerPin: false },
        samples: samples
      });
    });
    return { masks: masks, regularMaskCount: regularMaskCount };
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
    var group;
    var trackChoice;
    var track;
    var clipChoice;
    var clip;
    var selectionLink;
    var chain;
    var components;
    var componentsById;
    var rootComponent;
    var parameterMaps;
    var maskExtraction;
    var masks;
    var excludedMasks = [];
    var subClipLink;
    var subClip;
    var sourceClipLink;
    var sourceClip;
    var sourceInTicks = 0;
    var masterClip;
    if (!premiereData || premiereData.attributes.Version !== "3" || !/^26\./.test(premiereVersion)) {
      throw parserError("MASK_SCHEMA_UNSUPPORTED", "이 Premiere 프로젝트 버전의 마스크 스키마는 아직 지원하지 않습니다.");
    }
    sequences = elements(source, "Sequence").filter(function (item) { return Boolean(item.attributes.ObjectUID); });
    if (options.sequenceId !== undefined) sequences = sequences.filter(function (item) { return item.attributes.ObjectUID === String(options.sequenceId); });
    if (sequences.length !== 1) throw parserError("MASK_TARGET_AMBIGUOUS", "대상 시퀀스를 하나로 특정할 수 없습니다.");
    sequence = sequences[0];
    elements(sequence.inner, "TrackGroup").some(function (candidate) {
      var second;
      if (textValue(candidate.inner, "First") !== VIDEO_MEDIA_TYPE) return false;
      second = firstElement(candidate.inner, "Second");
      videoGroupReference = second && second.attributes.ObjectRef;
      return Boolean(videoGroupReference);
    });
    group = referencedElement(videoGroupReference, mapByAttribute(elements(source, "VideoTrackGroup"), "ObjectID"), "MASK_CLIP_LINK_MISSING", "시퀀스의 비디오 트랙 연결을 찾을 수 없습니다.");
    trackChoice = chooseByIndex(objectReferences(group.inner, "Track", "ObjectURef"), options.trackIndex, "MASK_TARGET_AMBIGUOUS", "대상 비디오 트랙을 하나로 특정할 수 없습니다.");
    track = referencedElement(trackChoice.reference, mapByAttribute(elements(source, "VideoClipTrack"), "ObjectUID"), "MASK_CLIP_LINK_MISSING", "대상 비디오 트랙 데이터를 찾을 수 없습니다.");
    clipChoice = chooseByIndex(objectReferences(track.inner, "TrackItem", "ObjectRef"), options.clipIndex, "MASK_TARGET_AMBIGUOUS", "대상 클립을 하나로 특정할 수 없습니다.");
    clip = referencedElement(clipChoice.reference, mapByAttribute(elements(source, "VideoClipTrackItem"), "ObjectID"), "MASK_CLIP_LINK_MISSING", "대상 클립 데이터를 찾을 수 없습니다.");
    selectionLink = firstElement(clip.inner, "SelectionComponents");
    chain = referencedElement(selectionLink && selectionLink.attributes.ObjectRef, mapByAttribute(elements(source, "VideoComponentChain"), "ObjectID"), "MASK_CLIP_LINK_MISSING", "클립의 효과 구성요소 연결을 찾을 수 없습니다.");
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
    subClipLink = firstElement(clip.inner, "SubClip");
    subClip = referencedElement(subClipLink && subClipLink.attributes.ObjectRef, mapByAttribute(elements(source, "SubClip"), "ObjectID"), "MASK_CLIP_LINK_MISSING", "대상 클립의 원본 연결을 찾을 수 없습니다.");
    sourceClipLink = firstElement(subClip.inner, "Clip");
    if (sourceClipLink && sourceClipLink.attributes.ObjectRef) {
      sourceClip = mapByAttribute(elements(source, "VideoClip"), "ObjectID")[sourceClipLink.attributes.ObjectRef];
      if (sourceClip) sourceInTicks = numericText(sourceClip.inner, "InPoint", 0);
    }
    parameterMaps = mapByAttribute(elements(source, "PointComponentParam").concat(elements(source, "VideoComponentParam")).concat(elements(source, "ArbVideoComponentParam")), "ObjectID");
    maskExtraction = extractMasks(rootComponent, componentsById, parameterMaps, excludedMasks, sourceInTicks, clipFrameAspect(clip));
    masks = maskExtraction.masks;
    if (!masks.length && !maskExtraction.regularMaskCount && excludedMasks.length) {
      throw parserError("OBJECT_MASK_UNSUPPORTED", "Object Mask는 지원하지 않습니다. 타원 / 사각형 / 펜 일반 마스크를 만들고 추적한 뒤 다시 불러오세요.");
    }
    if (!masks.length && maskExtraction.regularMaskCount) throw parserError("MASK_NOT_FOUND", "선택한 클립에서 지원되는 일반 마스크를 찾지 못했습니다.");
    if (!masks.length && !excludedMasks.length) throw parserError("MASK_NOT_FOUND", "선택한 클립에서 지원되는 일반 마스크를 찾지 못했습니다.");
    masterClip = firstElement(subClip.inner, "MasterClip");
    if (!masterClip || !masterClip.attributes.ObjectURef) throw parserError("MASK_CLIP_LINK_MISSING", "대상 클립의 마스터 클립 식별자를 찾을 수 없습니다.");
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
      excludedMasks: excludedMasks,
      masks: masks
    };
  }

  return {
    decodeMaskPath: pathTools.decodeMaskPath,
    extractRegularMaskTracks: extractRegularMaskTracks
  };
}));
