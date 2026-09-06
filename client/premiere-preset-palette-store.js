(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteStore = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  var FAVORITES_KEY = "premiereAgent.effectFavorites";
  var EXCLUSIONS_KEY = "premiereAgent.effectExclusions";

  function parseSet(storage, key) {
    var values;
    var result = {};
    var index;
    try { values = JSON.parse(storage.getItem(key) || "[]"); } catch (_) { values = []; }
    if (!Array.isArray(values)) { values = []; }
    for (index = 0; index < values.length; index += 1) {
      if (String(values[index] || "")) { result[String(values[index])] = true; }
    }
    return result;
  }

  function writeSet(storage, key, values) {
    storage.setItem(key, JSON.stringify(Object.keys(values).filter(function (value) {
      return values[value];
    }).sort()));
  }

  function createFileStorage(options) {
    var fs = options.fs;
    var path = options.path;
    var filePath = String(options.filePath || "");
    var fallback = options.fallback;
    var values = {};
    var parsed;
    if (fs.existsSync(filePath)) {
      try {
        parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) { values = parsed; }
      } catch (_) {}
    }

    function writeDocument() {
      var directory = path.dirname(filePath);
      if (!fs.existsSync(directory)) { fs.mkdirSync(directory, { recursive: true }); }
      fs.writeFileSync(filePath, JSON.stringify(values), "utf8");
    }

    return {
      getItem: function (key) {
        var fallbackValue;
        if (Object.prototype.hasOwnProperty.call(values, key)) {
          return String(values[key]);
        }
        fallbackValue = fallback ? fallback.getItem(key) : null;
        if (fallbackValue !== null && fallbackValue !== undefined) {
          values[key] = String(fallbackValue);
          writeDocument();
          return String(fallbackValue);
        }
        return null;
      },
      setItem: function (key, value) {
        values[key] = String(value);
        writeDocument();
      }
    };
  }

  function create(storage) {
    var favoriteIds = parseSet(storage, FAVORITES_KEY);
    var excludedIds = parseSet(storage, EXCLUSIONS_KEY);
    return {
      favorites: function () { return favoriteIds; },
      exclusions: function () { return excludedIds; },
      toggleFavorite: function (identity) {
        if (favoriteIds[identity]) { delete favoriteIds[identity]; }
        else { favoriteIds[identity] = true; }
        writeSet(storage, FAVORITES_KEY, favoriteIds);
      },
      exclude: function (identity) {
        excludedIds[identity] = true;
        writeSet(storage, EXCLUSIONS_KEY, excludedIds);
      },
      restore: function (identity) {
        delete excludedIds[identity];
        writeSet(storage, EXCLUSIONS_KEY, excludedIds);
      },
      migrateIdentity: function (previousIdentity, currentIdentity) {
        if (!previousIdentity || !currentIdentity || previousIdentity === currentIdentity) { return; }
        if (favoriteIds[previousIdentity]) {
          favoriteIds[currentIdentity] = true;
          delete favoriteIds[previousIdentity];
          writeSet(storage, FAVORITES_KEY, favoriteIds);
        }
        if (excludedIds[previousIdentity]) {
          excludedIds[currentIdentity] = true;
          delete excludedIds[previousIdentity];
          writeSet(storage, EXCLUSIONS_KEY, excludedIds);
        }
      }
    };
  }

  return { create: create, createFileStorage: createFileStorage };
}));
