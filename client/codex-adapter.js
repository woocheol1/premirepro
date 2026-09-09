(function (root) {
  "use strict";

  var CODEX_TIMEOUT_MS = 8 * 60 * 1000;
  var CODEX_MODEL = "gpt-5.6-terra";
  var CODEX_REASONING_EFFORT = "medium";
  var MAX_CODEX_IMAGE_ATTACHMENTS = 12;

  function appendLimitedText(current, chunk, maxLength) {
    var next = String(current || "") + String(chunk || "");
    var max = maxLength || 1024 * 1024;
    return next.length > max ? next.slice(next.length - max) : next;
  }

  function quoteWindowsBatchFileArg(value) {
    var text = String(value || "");
    if (/["\r\n]/.test(text)) {
      throw new Error("Unsafe Codex CLI command argument.");
    }
    return "\"" + text.replace(/%/g, "%%") + "\"";
  }

  function writeWindowsBatchWrapper(command, args, cwd, deps) {
    var fsRef = deps && deps.fs;
    var pathRef = deps && deps.path;
    var processRef = deps && deps.process ? deps.process : (typeof process !== "undefined" ? process : null);
    var env = processRef && processRef.env ? processRef.env : {};
    var tempRoot = env.TEMP || env.TMP || cwd || ".";
    var prefix;
    var wrapperDir;
    var wrapperPath;
    var line;

    if (!fsRef || !fsRef.writeFileSync || !pathRef || !pathRef.join) {
      throw new Error("Codex CLI batch runner needs filesystem access.");
    }
    if (/["\r\n]/.test(String(command || ""))) {
      throw new Error("Unsafe Codex CLI command path.");
    }

    prefix = pathRef.join(tempRoot, "tf-agent-codex-");
    if (fsRef.mkdtempSync) {
      wrapperDir = fsRef.mkdtempSync(prefix);
      wrapperPath = pathRef.join(wrapperDir, "run.cmd");
    } else {
      wrapperPath = pathRef.join(tempRoot, "tf-agent-codex-" + Date.now() + ".cmd");
    }
    line = [command].concat(args || []).map(quoteWindowsBatchFileArg).join(" ");
    fsRef.writeFileSync(wrapperPath, "@echo off\r\nsetlocal DisableDelayedExpansion\r\ncall " + line + "\r\nexit /b %ERRORLEVEL%\r\n", "utf8");
    return { path: wrapperPath, dir: wrapperDir || "" };
  }

  function cleanupWindowsBatchWrapper(wrapper, fsRef) {
    if (!wrapper || !fsRef) {
      return;
    }
    try {
      if (wrapper.path && fsRef.unlinkSync) {
        fsRef.unlinkSync(wrapper.path);
      }
    } catch (_) {}
    try {
      if (wrapper.dir && fsRef.rmdirSync) {
        fsRef.rmdirSync(wrapper.dir);
      }
    } catch (_) {}
  }

  function isWindowsBatchCommand(command) {
    return /\.(cmd|bat)$/i.test(String(command || ""));
  }

  function isWindowsPowerShellScript(command) {
    return /\.ps1$/i.test(String(command || ""));
  }

  function windowsPowerShellArgs(command, args) {
    return ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", command].concat(args || []);
  }

  function isWindowsRuntime(deps) {
    var processRef = deps && deps.process ? deps.process : (typeof process !== "undefined" ? process : null);
    return !!(processRef && processRef.platform === "win32");
  }

  function pushCodexCandidate(candidates, candidate, deps) {
    var pathRef = deps && deps.path;
    var text = String(candidate || "").trim();
    var hasExtension = false;
    var hasPath = /[\\/]/.test(text);
    var i;
    var extensions = [".cmd", ".exe", ".bat", ".ps1"];
    if (!text) {
      return;
    }
    if (pathRef && pathRef.extname) {
      hasExtension = !!pathRef.extname(text);
    } else {
      hasExtension = /\.[^\\/]+$/.test(text);
    }
    if (isWindowsRuntime(deps || {}) && !hasExtension) {
      for (i = 0; i < extensions.length; i += 1) {
        candidates.push(text + extensions[i]);
      }
    }
    candidates.push(text);
  }

  function spawnCodexChild(command, args, cwd, deps) {
    var childProcess = deps && deps.childProcess;
    var batchWrapper = null;
    var child;
    if (!childProcess || !childProcess.spawn) {
      throw new Error("CEP Node 프로세스 실행을 사용할 수 없습니다.");
    }
    if (isWindowsRuntime(deps || {}) && isWindowsBatchCommand(command)) {
      batchWrapper = writeWindowsBatchWrapper(command, args, cwd, deps || {});
      child = childProcess.spawn("cmd.exe", ["/d", "/s", "/c", batchWrapper.path], {
        cwd: cwd,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
        windowsVerbatimArguments: false
      });
    } else if (isWindowsRuntime(deps || {}) && isWindowsPowerShellScript(command)) {
      child = childProcess.spawn("powershell.exe", windowsPowerShellArgs(command, args), {
        cwd: cwd,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true
      });
    } else {
      child = childProcess.spawn(command, args, {
        cwd: cwd,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true
      });
    }
    return { child: child, batchWrapper: batchWrapper };
  }

  function spawnCodexSync(command, args, cwd, deps) {
    var childProcess = deps && deps.childProcess;
    var fsRef = deps && deps.fs;
    var batchWrapper = null;
    var result;
    if (!childProcess || typeof childProcess.spawnSync !== "function") {
      return null;
    }
    try {
      if (isWindowsRuntime(deps || {}) && isWindowsBatchCommand(command)) {
        batchWrapper = writeWindowsBatchWrapper(command, args, cwd, deps || {});
        result = childProcess.spawnSync("cmd.exe", ["/d", "/s", "/c", batchWrapper.path], {
          cwd: cwd,
          encoding: "utf8",
          windowsHide: true,
          windowsVerbatimArguments: false,
          timeout: deps && deps.versionTimeoutMs ? deps.versionTimeoutMs : 15000
        });
      } else if (isWindowsRuntime(deps || {}) && isWindowsPowerShellScript(command)) {
        result = childProcess.spawnSync("powershell.exe", windowsPowerShellArgs(command, args), {
          cwd: cwd,
          encoding: "utf8",
          windowsHide: true,
          timeout: deps && deps.versionTimeoutMs ? deps.versionTimeoutMs : 15000
        });
      } else {
        result = childProcess.spawnSync(command, args, {
          cwd: cwd,
          encoding: "utf8",
          windowsHide: true,
          timeout: deps && deps.versionTimeoutMs ? deps.versionTimeoutMs : 15000
        });
      }
      return result;
    } catch (_) {
      return { status: 1, stdout: "", stderr: "" };
    } finally {
      cleanupWindowsBatchWrapper(batchWrapper, fsRef);
    }
  }

  function isCodexVersionText(text) {
    return /\bcodex(?:-cli)?\b/i.test(String(text || ""));
  }

  function isValidCodexRunner(command, deps) {
    var result;
    var text;
    var childProcess = deps && deps.childProcess;
    if (!childProcess || typeof childProcess.spawnSync !== "function") {
      return true;
    }
    result = spawnCodexSync(command, ["--version"], undefined, deps || {});
    if (!result || result.error) {
      return false;
    }
    text = String(result.stdout || "") + "\n" + String(result.stderr || "");
    return result.status === 0 && isCodexVersionText(text);
  }

  function checkCodexConnection(runner, deps) {
    return new Promise(function (resolve) {
      var command = runner && runner.command ? runner.command : "";
      var timeoutMs = deps && deps.connectionTimeoutMs ? deps.connectionTimeoutMs : 15000;
      var spawnResult;
      var child;
      var stdout = "";
      var stderr = "";
      var done = false;
      var timer;

      function finish(status) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        cleanupWindowsBatchWrapper(spawnResult && spawnResult.batchWrapper, deps && deps.fs);
        resolve({ status: status });
      }

      if (!command) {
        finish("not-installed");
        return;
      }
      try {
        spawnResult = spawnCodexChild(command, ["login", "status"], undefined, deps || {});
        child = spawnResult.child;
      } catch (_) {
        finish("error");
        return;
      }
      timer = setTimeout(function () {
        killCodexProcessTree(child, deps || {});
        finish("error");
      }, timeoutMs);
      if (child.stdout) {
        child.stdout.on("data", function (chunk) {
          stdout = appendLimitedText(stdout, chunk, 4096);
        });
      }
      if (child.stderr) {
        child.stderr.on("data", function (chunk) {
          stderr = appendLimitedText(stderr, chunk, 4096);
        });
      }
      child.on("error", function () {
        finish("error");
      });
      child.on("close", function (code) {
        var text = stdout + "\n" + stderr;
        if (code === 0) {
          finish("connected");
          return;
        }
        if (/not logged in|login|auth|credential|unauthori[sz]ed/i.test(text)) {
          finish("login-required");
          return;
        }
        finish("error");
      });
      if (child.stdin && typeof child.stdin.end === "function") {
        child.stdin.end();
      }
    });
  }

  function killCodexProcessTree(child, deps) {
    var childProcess = deps && deps.childProcess;
    var processRef = deps && deps.process ? deps.process : (typeof process !== "undefined" ? process : null);
    var killed = false;
    if (child && child.pid && processRef && processRef.platform === "win32" && childProcess && typeof childProcess.spawnSync === "function") {
      try {
        var taskkillResult = childProcess.spawnSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"], {
          windowsHide: true,
          stdio: "ignore"
        });
        killed = !!taskkillResult && !taskkillResult.error && taskkillResult.status === 0;
      } catch (_) {}
    }
    try {
      if (child && typeof child.kill === "function") {
        var directKillResult = child.kill();
        if (directKillResult !== false) killed = true;
      }
    } catch (_) {}
    return killed;
  }

  function buildCodexExecArgs(options) {
    var imagePaths = [];
    var additionalDirectories = [];
    var disabledFeatures;
    var args = [
      "exec",
      "--model",
      CODEX_MODEL,
      "--config",
      "model_reasoning_effort=" + CODEX_REASONING_EFFORT,
      "--skip-git-repo-check",
      "--ephemeral",
      "--ignore-rules",
      "--sandbox",
      options && options.sandbox ? options.sandbox : "read-only",
      "--color",
      "never"
    ];
    if (options && options.untrustedMedia) {
      args.push("--ignore-user-config", "--strict-config");
      disabledFeatures = [
        "shell_tool", "unified_exec", "code_mode_host", "apps", "plugins",
        "browser_use", "browser_use_external", "browser_use_full_cdp_access",
        "computer_use", "in_app_browser", "image_generation", "multi_agent",
        "hooks", "skill_search", "view_image"
      ];
      disabledFeatures.forEach(function (feature) {
        args.push("--disable", feature);
      });
    }
    if (options && options.outputSchema) {
      args.push("--output-schema", options.outputSchema);
    }
    if (options && options.outputFile) {
      args.push("--output-last-message", options.outputFile);
    }
    if (options && options.cwd) {
      args.push("-C", options.cwd);
    }
    if (options && Array.isArray(options.additionalDirectories)) {
      options.additionalDirectories.forEach(function (value) {
        var directory = typeof value === "string" ? value.trim() : "";
        if (directory && additionalDirectories.indexOf(directory) === -1) {
          additionalDirectories.push(directory);
        }
      });
      additionalDirectories.slice(0, 8).forEach(function (directory) {
        args.push("--add-dir", directory);
      });
    }
    if (options && Array.isArray(options.imagePaths)) {
      imagePaths = options.imagePaths.map(function (value) {
        return typeof value === "string" ? value.trim() : "";
      }).filter(Boolean).slice(0, MAX_CODEX_IMAGE_ATTACHMENTS);
    }
    if (imagePaths.length) {
      args.push("--image");
      imagePaths.forEach(function (imagePath) {
        args.push(imagePath);
      });
    }
    args.push("-");
    return args;
  }

  function buildImagegen2Prompt(options) {
    var payload = {
      sourceFramePath: String(options && options.sourceFramePath ? options.sourceFramePath : ""),
      userRequest: String(options && options.userRequest ? options.userRequest : ""),
      sequenceName: String(options && options.sequenceName ? options.sequenceName : ""),
      playheadTime: String(options && options.playheadTime !== undefined ? options.playheadTime : ""),
      outputPath: String(options && options.outputPath ? options.outputPath : ""),
      outputDirectory: String(options && options.outputDirectory ? options.outputDirectory : ""),
      referenceUrl: String(options && options.referenceUrl ? options.referenceUrl : ""),
      referenceVideoId: String(options && options.referenceVideoId ? options.referenceVideoId : ""),
      referenceThumbnailUrl: String(options && options.referenceThumbnailUrl ? options.referenceThumbnailUrl : ""),
      referenceThumbnailPath: String(options && options.referenceThumbnailPath ? options.referenceThumbnailPath : ""),
      referenceThumbnailCandidates: cleanStringArray(options && options.referenceThumbnailCandidates),
      referenceThumbnailDownloadError: String(options && options.referenceThumbnailDownloadError ? options.referenceThumbnailDownloadError : ""),
      referenceImages: cleanReferenceImages(options && options.referenceImages),
      aspectRatio: options && options.aspectRatio === "9:16" ? "9:16" : "16:9",
      variantIndex: Number(options && options.variantIndex ? options.variantIndex : 1),
      variantCount: Number(options && options.variantCount ? options.variantCount : 1)
    };
    var lines = [
      "You are running in Codex CLI for the Premiere Pro CEP extension TF agent.",
      "Use imagegen2 to create exactly one edited " + payload.aspectRatio + " PNG from the provided source frame image. Recompose or extend the scene to fit this ratio; do not stretch the subject or add letterboxing. Do not create a placeholder, copy, or empty file.",
      "Primary creative direction (apply this strongly): " + JSON.stringify(payload.userRequest),
      "Use the source frame at payload.sourceFramePath as the visual base and edit target; create a new image and leave the source unchanged."
    ];
    if (payload.referenceImages.length) {
      lines.push(
        "Treat later reference images only as identity references, bound by each entry name and path.",
        "Preserve each referenced person's recognizable identity while allowing the primary creative direction to change pose, framing, expression, lighting, background, and style.",
        "Render each intended person exactly once. Never clone, mirror, merge, or duplicate a person unless the primary creative direction explicitly requests it."
      );
    }
    if (payload.referenceThumbnailPath || payload.referenceThumbnailUrl) {
      lines.push(
        "Inspect the reference thumbnail as visual guidance for composition, subject scale, crop, text placement, color contrast, and visual hierarchy.",
        "Analyze the reference text treatment as style only: font shape, weight, size hierarchy, color, stroke, shadow, spacing, rotation, position, and any floating text or callout blocks.",
        "Do not copy the exact words from the reference thumbnail. Replace all thumbnail text with copy derived from payload.userRequest and the latest subtitle insight."
      );
    }
    lines.push(
      "Write the generated PNG exactly to payload.outputPath. The source image must remain unchanged.",
      "Return JSON only, with this schema:",
      "{\"ok\":true,\"outputPath\":\"\",\"sourceFramePath\":\"\",\"promptUsed\":\"\",\"notes\":[]}",
      "If imagegen2 cannot produce the requested file, return {\"ok\":false,\"outputPath\":\"\",\"sourceFramePath\":\"" + payload.sourceFramePath.replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\",\"promptUsed\":\"\",\"notes\":[\"reason\"]}.",
      "Payload:",
      JSON.stringify(payload, null, 2)
    );
    return lines.join("\n");
  }

  function imagegenPayload(options) {
    return {
      sourceFramePath: String(options && options.sourceFramePath ? options.sourceFramePath : ""),
      userRequest: String(options && options.userRequest ? options.userRequest : ""),
      sequenceName: String(options && options.sequenceName ? options.sequenceName : ""),
      playheadTime: String(options && options.playheadTime !== undefined ? options.playheadTime : ""),
      outputPath: String(options && options.outputPath ? options.outputPath : ""),
      outputDirectory: String(options && options.outputDirectory ? options.outputDirectory : ""),
      referenceUrl: String(options && options.referenceUrl ? options.referenceUrl : ""),
      referenceVideoId: String(options && options.referenceVideoId ? options.referenceVideoId : ""),
      referenceThumbnailUrl: String(options && options.referenceThumbnailUrl ? options.referenceThumbnailUrl : ""),
      referenceThumbnailPath: String(options && options.referenceThumbnailPath ? options.referenceThumbnailPath : ""),
      referenceThumbnailCandidates: cleanStringArray(options && options.referenceThumbnailCandidates),
      referenceThumbnailDownloadError: String(options && options.referenceThumbnailDownloadError ? options.referenceThumbnailDownloadError : ""),
      referenceImages: cleanReferenceImages(options && options.referenceImages),
      aspectRatio: options && options.aspectRatio === "9:16" ? "9:16" : "16:9",
      variantIndex: Number(options && options.variantIndex ? options.variantIndex : 1),
      variantCount: Number(options && options.variantCount ? options.variantCount : 1)
    };
  }

  function buildImagegenAppServerPrompt(options) {
    var payload = imagegenPayload(options || {});
    var lines = [
      "You are running in Codex app-server for the Premiere Pro CEP extension TF agent.",
      "Use the built-in image_generation capability to create exactly one edited " + payload.aspectRatio + " PNG from the attached local source frame. Recompose or extend the scene to fit this ratio; do not stretch the subject or add letterboxing.",
      "Primary creative direction (apply this strongly): " + JSON.stringify(payload.userRequest),
      "Use input image 1, the source frame, as the visual base and edit target; create a new image and leave the source unchanged.",
      "Do not use shell commands, direct OpenAI APIs, provider credentials, placeholder files, copied files, or empty files.",
      "Prefer saving the generated image under payload.outputDirectory with the requested output filename when the app-server supports savedPath.",
      "If savedPath is unavailable, return the imageGeneration result artifact so the host can decode it into payload.outputPath."
    ];
    if (payload.referenceImages.length) {
      lines.push(
        "Any later attached images listed in payload.referenceImages are identity references, each bound to the person named by that entry.",
        "Preserve each referenced person's recognizable identity while allowing the primary creative direction to change pose, framing, expression, lighting, background, and style.",
        "Render each intended person exactly once. Never clone, mirror, merge, or duplicate a person unless the primary creative direction explicitly requests it."
      );
    }
    if (payload.referenceThumbnailPath || payload.referenceThumbnailUrl) {
      lines.push(
        "Inspect the reference thumbnail as visual guidance for composition, subject scale, crop, text placement, color contrast, and visual hierarchy.",
        "Use reference text treatment as style only. Do not copy exact wording; derive any thumbnail text from payload.userRequest and subtitle insight content."
      );
    }
    if (payload.variantCount > 1) {
      lines.push("Create a distinct but faithful variation identified by payload.variantIndex while following the same primary creative direction.");
    }
    lines.push(
      "Payload:",
      JSON.stringify(payload, null, 2)
    );
    return lines.join("\n");
  }

  function joinTextList(value) {
    if (!Array.isArray(value)) {
      return "";
    }
    return value.map(function (item) {
      return String(item || "").trim();
    }).filter(function (item) {
      return !!item;
    }).join(" / ");
  }

  function cleanStringArray(value) {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.map(function (item) {
      return String(item || "").trim();
    }).filter(function (item) {
      return !!item;
    });
  }

  function cleanReferenceImages(value) {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.map(function (item, index) {
      var path = String(item && item.path ? item.path : "").trim();
      if (!path) {
        return null;
      }
      return {
        path: path,
        name: String(item && item.name ? item.name : "reference-" + (index + 1)).trim(),
        role: String(item && item.role ? item.role : "identity reference").trim()
      };
    }).filter(function (item) {
      return !!item;
    });
  }

  function buildThumbnailUserRequest(options) {
    var source = options || {};
    var insight = source.subtitleInsight || {};
    var referenceUrl = String(source.referenceUrl || "").trim();
    var referenceVideoId = String(source.referenceVideoId || "").trim();
    var referenceThumbnailUrl = String(source.referenceThumbnailUrl || "").trim();
    var referenceThumbnailPath = String(source.referenceThumbnailPath || "").trim();
    var referenceThumbnailCandidates = cleanStringArray(source.referenceThumbnailCandidates);
    var referenceThumbnailDownloadError = String(source.referenceThumbnailDownloadError || "").trim();
    var userRequest = String(source.userRequest || "").trim();
    return [
      "You are creating a 16:9 YouTube thumbnail generation image for the current Premiere timeline.",
      "Reference YouTube video URL: " + referenceUrl,
      "Reference YouTube video id: " + referenceVideoId,
      "Reference thumbnail image URL: " + referenceThumbnailUrl,
      "Reference thumbnail local path: " + referenceThumbnailPath,
      "Reference thumbnail candidate URLs: " + joinTextList(referenceThumbnailCandidates),
      "Reference thumbnail download note: " + referenceThumbnailDownloadError,
      "First analyze the actual reference thumbnail structure, not only the YouTube page URL.",
      "Reference thumbnail structure checklist: composition, focal subject, crop, text placement, typography weight, color contrast, background separation, emotional hook, visual hierarchy.",
      "Reference text style checklist: font shape, weight, size hierarchy, color palette, stroke, shadow, spacing, rotation, exact position, margin, and relationship to the subject.",
      "Use the reference text style as a layout and typography guide only. Do not reuse or imitate the exact reference thumbnail wording.",
      "Replace the thumbnail text with content from the user request, recommended titles, description summary, keywords, and key points.",
      "Add short floating text or callout blocks only when they improve click clarity or visual hierarchy, and keep them based on the current subtitle insight.",
      "User request: " + userRequest,
      "Latest active subtitle insight:",
      "Recommended titles: " + joinTextList(insight.recommendedTitles),
      "Description summary: " + String(insight.descriptionSummary || "").trim(),
      "Keywords: " + joinTextList(insight.keywords),
      "Key points: " + joinTextList(insight.keyPoints),
      "Design the thumbnail from the current source frame while prioritizing the reference URL style, subtitle-derived topic, readable composition, strong focal hierarchy, and no unsupported claims.",
      "Avoid small unreadable text, generic stock-photo styling, and unrelated objects."
    ].join("\n");
  }

  function firstStringField(object, fields) {
    var i;
    var value;
    for (i = 0; i < fields.length; i += 1) {
      value = object && object[fields[i]];
      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
    return "";
  }

  function readConfiguredCodexPath(deps) {
    var fsRef = deps && deps.fs;
    var pathRef = deps && deps.path;
    var processRef = deps && deps.process ? deps.process : (typeof process !== "undefined" ? process : null);
    var env = processRef && processRef.env ? processRef.env : {};
    var configPaths = [];
    var fields = ["codexPath", "codexBin", "codexBinary", "codexCliPath"];
    var i;
    var filePath;
    var parsed;
    var value;

    if (!fsRef || !fsRef.existsSync || !fsRef.readFileSync || !pathRef || !pathRef.join) {
      return "";
    }
    if (env.TFAGENT_CODEX_CONFIG) {
      configPaths.push(env.TFAGENT_CODEX_CONFIG);
    }
    if (env.APPDATA) {
      configPaths.push(pathRef.join(env.APPDATA, "TFAgent", "settings.json"));
      configPaths.push(pathRef.join(env.APPDATA, "PremiereAgent", "settings.json"));
    }
    if (env.LOCALAPPDATA) {
      configPaths.push(pathRef.join(env.LOCALAPPDATA, "TFAgent", "settings.json"));
    }
    if (env.XDG_CONFIG_HOME) {
      configPaths.push(pathRef.join(env.XDG_CONFIG_HOME, "TFAgent", "settings.json"));
      configPaths.push(pathRef.join(env.XDG_CONFIG_HOME, "PremiereAgent", "settings.json"));
    }
    if (env.HOME) {
      configPaths.push(pathRef.join(env.HOME, "Library", "Application Support", "TFAgent", "settings.json"));
      configPaths.push(pathRef.join(env.HOME, "Library", "Application Support", "PremiereAgent", "settings.json"));
      configPaths.push(pathRef.join(env.HOME, ".config", "TFAgent", "settings.json"));
      configPaths.push(pathRef.join(env.HOME, ".config", "PremiereAgent", "settings.json"));
    }

    for (i = 0; i < configPaths.length; i += 1) {
      filePath = configPaths[i];
      if (!filePath || !fsRef.existsSync(filePath)) {
        continue;
      }
      try {
        parsed = JSON.parse(fsRef.readFileSync(filePath, "utf8"));
        value = firstStringField(parsed, fields);
        if (value) {
          return value;
        }
      } catch (_) {}
    }
    return "";
  }

  function candidatePaths(deps) {
    var processRef = deps && deps.process ? deps.process : (typeof process !== "undefined" ? process : null);
    var pathRef = deps && deps.path;
    var firstCommandPath = deps && deps.firstCommandPath;
    var env = processRef && processRef.env ? processRef.env : {};
    var candidates = [];
    var found = "";
    var home = env.HOME || "";
    var npmPrefix = env.npm_config_prefix || env.NPM_CONFIG_PREFIX || "";
    var platform = processRef && processRef.platform ? processRef.platform : (pathRef && pathRef.sep === "\\" ? "win32" : "");
    var configured = readConfiguredCodexPath(deps || {});
    var installDir;
    var localRoots;
    var i;
    if (env.CODEX_BIN) {
      pushCodexCandidate(candidates, env.CODEX_BIN, deps || {});
    }
    if (configured) {
      pushCodexCandidate(candidates, configured, deps || {});
    }
    found = typeof firstCommandPath === "function" ? firstCommandPath("codex") : "";
    if (found) {
      pushCodexCandidate(candidates, found, deps || {});
    }
    if (env.CODEX_INSTALL_DIR && pathRef && pathRef.join) {
      installDir = env.CODEX_INSTALL_DIR;
      pushCodexCandidate(candidates, pathRef.join(installDir, "codex"), deps || {});
      if (platform === "win32") {
        candidates.push(pathRef.join(installDir, "codex.exe"));
        candidates.push(pathRef.join(installDir, "codex.cmd"));
        candidates.push(pathRef.join(installDir, "codex.bat"));
        candidates.push(pathRef.join(installDir, "codex.ps1"));
      }
    }
    if (env.APPDATA && pathRef && pathRef.join) {
      candidates.push(pathRef.join(env.APPDATA, "npm", "codex.cmd"));
      candidates.push(pathRef.join(env.APPDATA, "npm", "codex.CMD"));
      candidates.push(pathRef.join(env.APPDATA, "npm", "codex.bat"));
      candidates.push(pathRef.join(env.APPDATA, "npm", "codex.ps1"));
    }
    if (npmPrefix && pathRef && pathRef.join) {
      pushCodexCandidate(candidates, pathRef.join(npmPrefix, "bin", "codex"), deps || {});
    }
    if (home && pathRef && pathRef.join) {
      pushCodexCandidate(candidates, pathRef.join(home, ".npm-global", "bin", "codex"), deps || {});
      pushCodexCandidate(candidates, pathRef.join(home, ".local", "bin", "codex"), deps || {});
    }
    if (env.LOCALAPPDATA && pathRef && pathRef.join) {
      localRoots = [
        pathRef.join(env.LOCALAPPDATA, "Programs", "OpenAI", "Codex", "bin"),
        pathRef.join(env.LOCALAPPDATA, "Programs", "Codex", "bin"),
        pathRef.join(env.LOCALAPPDATA, "Programs", "codex")
      ];
      for (i = 0; i < localRoots.length; i += 1) {
        candidates.push(pathRef.join(localRoots[i], "codex.exe"));
        candidates.push(pathRef.join(localRoots[i], "codex.cmd"));
        candidates.push(pathRef.join(localRoots[i], "codex.bat"));
        candidates.push(pathRef.join(localRoots[i], "codex.ps1"));
      }
    }
    if (env.ProgramFiles && pathRef && pathRef.join) {
      candidates.push(pathRef.join(env.ProgramFiles, "nodejs", "codex.cmd"));
      candidates.push(pathRef.join(env.ProgramFiles, "OpenAI", "Codex", "bin", "codex.exe"));
      candidates.push(pathRef.join(env.ProgramFiles, "OpenAI", "Codex", "bin", "codex.cmd"));
      candidates.push(pathRef.join(env.ProgramFiles, "OpenAI", "Codex", "bin", "codex.bat"));
      candidates.push(pathRef.join(env.ProgramFiles, "Codex", "bin", "codex.exe"));
      candidates.push(pathRef.join(env.ProgramFiles, "Codex", "bin", "codex.cmd"));
      candidates.push(pathRef.join(env.ProgramFiles, "Codex", "bin", "codex.bat"));
    }
    candidates.push("/opt/homebrew/bin/codex");
    candidates.push("/usr/local/bin/codex");
    pushCodexCandidate(candidates, "codex", deps || {});
    return candidates.filter(function (item, index) {
      return item && candidates.indexOf(item) === index;
    });
  }

  function findCodexRunner(deps) {
    var fsRef = deps && deps.fs;
    var pathRef = deps && deps.path;
    var candidates = candidatePaths(deps || {});
    var command;
    var i;
    for (i = 0; i < candidates.length; i += 1) {
      command = candidates[i];
      if (pathRef && fsRef && /[\\/]/.test(command) && !fsRef.existsSync(command)) {
        continue;
      }
      if (!isValidCodexRunner(command, deps || {})) {
        continue;
      }
      return {
        command: command,
        label: /\.(cmd|bat|ps1)$/i.test(command) ? command.replace(/^.*[\\/]/, "") : "codex"
      };
    }
    return null;
  }

  function redactSensitiveText(text) {
    return String(text || "")
      .replace(/\bAuthorization\s*:\s*Bearer\s+[^,\s;]+/ig, "Authorization: Bearer [REDACTED]")
      .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/ig, "Bearer [REDACTED]")
      .replace(/\b([A-Z0-9_]*(?:API_KEY|ACCESS_TOKEN|REFRESH_TOKEN|ID_TOKEN)|access_token|refresh_token|id_token)\s*[:=]\s*["']?[^"',\s;]+/ig, "$1=[REDACTED]")
      .replace(/\bsk-(?:proj-)?[A-Za-z0-9_-]{12,}/g, "[REDACTED_API_KEY]");
  }

  function tailText(text, maxLength) {
    var value = redactSensitiveText(text).replace(new RegExp("\\u001b\\[[0-9;]*m", "g"), "").replace(/\s+/g, " ").trim();
    var max = maxLength || 1200;
    if (value.length <= max) {
      return value;
    }
    return value.slice(value.length - max);
  }

  function failureDetail(error, stderr, stdout) {
    return tailText(stderr || stdout || (error && error.message ? error.message : error || ""), 1200);
  }

  function failureMessage(error, stderr, stdout) {
    var text = [String(error && error.message ? error.message : error || ""), stderr || "", stdout || ""].join("\n");
    var detail = failureDetail(error, stderr, stdout);
    var suffix = detail ? ": " + detail : "";
    if (/ENOENT|not recognized|not found|cannot find|찾을 수/i.test(text)) {
      return "Codex CLI 확인 필요" + suffix;
    }
    if (/login|auth|credential|unauthori[sz]ed|not authenticated|API key|로그인/i.test(text)) {
      return "Codex CLI 로그인 필요" + suffix;
    }
    if (/timeout|시간/i.test(text)) {
      return "Codex CLI 실행 시간이 초과되었습니다" + suffix;
    }
    return "Codex CLI 실행 실패" + suffix;
  }

  function readCompletedOutputFile(fsRef, outputFile) {
    var stat;
    if (!outputFile || !fsRef || !fsRef.existsSync || !fsRef.readFileSync) {
      return "";
    }
    if (!fsRef.existsSync(outputFile)) {
      return "";
    }
    if (fsRef.statSync) {
      try {
        stat = fsRef.statSync(outputFile);
        if (!stat || !stat.size) {
          return "";
        }
      } catch (_) {
        return "";
      }
    }
    try {
      return fsRef.readFileSync(outputFile, "utf8") || "";
    } catch (_) {
      return "";
    }
  }

  function prepareOutputFile(fsRef, outputFile) {
    if (!outputFile || !fsRef || !fsRef.existsSync || !fsRef.existsSync(outputFile)) {
      return;
    }
    if (!fsRef.unlinkSync) {
      throw new Error("Codex 결과 파일을 초기화할 수 없습니다.");
    }
    fsRef.unlinkSync(outputFile);
  }

  function buildCodexAppServerArgs() {
    return [
      "--config",
      "model=" + CODEX_MODEL,
      "--config",
      "model_reasoning_effort=" + CODEX_REASONING_EFFORT,
      "app-server",
      "--stdio",
      "--enable",
      "image_generation"
    ];
  }

  function canonicalPath(filePath, deps) {
    var pathRef = deps && deps.path;
    var processRef = deps && deps.process ? deps.process : (typeof process !== "undefined" ? process : null);
    var resolved = String(filePath || "");
    if (!resolved || !pathRef || !pathRef.resolve) {
      return resolved;
    }
    resolved = pathRef.resolve(resolved);
    if (processRef && processRef.platform === "win32") {
      resolved = resolved.toLowerCase();
    }
    return resolved.replace(/[\\\/]+$/, "");
  }

  function pathInsideDirectory(filePath, dirPath, deps) {
    var pathRef = deps && deps.path;
    var file = canonicalPath(filePath, deps || {});
    var dir = canonicalPath(dirPath, deps || {});
    var sep = pathRef && pathRef.sep ? pathRef.sep : "/";
    return !!file && !!dir && (file === dir || file.indexOf(dir + sep) === 0);
  }

  function codexGeneratedImagesDir(deps) {
    var pathRef = deps && deps.path;
    var processRef = deps && deps.process ? deps.process : (typeof process !== "undefined" ? process : null);
    var env = processRef && processRef.env ? processRef.env : {};
    if (!pathRef || !pathRef.join) {
      return "";
    }
    if (env.CODEX_HOME) {
      return pathRef.join(env.CODEX_HOME, "generated_images");
    }
    if (env.USERPROFILE) {
      return pathRef.join(env.USERPROFILE, ".codex", "generated_images");
    }
    if (env.HOME) {
      return pathRef.join(env.HOME, ".codex", "generated_images");
    }
    return "";
  }

  function appServerAllowedRoots(options, deps) {
    var roots = [];
    var outputDirectory = options && options.outputDirectory ? options.outputDirectory : "";
    var generatedImages = codexGeneratedImagesDir(deps || {});
    if (outputDirectory) {
      roots.push(outputDirectory);
    }
    if (generatedImages) {
      roots.push(generatedImages);
    }
    return roots;
  }

  function existingNonEmptyFile(fsRef, filePath) {
    var stat;
    if (!filePath || !fsRef || !fsRef.existsSync || !fsRef.existsSync(filePath)) {
      return false;
    }
    if (!fsRef.statSync) {
      return true;
    }
    try {
      stat = fsRef.statSync(filePath);
      return !!(stat && stat.size > 0);
    } catch (_) {
      return false;
    }
  }

  function safeSavedImagePath(savedPath, options, deps) {
    var fsRef = deps && deps.fs;
    var roots = appServerAllowedRoots(options || {}, deps || {});
    var i;
    for (i = 0; i < roots.length; i += 1) {
      if (pathInsideDirectory(savedPath, roots[i], deps || {})) {
        if (!existingNonEmptyFile(fsRef, savedPath)) {
          throw new Error("Codex app-server imageGeneration savedPath was not found or was empty.");
        }
        return savedPath;
      }
    }
    throw new Error("Codex app-server imageGeneration savedPath is outside allowed roots.");
  }

  function decodeImagegenResult(result, outputPath, options, deps) {
    var fsRef = deps && deps.fs;
    var pathRef = deps && deps.path;
    var BufferRef = deps && deps.Buffer ? deps.Buffer : (typeof Buffer !== "undefined" ? Buffer : null);
    var text = String(result || "");
    var commaIndex;
    var buffer;
    if (!outputPath || !pathInsideDirectory(outputPath, options && options.outputDirectory, deps || {})) {
      throw new Error("Codex app-server outputPath is outside the managed output directory.");
    }
    if (!fsRef || !fsRef.writeFileSync || !pathRef || !pathRef.dirname) {
      throw new Error("Codex app-server imageGeneration result needs filesystem access.");
    }
    commaIndex = text.indexOf(",");
    if (/^data:image\//i.test(text) && commaIndex >= 0) {
      text = text.slice(commaIndex + 1);
    }
    if (!text.trim()) {
      throw new Error("Codex app-server imageGeneration result was empty.");
    }
    if (!BufferRef || !BufferRef.from) {
      throw new Error("Codex app-server imageGeneration result needs Buffer support.");
    }
    buffer = BufferRef.from(text.replace(/\s+/g, ""), "base64");
    if (!buffer || !buffer.length) {
      throw new Error("Codex app-server imageGeneration result could not be decoded.");
    }
    if (fsRef.mkdirSync) {
      try {
        fsRef.mkdirSync(pathRef.dirname(outputPath), { recursive: true });
      } catch (_) {}
    }
    fsRef.writeFileSync(outputPath, buffer);
    if (!existingNonEmptyFile(fsRef, outputPath)) {
      throw new Error("Codex app-server decoded image file was empty.");
    }
    return outputPath;
  }

  function materializeImagegenItem(item, options, deps) {
    var fsRef = deps && deps.fs;
    var outputPath = options && options.outputPath ? options.outputPath : "";
    var savedPath = item && item.savedPath ? String(item.savedPath) : "";
    var safePath;
    if (!item || item.type !== "imageGeneration") {
      throw new Error("Codex app-server did not return an imageGeneration item.");
    }
    if (savedPath) {
      safePath = safeSavedImagePath(savedPath, options || {}, deps || {});
      if (pathInsideDirectory(safePath, options && options.outputDirectory, deps || {})) {
        return safePath;
      }
      if (!fsRef || !fsRef.copyFileSync) {
        throw new Error("Codex app-server savedPath copy needs filesystem access.");
      }
      if (!outputPath || !pathInsideDirectory(outputPath, options && options.outputDirectory, deps || {})) {
        throw new Error("Codex app-server outputPath is outside the managed output directory.");
      }
      fsRef.copyFileSync(safePath, outputPath);
      if (!existingNonEmptyFile(fsRef, outputPath)) {
        throw new Error("Codex app-server copied image file was empty.");
      }
      return outputPath;
    }
    return decodeImagegenResult(item.result, outputPath, options || {}, deps || {});
  }

  function parseAppServerMessages(buffer) {
    var messages = [];
    var rest = String(buffer || "");
    var headerMatch;
    var length;
    var body;
    var index;
    var line;
    while (rest) {
      headerMatch = rest.match(/^Content-Length:\s*(\d+)\r?\n\r?\n/i);
      if (headerMatch) {
        length = Number(headerMatch[1]);
        if (!length || rest.length < headerMatch[0].length + length) {
          break;
        }
        body = rest.slice(headerMatch[0].length, headerMatch[0].length + length);
        rest = rest.slice(headerMatch[0].length + length);
        try {
          messages.push(JSON.parse(body));
        } catch (_) {}
        continue;
      }
      index = rest.indexOf("\n");
      if (index < 0) {
        break;
      }
      line = rest.slice(0, index).trim();
      rest = rest.slice(index + 1);
      if (!line) {
        continue;
      }
      try {
        messages.push(JSON.parse(line));
      } catch (_) {}
    }
    return { messages: messages, rest: rest };
  }

  function appServerWriteMessage(child, message) {
    if (child && child.stdin && child.stdin.write) {
      child.stdin.write(JSON.stringify(message) + "\n", "utf8");
    }
  }

  function appServerResultMessage(id, message) {
    return message && message.id === id && Object.prototype.hasOwnProperty.call(message, "result");
  }

  function appServerErrorMessage(id, message) {
    return message && message.id === id && Object.prototype.hasOwnProperty.call(message, "error");
  }

  function summarizeAppServerMessage(message) {
    var copy;
    try {
      copy = JSON.parse(JSON.stringify(message || {}));
      if (copy.params && copy.params.item && copy.params.item.type === "imageGeneration" && copy.params.item.result) {
        copy.params.item.result = "[base64:" + String(copy.params.item.result).length + "]";
      }
      if (copy.result && copy.result.item && copy.result.item.type === "imageGeneration" && copy.result.item.result) {
        copy.result.item.result = "[base64:" + String(copy.result.item.result).length + "]";
      }
      return redactSensitiveText(JSON.stringify(copy));
    } catch (_) {
      return redactSensitiveText(String(message || ""));
    }
  }

  function runCodexImagegenAppServer(runner, payloadOptions, options, deps) {
    deps = deps || {};
    options = options || {};
    payloadOptions = payloadOptions || {};
    return new Promise(function (resolve, reject) {
      var childProcess = deps.childProcess;
      var fsRef = deps.fs;
      var command = runner && runner.command ? runner.command : "";
      var args = buildCodexAppServerArgs();
      var cwd = options.cwd || payloadOptions.cwd || undefined;
      var timeoutMs = options.timeoutMs || CODEX_TIMEOUT_MS;
      var softTimeoutMs = options.softTimeoutMs || 0;
      var outputPath = payloadOptions.outputPath || options.outputPath || "";
      var outputDirectory = payloadOptions.outputDirectory || options.outputDirectory || "";
      var sourceFramePath = payloadOptions.sourceFramePath || options.sourceFramePath || "";
      var referenceImages = cleanReferenceImages(payloadOptions.referenceImages);
      var prompt = buildImagegenAppServerPrompt(payloadOptions);
      var spawnResult;
      var child;
      var done = false;
      var softTimedOut = false;
      var timer;
      var softTimer;
      var stdout = "";
      var stderr = "";
      var eventTail = "";
      var stdoutRest = "";
      var initialized = false;
      var threadStarted = false;
      var threadId = "";
      var imageItem = null;
      var requestIds = { initialize: 1, threadStart: 2, turnStart: 3 };

      if (!childProcess || !childProcess.spawn) {
        reject(new Error("CEP Node 프로세스 실행을 사용할 수 없습니다."));
        return;
      }
      if (!command) {
        reject(new Error("Codex CLI 확인 필요"));
        return;
      }

      function finish(error, result) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        clearTimeout(softTimer);
        cleanupWindowsBatchWrapper(spawnResult && spawnResult.batchWrapper, fsRef);
        if (options.cancelToken) {
          options.cancelToken.child = null;
        }
        if (child && typeof child.kill === "function") {
          try {
            child.kill();
          } catch (_) {}
        }
        if (error) {
          reject(error);
          return;
        }
        resolve(result);
      }

      function fail(message) {
        finish(new Error(message + (eventTail ? " (" + tailText(eventTail, 600) + ")" : "")));
      }

      function writeTurnStart() {
        var input = [{ type: "localImage", path: sourceFramePath }];
        var seenPaths = {};
        var i;
        var referencePath;
        seenPaths[String(sourceFramePath || "").toLowerCase()] = true;
        for (i = 0; i < referenceImages.length; i += 1) {
          referencePath = String(referenceImages[i].path || "");
          if (referencePath && !seenPaths[referencePath.toLowerCase()]) {
            seenPaths[referencePath.toLowerCase()] = true;
            input.push({ type: "localImage", path: referencePath });
          }
        }
        referencePath = String(payloadOptions.referenceThumbnailPath || "");
        if (referencePath && !seenPaths[referencePath.toLowerCase()]) {
          input.push({ type: "localImage", path: referencePath });
        }
        input.push({ type: "text", text: prompt, text_elements: [] });
        appServerWriteMessage(child, {
          id: requestIds.turnStart,
          method: "turn/start",
          params: {
            threadId: threadId,
            input: input,
            cwd: cwd || null,
            runtimeWorkspaceRoots: cwd ? [cwd] : null,
            approvalPolicy: "never",
            sandboxPolicy: { type: "workspaceWrite", writableRoots: outputDirectory ? [outputDirectory] : [], networkAccess: true, excludeTmpdirEnvVar: false, excludeSlashTmp: false }
          }
        });
      }

      function handleMessage(message) {
        var output;
        var item;
        eventTail = appendLimitedText(eventTail, summarizeAppServerMessage(message) + "\n", 16 * 1024);
        if (appServerErrorMessage(requestIds.initialize, message) ||
            appServerErrorMessage(requestIds.threadStart, message) ||
            appServerErrorMessage(requestIds.turnStart, message)) {
          fail("Codex app-server imageGeneration request failed");
          return;
        }
        if (message && message.method === "error") {
          fail("Codex app-server returned an error");
          return;
        }
        if (!initialized && appServerResultMessage(requestIds.initialize, message)) {
          initialized = true;
          appServerWriteMessage(child, { method: "initialized" });
          appServerWriteMessage(child, {
            id: requestIds.threadStart,
            method: "thread/start",
            params: {
              cwd: cwd || null,
              runtimeWorkspaceRoots: cwd ? [cwd] : null,
              approvalPolicy: "never",
              sandbox: "workspace-write",
              ephemeral: true,
              multiAgentMode: "none"
            }
          });
          return;
        }
        if (!threadStarted && appServerResultMessage(requestIds.threadStart, message)) {
          threadStarted = true;
          threadId = message.result && message.result.thread && message.result.thread.id ? String(message.result.thread.id) : "";
          if (!threadId) {
            fail("Codex app-server did not return a thread id");
            return;
          }
          writeTurnStart();
          return;
        }
        if (message && message.method === "item/completed") {
          item = message.params && message.params.item;
          if (item && item.type === "imageGeneration") {
            imageItem = item;
            try {
              output = materializeImagegenItem(imageItem, {
                outputPath: outputPath,
                outputDirectory: outputDirectory
              }, deps || {});
            } catch (error) {
              fail(error && error.message ? error.message : "Codex app-server imageGeneration artifact could not be materialized");
              return;
            }
            finish(null, {
              stdout: JSON.stringify({
                ok: true,
                outputPath: output,
                sourceFramePath: sourceFramePath,
                promptUsed: prompt,
                notes: ["codex app-server imageGeneration"]
              }),
              stderr: stderr,
              code: 0,
              outputFile: outputPath,
              appServer: true,
              eventTail: eventTail,
              softTimedOut: softTimedOut
            });
          }
          return;
        }
        if (message && message.method === "turn/completed" && !imageItem) {
          fail("Codex app-server completed without an imageGeneration artifact");
        }
      }

      try {
        spawnResult = spawnCodexChild(command, args, cwd, deps);
        child = spawnResult.child;
      } catch (error) {
        reject(new Error(failureMessage(error, "", "")));
        return;
      }

      if (options.cancelToken) {
        options.cancelToken.child = child;
        options.cancelToken.deps = deps;
      }

      if (softTimeoutMs > 0 && softTimeoutMs < timeoutMs) {
        softTimer = setTimeout(function () {
          if (done) {
            return;
          }
          softTimedOut = true;
          if (typeof options.onSoftTimeout === "function") {
            options.onSoftTimeout({
              stdout: redactSensitiveText(stdout),
              stderr: redactSensitiveText(stderr),
              eventTail: tailText(eventTail, 1200),
              args: args
            });
          }
        }, softTimeoutMs);
      }

      timer = setTimeout(function () {
        killCodexProcessTree(child, deps);
        fail("Codex app-server imageGeneration timed out");
      }, timeoutMs);

      if (child.stdout) {
        child.stdout.on("data", function (chunk) {
          var parsed;
          var messages;
          var i;
          var text = String(chunk || "");
          stdout += text;
          if (typeof options.onStdout === "function") {
            options.onStdout(redactSensitiveText(text));
          }
          parsed = parseAppServerMessages(stdoutRest + text);
          stdoutRest = parsed.rest;
          messages = parsed.messages || [];
          for (i = 0; i < messages.length; i += 1) {
            handleMessage(messages[i]);
          }
        });
      }
      if (child.stderr) {
        child.stderr.on("data", function (chunk) {
          var text = String(chunk || "");
          stderr = appendLimitedText(stderr, text, 512 * 1024);
          if (typeof options.onStderr === "function") {
            options.onStderr(redactSensitiveText(text));
          }
        });
      }
      child.on("error", function (error) {
        finish(new Error(failureMessage(error, stderr, stdout)));
      });
      child.on("close", function (code) {
        if (done) {
          return;
        }
        fail("Codex app-server exited before imageGeneration completed: " + code);
      });

      appServerWriteMessage(child, {
        id: requestIds.initialize,
        method: "initialize",
        params: {
          clientInfo: { name: "TF agent Premiere Pro", version: "0" },
          capabilities: {}
        }
      });
    });
  }

  function runCodexCli(runner, prompt, options, deps) {
    deps = deps || {};
    return new Promise(function (resolve, reject) {
      var childProcess = deps.childProcess;
      var fsRef = deps.fs;
      var processRef = deps.process || (typeof process !== "undefined" ? process : null);
      var command = runner && runner.command ? runner.command : "";
      var args = buildCodexExecArgs(options || {});
      var cwd = options && options.cwd ? options.cwd : undefined;
      var timeoutMs = options && options.timeoutMs ? options.timeoutMs : CODEX_TIMEOUT_MS;
      var softTimeoutMs = options && options.softTimeoutMs ? options.softTimeoutMs : 0;
      var outputFile = options && options.outputFile ? options.outputFile : "";
      var child;
      var done = false;
      var softTimedOut = false;
      var stdout = "";
      var stderr = "";
      var timer;
      var softTimer;
      var spawnResult = null;

      if (!childProcess || !childProcess.spawn) {
        reject(new Error("CEP Node 프로세스 실행을 사용할 수 없습니다."));
        return;
      }
      if (!command) {
        reject(new Error("Codex CLI 확인 필요"));
        return;
      }

      try {
        prepareOutputFile(fsRef, outputFile);
      } catch (error) {
        reject(new Error("Codex 결과 파일을 초기화할 수 없습니다: " + failureDetail(error, "", "")));
        return;
      }

      function finish(error, result) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        clearTimeout(softTimer);
        cleanupWindowsBatchWrapper(spawnResult && spawnResult.batchWrapper, fsRef);
        if (options && options.cancelToken) {
          options.cancelToken.child = null;
        }
        if (error) {
          reject(error);
          return;
        }
        resolve(result);
      }

      try {
        spawnResult = spawnCodexChild(command, args, cwd, deps);
        child = spawnResult.child;
      } catch (error) {
        cleanupWindowsBatchWrapper(spawnResult && spawnResult.batchWrapper, fsRef);
        reject(new Error(failureMessage(error, "", "")));
        return;
      }

      if (options && options.cancelToken) {
        options.cancelToken.child = child;
        options.cancelToken.deps = deps;
      }

      if (softTimeoutMs > 0 && softTimeoutMs < timeoutMs) {
        softTimer = setTimeout(function () {
          if (done) {
            return;
          }
          softTimedOut = true;
          if (options && typeof options.onSoftTimeout === "function") {
            options.onSoftTimeout({
              stdout: redactSensitiveText(stdout),
              stderr: redactSensitiveText(stderr),
              outputFile: outputFile,
              args: args
            });
          }
        }, softTimeoutMs);
      }

      timer = setTimeout(function () {
        var recoveredOutput = readCompletedOutputFile(fsRef, outputFile);
        killCodexProcessTree(child, deps);
        if (recoveredOutput) {
          finish(null, {
            stdout: recoveredOutput,
            stderr: stderr,
            code: null,
            outputFile: outputFile,
            args: args,
            softTimedOut: softTimedOut,
            outputRecoveredAfterTimeout: true
          });
          return;
        }
        finish(new Error("Codex CLI 실행 시간이 초과되었습니다"));
      }, timeoutMs);

      child.stdout.on("data", function (chunk) {
        stdout += String(chunk || "");
        if (options && typeof options.onStdout === "function") {
          options.onStdout(redactSensitiveText(String(chunk || "")));
        }
      });
      child.stderr.on("data", function (chunk) {
        stderr = appendLimitedText(stderr, chunk, 512 * 1024);
        if (options && typeof options.onStderr === "function") {
          options.onStderr(redactSensitiveText(String(chunk || "")));
        }
      });
      child.on("error", function (error) {
        finish(new Error(failureMessage(error, stderr, stdout)));
      });
      child.on("close", function (code) {
        if (code !== 0) {
          finish(new Error(failureMessage(new Error("exit " + code), stderr, stdout)));
          return;
        }
        stdout = readCompletedOutputFile(fsRef, outputFile) || stdout;
        finish(null, { stdout: stdout, stderr: stderr, code: code, outputFile: outputFile, args: args, softTimedOut: softTimedOut });
      });
      if (child.stdin) {
        child.stdin.end(String(prompt || ""), "utf8");
      }
    });
  }

  function cancelRun(cancelToken) {
    if (!cancelToken || !cancelToken.child) {
      return false;
    }
    if (!killCodexProcessTree(cancelToken.child, cancelToken.deps || {})) {
      return false;
    }
    cancelToken.child = null;
    return true;
  }

  var api = {
    CODEX_TIMEOUT_MS: CODEX_TIMEOUT_MS,
    CODEX_MODEL: CODEX_MODEL,
    CODEX_REASONING_EFFORT: CODEX_REASONING_EFFORT,
    MAX_CODEX_IMAGE_ATTACHMENTS: MAX_CODEX_IMAGE_ATTACHMENTS,
    buildCodexExecArgs: buildCodexExecArgs,
    buildCodexAppServerArgs: buildCodexAppServerArgs,
    buildImagegen2Prompt: buildImagegen2Prompt,
    buildImagegenAppServerPrompt: buildImagegenAppServerPrompt,
    buildThumbnailUserRequest: buildThumbnailUserRequest,
    findCodexRunner: findCodexRunner,
    checkCodexConnection: checkCodexConnection,
    failureMessage: failureMessage,
    readCompletedOutputFile: readCompletedOutputFile,
    runCodexImagegenAppServer: runCodexImagegenAppServer,
    runCodexCli: runCodexCli,
    cancelRun: cancelRun
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TFAgentCodexAdapter = api;
})(typeof window !== "undefined" ? window : globalThis);
