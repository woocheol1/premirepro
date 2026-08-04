(function (root, factory) {
  "use strict";

  var api = factory();
  if (root) {
    root.TFAgentTtsProjectModel = api;
  }
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var OUTPUT_DIRECTORY_NAME = "TF agent TTS";
  var RESULTS_FILE_NAME = "tts-results.json";

  function resolveProjectWorkspace(projectPath, pathRef) {
    var source = String(projectPath || "").trim();
    var normalized;
    var directory;
    var outputDirectory;
    if (!source) {
      throw new Error("TTS를 생성하려면 Premiere 프로젝트를 먼저 저장하세요.");
    }
    if (!pathRef || typeof pathRef.normalize !== "function" || typeof pathRef.dirname !== "function" || typeof pathRef.join !== "function") {
      throw new Error("프로젝트 TTS 경로를 계산할 수 없습니다.");
    }
    normalized = pathRef.normalize(source);
    if (typeof pathRef.isAbsolute === "function" && !pathRef.isAbsolute(normalized)) {
      throw new Error("저장된 Premiere 프로젝트의 절대 경로를 확인하지 못했습니다.");
    }
    directory = pathRef.dirname(normalized);
    outputDirectory = pathRef.join(directory, OUTPUT_DIRECTORY_NAME);
    return Object.freeze({
      projectPath: normalized,
      projectDirectory: directory,
      outputDirectory: outputDirectory,
      resultsFilePath: pathRef.join(outputDirectory, RESULTS_FILE_NAME)
    });
  }

  return Object.freeze({
    OUTPUT_DIRECTORY_NAME: OUTPUT_DIRECTORY_NAME,
    RESULTS_FILE_NAME: RESULTS_FILE_NAME,
    resolveProjectWorkspace: resolveProjectWorkspace
  });
});
