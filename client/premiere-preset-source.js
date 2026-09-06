(function (root, factory) {
  "use strict";
  var xml = root && root.TFAgentPresetXml;
  var api;
  if (!xml && typeof require === "function") {
    xml = require("./premiere-preset-xml");
  }
  api = factory(xml);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentPremierePresetSource = api;
  }
}(typeof window !== "undefined" ? window : globalThis, function (xml) {
  "use strict";

  function decode(value) {
    var entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    return String(value).replace(/&(amp|lt|gt|quot|apos);/g, function (_, name) {
      return entities[name];
    });
  }

  function escapePattern(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function createDocument(text) {
    return xml.indexXmlObjects(text);
  }

  function objectAt(document, position) {
    return {
      id: document.ids[position],
      name: document.names[position],
      text: document.source.slice(document.starts[position], document.ends[position])
    };
  }

  function objectById(document, objectId, context) {
    var position = document.lookup[String(objectId)];
    if (position === undefined) {
      throw new Error("Missing ObjectRef " + objectId + " for " + context + ".");
    }
    return objectAt(document, position);
  }

  function objectsNamed(document, name) {
    var output = [];
    var index;
    for (index = 0; index < document.names.length; index += 1) {
      if (document.names[index] === name) { output.push(objectAt(document, index)); }
    }
    return output;
  }

  function tagText(block, name, context) {
    var escaped = escapePattern(name);
    var full = new RegExp("<" + escaped + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + escaped + "\\s*>").exec(block);
    var empty;
    if (full) { return decode(full[1].replace(/^\s+|\s+$/g, "")); }
    empty = new RegExp("<" + escaped + "(?:\\s[^>]*)?\\s*\\/>").exec(block);
    if (empty) { return ""; }
    if (context) { throw new Error(context + " must contain exactly one " + name + "."); }
    return null;
  }

  function attribute(attributes, name) {
    var escaped = escapePattern(name);
    var match = new RegExp("(?:^|\\s)" + escaped + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')").exec(attributes);
    return match ? decode(match[1] || match[2]) : null;
  }

  function references(block, tagName) {
    var pattern = new RegExp("<" + escapePattern(tagName) + "\\b([^>]*)\\/?>", "g");
    var output = [];
    var match;
    var objectId;
    while ((match = pattern.exec(block)) !== null) {
      objectId = attribute(match[1], "ObjectRef");
      if (objectId !== null) {
        output.push({
          objectId: objectId,
          index: attribute(match[1], "Index")
        });
      }
    }
    return output;
  }

  function reference(block, tagName, context) {
    var matches = references(block, tagName);
    if (matches.length !== 1) {
      throw new Error(context + " must contain exactly one " + tagName + ".");
    }
    return matches[0];
  }

  return {
    createDocument: createDocument,
    objectById: objectById,
    objectsNamed: objectsNamed,
    tagText: tagText,
    references: references,
    reference: reference
  };
}));
