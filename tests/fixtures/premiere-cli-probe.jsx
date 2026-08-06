(function () {
  var scriptFile = new File($.fileName);
  var repoRoot = scriptFile.parent.parent.parent;
  var outputDir = new Folder(repoRoot.fsName + "/tmp/speed-ramping-discovery");
  var outputFile;
  var payload;

  if (!outputDir.exists) {
    outputDir.create();
  }

  outputFile = new File(outputDir.fsName + "/cli-probe.json");
  payload = {
    appName: app.name,
    appVersion: app.version,
    appBuild: app.build,
    hasProject: !!app.project,
    hasEnableQE: typeof app.enableQE === "function"
  };

  outputFile.encoding = "UTF-8";
  outputFile.open("w");
  outputFile.write(JSON.stringify(payload));
  outputFile.close();
})();
