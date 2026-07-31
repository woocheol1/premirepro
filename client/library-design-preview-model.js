(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentLibraryDesignPreviewModel = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var CACHE_VERSION = 1;
  var TEMP_MAX_AGE_MS = 60 * 60 * 1000;

  function createCache(options) {
    var fs = options && options.fs;
    var path = options && options.path;
    var crypto = options && options.crypto;
    var cacheDir = options && options.cacheDir ? path.resolve(options.cacheDir) : "";
    if (!fs || !path || !crypto || !cacheDir) {
      throw new Error("Library design preview cache dependencies are incomplete.");
    }

    function inside(parent, target) {
      var relative = path.relative(parent, path.resolve(target));
      return relative === "" || (relative.indexOf(".." + path.sep) !== 0 && relative !== ".." && !path.isAbsolute(relative));
    }

    function normalizedSourcePath(sourcePath) {
      var resolved = path.resolve(String(sourcePath || ""));
      return typeof process !== "undefined" && process.platform === "win32" ? resolved.toLowerCase() : resolved;
    }

    function describe(asset) {
      var sourcePath = path.resolve(String(asset && asset.path || ""));
      var stat = fs.statSync(sourcePath);
      var ext = String(asset && asset.ext || path.extname(sourcePath).slice(1)).toLowerCase();
      var sourceMtimeMs;
      var signature;
      if (!stat.isFile()) {
        throw new Error("Design preview source is not a file: " + sourcePath);
      }
      sourceMtimeMs = Math.round(Number(stat.mtimeMs || 0));
      signature = crypto.createHash("sha1").update([
        normalizedSourcePath(sourcePath),
        String(stat.size),
        String(sourceMtimeMs)
      ].join("|")).digest("hex");
      return {
        version: CACHE_VERSION,
        ext: ext,
        sourcePath: sourcePath,
        sourceSize: Number(stat.size || 0),
        sourceMtimeMs: sourceMtimeMs,
        signature: signature,
        proxyPath: path.join(cacheDir, signature + ".png"),
        metadataPath: path.join(cacheDir, signature + ".json")
      };
    }

    function sourceMatches(record) {
      var stat;
      try {
        stat = fs.statSync(record.sourcePath);
        return stat.isFile() && Number(stat.size || 0) === Number(record.sourceSize || 0) &&
          Math.round(Number(stat.mtimeMs || 0)) === Math.round(Number(record.sourceMtimeMs || 0));
      } catch (_) {
        return false;
      }
    }

    function readRecord(metadataPath) {
      try {
        return JSON.parse(fs.readFileSync(metadataPath, "utf8"));
      } catch (_) {
        return null;
      }
    }

    function isReady(descriptor) {
      var record;
      try {
        if (!fs.existsSync(descriptor.proxyPath) || !fs.existsSync(descriptor.metadataPath) ||
            fs.statSync(descriptor.proxyPath).size <= 0) {
          return false;
        }
        record = readRecord(descriptor.metadataPath);
        return !!record && record.version === CACHE_VERSION && record.signature === descriptor.signature &&
          path.resolve(record.proxyPath) === path.resolve(descriptor.proxyPath) && sourceMatches(record);
      } catch (_) {
        return false;
      }
    }

    function commit(descriptor, renderer) {
      var record;
      var temporaryPath;
      if (!fs.existsSync(descriptor.proxyPath) || fs.statSync(descriptor.proxyPath).size <= 0) {
        throw new Error("Design preview proxy is missing or empty.");
      }
      fs.mkdirSync(cacheDir, { recursive: true });
      record = {
        version: CACHE_VERSION,
        signature: descriptor.signature,
        ext: descriptor.ext,
        sourcePath: descriptor.sourcePath,
        sourceSize: descriptor.sourceSize,
        sourceMtimeMs: descriptor.sourceMtimeMs,
        proxyPath: descriptor.proxyPath,
        renderer: String(renderer || ""),
        generatedAt: new Date().toISOString()
      };
      temporaryPath = descriptor.metadataPath + ".tmp-" + String(Date.now());
      fs.writeFileSync(temporaryPath, JSON.stringify(record, null, 2), "utf8");
      if (fs.existsSync(descriptor.metadataPath)) {
        fs.unlinkSync(descriptor.metadataPath);
      }
      fs.renameSync(temporaryPath, descriptor.metadataPath);
      return record;
    }

    function removeFile(filePath, errors) {
      try {
        if (filePath && inside(cacheDir, filePath) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          fs.unlinkSync(filePath);
          return 1;
        }
      } catch (error) {
        if (errors) {
          errors.push(String(error && error.message || error));
        }
      }
      return 0;
    }

    function sourceIsManaged(sourcePath, managedRoots) {
      var roots = managedRoots || [];
      var i;
      for (i = 0; i < roots.length; i += 1) {
        if (roots[i] && inside(path.resolve(roots[i]), sourcePath)) {
          return true;
        }
      }
      return false;
    }

    function prune(managedRoots) {
      var result = { removed: 0, errors: [] };
      var names;
      var keep = {};
      var i;
      var name;
      var metadataPath;
      var record;
      var valid;
      var filePath;
      var stat;
      if (!fs.existsSync(cacheDir)) {
        return result;
      }
      try {
        names = fs.readdirSync(cacheDir);
      } catch (error) {
        result.errors.push(String(error && error.message || error));
        return result;
      }
      for (i = 0; i < names.length; i += 1) {
        name = names[i];
        if (!/\.json$/i.test(name)) {
          continue;
        }
        metadataPath = path.join(cacheDir, name);
        record = readRecord(metadataPath);
        valid = !!record && record.version === CACHE_VERSION && record.sourcePath && record.proxyPath &&
          inside(cacheDir, record.proxyPath) && sourceIsManaged(record.sourcePath, managedRoots) &&
          sourceMatches(record) && fs.existsSync(record.proxyPath) && fs.statSync(record.proxyPath).size > 0;
        if (valid) {
          keep[path.basename(record.proxyPath)] = true;
        } else {
          result.removed += removeFile(record && record.proxyPath, result.errors);
          result.removed += removeFile(metadataPath, result.errors);
        }
      }
      for (i = 0; i < names.length; i += 1) {
        name = names[i];
        filePath = path.join(cacheDir, name);
        if (/\.png$/i.test(name) && !keep[name]) {
          result.removed += removeFile(filePath, result.errors);
        } else if (/\.tmp-/i.test(name)) {
          try {
            stat = fs.statSync(filePath);
            if (Date.now() - Number(stat.mtimeMs || 0) > TEMP_MAX_AGE_MS) {
              result.removed += removeFile(filePath, result.errors);
            }
          } catch (_) {}
        }
      }
      return result;
    }

    return {
      describe: describe,
      isReady: isReady,
      commit: commit,
      prune: prune
    };
  }

  return {
    CACHE_VERSION: CACHE_VERSION,
    createCache: createCache
  };
});
