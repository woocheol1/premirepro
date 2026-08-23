(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TFAgentCutoutModel = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function pathModule(sample) {
    var pathRef;
    if (typeof require === "function") {
      pathRef = require("path");
      return /^[A-Za-z]:[\\/]/.test(String(sample || "")) ? pathRef.win32 : pathRef;
    }
    throw new Error("경로 모듈을 사용할 수 없습니다.");
  }

  function safeStem(inputPath, pathRef) {
    var stem = pathRef.basename(inputPath, pathRef.extname(inputPath));
    return stem.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/[. ]+$/g, "").trim() || "image";
  }

  function buildOutputPaths(inputPath, localRoot, stamp) {
    var pathRef = pathModule(localRoot || inputPath);
    var directory = pathRef.join(String(localRoot || ""), "cutouts", String(stamp || "run"));
    var stem = safeStem(String(inputPath || ""), pathRef);
    var outputPath = pathRef.join(directory, stem + "-cutout.png");
    return {
      directory: directory,
      outputPath: outputPath,
      reportPath: outputPath + ".json",
      keepMaskPath: pathRef.join(directory, stem + "-keep-mask.png"),
      keepRegionsPath: pathRef.join(directory, stem + "-keep-regions.json"),
      refinedOutputPath: pathRef.join(directory, stem + "-cutout-refined.png"),
      codexOutputPath: pathRef.join(directory, "codex-result.json"),
      progressPath: pathRef.join(directory, "cutout-progress.json")
    };
  }

  function buildCapturePath(localRoot, stamp) {
    var pathRef = pathModule(localRoot);
    return pathRef.join(String(localRoot || ""), "cutouts", "captures", "playhead-" + String(stamp || "frame") + ".png");
  }

  function inferModelHome(modelPath, localRoot) {
    var pathRef = pathModule(modelPath || localRoot);
    var modelDirectory = pathRef.dirname(String(modelPath || ""));
    var modelDirectoryName = pathRef.basename(modelDirectory).toLowerCase();
    var parentDirectory = pathRef.dirname(modelDirectory);
    if (modelDirectoryName === "u2net" && pathRef.basename(parentDirectory).toLowerCase() === "models") {
      return pathRef.dirname(parentDirectory);
    }
    if (modelDirectoryName === ".u2net") {
      return modelDirectory;
    }
    return pathRef.join(String(localRoot || ""), "models", "rembg");
  }

  function powerShellLiteral(value) {
    return "'" + String(value || "").replace(/'/g, "''") + "'";
  }

  function buildCodexPrompt(options) {
    var qualityMode = options && options.qualityMode === "precision" ? "precision" : "fast";
    var selectionMode = options && options.selectionMode === "automatic" ? "automatic" : "brush";
    var command = [
      "&",
      powerShellLiteral(options && options.pythonPath),
      powerShellLiteral(options && options.workerPath),
      "--input",
      powerShellLiteral(options && options.inputPath),
      "--output",
      powerShellLiteral(options && options.outputPath)
    ];
    if (selectionMode === "brush") {
      command.push(
        "--keep-mask",
        powerShellLiteral(options && options.keepMaskPath),
        "--keep-regions",
        powerShellLiteral(options && options.keepRegionsPath)
      );
    }
    command.push(
      "--model-home",
      powerShellLiteral(options && options.modelHome),
      "--quality",
      powerShellLiteral(qualityMode),
      "--selection",
      powerShellLiteral(selectionMode)
    );
    if (options && options.progressPath) {
      command.push("--progress", powerShellLiteral(options.progressPath));
    }
    command.push(
      "--decontaminate"
    );
    command = command.join(" ");
    return [
      "You are the local process orchestrator for TF agent's background-removal utility.",
      "Execute the following deterministic local cutout command exactly once in PowerShell:",
      command,
      "Do not use image generation, imagegen, web services, or create substitute image content.",
      "The worker owns pixel processing, decontaminate edge cleanup, RGBA verification, and its JSON sidecar.",
      "Do not alter the input file or output path. After the command succeeds, return the worker JSON only."
    ].join("\n");
  }

  function parseVerificationReport(raw) {
    var report;
    try {
      report = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch (_) {
      throw new Error("알파 검증 결과 JSON을 읽을 수 없습니다.");
    }
    if (!report || report.ok !== true || report.format !== "PNG" || report.mode !== "RGBA") {
      throw new Error("유효한 PNG 알파 결과가 아닙니다.");
    }
    if (Number(report.alphaMin) >= 255 || Number(report.alphaMax) <= 0 || Number(report.transparentPixels) <= 0) {
      throw new Error("배경이 제거된 알파 픽셀이 없습니다.");
    }
    if (Number(report.opaquePixels) <= 0) {
      throw new Error("남아 있는 피사체 픽셀이 없습니다.");
    }
    return report;
  }

  function buildTimelinePayload(options) {
    var outputPath = String(options && options.outputPath ? options.outputPath : "");
    var pathRef = pathModule(outputPath);
    var duration = Number(options && options.durationSeconds);
    if (!isFinite(duration)) {
      duration = 5;
    }
    duration = Math.max(0.1, Math.min(3600, duration));
    return {
      path: outputPath,
      name: pathRef.basename(outputPath),
      extension: "png",
      assetType: "image",
      durationSeconds: duration,
      mode: "insert",
      preferEmptyVideoTrack: true,
      preferEmptyAudioTrack: false,
      requireEmptyTimelineTrack: true,
      allowCreateVideoTrack: true,
      targetBinPath: ["TFagent", "PNG"],
      source: "utility-cutout-u2net",
      assetId: "utility-cutout:" + outputPath
    };
  }

  return {
    buildOutputPaths: buildOutputPaths,
    buildCapturePath: buildCapturePath,
    inferModelHome: inferModelHome,
    buildCodexPrompt: buildCodexPrompt,
    parseVerificationReport: parseVerificationReport,
    buildTimelinePayload: buildTimelinePayload
  };
});
