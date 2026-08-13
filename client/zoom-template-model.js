(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TFAgentZoomTemplateModel = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  function text(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function number(value, fallback, minimum, maximum) {
    var current = Number(value);
    if (!isFinite(current)) {
      current = fallback;
    }
    return Math.max(minimum, Math.min(maximum, current));
  }

  function emptyLibrary() {
    return { version: 1, categories: [], templates: [] };
  }

  function normalizeSelection(value) {
    var source = value || {};
    var width = number(source.width, 0.4, 0.04, 1);
    var height = number(source.height, width, 0.04, 1);
    return {
      x: number(source.x, (1 - width) / 2, 0, 1 - width),
      y: number(source.y, (1 - height) / 2, 0, 1 - height),
      width: width,
      height: height
    };
  }

  function normalizeCategory(value) {
    return {
      id: text(value && value.id),
      name: text(value && value.name)
    };
  }

  function normalizeInterpolationMode(value) {
    return value === "bezier" || value === "linear" ? value : "ease";
  }

  function normalizeKeyframeEngine(value) {
    return value === "keyframes" || value === "native" ? value : "auto";
  }

  function normalizeExistingKeyframes(value) {
    return value === "replace-all" ? value : "replace-range";
  }

  function normalizeTemplate(value) {
    var source = value || {};
    return {
      id: text(source.id),
      categoryId: text(source.categoryId),
      name: text(source.name),
      selection: normalizeSelection(source.selection),
      mode: source.mode === "out" ? "out" : "in",
      zoomInDurationSeconds: number(source.zoomInDurationSeconds, 0.5, 0.03, 30),
      holdDurationSeconds: number(source.holdDurationSeconds, 1, 0.03, 30),
      zoomOutDurationSeconds: number(source.zoomOutDurationSeconds, 0.5, 0.03, 30),
      interpolationMode: normalizeInterpolationMode(source.interpolationMode),
      keyframeEngine: normalizeKeyframeEngine(source.keyframeEngine),
      existingKeyframes: normalizeExistingKeyframes(source.existingKeyframes),
      shutterAngle: number(source.shutterAngle, 180, 0, 360),
      maxScale: number(source.maxScale, 150, 100, 2000)
    };
  }

  function normalizeLibrary(value) {
    var source = value || {};
    var categories = source.categories instanceof Array ? source.categories : [];
    var templates = source.templates instanceof Array ? source.templates : [];
    return {
      version: 1,
      categories: categories.map(normalizeCategory).filter(function (category) {
        return !!category.id && !!category.name;
      }),
      templates: templates.map(normalizeTemplate).filter(function (template) {
        return !!template.id && !!template.categoryId && !!template.name;
      })
    };
  }

  function parseLibrary(raw) {
    if (!text(raw)) {
      return emptyLibrary();
    }
    try {
      return normalizeLibrary(JSON.parse(raw));
    } catch (_) {
      return emptyLibrary();
    }
  }

  function addCategory(library, category) {
    var current = normalizeLibrary(library);
    var next = normalizeCategory(category);
    if (!next.id || !next.name) {
      return current;
    }
    current.categories = current.categories.filter(function (item) { return item.id !== next.id; });
    current.categories.push(next);
    return current;
  }

  function renameCategory(library, categoryId, name) {
    var current = normalizeLibrary(library);
    var nextName = text(name);
    current.categories = current.categories.map(function (category) {
      return category.id === categoryId && nextName ? { id: category.id, name: nextName } : category;
    });
    return current;
  }

  function removeCategory(library, categoryId) {
    var current = normalizeLibrary(library);
    current.categories = current.categories.filter(function (category) { return category.id !== categoryId; });
    current.templates = current.templates.filter(function (template) { return template.categoryId !== categoryId; });
    return current;
  }

  function saveTemplate(library, template) {
    var current = normalizeLibrary(library);
    var next = normalizeTemplate(template);
    var categoryExists = current.categories.some(function (category) { return category.id === next.categoryId; });
    if (!next.id || !next.name || !categoryExists) {
      return current;
    }
    current.templates = current.templates.filter(function (item) { return item.id !== next.id; });
    current.templates.push(next);
    return current;
  }

  function removeTemplate(library, templateId) {
    var current = normalizeLibrary(library);
    current.templates = current.templates.filter(function (template) { return template.id !== templateId; });
    return current;
  }

  function templatesForCategory(library, categoryId) {
    return normalizeLibrary(library).templates.filter(function (template) {
      return template.categoryId === categoryId;
    });
  }

  return {
    emptyLibrary: emptyLibrary,
    parseLibrary: parseLibrary,
    addCategory: addCategory,
    renameCategory: renameCategory,
    removeCategory: removeCategory,
    saveTemplate: saveTemplate,
    removeTemplate: removeTemplate,
    templatesForCategory: templatesForCategory
  };
});
