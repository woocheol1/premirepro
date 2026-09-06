(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentMaskToMotionXml = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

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

  return {
    elements: elements,
    firstElement: firstElement,
    textValue: textValue,
    mapByAttribute: mapByAttribute,
    objectReferences: objectReferences,
    chooseByIndex: chooseByIndex,
    referencedElement: referencedElement,
    numericText: numericText
  };
}));
