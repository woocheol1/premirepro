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
    var ids = ["utilityCutoutPanel", "cutoutFileInput", "chooseCutoutFileButton", "captureCutoutFrameButton", "cutoutDropZone", "cutoutOriginalPreview", "cutoutOriginalEmpty", "cutoutOriginalName", "cutoutResultPreview", "cutoutResultEmpty", "cutoutResultMeta", "cutoutDurationInput", "cutoutAutoAddCheck", "runCutoutButton", "addCutoutToTimelineButton", "installCutoutRuntimeButton", "cutoutEngineStatus", "cutoutCodexStatus", "cutoutStatus"];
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
      els.cutoutStatus.textContent = message;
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

    function setBusy(value) {
      busy = !!value;
      els.utilityCutoutPanel.setAttribute("aria-busy", busy ? "true" : "false");
      els.cutoutFileInput.disabled = busy;
      els.chooseCutoutFileButton.disabled = busy;
      els.captureCutoutFrameButton.disabled = busy;
      els.runCutoutButton.disabled = busy || !sourcePath || !maskEditor.hasSelection();
      els.installCutoutRuntimeButton.disabled = busy;
      els.addCutoutToTimelineButton.disabled = busy || !result;
      maskEditor.setDisabled(busy);
      edgeRefiner.setDisabled(busy);
    }

    function clearResult() {
      result = null;
      els.cutoutResultPreview.hidden = true;
      els.cutoutResultPreview.removeAttribute("src");
      edgeRefiner.clear();
      els.cutoutResultEmpty.hidden = false;
      els.cutoutResultMeta.textContent = "알파 검증 전";
      resetStages();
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
      setStatus("남길 대상을 브러시로 칠하세요.");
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
      if (!fsRef.existsSync(paths.model)) missing.push("U2Net 모델");
      if (!fsRef.existsSync(paths.worker)) missing.push("Worker 스크립트");
      var runtimeReady = missing.length === 0;
      setBadge(els.cutoutEngineStatus, runtimeReady ? "U2Net 준비됨" : "U2Net 설치 필요", runtimeReady ? "ready" : "missing");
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

    function openRuntimeSettings() {
      if (busy || typeof options.openRuntimeSettings !== "function") return;
      options.openRuntimeSettings();
      setStatus("설정의 U2Net 누끼 상태에서 설치·복구 여부를 확인하세요.");
    }

    async function captureCurrentFrame() {
      if (busy) return;
      setBusy(true);
      setStatus("현재 재생 헤드 프레임을 PNG로 가져오는 중입니다.");
      try {
        var stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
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
      if (busy || !sourcePath || !maskEditor.hasSelection()) return;
      setBusy(true);
      setStage("process", "active", "Codex CLI가 U2Net 실행 중");
      setStatus("Codex CLI를 통해 U2Net 누끼 처리를 시작합니다.");
      try {
        var readiness = await refreshStatus();
        if (!readiness.runtimeReady) {
          var detail = readiness.missing && readiness.missing.length ? " (" + readiness.missing.join(", ") + " 누락)" : "";
          throw new Error("설정 > 설치 상태에서 U2Net 누끼 엔진을 확인하세요." + detail);
        }
        if (!readiness.codexReady) throw new Error("Codex CLI 설치와 로그인을 확인하세요.");
        var stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
        var paths = readiness.paths || runtime.paths();
        options.localRoot = paths.localRoot || runtime.resolveLocalRoot();
        var outputs = options.model.buildOutputPaths(sourcePath, options.localRoot, stamp);
        fsRef.mkdirSync(outputs.directory, { recursive: true });
        maskEditor.saveMask(fsRef, outputs.keepMaskPath, BufferRef);
        var prompt = options.model.buildCodexPrompt({ pythonPath: paths.python, workerPath: paths.worker, inputPath: sourcePath, outputPath: outputs.outputPath, keepMaskPath: outputs.keepMaskPath, modelHome: paths.modelHome });
        var codexRun = await adapter.runCodexCli(runner, prompt, {
          cwd: options.localRoot,
          additionalDirectories: [pathRef.dirname(paths.worker), pathRef.dirname(sourcePath)],
          outputFile: outputs.codexOutputPath,
          sandbox: "workspace-write",
          timeoutMs: 20 * 60 * 1000
        }, options.codexDeps);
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
        els.cutoutResultMeta.textContent = report.width + "×" + report.height + " · 선택 " + report.selectedComponents + "개 · alpha " + report.alphaMin + "–" + report.alphaMax;
        setStage("process", "complete", "U2Net -dc 처리 완료");
        setStage("alpha", "complete", "RGBA 알파 채널 검증 완료");
        setStatus("누끼 PNG 생성과 알파 검증이 완료되었습니다.");
        setBusy(false);
        if (els.cutoutAutoAddCheck.checked) await addToTimeline();
      } catch (error) {
        setStage("process", "error", "처리 실패");
        setStatus("누끼 처리 실패: " + error.message, true);
        setBusy(false);
      }
    }

    function init() {
      ids.forEach(function (id) { els[id] = doc.getElementById(id); });
      if (!els.utilityCutoutPanel) return null;
      els.chooseCutoutFileButton.addEventListener("click", function () { els.cutoutFileInput.click(); });
      els.captureCutoutFrameButton.addEventListener("click", captureCurrentFrame);
      els.cutoutFileInput.addEventListener("change", function () { if (this.files && this.files[0]) selectSource(this.files[0].path || this.files[0].name); });
      ["dragenter", "dragover"].forEach(function (name) { els.cutoutDropZone.addEventListener(name, function (event) { event.preventDefault(); this.classList.add("dragging"); }); });
      ["dragleave", "drop"].forEach(function (name) { els.cutoutDropZone.addEventListener(name, function (event) { event.preventDefault(); this.classList.remove("dragging"); }); });
      els.cutoutDropZone.addEventListener("drop", function (event) { var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]; if (file) selectSource(file.path || file.name); });
      els.runCutoutButton.addEventListener("click", run);
      els.addCutoutToTimelineButton.addEventListener("click", addToTimeline);
      els.installCutoutRuntimeButton.addEventListener("click", openRuntimeSettings);
      maskEditor.setChangeHandler(function (hasSelection) {
        if (result) clearResult();
        els.runCutoutButton.disabled = busy || !sourcePath || !hasSelection;
        if (sourcePath && !busy) setStatus(hasSelection ? "표시한 대상을 기준으로 누끼 만들기를 실행하세요." : "남길 대상을 브러시로 칠하세요.");
      });
      setBusy(false);
      return { activate: refreshStatus, selectSource: selectSource, captureCurrentFrame: captureCurrentFrame };
    }

    return { init: init };
  }

  root.TFAgentCutoutController = { create: create };
})(typeof window !== "undefined" ? window : globalThis);
