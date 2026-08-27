(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentMaskToMotionProject = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function projectError(code, message, cause) {
    var error = new Error(message);
    error.code = code;
    if (cause) error.cause = cause;
    return error;
  }

  function decodeProject(buffer, gunzipSync) {
    var inflated;
    var xml;
    var rootMatch;
    if (!buffer || typeof buffer.length !== "number" || buffer.length < 2 || buffer[0] !== 0x1f || buffer[1] !== 0x8b) {
      throw projectError("PROJECT_NOT_GZIP", "저장된 Premiere 프로젝트가 gzip 형식이 아닙니다.");
    }
    if (typeof gunzipSync !== "function") {
      throw projectError("PROJECT_GZIP_INVALID", "Premiere 프로젝트 압축 해제기를 사용할 수 없습니다.");
    }
    try {
      inflated = gunzipSync(buffer);
    } catch (error) {
      throw projectError("PROJECT_GZIP_INVALID", "Premiere 프로젝트 gzip 데이터가 손상되었습니다.", error);
    }
    xml = typeof inflated === "string" ? inflated : inflated.toString("utf8");
    rootMatch = /^\uFEFF?\s*(?:<\?xml[\s\S]*?\?>\s*)?<([A-Za-z_][\w:.-]*)\b/.exec(xml);
    if (!rootMatch) {
      throw projectError("PROJECT_XML_INVALID", "압축을 해제한 Premiere 프로젝트에 XML 루트가 없습니다.");
    }
    return {
      xml: xml,
      compressedBytes: buffer.length,
      uncompressedBytes: typeof inflated.length === "number" ? inflated.length : xml.length,
      rootName: rootMatch[1]
    };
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
    var values = {};
    var found = {};
    var pattern = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    var match;
    var keys;
    while ((match = pattern.exec(source))) {
      found[match[1]] = decodeXmlEntities(match[2] !== undefined ? match[2] : match[3]);
    }
    keys = Object.keys(found).sort();
    keys.forEach(function (key) { values[key] = found[key]; });
    return values;
  }

  function identityPart(attributes, occurrence) {
    var keys = ["ObjectID", "objectId", "ID", "Id", "id", "UID", "Uuid", "uuid"];
    var index;
    for (index = 0; index < keys.length; index += 1) {
      if (attributes[keys[index]] !== undefined && attributes[keys[index]] !== "") {
        return keys[index] + "=" + String(attributes[keys[index]]).replace(/[\]/]/g, "_");
      }
    }
    return String(occurrence);
  }

  function normalizeText(value) {
    return decodeXmlEntities(value).replace(/\s+/g, " ").trim();
  }

  function fingerprint(value) {
    var hash = 2166136261;
    var source = String(value || "");
    var index;
    for (index = 0; index < source.length; index += 1) {
      hash ^= source.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return ("00000000" + (hash >>> 0).toString(16)).slice(-8);
  }

  function numericShape(value) {
    var source = String(value || "").trim();
    if (/^[+-]?\d+$/.test(source)) return "integer";
    if (/^[+-]?(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(source)) return "decimal";
    if (/^[+-]?\d+[eE][+-]?\d+$/.test(source)) return "scientific";
    return "";
  }

  function numericTokenShapes(attributes, textValue) {
    var shapes = [];
    Object.keys(attributes).forEach(function (key) {
      var shape = numericShape(attributes[key]);
      if (shape) shapes.push(shape);
    });
    String(textValue || "").split(/[\s,;]+/).forEach(function (token) {
      var shape = numericShape(token);
      if (shape) shapes.push(shape);
    });
    return shapes;
  }

  function finalizeRecord(record) {
    var textValue = normalizeText(record._text.join(" "));
    var attributeSignature = Object.keys(record.attributes).map(function (key) {
      return key + "=" + record.attributes[key];
    }).join("|");
    record.textFingerprint = fingerprint(textValue);
    record.numericTokenShapes = numericTokenShapes(record.attributes, textValue);
    record.snippet = "<" + record.name + (attributeSignature ? " " + attributeSignature : "") + ">" + textValue.slice(0, 160);
    delete record._text;
  }

  function indexXml(xml) {
    var source = String(xml || "");
    var records = [];
    var stack = [];
    var tokens = source.match(/<!--[\s\S]*?-->|<\?[^>]*\?>|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]+>|[^<]+/g) || [];
    tokens.forEach(function (token) {
      var parent;
      var tagMatch;
      var name;
      var attributes;
      var occurrence;
      var record;
      var selfClosing;
      if (token.indexOf("<!--") === 0 || token.indexOf("<?") === 0 || token.indexOf("<!") === 0) return;
      if (token.indexOf("</") === 0) {
        record = stack.pop();
        if (record) finalizeRecord(record);
        return;
      }
      if (token.charAt(0) !== "<") {
        if (stack.length) stack[stack.length - 1]._text.push(token);
        return;
      }
      tagMatch = /^<\s*([A-Za-z_][\w:.-]*)\b([\s\S]*?)\/?\s*>$/.exec(token);
      if (!tagMatch) return;
      name = tagMatch[1];
      attributes = parseAttributes(tagMatch[2]);
      parent = stack.length ? stack[stack.length - 1] : null;
      if (parent) {
        parent._children[name] = (parent._children[name] || 0) + 1;
        occurrence = parent._children[name];
      } else {
        occurrence = records.filter(function (item) { return item.name === name && item.path.indexOf("/", 1) < 0; }).length + 1;
      }
      record = {
        path: (parent ? parent.path : "") + "/" + name + "[" + identityPart(attributes, occurrence) + "]",
        name: name,
        attributes: attributes,
        occurrence: occurrence,
        _children: {},
        _text: []
      };
      records.push(record);
      selfClosing = /\/\s*>$/.test(token);
      if (selfClosing) {
        finalizeRecord(record);
      } else {
        stack.push(record);
      }
    });
    while (stack.length) finalizeRecord(stack.pop());
    records.forEach(function (record) { delete record._children; });
    return { records: records };
  }

  function recordSignature(record) {
    return JSON.stringify([record.attributes, record.textFingerprint, record.numericTokenShapes]);
  }

  function diffIndexes(before, after) {
    var beforeRecords = before && Array.isArray(before.records) ? before.records : [];
    var afterRecords = after && Array.isArray(after.records) ? after.records : [];
    var beforeByPath = {};
    var afterByPath = {};
    var added = [];
    var removed = [];
    var changed = [];
    beforeRecords.forEach(function (record) { beforeByPath[record.path] = record; });
    afterRecords.forEach(function (record) { afterByPath[record.path] = record; });
    Object.keys(afterByPath).forEach(function (path) {
      if (!beforeByPath[path]) {
        added.push(afterByPath[path]);
      } else if (recordSignature(beforeByPath[path]) !== recordSignature(afterByPath[path])) {
        changed.push({ path: path, before: beforeByPath[path], after: afterByPath[path] });
      }
    });
    Object.keys(beforeByPath).forEach(function (path) {
      if (!afterByPath[path]) removed.push(beforeByPath[path]);
    });
    added.sort(function (left, right) { return left.path.localeCompare(right.path); });
    removed.sort(function (left, right) { return left.path.localeCompare(right.path); });
    changed.sort(function (left, right) { return left.path.localeCompare(right.path); });
    return { added: added, removed: removed, changed: changed };
  }

  return {
    decodeProject: decodeProject,
    indexXml: indexXml,
    diffIndexes: diffIndexes
  };
}));
