(function () {
  "use strict";

  var root = "C:/LibraryQA";
  var folderNames = [
    "Abstract Typos",
    "GLITCHES GE",
    "Kinetic Types",
    "LOWER THIRDS 3D BOX GE",
    "MINIMAL GE (2)",
    "Mograts",
    "Wedding GE (2)",
    "XMAS GE",
    "_Mister Horse Previews",
    "폰트변경글리치효과_에디트"
  ];

  function normalize(value) {
    return String(value || "").replace(/\\/g, "/").replace(/\/+/g, "/").replace(/\/$/, "");
  }

  function basename(value) {
    var parts = normalize(value).split("/");
    return parts[parts.length - 1] || "";
  }

  function dirname(value) {
    var parts = normalize(value).split("/");
    parts.pop();
    return parts.join("/") || "/";
  }

  function join() {
    return normalize(Array.prototype.slice.call(arguments).join("/"));
  }

  function relative(from, to) {
    var base = normalize(from);
    var target = normalize(to);
    return target.indexOf(base + "/") === 0 ? target.slice(base.length + 1) : target;
  }

  var fakePath = {
    join: join,
    dirname: dirname,
    basename: basename,
    relative: relative,
    extname: function () { return ""; },
    sep: "/"
  };
  var fakeFs = {
    existsSync: function (value) {
      var path = normalize(value);
      return path === root || path.indexOf(root + "/") === 0;
    },
    statSync: function () {
      return {
        size: 0,
        mtime: new Date("2026-07-31T12:00:00Z"),
        isDirectory: function () { return true; },
        isFile: function () { return false; }
      };
    },
    readdirSync: function (value) {
      return normalize(value) === root ? folderNames.slice() : [];
    },
    mkdirSync: function () {},
    writeFileSync: function () {},
    readFileSync: function () { return ""; }
  };

  window.require = function (name) {
    if (name === "fs") { return fakeFs; }
    if (name === "path") { return fakePath; }
    if (name === "os") { return { homedir: function () { return "C:/QA"; }, tmpdir: function () { return "C:/QA"; } }; }
    if (name === "buffer") { return { Buffer: window.Buffer }; }
    if (name === "http" || name === "https" || name === "crypto" || name === "child_process") { return {}; }
    throw new Error("QA module unavailable: " + name);
  };

  localStorage.setItem("premiereAgent.libraryFolders", JSON.stringify([{ path: root, name: "Motion Assets" }]));
  localStorage.setItem("premiereAgent.libraryView", JSON.stringify({
    mode: "thumb",
    browseMode: "folder",
    size: 220,
    sidebarWidth: 220,
    previewWidth: 320,
    previewLayout: "stack",
    catalogVersion: 3
  }));
})();
