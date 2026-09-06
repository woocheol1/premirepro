(function () {
  "use strict";

  var PALETTE_EXTENSION_ID = "com.dnal.premiereagent.effectPalette";
  var REOPEN_RETRY_MS = 900;
  var OPEN_REQUEST_FILE = "effect-palette-open-request.json";
  var STATUS_FILE = "premiere-preset-hotkey-status.json";
  var SIGNAL_FILE = "premiere-preset-hotkey-signal.json";
  var child = null;
  var sequence = 0;
  var signalPath = "";
  var lastSignalId = "";
  var cs = createCSInterface();
  var node = loadNode();

  document.addEventListener("DOMContentLoaded", startHotkey);
  window.addEventListener("beforeunload", stopHotkey);

  function createCSInterface() {
    try { return new CSInterface(); } catch (_) { return null; }
  }

  function loadNode() {
    try {
      return {
        fs: require("fs"),
        path: require("path"),
        childProcess: require("child_process")
      };
    } catch (_) { return null; }
  }

  function localRoot() {
    if (!node || !process.env.LOCALAPPDATA) { return ""; }
    return node.path.join(process.env.LOCALAPPDATA, "TFAgent");
  }

  function writeJson(fileName, value) {
    var root = localRoot();
    if (!root) { return; }
    try {
      if (!node.fs.existsSync(root)) { node.fs.mkdirSync(root, { recursive: true }); }
      node.fs.writeFileSync(node.path.join(root, fileName), JSON.stringify(value), "utf8");
    } catch (_) {}
  }

  function localPath(fileName) {
    var root = localRoot();
    return root ? node.path.join(root, fileName) : "";
  }

  function writeStatus(stage, message) {
    writeJson(STATUS_FILE, {
      stage: stage,
      message: String(message || ""),
      processId: typeof process !== "undefined" ? process.pid : 0,
      updatedAt: new Date().toISOString()
    });
  }

  function startHotkey() {
    var extensionPath;
    var scriptPath;
    var statusPath;
    var args;
    if (child || !node || !cs || typeof process === "undefined" || process.platform !== "win32") { return; }
    extensionPath = cs.getSystemPath(SystemPath.EXTENSION);
    scriptPath = node.path.join(extensionPath, "client", "premiere-preset-hotkey.ps1");
    signalPath = localPath(SIGNAL_FILE);
    statusPath = localPath(STATUS_FILE);
    args = ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath,
      "-ParentPid", String(process.pid), "-SignalPath", signalPath, "-StatusPath", statusPath];
    try {
      child = node.childProcess.spawn("powershell.exe", args, { windowsHide: true });
      child.stdout.on("data", function () {});
      child.stderr.on("data", function (chunk) { writeStatus("error", String(chunk || "").trim()); });
      child.on("exit", function (code) { child = null; writeStatus("stopped", String(code)); });
      node.fs.watchFile(signalPath, { interval: 80 }, readSignal);
      writeStatus("starting", "");
    } catch (error) {
      child = null;
      writeStatus("error", error.message);
    }
  }

  function stopHotkey() {
    if (node && signalPath) { node.fs.unwatchFile(signalPath, readSignal); }
    if (!child) { return; }
    try { child.kill(); } catch (_) {}
    child = null;
  }

  function readSignal() {
    node.fs.readFile(signalPath, "utf8", function (error, text) {
      var event;
      if (error) { return; }
      try { event = JSON.parse(text); } catch (_) { return; }
      if (!event.requestId || event.requestId === lastSignalId) { return; }
      lastSignalId = event.requestId;
      openPalette(event);
    });
  }

  function requestPaletteOpen() {
    try {
      cs.requestOpenExtension(PALETTE_EXTENSION_ID, "");
      writeStatus("opened", "");
    } catch (error) {
      writeStatus("error", error.message);
    }
  }

  function openPalette(event) {
    sequence += 1;
    writeJson(OPEN_REQUEST_FILE, {
      requestId: Date.now().toString(36) + "-" + sequence,
      requestedAt: new Date().toISOString(),
      source: "premierePresetHotkey",
      screenX: Number(event.screenX || 0),
      screenY: Number(event.screenY || 0)
    });
    requestPaletteOpen();
    setTimeout(requestPaletteOpen, REOPEN_RETRY_MS);
  }
}());
