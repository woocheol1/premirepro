(function (root) {
  "use strict";

  function create(options) {
    var doc = options.document;
    var fsRef = options.fs;
    var pathRef = options.path;
    var adapter = options.codexAdapter;
    var runtime = options.runtime;
    var maskEditor = options.maskEditor;
    var edgeRefiner = options.edgeRefiner;
    var BufferRef = typeof Buffer !== "undefined" ? Buffer : require("buffer").Buffer;
    var sourcePath = "";
    var result = null;
    var busy = false;
    var runner = null;
    var qualityMode = "precision";
    var selectionMode = "brush";
    var cancelToken = null;
    var cancelRequested = false;
    var progressTimer = null;
    var activeProgressPath = "";
    var lastProgressPercent = 0;
    var ids = ["utilityCutoutPanel", "cutoutFileInput", "chooseCutoutFileButton", "captureCutoutFrameButton", "cutoutDropZone", "cutoutOriginalPreview", "cutoutOriginalEmpty", "cutoutOriginalName", "cutoutResultPreview", "cutoutResultEmpty", "cutoutResultMeta", "cutoutDurationInput", "runCutoutButton", "addCutoutToTimelineButton", "cutoutEngineStatus", "cutoutCodexStatus", "cutoutStatus", "cutoutQualityPrecisionButton", "cutoutQualityFastButton", "cutoutUseBrushCheck", "cutoutProgressBar", "cutoutProgressFill", "cutoutProgressPercent", "cutoutProgressMessage", "cutoutOpenSettingsButton"];
    var els = {};

    function fileUrl(filePath) {
      var clean = String(filePath || "").replace(/\\/g, "/");
      if (/^[A-Za-z]:\//.test(clean)) {
        var drive = clean.slice(0, 2);
        var rest = clean.slice(2);
        return "file:///" + drive + rest.split("/").map(function (segment) {
          return encodeURIComponent(decodeURIComponent(segment));
        }).join("/");
      }
      return encodeURI("file:///" + clean.replace(/^\/+/, ""));
    }

    function setStatus(message, error) {
      els.cutoutStatus.__tfAgentRuntimeError = null;
      if (root.TFAgentI18n) { root.TFAgentI18n.setRuntimeError(els.cutoutStatus, message); }
      else { els.cutoutStatus.textContent = message; }
      els.cutoutStatus.setAttribute("role", error ? "alert" : "status");
      els.cutoutStatus.setAttribute("aria-live", error ? "assertive" : "polite");
      els.cutoutStatus.classList.toggle("error", !!error);
    }

    function setBadge(element, label, state) {
      element.textContent = label;
      element.className = "cutout-status-badge " + state;
    }

    function setStage(name, state, detail) {
      var stage = doc.querySelector('[data-cutout-stage="' + name + '"]');
      if (!stage) return;
      stage.className = "cutout-stage " + state;
      if (detail) stage.querySelector("small").textContent = detail;
    }

    function resetStages() {
      Array.prototype.forEach.call(doc.querySelectorAll("[data-cutout-stage]"), function (stage) {
        stage.className = "cutout-stage pending";
      });
    }

    function canRun() {
      return !!sourcePath && (selectionMode === "automatic" || maskEditor.hasSelection());
    }

    function setProgress(progress) {
      if (!progress || progress.version !== 1 || !isFinite(Number(progress.percent))) return;
      var percent = Math.max(lastProgressPercent, Math.max(0, Math.min(100, Math.round(Number(progress.percent)))));
      var region = Number(progress.totalRegions) > 0 ? " · 객체 " + Number(progress.currentRegion || 0) + "/" + Number(progress.totalRegions) : "";
      var prefix = progress.selectionMode === "automatic" ? "자동 선택" : "브러시 선택";
      lastProgressPercent = percent;
      els.cutoutProgressBar.setAttribute("aria-valuenow", String(percent));
      els.cutoutProgressFill.style.width = percent + "%";
      els.cutoutProgressPercent.textContent = percent + "%";
      var errorDetail = progress.stage === "error" ? String(progress.errorDetail || "").trim() : "";
      els.cutoutProgressMessage.textContent = prefix + region + " · " + String(errorDetail || progress.message || "처리 중");
      els.cutoutProgressBar.classList.toggle("complete", progress.stage === "complete");
      els.cutoutProgressBar.classList.toggle("error", progress.stage === "error");
      if (progress.stage === "verification") setStage("alpha", "active", progress.message);
      else if (progress.stage === "complete") {
        setStage("process", "complete", "정밀 누끼 처리 완료");
        setStage("alpha", "complete", "RGBA 알파 채널 검증 완료");
      } else if (progress.stage === "error") {
        setStage("process", "error", String(errorDetail || progress.errorStep || "처리 실패"));
      } else if (progress.stage !== "cancelled") {
        setStage("process", "active", String(progress.message || "누끼 처리 중"));
      }
    }

    function resetProgress() {
      lastProgressPercent = 0;
      setProgress({ version: 1, stage: "modelPreparation", percent: 0, selectionMode: selectionMode, message: "작업 준비" });
      els.cutoutProgressBar.classList.remove("complete", "error");
    }

    function pollProgress() {
      if (!activeProgressPath || !fsRef.existsSync(activeProgressPath)) return null;
      try {
        var progress = JSON.parse(fsRef.readFileSync(activeProgressPath, "utf8"));
        setProgress(progress);
        return progress;
      } catch (_) { return null; }
    }

    function startProgressPolling(progressPath) {
      activeProgressPath = progressPath;
      pollProgress();
      progressTimer = setInterval(pollProgress, 250);
    }

    function stopProgressPolling(readFinal) {
      if (progressTimer) clearInterval(progressTimer);
      progressTimer = null;
      if (readFinal) pollProgress();
      activeProgressPath = "";
    }

    function updateModeControls() {
      var precision = qualityMode === "precision";
      var brush = selectionMode === "brush";
      els.cutoutQualityPrecisionButton.classList.toggle("active", precision);
      els.cutoutQualityPrecisionButton.setAttribute("aria-pressed", precision ? "true" : "false");
      els.cutoutQualityFastButton.classList.toggle("active", !precision);
      els.cutoutQualityFastButton.setAttribute("aria-pressed", precision ? "false" : "true");
      els.cutoutUseBrushCheck.checked = brush;
      maskEditor.setSelectionEnabled(brush);
    }

    function setBusy(value) {
      busy = !!value;
      els.utilityCutoutPanel.setAttribute("aria-busy", busy ? "true" : "false");
      els.cutoutFileInput.disabled = busy;
      els.chooseCutoutFileButton.disabled = busy;
      els.captureCutoutFrameButton.disabled = busy;
      els.cutoutQualityPrecisionButton.disabled = busy;
      els.cutoutQualityFastButton.disabled = busy;
      els.cutoutUseBrushCheck.disabled = busy;
      els.runCutoutButton.disabled = busy ? false : !canRun();
      els.runCutoutButton.textContent = busy ? "취소" : "누끼 만들기";
      els.addCutoutToTimelineButton.disabled = busy || !result;
      maskEditor.setDisabled(busy);
      edgeRefiner.setDisabled(busy);
      updateModeControls();
    }

    function clearResult() {
      result = null;
      els.cutoutResultPreview.hidden = true;
      els.cutoutResultPreview.removeAttribute("src");
      edgeRefiner.clear();
      els.cutoutResultEmpty.hidden = false;
      els.cutoutResultMeta.textContent = "알파 검증 전";
      resetStages();
      resetProgress();
      setBusy(false);
    }

    function selectSource(filePath) {
      var extension = pathRef.extname(String(filePath || "")).toLowerCase();
      if (![".png", ".jpg", ".jpeg", ".webp"].includes(extension)) {
        setStatus("PNG, JPG, JPEG, WebP 이미지만 선택할 수 있습니다.", true);
        return;
      }
      if (!fsRef.existsSync(filePath)) {
        setStatus("선택한 이미지 파일을 찾을 수 없습니다.", true);
        return;
      }
      sourcePath = filePath;
      els.cutoutOriginalEmpty.hidden = true;
      els.cutoutOriginalName.textContent = pathRef.basename(filePath);
      clearResult();
      setStage("file", "complete", "원본 파일 확인 완료");
      setStatus(selectionMode === "brush" ? "남길 대상을 브러시로 칠하세요." : "자동 선택으로 전체 이미지에서 전경을 찾습니다.");
      maskEditor.loadSource(fileUrl(filePath)).catch(function (error) {
        sourcePath = "";
        els.cutoutOriginalEmpty.hidden = false;
        setStatus(error.message, true);
        setBusy(false);
      });
    }

    async function refreshStatus() {
      options.localRoot = runtime.resolveLocalRoot();
      var paths = runtime.paths();
      var missing = [];
      if (!fsRef.existsSync(paths.python)) missing.push("Python");
      var models = paths.models || { u2net: paths.model };
      if (qualityMode === "precision") {
        if (!models.samEncoder || !fsRef.existsSync(models.samEncoder)) missing.push("SAM 인코더");
        if (!models.samDecoder || !fsRef.existsSync(models.samDecoder)) missing.push("SAM 디코더");
        if (!models.birefnetGeneralLite || !fsRef.existsSync(models.birefnetGeneralLite)) missing.push("BiRefNet General Lite");
      } else if (!models.u2net || !fsRef.existsSync(models.u2net)) missing.push("U2Net 모델");
      if (!fsRef.existsSync(paths.worker)) missing.push("Worker 스크립트");
      var runtimeReady = missing.length === 0;
      setBadge(els.cutoutEngineStatus, runtimeReady ? (qualityMode === "precision" ? "정밀 모델 준비됨" : "빠른 모델 준비됨") : "누끼 모델 설치 필요", runtimeReady ? "ready" : "missing");
      els.cutoutOpenSettingsButton.hidden = runtimeReady;
      runner = adapter.findCodexRunner(options.codexDeps);
      if (!runner) {
        setBadge(els.cutoutCodexStatus, "Codex CLI 없음", "missing");
        return { runtimeReady: runtimeReady, codexReady: false, missing: missing, paths: paths };
      }
      setBadge(els.cutoutCodexStatus, "Codex 확인 중", "checking");
      var connection = await adapter.checkCodexConnection(runner, options.codexDeps);
      var connected = connection.status === "connected";
      setBadge(els.cutoutCodexStatus, connected ? "Codex CLI 연결됨" : "Codex 로그인 필요", connected ? "ready" : "missing");
      return { runtimeReady: runtimeReady, codexReady: connected, missing: missing, paths: paths };
    }

    async function captureCurrentFrame() {
      if (busy) return;
      setBusy(true);
      setStatus("현재 재생 헤드 프레임을 PNG로 가져오는 중입니다.");
      try {
        var stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 17);
        options.localRoot = runtime.resolveLocalRoot();
        var requestedPath = options.model.buildCapturePath(options.localRoot, stamp);
        fsRef.mkdirSync(pathRef.dirname(requestedPath), { recursive: true });
        var raw = await options.hostJsonCall("captureCurrentFrameImage", { outputPath: requestedPath }, 120000);
        var hostResult = options.parseHostResult(raw);
        if (!hostResult || !hostResult.ok) throw new Error(hostResult && hostResult.error ? hostResult.error : "현재 프레임 가져오기 실패");
        var data = hostResult.data || {};
        var capturedPath = String(data.sourceFramePath || data.path || requestedPath);
        if (!fsRef.existsSync(capturedPath)) throw new Error("캡처된 프레임 PNG를 찾을 수 없습니다.");
        selectSource(capturedPath);
        setStage("file", "complete", "현재 재생 헤드 프레임 캡처 완료");
        setStatus("현재 프레임을 가져왔습니다. 누끼 만들기를 실행하세요.");
      } catch (error) {
        setStatus("현재 프레임 가져오기 실패: " + error.message, true);
      }
      setBusy(false);
    }

    async function addToTimeline() {
      if (busy || !result) return;
      setBusy(true);
      setStage("timeline", "active", "Premiere에 PNG 추가 중");
      setStatus("검증된 PNG를 현재 재생 헤드에 추가하는 중입니다.");
      try {
        var activeOutputPath = result.outputPath;
        if (edgeRefiner.value() > 0) activeOutputPath = edgeRefiner.save(fsRef, result.refinedOutputPath, BufferRef);
        var payload = options.model.buildTimelinePayload({ outputPath: activeOutputPath, durationSeconds: els.cutoutDurationInput.value });
        var raw = await options.hostJsonCall("addLibraryAssetToTimeline", payload, 120000);
        var hostResult = options.parseHostResult(raw);
        if (!hostResult || !hostResult.ok) throw new Error(hostResult && hostResult.error ? hostResult.error : "Premiere 추가 실패");
        setStage("timeline", "complete", "현재 재생 헤드에 추가 완료");
        setStatus("누끼 PNG를 Premiere 타임라인에 추가했습니다.");
      } catch (error) {
        setStage("timeline", "error", "Premiere 추가 실패");
        setStatus("타임라인 추가 실패: " + error.message, true);
      }
      setBusy(false);
    }

    async function run() {
      if (busy) {
        if (cancelToken && !adapter.cancelRun(cancelToken)) {
          setStatus("누끼 프로세스를 중지하지 못했습니다. 잠시 후 다시 시도하세요.", true);
          return;
        }
        cancelRequested = true;
        setProgress({ version: 1, stage: "cancelled", percent: lastProgressPercent, selectionMode: selectionMode, message: "누끼 작업을 취소하는 중입니다." });
        setStage("process", "pending", "작업 취소 요청됨");
        setStatus("누끼 작업을 취소하는 중입니다.");
        return;
      }
      if (!canRun()) return;
      try { await root.TFAgentLicenseFeatureGuard.authorize(); }
      catch (error) { setStatus(error.message, true); return; }
      if (busy || !canRun()) { return; }
      cancelRequested = false;
      cancelToken = null;
      setBusy(true);
      resetProgress();
      setStage("process", "active", qualityMode === "precision" ? "정밀 누끼 모델 실행 중" : "빠른 U2Net 실행 중");
      setStatus((qualityMode === "precision" ? "정밀" : "빠른") + " 누끼 처리를 시작합니다.");
      try {
        var readiness = await refreshStatus();
        if (cancelRequested) return;
        if (!readiness.runtimeReady) {
          var detail = readiness.missing && readiness.missing.length ? " (" + readiness.missing.join(", ") + " 누락)" : "";
          throw new Error("설정 > 설치 상태에서 누끼 엔진을 확인하세요." + detail);
        }
        if (!readiness.codexReady) throw new Error("Codex CLI 설치와 로그인을 확인하세요.");
        var stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 17);
        var paths = readiness.paths || runtime.paths();
        options.localRoot = paths.localRoot || runtime.resolveLocalRoot();
        var outputs = options.model.buildOutputPaths(sourcePath, options.localRoot, stamp);
        fsRef.mkdirSync(outputs.directory, { recursive: true });
        fsRef.copyFileSync(sourcePath, outputs.sourceCopyPath);
        if (selectionMode === "brush") maskEditor.saveMask(fsRef, outputs.keepMaskPath, BufferRef, outputs.keepRegionsPath);
        var workerPath = runtime.prepareWorker(paths.worker, outputs.directory);
        var prompt = options.model.buildCodexPrompt({ pythonPath: paths.python, workerPath: workerPath, inputPath: outputs.sourceCopyPath, outputPath: outputs.outputPath, keepMaskPath: outputs.keepMaskPath, keepRegionsPath: outputs.keepRegionsPath, progressPath: outputs.progressPath, modelHome: paths.modelHome, qualityMode: qualityMode, selectionMode: selectionMode });
        cancelToken = {};
        startProgressPolling(outputs.progressPath);
        var codexRun = await adapter.runCodexCli(runner, prompt, {
          cwd: options.localRoot,
          additionalDirectories: [],
          outputFile: outputs.codexOutputPath,
          sandbox: "workspace-write",
          timeoutMs: 20 * 60 * 1000,
          cancelToken: cancelToken
        }, options.codexDeps);
        stopProgressPolling(!cancelRequested);
        if (cancelRequested) return;
        if (!fsRef.existsSync(outputs.outputPath) || !fsRef.existsSync(outputs.reportPath)) {
          var codexDetail = String(codexRun && codexRun.stdout ? codexRun.stdout : "").replace(/\s+/g, " ").trim().slice(0, 400);
          throw new Error("누끼 결과 또는 알파 검증 파일이 생성되지 않았습니다." + (codexDetail ? " Codex 응답: " + codexDetail : ""));
        }
        var report = options.model.parseVerificationReport(fsRef.readFileSync(outputs.reportPath, "utf8"));
        if (pathRef.resolve(report.outputPath) !== pathRef.resolve(outputs.outputPath)) throw new Error("검증 결과 경로가 요청한 출력과 다릅니다.");
        report.refinedOutputPath = outputs.refinedOutputPath;
        result = report;
        await edgeRefiner.loadResult("data:image/png;base64," + fsRef.readFileSync(report.outputPath).toString("base64"));
        els.cutoutResultEmpty.hidden = true;
        els.cutoutResultMeta.textContent = report.width + "×" + report.height + " · " + (report.qualityMode === "precision" ? "정밀" : "빠른") + " · 선택 " + report.selectedComponents + "개 · alpha " + report.alphaMin + "–" + report.alphaMax;
        setProgress({ version: 1, stage: "complete", percent: 100, selectionMode: selectionMode, message: "누끼 PNG 생성과 알파 검증이 완료되었습니다." });
        setStage("process", "complete", "누끼 처리 완료");
        setStage("alpha", "complete", "RGBA 알파 채널 검증 완료");
        setStatus(report.gpuFallbackReason ? "GPU fallback: " + report.gpuFallbackReason : "누끼 PNG 생성과 알파 검증이 완료되었습니다.");
      } catch (error) {
        if (cancelRequested) {
          setProgress({ version: 1, stage: "cancelled", percent: lastProgressPercent, selectionMode: selectionMode, message: "누끼 작업을 취소했습니다." });
          setStage("process", "pending", "작업 취소됨");
          setStatus("누끼 작업을 취소했습니다.");
        } else {
          var failureProgress = pollProgress();
          els.cutoutProgressBar.classList.add("error");
          setStage("process", "error", "처리 실패");
          if (failureProgress && failureProgress.stage === "error" && failureProgress.errorDetail) {
            setStage("process", "error", String(failureProgress.errorDetail));
            setStatus("누끼 처리 실패 [" + String(failureProgress.errorStep || "처리") + "]: " + String(failureProgress.errorDetail), true);
          } else {
            setStatus("누끼 처리 실패: " + error.message, true);
          }
        }
      } finally {
        stopProgressPolling(false);
        cancelToken = null;
        cancelRequested = false;
        setBusy(false);
      }
    }

    function init() {
      ids.forEach(function (id) { els[id] = doc.getElementById(id); });
      if (!els.utilityCutoutPanel) return null;
      els.chooseCutoutFileButton.addEventListener("click", function () {
        if (window.tfAgentOpenFileInput && window.tfAgentOpenFileInput(els.cutoutFileInput)) return;
        els.cutoutFileInput.click();
      });
      els.captureCutoutFrameButton.addEventListener("click", captureCurrentFrame);
      els.cutoutFileInput.addEventListener("change", function () { if (this.files && this.files[0]) selectSource(this.files[0].path || this.files[0].name); });
      ["dragenter", "dragover"].forEach(function (name) { els.cutoutDropZone.addEventListener(name, function (event) { event.preventDefault(); this.classList.add("dragging"); }); });
      ["dragleave", "drop"].forEach(function (name) { els.cutoutDropZone.addEventListener(name, function (event) { event.preventDefault(); this.classList.remove("dragging"); }); });
      els.cutoutDropZone.addEventListener("drop", function (event) { var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]; if (file) selectSource(file.path || file.name); });
      els.runCutoutButton.addEventListener("click", run);
      els.addCutoutToTimelineButton.addEventListener("click", addToTimeline);
      maskEditor.setChangeHandler(function (hasSelection) {
        if (result) clearResult();
        els.runCutoutButton.disabled = busy ? false : !canRun();
        if (sourcePath && !busy && selectionMode === "brush") setStatus(hasSelection ? "표시한 대상을 기준으로 누끼 만들기를 실행하세요." : "남길 대상을 브러시로 칠하세요.");
      });
      els.cutoutQualityPrecisionButton.addEventListener("click", function () {
        if (busy || qualityMode === "precision") return;
        qualityMode = "precision";
        if (result) clearResult();
        updateModeControls();
        setStatus("정밀 모드는 처리 시간이 더 걸리지만 경계 품질을 우선합니다.");
      });
      els.cutoutQualityFastButton.addEventListener("click", function () {
        if (busy || qualityMode === "fast") return;
        qualityMode = "fast";
        if (result) clearResult();
        updateModeControls();
        setStatus("빠른 모드는 U2Net으로 처리 시간을 우선합니다.");
      });
      els.cutoutUseBrushCheck.addEventListener("change", function () {
        if (busy) return;
        selectionMode = els.cutoutUseBrushCheck.checked ? "brush" : "automatic";
        if (result) clearResult();
        updateModeControls();
        els.runCutoutButton.disabled = !canRun();
        if (sourcePath) setStatus(selectionMode === "brush" ? (maskEditor.hasSelection() ? "이전에 표시한 대상을 기준으로 누끼를 만듭니다." : "남길 대상을 브러시로 칠하세요.") : "브러시 없이 전체 이미지에서 전경을 자동으로 찾습니다.");
      });
      els.cutoutOpenSettingsButton.addEventListener("click", function () {
        var settingsButton = doc.getElementById("settingsButton");
        if (settingsButton) settingsButton.click();
      });
      setBusy(false);
      return { activate: refreshStatus, selectSource: selectSource, captureCurrentFrame: captureCurrentFrame };
    }

    return { init: init };
  }

  root.TFAgentCutoutController = { create: create };
})(typeof window !== "undefined" ? window : globalThis);
