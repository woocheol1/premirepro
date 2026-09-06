(function (root, factory) {
  "use strict";
  var source = root && root.TFAgentPremierePresetSource;
  var api;
  if (!source && typeof require === "function") {
    source = require("./premiere-preset-source");
  }
  api = factory(source);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentPremierePresetCatalog = api;
  }
}(typeof window !== "undefined" ? window : globalThis, function (source) {
  "use strict";

  function filterReferences(item) {
    return source.references(item.text, "FilterPreset");
  }

  function mediaTypeForItem(document, item) {
    var refs = filterReferences(item);
    var filter;
    var componentRef;
    var component;
    if (!refs.length) { return "unknown"; }
    filter = source.objectById(document, refs[0].objectId, "preset filter");
    componentRef = source.reference(filter.text, "Component", "FilterPreset");
    component = source.objectById(document, componentRef.objectId, "filter component");
    return component.name === "AudioFilterComponent" ? "audio" : "video";
  }

  function catalogEntry(document, tree, categoryPath, presetPath) {
    var name = source.tagText(tree.text, "Name");
    var dataRefs = source.references(tree.text, "Data");
    var item;
    if (!name || dataRefs.length !== 1) { return null; }
    item = source.objectById(document, dataRefs[0].objectId, "TreeItem data");
    if (item.name !== "FilterPresetItem") { return null; }
    return {
      treeId: String(tree.id),
      name: name,
      categoryPath: categoryPath.slice(0),
      presetPath: String(presetPath || ""),
      filterCount: filterReferences(item).length,
      mediaType: mediaTypeForItem(document, item)
    };
  }

  function listPresetsFromDocument(document, presetPath) {
    var bins = source.objectsNamed(document, "BinTreeItem");
    var trees = source.objectsNamed(document, "TreeItem");
    var referencedBins = Object.create(null);
    var visitedBins = Object.create(null);
    var visitedTrees = Object.create(null);
    var output = [];
    var roots;
    var index;

    function walkBin(bin, categoryPath) {
      var name;
      var nextPath;
      var refs;
      var target;
      var entry;
      var refIndex;
      if (visitedBins[bin.id]) { return; }
      visitedBins[bin.id] = true;
      name = source.tagText(bin.text, "Name");
      nextPath = categoryPath.slice(0);
      if (name && name !== "Root" && name !== "Presets") { nextPath.push(name); }
      refs = source.references(bin.text, "Item");
      for (refIndex = 0; refIndex < refs.length; refIndex += 1) {
        target = source.objectById(document, refs[refIndex].objectId, "bin item");
        if (target.name === "BinTreeItem") {
          walkBin(target, nextPath);
        } else if (target.name === "TreeItem") {
          entry = catalogEntry(document, target, nextPath, presetPath);
          if (entry && !visitedTrees[entry.treeId]) {
            visitedTrees[entry.treeId] = true;
            output.push(entry);
          }
        }
      }
    }

    bins.forEach(function (bin) {
      source.references(bin.text, "Item").forEach(function (item) {
        var position = document.lookup[item.objectId];
        if (position !== undefined && document.names[position] === "BinTreeItem") {
          referencedBins[item.objectId] = true;
        }
      });
    });
    roots = bins.filter(function (bin) { return !referencedBins[bin.id]; });
    (roots.length ? roots : bins).forEach(function (bin) { walkBin(bin, []); });
    for (index = 0; index < trees.length; index += 1) {
      if (!visitedTrees[trees[index].id]) {
        var fallback = catalogEntry(document, trees[index], [], presetPath);
        if (fallback) { output.push(fallback); }
      }
    }
    return output;
  }

  function listPresets(text, presetPath) {
    return listPresetsFromDocument(source.createDocument(text), presetPath);
  }

  return {
    listPresets: listPresets,
    listPresetsFromDocument: listPresetsFromDocument
  };
}));
