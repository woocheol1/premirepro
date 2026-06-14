(function (root) {
  "use strict";

  var CODEX_TIMEOUT_MS = 8 * 60 * 1000;

  function appendLimitedText(current, chunk, maxLength) {
    var next = String(current || "") + String(chunk || "");
    var max = maxLength || 1024 * 1024;
    return next.length > max ? next.slice(next.length - max) : next;
  }

  function quoteWindowsCmdArg(value) {
    var text = String(value || "");
    if (!/[ \t"&<>|^%]/.test(text)) {
      return text;
    }
    return "\"" + text.replace(/"/g, "\\\"") + "\"";
  }

  function windowsCmdLine(command, args) {
    return [command].concat(args || []).map(quoteWindowsCmdArg).join(" ");
  }

  function buildCodexExecArgs(options) {
    var args = [
      "exec",
      "--skip-git-repo-check",
      "--ephemeral",
      "--ignore-rules",
      "--sandbox",
      options && options.sandbox ? options.sandbox : "read-only",
      "--color",
      "never"
    ];
    if (options && options.outputSchema) {
      args.push("--output-schema", options.outputSchema);
    }
    if (options && options.outputFile) {
      args.push("--output-last-message", options.outputFile);
    }
    if (options && options.cwd) {
      args.push("-C", options.cwd);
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
      outputDirectory: String(options && options.outputDirectory ? options.outputDirectory : "")
    };
    return [
      "You are running in Codex CLI for the Premiere Pro CEP extension TF agent.",
      "Use imagegen2 to edit the provided source frame image. Do not create a placeholder, copy, or empty file.",
      "Write the generated PNG exactly to payload.outputPath. The source image must remain unchanged.",
      "Return JSON only, with this schema:",
      "{\"ok\":true,\"outputPath\":\"\",\"sourceFramePath\":\"\",\"promptUsed\":\"\",\"notes\":[]}",
      "If imagegen2 cannot produce the requested file, return {\"ok\":false,\"outputPath\":\"\",\"sourceFramePath\":\"" + payload.sourceFramePath.replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\",\"promptUsed\":\"\",\"notes\":[\"reason\"]}.",
      "Payload:",
      JSON.stringify(payload, null, 2)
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
    var configured = readConfiguredCodexPath(deps || {});
    if (env.CODEX_BIN) {
      candidates.push(env.CODEX_BIN);
    }
    found = typeof firstCommandPath === "function" ? firstCommandPath("codex") : "";
    if (found) {
      candidates.push(found);
    }
    if (env.APPDATA && pathRef && pathRef.join) {
      candidates.push(pathRef.join(env.APPDATA, "npm", "codex.cmd"));
      candidates.push(pathRef.join(env.APPDATA, "npm", "codex.CMD"));
    }
    if (env.LOCALAPPDATA && pathRef && pathRef.join) {
      candidates.push(pathRef.join(env.LOCALAPPDATA, "Programs", "codex", "codex.cmd"));
    }
    if (env.ProgramFiles && pathRef && pathRef.join) {
      candidates.push(pathRef.join(env.ProgramFiles, "nodejs", "codex.cmd"));
    }
    if (configured) {
      candidates.push(configured);
    }
    candidates.push("codex");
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
      return {
        command: command,
        label: /codex\.cmd$/i.test(command) ? "codex.cmd" : "codex"
      };
    }
    return null;
  }

  function tailText(text, maxLength) {
    var value = String(text || "").replace(/\u001b\[[0-9;]*m/g, "").replace(/\s+/g, " ").trim();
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
        if (processRef && processRef.platform === "win32" && /\.cmd$/i.test(command)) {
          child = childProcess.spawn("cmd.exe", ["/d", "/s", "/c", windowsCmdLine(command, args)], {
            cwd: cwd,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true,
            windowsVerbatimArguments: false
          });
        } else {
          child = childProcess.spawn(command, args, {
            cwd: cwd,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true
          });
        }
      } catch (error) {
        reject(new Error(failureMessage(error, "", "")));
        return;
      }

      if (options && options.cancelToken) {
        options.cancelToken.child = child;
      }

      if (softTimeoutMs > 0 && softTimeoutMs < timeoutMs) {
        softTimer = setTimeout(function () {
          if (done) {
            return;
          }
          softTimedOut = true;
          if (options && typeof options.onSoftTimeout === "function") {
            options.onSoftTimeout({
              stdout: stdout,
              stderr: stderr,
              outputFile: outputFile,
              args: args
            });
          }
        }, softTimeoutMs);
      }

      timer = setTimeout(function () {
        var recoveredOutput = readCompletedOutputFile(fsRef, outputFile);
        try {
          child.kill();
        } catch (_) {}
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
        stdout = appendLimitedText(stdout, chunk, 2 * 1024 * 1024);
        if (options && typeof options.onStdout === "function") {
          options.onStdout(String(chunk || ""));
        }
      });
      child.stderr.on("data", function (chunk) {
        stderr = appendLimitedText(stderr, chunk, 512 * 1024);
        if (options && typeof options.onStderr === "function") {
          options.onStderr(String(chunk || ""));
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
    try {
      cancelToken.child.kill();
      cancelToken.child = null;
      return true;
    } catch (_) {
      return false;
    }
  }

  var api = {
    CODEX_TIMEOUT_MS: CODEX_TIMEOUT_MS,
    buildCodexExecArgs: buildCodexExecArgs,
    buildImagegen2Prompt: buildImagegen2Prompt,
    findCodexRunner: findCodexRunner,
    failureMessage: failureMessage,
    readCompletedOutputFile: readCompletedOutputFile,
    runCodexCli: runCodexCli,
    cancelRun: cancelRun
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TFAgentCodexAdapter = api;
})(typeof window !== "undefined" ? window : globalThis);
