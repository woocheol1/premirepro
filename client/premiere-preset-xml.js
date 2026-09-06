(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentPresetXml = api;
  }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function decodeEntities(value) {
    var entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    return String(value).replace(/&(amp|lt|gt|quot|apos);/g, function (_, name) {
      return entities[name];
    });
  }

  function parseAttributes(source) {
    var attributes = Object.create(null);
    var pattern = /([^\s=]+)\s*=\s*("[^"]*"|'[^']*')/g;
    var match;
    var quoted;
    while ((match = pattern.exec(source)) !== null) {
      quoted = match[2];
      attributes[match[1]] = decodeEntities(quoted.slice(1, quoted.length - 1));
    }
    if (source.replace(pattern, "").replace(/^\s+|\s+$/g, "")) {
      throw new Error("Invalid XML attributes.");
    }
    return attributes;
  }

  function consume(token, stack, objectsById) {
    var closingName;
    var current;
    var selfClosing;
    var body;
    var splitAt;
    var node;
    if (token.indexOf("<!--") === 0 || token.indexOf("<?") === 0) {
      return;
    }
    if (token.indexOf("<!") === 0) {
      throw new Error("Unsupported XML declaration.");
    }
    if (token.indexOf("</") === 0) {
      closingName = token.slice(2, -1).replace(/^\s+|\s+$/g, "");
      current = stack[stack.length - 1];
      if (stack.length === 1 || current.name !== closingName) {
        throw new Error("Mismatched closing tag " + closingName + ".");
      }
      current.text = current.text.replace(/^\s+|\s+$/g, "");
      stack.pop();
      return;
    }
    if (token.charAt(0) !== "<") {
      stack[stack.length - 1].text += decodeEntities(token);
      return;
    }
    selfClosing = /\/\s*>$/.test(token);
    body = token.slice(1, selfClosing ? token.lastIndexOf("/") : -1).replace(/^\s+|\s+$/g, "");
    splitAt = body.search(/\s/);
    node = {
      name: splitAt < 0 ? body : body.slice(0, splitAt),
      attributes: parseAttributes(splitAt < 0 ? "" : body.slice(splitAt + 1)),
      children: [],
      text: ""
    };
    if (!node.name) {
      throw new Error("XML element name is required.");
    }
    stack[stack.length - 1].children.push(node);
    if (node.attributes.ObjectID !== undefined) {
      if (objectsById[node.attributes.ObjectID]) {
        throw new Error("Duplicate ObjectID " + node.attributes.ObjectID + ".");
      }
      objectsById[node.attributes.ObjectID] = node;
    }
    if (!selfClosing) {
      stack.push(node);
    }
  }

  function parseXmlDocument(text) {
    var root = { name: "#document", attributes: {}, children: [], text: "" };
    var stack = [root];
    var objectsById = Object.create(null);
    var tokens = String(text).match(/<!--[\s\S]*?-->|<\?[^>]*\?>|<\/[^>]+>|<[^>]+>|[^<]+/g) || [];
    var index;
    for (index = 0; index < tokens.length; index += 1) {
      consume(tokens[index], stack, objectsById);
    }
    if (stack.length !== 1 || root.children.length !== 1) {
      throw new Error("Preset XML must contain exactly one balanced root element.");
    }
    return { root: root.children[0], objectsById: objectsById };
  }

  function indexXmlObjects(text) {
    var source = String(text);
    var pattern = /<!--[\s\S]*?-->|<\?[^>]*\?>|<\/[^>]+>|<[^>]+>/g;
    var stack = [];
    var ids = [];
    var names = [];
    var starts = [];
    var ends = [];
    var lookup = Object.create(null);
    var match;
    var token;
    var selfClosing;
    var nameMatch;
    var idMatch;
    var frame;

    function record(value) {
      var position;
      if (value.objectId === null) { return; }
      if (lookup[value.objectId] !== undefined) {
        throw new Error("Duplicate ObjectID " + value.objectId + ".");
      }
      position = ids.length;
      lookup[value.objectId] = position;
      ids.push(value.objectId);
      names.push(value.name);
      starts.push(value.start);
      ends.push(value.end);
    }

    while ((match = pattern.exec(source)) !== null) {
      token = match[0];
      if (token.indexOf("<!--") === 0 || token.indexOf("<?") === 0) { continue; }
      if (token.indexOf("</") === 0) {
        nameMatch = /^<\/\s*([^\s>]+)/.exec(token);
        frame = stack.pop();
        if (!frame || !nameMatch || frame.name !== nameMatch[1]) {
          throw new Error("Mismatched closing tag in preset XML.");
        }
        frame.end = pattern.lastIndex;
        record(frame);
        continue;
      }
      if (token.indexOf("<!") === 0) {
        throw new Error("Unsupported XML declaration.");
      }
      selfClosing = /\/\s*>$/.test(token);
      nameMatch = /^<\s*([^\s/>]+)/.exec(token);
      if (!nameMatch) { throw new Error("XML element name is required."); }
      idMatch = /\bObjectID\s*=\s*(?:"([^"]+)"|'([^']+)')/.exec(token);
      frame = {
        name: nameMatch[1],
        objectId: idMatch ? decodeEntities(idMatch[1] || idMatch[2]) : null,
        start: match.index,
        end: pattern.lastIndex
      };
      if (selfClosing) {
        record(frame);
      } else {
        stack.push(frame);
      }
    }
    if (stack.length) { throw new Error("Preset XML contains an unclosed element."); }
    return {
      source: source,
      ids: ids,
      names: names,
      starts: starts,
      ends: ends,
      lookup: lookup
    };
  }

  return { parseXmlDocument: parseXmlDocument, indexXmlObjects: indexXmlObjects };
}));
