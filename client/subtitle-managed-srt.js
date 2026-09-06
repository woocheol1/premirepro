(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSubtitleManagedSrt = api;
  }
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function managedError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
  }

  function safePart(value, fallback) {
    var text = String(value || "").trim()
      .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[-. ]+|[-. ]+$/g, "");
    return (text || fallback || "sequence").slice(0, 80);
  }

  function managedSrtPath(projectPath, sequenceName, pathApi) {
    var normalized = String(projectPath || "").trim();
    var projectBase;
    if (!normalized) {
      throw managedError("TIMELINE_SRT_PROJECT_UNSAVED", "Premiere 프로젝트를 먼저 저장하세요.");
    }
    projectBase = pathApi.basename(normalized, pathApi.extname(normalized));
    return pathApi.join(
      pathApi.dirname(normalized),
      safePart(projectBase, "project") + "__" + safePart(sequenceName, "sequence") + "__timeline-captions.srt"
    );
  }

  function fileSignature(stat) {
    if (!stat) {
      return null;
    }
    return {
      size: Number(stat.size || 0),
      mtimeMs: Number(stat.mtimeMs || (stat.mtime && stat.mtime.getTime()) || 0)
    };
  }

  function signatureChanged(before, after) {
    if (!after || after.size <= 0) {
      return false;
    }
    if (!before) {
      return true;
    }
    return before.size !== after.size || before.mtimeMs !== after.mtimeMs;
  }

  function normalizeSrtText(value) {
    return String(value || "").replace(/^\uFEFF/, "");
  }

  function waitForSrtChange(fsApi, filePath, beforeSignature, options) {
    var settings = options || {};
    var intervalMs = Math.max(20, Number(settings.intervalMs || 750));
    var settleMs = Math.max(intervalMs, Number(settings.settleMs || intervalMs));
    var timeoutMs = Math.max(intervalMs, Number(settings.timeoutMs || 120000));
    var settled = false;
    var resolvePromise;
    var rejectPromise;
    var listener;
    var timeoutTimer;
    var settleTimer;

    function finish(error, result) {
      if (settled) {
        return;
      }
      settled = true;
      if (timeoutTimer) {
        clearTimeout(timeoutTimer);
      }
      if (settleTimer) {
        clearTimeout(settleTimer);
      }
      fsApi.unwatchFile(filePath, listener);
      if (error) {
        rejectPromise(error);
      } else {
        resolvePromise(result);
      }
    }

    function scheduleStable(candidate) {
      if (settleTimer) {
        clearTimeout(settleTimer);
      }
      settleTimer = setTimeout(function () {
        var current;
        try {
          current = fileSignature(fsApi.statSync(filePath));
        } catch (error) {
          if (!error || error.code !== "ENOENT") {
            finish(error);
          }
          return;
        }
        if (!signatureChanged(beforeSignature, current)) {
          return;
        }
        if (current.size === candidate.size && current.mtimeMs === candidate.mtimeMs) {
          finish(null, { path: filePath, signature: current });
          return;
        }
        scheduleStable(current);
      }, settleMs);
    }

    var promise = new Promise(function (resolve, reject) {
      resolvePromise = resolve;
      rejectPromise = reject;
    });

    listener = function (current) {
      var signature = fileSignature(current);
      if (signatureChanged(beforeSignature, signature)) {
        scheduleStable(signature);
      }
    };

    fsApi.watchFile(filePath, { interval: intervalMs }, listener);
    timeoutTimer = setTimeout(function () {
      finish(managedError(
        "TIMELINE_SRT_WAIT_TIMEOUT",
        "관리 SRT 내보내기 대기 시간이 초과되었습니다."
      ));
    }, timeoutMs);

    return {
      promise: promise,
      cancel: function () {
        finish(managedError(
          "TIMELINE_SRT_WAIT_CANCELLED",
          "관리 SRT 내보내기 대기를 취소했습니다."
        ));
      }
    };
  }

  return {
    managedSrtPath: managedSrtPath,
    fileSignature: fileSignature,
    signatureChanged: signatureChanged,
    normalizeSrtText: normalizeSrtText,
    waitForSrtChange: waitForSrtChange
  };
}));
