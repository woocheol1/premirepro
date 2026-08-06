// Disabled: intentionally not loaded by client/index.html or client/index.js.
  var UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS = Math.max(HOST_ACTION_TIMEOUT_MS, 30 * 60 * 1000);

  function setUtilitySubtitleRemovalStatus(message, isError) {
    if (els.utilitySubtitleRemovalStatus) {
      els.utilitySubtitleRemovalStatus.textContent = message || "";
      els.utilitySubtitleRemovalStatus.classList.toggle("error", !!isError);
    }
  }

  function utilitySubtitleRemovalProgressDefinitions() {
    return [
      { stage: "idle", label: "idle", percent: 0 },
      { stage: "scan", label: "scan", percent: 10 },
      { stage: "frameSamples", label: "frameSamples", percent: 25 },
      { stage: "codex", label: "codex", percent: 45 },
      { stage: "validate", label: "validate", percent: 60 },
      { stage: "preview", label: "preview", percent: 75 },
      { stage: "render", label: "render", percent: 85 },
      { stage: "import", label: "import", percent: 90 },
      { stage: "timelineAdd", label: "timelineAdd", percent: 90 },
      { stage: "done", label: "done", percent: 100 },
      { stage: "failed", label: "failed", percent: 100 }
    ];
  }

  function utilitySubtitleRemovalProgressIndex(stage) {
    var steps = utilitySubtitleRemovalProgressDefinitions();
    var key = String(stage || "idle");
    var i;
    for (i = 0; i < steps.length; i += 1) {
      if (steps[i].stage === key) {
        return i;
      }
    }
    return 0;
  }

  function setUtilitySubtitleRemovalProgress(stage, percent, message) {
    var steps = utilitySubtitleRemovalProgressDefinitions();
    var stageKey = String(stage || "idle");
    var index = utilitySubtitleRemovalProgressIndex(stageKey);
    var step = steps[index] || steps[0];
    var value = Math.max(0, Math.min(100, Math.round(Number(percent !== undefined ? percent : step.percent) || 0)));
    var isError = stageKey === "failed";
    var isComplete = stageKey === "done";
    var items;
    var i;
    state.utilitySubtitleRemovalProgressStage = stageKey;
    if (els.utilitySubtitleRemovalProgress) {
      els.utilitySubtitleRemovalProgress.hidden = stageKey === "idle" && !message;
      els.utilitySubtitleRemovalProgress.setAttribute("aria-valuenow", String(value));
      els.utilitySubtitleRemovalProgress.setAttribute("aria-valuetext", step.label + " " + String(value) + "%");
      els.utilitySubtitleRemovalProgress.classList.toggle("utility-subtitle-progress-complete", isComplete && !isError);
      els.utilitySubtitleRemovalProgress.classList.toggle("utility-subtitle-progress-error", isError);
    }
    if (els.utilitySubtitleRemovalProgressBar && els.utilitySubtitleRemovalProgressBar.style) {
      els.utilitySubtitleRemovalProgressBar.style.width = String(value) + "%";
    }
    if (els.utilitySubtitleRemovalProgressStage) {
      els.utilitySubtitleRemovalProgressStage.textContent = step.label;
    }
    if (els.utilitySubtitleRemovalProgressText) {
      els.utilitySubtitleRemovalProgressText.textContent = message || (stageKey === "idle" ? "idle" : step.label);
    }
    if (els.utilitySubtitleRemovalProgressPercent) {
      els.utilitySubtitleRemovalProgressPercent.textContent = String(value) + "%";
    }
    if (els.utilitySubtitleRemovalProgressSteps) {
      items = els.utilitySubtitleRemovalProgressSteps.querySelectorAll("li[data-utility-subtitle-stage]");
      for (i = 0; i < items.length; i += 1) {
        var itemStage = items[i].getAttribute("data-utility-subtitle-stage") || "";
        var itemIndex = utilitySubtitleRemovalProgressIndex(itemStage);
        items[i].classList.toggle("active", itemStage === stageKey);
        items[i].classList.toggle("done", isComplete || (itemIndex > 0 && itemIndex < index && !isError));
        items[i].classList.toggle("error", isError && itemStage === stageKey);
      }
    }
  }

  function utilitySubtitleRemovalSequenceResolution() {
    var scan = state.utilitySubtitleRemovalScan || {};
    var resolution = scan.resolution || {};
    return {
      width: Math.max(16, Math.round(Number(resolution.width || 1920) || 1920)),
      height: Math.max(16, Math.round(Number(resolution.height || 1080) || 1080))
    };
  }

  function utilitySubtitleDefaultAreaForResolution(resolution) {
    var size = resolution || utilitySubtitleRemovalSequenceResolution();
    var width = Math.max(16, Math.round(Number(size.width || 1920) || 1920));
    var height = Math.max(16, Math.round(Number(size.height || 1080) || 1080));
    return {
      x: Math.round(width * 0.1),
      y: Math.round(height * 0.76),
      width: Math.round(width * 0.8),
      height: Math.round(height * 0.16)
    };
  }

  function utilitySubtitleManualInputValue(input, label) {
    var text = input && input.value !== undefined ? String(input.value).replace(/^\s+|\s+$/g, "") : "";
    var value;
    if (!text) {
      throw new Error("Manual subtitle removal area requires " + label + ".");
    }
    value = Math.round(Number(text));
    if (isNaN(value) || value === Infinity || value === -Infinity) {
      throw new Error("Manual subtitle removal area " + label + " must be a number.");
    }
    return value;
  }

  function utilitySubtitleManualAreaFromInputs() {
    return {
      x: utilitySubtitleManualInputValue(els.utilitySubtitleXInput, "x"),
      y: utilitySubtitleManualInputValue(els.utilitySubtitleYInput, "y"),
      width: utilitySubtitleManualInputValue(els.utilitySubtitleWidthInput, "width"),
      height: utilitySubtitleManualInputValue(els.utilitySubtitleHeightInput, "height")
    };
  }

  function utilitySubtitleRemovalSelectedClips() {
    return (state.utilitySubtitleRemovalClips || []).filter(function (clip) {
      return clip && clip.enabled !== false;
    });
  }

  function updateUtilitySubtitleRemovalStatusCards() {
    var scan = state.utilitySubtitleRemovalScan;
    var ffmpegStatus = "확인 전";
    var runner = null;
    try {
      ffmpegStatus = findFfmpegBinary() ? "사용 가능" : "확인 필요";
    } catch (_) {
      ffmpegStatus = "확인 필요";
    }
    try {
      runner = findCodexRunner();
    } catch (_) {
      runner = null;
    }
    if (els.utilitySubtitleSequenceStatus) {
      els.utilitySubtitleSequenceStatus.textContent = scan && scan.sequenceName ? scan.sequenceName : "대기 중";
    }
    if (els.utilitySubtitleClipCount) {
      els.utilitySubtitleClipCount.textContent = scan && scan.clipCount !== undefined ? String(scan.clipCount) : "-";
    }
    if (els.utilitySubtitleFfmpegStatus) {
      els.utilitySubtitleFfmpegStatus.textContent = ffmpegStatus;
    }
    if (els.utilitySubtitleCodexStatus) {
      els.utilitySubtitleCodexStatus.textContent = runner && runner.command ? runner.label || "codex" : "확인 필요";
    }
    refreshUtilityActionAvailability();
  }

  function normalizeUtilitySubtitleRemovalClip(rawClip, scan, defaults, defaultIds) {
    var clip = rawClip || {};
    var id = String(clip.id || clip.clipId || ("clip-" + (state.utilitySubtitleRemovalClips.length + 1)));
    var resolution = clip.resolution || (scan && scan.resolution) || utilitySubtitleRemovalSequenceResolution();
    var selectedByScan = defaultIds && defaultIds.indexOf(id) >= 0;
    var segments = Array.isArray(clip.segments) ? clip.segments : [];
    var hasArea = clip.x !== undefined &&
      clip.y !== undefined &&
      clip.width !== undefined &&
      clip.height !== undefined;
    var areaStatus = segments.length || hasArea ? "resolved" : "unresolved";
    return {
      id: id,
      clipId: id,
      enabled: selectedByScan || !!clip.selected,
      mode: "delogo",
      name: String(clip.clipName || clip.name || clip.fileName || id),
      fileName: String(clip.fileName || libraryBaseName(clip.mediaPath || "")),
      mediaPath: String(clip.mediaPath || ""),
      sequenceName: String(clip.sequenceName || (scan && scan.sequenceName) || ""),
      videoTrackIndex: Number(clip.videoTrackIndex || 0),
      clipIndex: Number(clip.clipIndex || 0),
      selected: !!clip.selected,
      timelineStart: Number(clip.timelineStart || 0),
      timelineEnd: Number(clip.timelineEnd || 0),
      sourceIn: Number(clip.sourceIn || 0),
      sourceOut: Number(clip.sourceOut || 0),
      duration: Number(clip.duration || 0),
      resolution: {
        width: Math.round(Number(resolution && resolution.width ? resolution.width : 1920) || 1920),
        height: Math.round(Number(resolution && resolution.height ? resolution.height : 1080) || 1080)
      },
      x: hasArea ? Number(clip.x) : undefined,
      y: hasArea ? Number(clip.y) : undefined,
      width: hasArea ? Number(clip.width) : undefined,
      height: hasArea ? Number(clip.height) : undefined,
      showArea: !!clip.showArea,
      previewOnly: !!clip.previewOnly,
      segments: segments,
      areaStatus: clip.areaStatus || areaStatus,
      areaSource: clip.areaSource || (areaStatus === "resolved" ? "manual" : "unresolved"),
      analysisStatus: clip.analysisStatus || (areaStatus === "resolved" ? "" : "area unresolved")
    };
  }

  async function scanUtilitySubtitleRemovalClips() {
    var raw;
    var result;
    var scan;
    var clips;
    var defaultIds;
    var i;
    if (state.utilityBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setUtilitySubtitleRemovalStatus("Premiere Pro host가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    setUtilityBusy(true);
    setUtilitySubtitleRemovalProgress("scan", 8, "scan: timeline clips");
    setUtilitySubtitleRemovalStatus("활성 시퀀스의 비디오 클립을 스캔하는 중입니다.");
    try {
      raw = await hostJsonCall("scanUtilitySubtitleRemovalClips", { scope: "selectedOrAll" }, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        throw new Error(result && result.error ? result.error : "자막제거 클립 스캔에 실패했습니다.");
      }
      scan = result.data || {};
      clips = scan.clips || [];
      defaultIds = scan.defaultClipIds || [];
      state.utilitySubtitleRemovalScan = scan;
      state.utilitySubtitleRemovalResults = [];
      state.utilitySubtitleRemovalLastResult = null;
      setUtilitySubtitleRemovalProgress("scan", 50, "scan: normalizing clips");
      state.utilitySubtitleRemovalClips = [];
      for (i = 0; i < clips.length; i += 1) {
        state.utilitySubtitleRemovalClips.push(normalizeUtilitySubtitleRemovalClip(clips[i], scan, null, defaultIds));
      }
      if (!state.utilitySubtitleRemovalClips.length) {
        setUtilitySubtitleRemovalProgress("failed", 100, "scan failed: no media clips");
        setUtilitySubtitleRemovalStatus("활성 시퀀스에서 미디어 경로가 있는 비디오 클립을 찾지 못했습니다.", true);
      } else {
        setUtilitySubtitleRemovalStatus("클립 스캔 완료: " + String(state.utilitySubtitleRemovalClips.length) + "개 후보. 체크한 클립만 처리합니다.");
      }
    } catch (error) {
      state.utilitySubtitleRemovalScan = null;
      state.utilitySubtitleRemovalClips = [];
      state.utilitySubtitleRemovalResults = [];
      setUtilitySubtitleRemovalProgress("failed", 100, errorMessage(error));
      setUtilitySubtitleRemovalStatus(errorMessage(error), true);
    } finally {
      if ((state.utilitySubtitleRemovalClips || []).length && state.utilitySubtitleRemovalProgressStage === "scan") {
        setUtilitySubtitleRemovalProgress("done", 100, "scan done: " + String(state.utilitySubtitleRemovalClips.length) + " clips");
      }
      setUtilityBusy(false);
      renderUtilitySubtitleRemovalClips();
      renderUtilitySubtitleRemovalResults();
      updateUtilitySubtitleRemovalStatusCards();
    }
  }

  function handleUtilitySubtitleDefaultAreaChange() {
    state.utilitySubtitleRemovalResults = [];
    renderUtilitySubtitleRemovalClips();
    renderUtilitySubtitleRemovalResults();
    refreshUtilityActionAvailability();
  }

  function applyUtilitySubtitleManualAreaToSelection() {
    var clips = utilitySubtitleRemovalSelectedClips();
    var area;
    var normalized;
    var i;
    if (!clips.length) {
      setUtilitySubtitleRemovalProgress("failed", 100, "manual area failed: no selected clips");
      setUtilitySubtitleRemovalStatus("Select clips before applying a manual subtitle removal area.", true);
      return;
    }
    try {
      area = utilitySubtitleManualAreaFromInputs();
      for (i = 0; i < clips.length; i += 1) {
        normalized = utilitySubtitleRemovalModel.normalizeArea(area, clips[i].resolution || utilitySubtitleRemovalSequenceResolution());
        clips[i].x = normalized.x;
        clips[i].y = normalized.y;
        clips[i].width = normalized.width;
        clips[i].height = normalized.height;
        clips[i].segments = [];
        clips[i].areaStatus = "resolved";
        clips[i].areaSource = "manual";
        clips[i].analysisStatus = "manual area";
      }
      state.utilitySubtitleRemovalResults = [];
      setUtilitySubtitleRemovalProgress("validate", 60, "manual area validated: " + String(clips.length) + " clips");
      setUtilitySubtitleRemovalStatus("Manual subtitle removal area applied to selected clips.");
    } catch (error) {
      setUtilitySubtitleRemovalProgress("failed", 100, errorMessage(error));
      setUtilitySubtitleRemovalStatus(errorMessage(error), true);
    }
    renderUtilitySubtitleRemovalClips();
    renderUtilitySubtitleRemovalResults();
    refreshUtilityActionAvailability();
  }

  function handleUtilitySubtitleOptionChange() {
    var showArea = els.utilitySubtitleShowAreaCheck ? !!els.utilitySubtitleShowAreaCheck.checked : false;
    (state.utilitySubtitleRemovalClips || []).forEach(function (clip) {
      if (clip && clip.enabled !== false) {
        clip.showArea = showArea;
      }
    });
    state.utilitySubtitleRemovalResults = [];
    renderUtilitySubtitleRemovalClips();
    renderUtilitySubtitleRemovalResults();
    refreshUtilityActionAvailability();
  }

  function buildUtilitySubtitleRemovalCodexPrompt(clips) {
    var payload = {
      task: "hardcodedSubtitleDelogoAreaAnalysis",
      rules: [
        "Return JSON only.",
        "Use mode delogo only.",
        "Do not invent fake subtitle areas.",
        "If no frame samples or visual evidence are available for a clip, return enabled:false for that clip.",
        "segments, when present, override the single x/y/width/height box.",
        "Keep every x/y/width/height inside the supplied resolution."
      ],
      clips: (clips || []).map(function (clip) {
        return {
          clipId: clip.id,
          name: clip.name,
          fileName: clip.fileName,
          mediaPath: clip.mediaPath,
          timeline: {
            start: clip.timelineStart,
            end: clip.timelineEnd,
            duration: clip.duration
          },
          source: {
            in: clip.sourceIn,
            out: clip.sourceOut
          },
          resolution: clip.resolution,
          frameSamples: clip.frameSamples || [],
          expectedSubtitleAreaCandidates: [
            utilitySubtitleDefaultAreaForResolution(clip.resolution),
            { x: Math.round((clip.resolution.width || 1920) * 0.08), y: Math.round((clip.resolution.height || 1080) * 0.72), width: Math.round((clip.resolution.width || 1920) * 0.84), height: Math.round((clip.resolution.height || 1080) * 0.2) }
          ]
        };
      }),
      outputSchema: {
        clips: [
          {
            clipId: "clip-id",
            enabled: true,
            mode: "delogo",
            x: 220,
            y: 820,
            width: 1480,
            height: 160,
            showArea: false,
            previewOnly: false,
            segments: []
          }
        ]
      }
    };
    return "Analyze hardcoded subtitle regions for FFmpeg delogo. Return JSON only.\n" + JSON.stringify(payload, null, 2);
  }

  function utilitySubtitleSafeFilePart(value) {
    return String(value || "clip").replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").replace(/\s+/g, "-").slice(0, 80) || "clip";
  }

  function utilitySubtitleFrameSampleTimes(clip) {
    var sourceIn = Math.max(0, Number(clip && clip.sourceIn ? clip.sourceIn : 0) || 0);
    var duration = Math.max(0, Number(clip && clip.duration ? clip.duration : 0) || 0);
    var first = sourceIn + (duration > 0.4 ? 0.2 : 0);
    var second = duration > 2 ? sourceIn + Math.min(duration - 0.2, Math.max(1, duration * 0.5)) : first;
    if (Math.abs(second - first) < 0.05) {
      return [first];
    }
    return [first, second];
  }

  async function extractUtilitySubtitleRemovalFrameSamples(clips) {
    var ffmpeg = findFfmpegBinary();
    var dir;
    var samples;
    var clip;
    var times;
    var outputPath;
    var args;
    var i;
    var j;
    if (!ffmpeg) {
      throw new Error("FFmpeg 실행 파일을 찾지 못해 프레임 샘플을 추출할 수 없습니다.");
    }
    dir = node.path.join(utilitySubtitleRemovalOutputDir(), "frame-samples", String(Date.now()));
    node.fs.mkdirSync(dir, { recursive: true });
    for (i = 0; i < clips.length; i += 1) {
      clip = clips[i];
      samples = [];
      times = utilitySubtitleFrameSampleTimes(clip);
      for (j = 0; j < times.length; j += 1) {
        outputPath = node.path.join(dir, utilitySubtitleSafeFilePart(clip.id || clip.name) + "-" + (j + 1) + ".jpg");
        args = [
          "-hide_banner",
          "-nostdin",
          "-y",
          "-ss",
          String(Math.max(0, Math.round(Number(times[j] || 0) * 1000) / 1000)),
          "-i",
          clip.mediaPath,
          "-frames:v",
          "1",
          "-q:v",
          "3",
          outputPath
        ];
        await runProcess(ffmpeg, args, {
          softTimeoutMs: HOST_ACTION_TIMEOUT_MS,
          timeoutMs: UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS,
          onSoftTimeout: function () {
            setUtilitySubtitleRemovalStatus("프레임 샘플 추출이 예상보다 오래 걸리고 있습니다. 원본 해상도와 저장장치 속도에 따라 계속 처리 중입니다.");
          }
        });
        if (node.fs.existsSync(outputPath)) {
          samples.push(outputPath);
        }
      }
      if (!samples.length) {
        throw new Error("프레임 샘플 추출 실패: " + (clip.name || clip.fileName || clip.id));
      }
      clip.frameSamples = samples;
    }
    return clips;
  }

  function extractUtilitySubtitleRemovalJson(text) {
    return extractUtilityChapterJson(text);
  }

  async function analyzeUtilitySubtitleAreas() {
    var clips;
    var runner;
    var prompt;
    var outputPath;
    var runResult;
    var output;
    var reviewed;
    var byId = {};
    var updated = 0;
    var i;
    if (state.utilityBusy) {
      return;
    }
    clips = utilitySubtitleRemovalSelectedClips();
    if (!clips.length) {
      setUtilitySubtitleRemovalStatus("분석할 클립을 먼저 체크하세요.", true);
      return;
    }
    runner = findCodexRunner();
    if (!runner || !runner.command) {
      setUtilitySubtitleRemovalStatus("Codex CLI 확인 필요: codex 명령을 찾지 못했습니다.", true);
      return;
    }
    outputPath = subtitleCodexLastMessagePath();
    setUtilityBusy(true);
    setUtilitySubtitleRemovalProgress("frameSamples", 20, "frameSamples: extracting selected clips");
    setUtilitySubtitleRemovalStatus("FFmpeg로 Codex 분석용 프레임 샘플을 추출하는 중입니다.");
    try {
      await extractUtilitySubtitleRemovalFrameSamples(clips);
      prompt = buildUtilitySubtitleRemovalCodexPrompt(clips);
      setUtilitySubtitleRemovalProgress("codex", 45, "codex: analyzing subtitle areas");
      setUtilitySubtitleRemovalStatus("Codex CLI로 자막 영역을 분석하는 중입니다. 가짜 영역을 만들지 않도록 JSON schema로 제한합니다.");
      runResult = await runCodexCli(runner, prompt, {
        outputFile: outputPath,
        softTimeoutMs: SUBTITLE_CODEX_TIMEOUT_MS,
        timeoutMs: SUBTITLE_CODEX_HARD_TIMEOUT_MS,
        onSoftTimeout: function () {
          setUtilitySubtitleRemovalProgress("codex", 50, "codex: still analyzing on a slower machine");
          setUtilitySubtitleRemovalStatus("Codex 자막 영역 분석이 예상보다 오래 걸리고 있습니다. 프로세스를 유지한 채 결과 파일을 기다립니다.");
        }
      });
      output = extractUtilitySubtitleRemovalJson(readCodexOutputText(runResult, outputPath));
      setUtilitySubtitleRemovalProgress("validate", 60, "validate: checking Codex JSON");
      reviewed = utilitySubtitleRemovalModel.validateCodexAnalysis(output, clips);
      for (i = 0; i < reviewed.length; i += 1) {
        byId[String(reviewed[i].clipId)] = reviewed[i];
      }
      (state.utilitySubtitleRemovalClips || []).forEach(function (clip) {
        var item = clip && byId[String(clip.id)];
        if (!item) {
          return;
        }
        if (item.enabled === false) {
          clip.mode = "delogo";
          clip.x = undefined;
          clip.y = undefined;
          clip.width = undefined;
          clip.height = undefined;
          clip.segments = [];
          clip.areaStatus = "unresolved";
          clip.areaSource = "codex";
          clip.analysisStatus = "Codex가 확정 영역을 반환하지 않았습니다.";
          return;
        }
        clip.enabled = true;
        clip.mode = "delogo";
        clip.x = item.x;
        clip.y = item.y;
        clip.width = item.width;
        clip.height = item.height;
        clip.showArea = !!item.showArea;
        clip.previewOnly = !!item.previewOnly;
        clip.segments = Array.isArray(item.segments) ? item.segments : [];
        clip.areaStatus = "resolved";
        clip.areaSource = "codex";
        clip.analysisStatus = "Codex 영역 적용";
        updated += 1;
      });
      state.utilitySubtitleRemovalResults = [];
      setUtilitySubtitleRemovalProgress(updated ? "done" : "failed", 100, updated ? "codex done: " + String(updated) + " clips" : "codex unresolved: no valid areas");
      setUtilitySubtitleRemovalStatus(updated ? "Codex 영역 분석 완료: " + String(updated) + "개 클립에 적용했습니다." : "Codex가 확정 가능한 자막 영역을 반환하지 않았습니다. 직접 영역을 입력하세요.", !updated);
    } catch (error) {
      setUtilitySubtitleRemovalProgress("failed", 100, errorMessage(error));
      setUtilitySubtitleRemovalStatus(subtitleCodexErrorMessage ? subtitleCodexErrorMessage(error) + ": " + errorMessage(error) : errorMessage(error), true);
    } finally {
      setUtilityBusy(false);
      renderUtilitySubtitleRemovalClips();
      renderUtilitySubtitleRemovalResults();
      updateUtilitySubtitleRemovalStatusCards();
    }
  }

  function utilitySubtitleRemovalConfigForClip(clip, previewOnly) {
    return utilitySubtitleRemovalModel.resolvedDelogoConfigForClip(clip, {
      previewOnly: !!previewOnly,
      showArea: clip && clip.showArea !== undefined ? !!clip.showArea : !!(els.utilitySubtitleShowAreaCheck && els.utilitySubtitleShowAreaCheck.checked),
      resolution: clip && clip.resolution ? clip.resolution : utilitySubtitleRemovalSequenceResolution()
    });
  }

  function utilitySubtitleRemovalOutputDir() {
    var root;
    var dir;
    if (!node.available || !node.fs || !node.path) {
      throw new Error("CEP Node 연동을 사용할 수 없어 출력 폴더를 만들 수 없습니다.");
    }
    root = agentLocalRoot();
    if (!root) {
      throw new Error("TF agent 로컬 출력 폴더를 확인할 수 없습니다.");
    }
    dir = node.path.join(root, "subtitle-removal");
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function utilitySubtitleExtension(filePath) {
    var name = libraryBaseName(filePath);
    var index = name.lastIndexOf(".");
    return index >= 0 ? lowerText(name.slice(index + 1)) : "";
  }

  function buildUtilitySubtitleRemovalTasks(previewOnly) {
    var clips = utilitySubtitleRemovalSelectedClips();
    var outputDir = utilitySubtitleRemovalOutputDir();
    var seen = {};
    var tasks = [];
    var i;
    var clip;
    var config;
    var filter;
    var outputPath;
    var args;
    if (!clips.length) {
      throw new Error("처리할 클립을 먼저 체크하세요.");
    }
    for (i = 0; i < clips.length; i += 1) {
      clip = clips[i];
      if (!clip.mediaPath) {
        throw new Error("클립에 원본 미디어 경로가 없습니다: " + (clip.name || clip.id));
      }
      config = utilitySubtitleRemovalConfigForClip(clip, previewOnly);
      filter = utilitySubtitleRemovalModel.buildDelogoFilter(config, clip.resolution || utilitySubtitleRemovalSequenceResolution());
      outputPath = utilitySubtitleRemovalModel.uniqueSubtitleRemovalOutputPath(clip.mediaPath, {
        outputDir: outputDir,
        previewOnly: !!previewOnly,
        exists: function (candidate) {
          var key = lowerText(candidate);
          return !!seen[key] || (node.fs && node.fs.existsSync(candidate));
        }
      });
      seen[lowerText(outputPath)] = true;
      args = utilitySubtitleRemovalModel.buildFfmpegDelogoArgs({
        inputPath: clip.mediaPath,
        outputPath: outputPath,
        previewOnly: !!previewOnly,
        delogo: config,
        resolution: clip.resolution || utilitySubtitleRemovalSequenceResolution()
      });
      tasks.push({
        clip: clip,
        config: config,
        filter: filter,
        outputPath: outputPath,
        args: args,
        previewOnly: !!previewOnly
      });
    }
    return tasks;
  }

  async function runUtilitySubtitleRemovalFfmpeg(task) {
    var ffmpeg = findFfmpegBinary();
    var clip = task.clip || {};
    if (!ffmpeg) {
      throw new Error("FFmpeg 실행 파일을 찾지 못했습니다.");
    }
    if (node.fs && node.fs.existsSync && !node.fs.existsSync(clip.mediaPath)) {
      throw new Error("원본 미디어 파일을 찾지 못했습니다: " + clip.mediaPath);
    }
    await runProcess(ffmpeg, task.args, {
      softTimeoutMs: HOST_ACTION_TIMEOUT_MS,
      timeoutMs: UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS,
      onSoftTimeout: function () {
        setUtilitySubtitleRemovalStatus("FFmpeg 자막 영역 처리가 예상보다 오래 걸리고 있습니다. 클립 길이와 PC 성능에 따라 계속 처리 중입니다: " + (clip.name || clip.fileName || clip.id));
      }
    });
    if (!node.fs.existsSync(task.outputPath) || node.fs.statSync(task.outputPath).size <= 0) {
      throw new Error("FFmpeg 처리는 끝났지만 결과 파일을 확인하지 못했습니다: " + task.outputPath);
    }
    return {
      id: "subtitle-removal-" + clip.id + "-" + Date.now(),
      clipId: clip.id,
      clipName: clip.name,
      sourcePath: clip.mediaPath,
      path: task.outputPath,
      name: libraryBaseName(task.outputPath),
      extension: utilitySubtitleExtension(task.outputPath),
      filter: task.filter,
      previewOnly: !!task.previewOnly,
      showArea: !!task.config.showArea,
      timelineStart: Number(clip.timelineStart || 0),
      duration: Number(clip.duration || 0),
      assetType: "video",
      mediaType: "video"
    };
  }

  async function runUtilitySubtitleRemoval(previewOnly) {
    var tasks;
    var results = [];
    var i;
    if (state.utilityBusy) {
      return;
    }
    setUtilitySubtitleRemovalProgress("validate", 60, "validate: selected clip areas");
    try {
      tasks = buildUtilitySubtitleRemovalTasks(!!previewOnly);
    } catch (error) {
      setUtilitySubtitleRemovalProgress("failed", 100, errorMessage(error));
      setUtilitySubtitleRemovalStatus(errorMessage(error), true);
      refreshUtilityActionAvailability();
      return;
    }
    setUtilityBusy(true);
    setUtilitySubtitleRemovalStatus((previewOnly ? "10초 미리보기" : "자막 영역 delogo 보간 처리") + " 실행 중: " + String(tasks.length) + "개 클립");
    if (previewOnly) {
      setUtilitySubtitleRemovalProgress("preview", 75, "preview: " + String(tasks.length) + " clips");
    } else {
      setUtilitySubtitleRemovalProgress("render", 85, "render: " + String(tasks.length) + " clips");
    }
    try {
      for (i = 0; i < tasks.length; i += 1) {
        setUtilitySubtitleRemovalStatus((previewOnly ? "미리보기" : "delogo 보간 처리") + " " + String(i + 1) + "/" + String(tasks.length) + ": " + (tasks[i].clip.name || tasks[i].clip.fileName || tasks[i].clip.id));
        if (previewOnly) {
          setUtilitySubtitleRemovalProgress("preview", Math.min(84, 75 + Math.round((i / Math.max(1, tasks.length)) * 8)), String(i + 1) + "/" + String(tasks.length));
        } else {
          setUtilitySubtitleRemovalProgress("render", Math.min(88, 85 + Math.round((i / Math.max(1, tasks.length)) * 3)), String(i + 1) + "/" + String(tasks.length));
        }
        results.push(await runUtilitySubtitleRemovalFfmpeg(tasks[i]));
      }
      state.utilitySubtitleRemovalResults = results;
      state.utilitySubtitleRemovalLastResult = {
        previewOnly: !!previewOnly,
        count: results.length,
        results: results
      };
      setUtilitySubtitleRemovalProgress("done", 100, "done");
      setUtilitySubtitleRemovalStatus((previewOnly ? "10초 미리보기" : "자막 영역 delogo 보간 처리") + " 완료: " + String(results.length) + "개 결과 파일");
    } catch (error) {
      setUtilitySubtitleRemovalProgress("failed", 100, errorMessage(error));
      setUtilitySubtitleRemovalStatus(errorMessage(error), true);
    } finally {
      setUtilityBusy(false);
      renderUtilitySubtitleRemovalResults();
      updateUtilitySubtitleRemovalStatusCards();
    }
  }

  function utilitySubtitleRemovalPremierePayload(result, includeTimeline) {
    var payload = {
      path: result && result.path ? result.path : "",
      name: result && result.name ? result.name : libraryBaseName(result && result.path ? result.path : ""),
      assetType: "video",
      mediaType: "video",
      extension: result && result.extension ? result.extension : utilitySubtitleExtension(result && result.path ? result.path : ""),
      importAsStills: false
    };
    if (includeTimeline) {
      payload.mode = "insert";
      payload.time = Number(result && result.timelineStart ? result.timelineStart : 0);
      payload.duration = Number(result && result.duration ? result.duration : 0.1);
      payload.preferEmptyVideoTrack = true;
    }
    return payload;
  }

  async function importUtilitySubtitleRemovalResult(result) {
    var raw;
    var parsed;
    if (state.utilityBusy || !result || !result.path) {
      setUtilitySubtitleRemovalStatus("가져올 결과 파일이 없습니다.", true);
      return;
    }
    setUtilityBusy(true);
    setUtilitySubtitleRemovalProgress("import", 90, "import: " + (result.name || result.path));
    setUtilitySubtitleRemovalStatus("Premiere 프로젝트로 결과 파일을 가져오는 중입니다.");
    try {
      raw = await hostJsonCall("importUtilitySubtitleRemovalAsset", utilitySubtitleRemovalPremierePayload(result, false), HOST_ACTION_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      if (!parsed || !parsed.ok) {
        throw new Error(parsed && parsed.error ? parsed.error : "Premiere 가져오기에 실패했습니다.");
      }
      setUtilitySubtitleRemovalStatus("Premiere 프로젝트 가져오기 완료: " + (parsed.data && parsed.data.name ? parsed.data.name : result.name));
    } catch (error) {
      setUtilitySubtitleRemovalProgress("failed", 100, errorMessage(error));
      setUtilitySubtitleRemovalStatus(errorMessage(error), true);
    } finally {
      if (parsed && parsed.ok) {
        setUtilitySubtitleRemovalProgress("done", 100, "import done");
      }
      setUtilityBusy(false);
      updateUtilitySubtitleRemovalStatusCards();
    }
  }

  async function addUtilitySubtitleRemovalResultToTimeline(result) {
    var raw;
    var parsed;
    if (state.utilityBusy || !result || !result.path) {
      setUtilitySubtitleRemovalStatus("타임라인에 추가할 결과 파일이 없습니다.", true);
      return;
    }
    setUtilityBusy(true);
    setUtilitySubtitleRemovalProgress("timelineAdd", 90, "timelineAdd: " + (result.name || result.path));
    setUtilitySubtitleRemovalStatus("Premiere 타임라인에 결과 파일을 추가하는 중입니다.");
    try {
      raw = await hostJsonCall("addUtilitySubtitleRemovalAssetToTimeline", utilitySubtitleRemovalPremierePayload(result, true), LIBRARY_TIMELINE_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      if (!parsed || !parsed.ok) {
        throw new Error(parsed && parsed.error ? parsed.error : "타임라인 추가에 실패했습니다.");
      }
      setUtilitySubtitleRemovalStatus("타임라인 추가 완료: " + (parsed.data && parsed.data.name ? parsed.data.name : result.name));
    } catch (error) {
      setUtilitySubtitleRemovalProgress("failed", 100, errorMessage(error));
      setUtilitySubtitleRemovalStatus(errorMessage(error), true);
    } finally {
      if (parsed && parsed.ok) {
        setUtilitySubtitleRemovalProgress("done", 100, "timelineAdd done");
      }
      setUtilityBusy(false);
      updateUtilitySubtitleRemovalStatusCards();
    }
  }

  function renderUtilitySubtitleRemovalClips() {
    var list = els.utilitySubtitleRemovalClipList;
    var summary = els.utilitySubtitleRemovalSummary;
    var clips = state.utilitySubtitleRemovalClips || [];
    var selected = utilitySubtitleRemovalSelectedClips();
    var i;
    var row;
    if (summary) {
      summary.textContent = clips.length
        ? "후보 " + String(clips.length) + "개 / 체크됨 " + String(selected.length) + "개. delogo는 주변 픽셀 보간이라 완전한 AI 복원은 아닙니다."
        : "아직 스캔한 클립이 없습니다.";
    }
    if (!list) {
      return;
    }
    while (list.firstChild) {
      list.removeChild(list.firstChild);
    }
    list.classList.toggle("empty", !clips.length);
    if (!clips.length) {
      list.textContent = "활성 시퀀스의 비디오 클립을 불러오면 여기에 표시됩니다.";
      refreshUtilityActionAvailability();
      return;
    }
    for (i = 0; i < clips.length; i += 1) {
      row = renderUtilitySubtitleRemovalClipRow(clips[i]);
      list.appendChild(row);
    }
    refreshUtilityActionAvailability();
  }

  function utilitySubtitleRemovalAreaText(clip) {
    if (clip && clip.segments && clip.segments.length) {
      return "segments " + String(clip.segments.length);
    }
    if (clip && clip.areaStatus === "resolved" && clip.x !== undefined && clip.y !== undefined && clip.width !== undefined && clip.height !== undefined) {
      return "x " + Math.round(Number(clip.x)) +
        " / y " + Math.round(Number(clip.y)) +
        " / w " + Math.round(Number(clip.width)) +
        " / h " + Math.round(Number(clip.height));
    }
    return "area unresolved";
  }

  function utilitySubtitleRemovalAreaStatusLabel(clip) {
    if (clip && clip.segments && clip.segments.length) {
      return "segments " + String(clip.segments.length);
    }
    if (clip && clip.areaStatus === "resolved" && clip.areaSource === "codex") {
      return "codex area";
    }
    if (clip && clip.areaStatus === "resolved" && clip.areaSource === "manual") {
      return "manual area";
    }
    return "area unresolved";
  }

  function renderUtilitySubtitleRemovalClipRow(clip) {
    var row = document.createElement("div");
    var check = document.createElement("input");
    var body = document.createElement("div");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var area = document.createElement("div");
    var status = document.createElement("small");
    row.className = "utility-subtitle-clip-row";
    check.type = "checkbox";
    check.setAttribute("data-utility-busy-control", "true");
    check.disabled = state.utilityBusy;
    check.checked = clip.enabled !== false;
    check.addEventListener("change", function () {
      clip.enabled = !!check.checked;
      state.utilitySubtitleRemovalResults = [];
      renderUtilitySubtitleRemovalClips();
      renderUtilitySubtitleRemovalResults();
    });
    body.className = "utility-subtitle-clip-body";
    title.textContent = clip.name || clip.fileName || clip.id;
    meta.textContent = "V" + (Number(clip.videoTrackIndex || 0) + 1) +
      " · " + formatTimeLabel(clip.timelineStart) + " - " + formatTimeLabel(clip.timelineEnd || (clip.timelineStart + clip.duration)) +
      " · " + formatSeconds(clip.duration || 0) + "초 · " +
      String((clip.resolution && clip.resolution.width) || 1920) + "x" + String((clip.resolution && clip.resolution.height) || 1080);
    area.className = "utility-subtitle-area-inline";
    area.textContent = clip.segments && clip.segments.length
      ? "segments " + String(clip.segments.length) + "개 우선 적용"
      : "x " + Math.round(Number(clip.x || 0)) + " / y " + Math.round(Number(clip.y || 0)) + " / w " + Math.round(Number(clip.width || 0)) + " / h " + Math.round(Number(clip.height || 0));
    status.textContent = clip.analysisStatus || (clip.areaSource === "codex" ? "Codex 영역" : "기본/수동 영역");
    area.classList.toggle("unresolved", clip.areaStatus !== "resolved" && !(clip.segments && clip.segments.length));
    area.textContent = utilitySubtitleRemovalAreaText(clip);
    status.textContent = clip.analysisStatus || utilitySubtitleRemovalAreaStatusLabel(clip);
    body.appendChild(title);
    body.appendChild(meta);
    body.appendChild(area);
    body.appendChild(status);
    row.appendChild(check);
    row.appendChild(body);
    return row;
  }

  function renderUtilitySubtitleRemovalResults() {
    var list = els.utilitySubtitleRemovalResultList;
    var results = state.utilitySubtitleRemovalResults || [];
    var i;
    var row;
    if (!list) {
      return;
    }
    while (list.firstChild) {
      list.removeChild(list.firstChild);
    }
    list.classList.toggle("empty", !results.length);
    if (!results.length) {
      list.textContent = "출력 결과가 아직 없습니다.";
      refreshUtilityActionAvailability();
      return;
    }
    for (i = 0; i < results.length; i += 1) {
      row = renderUtilitySubtitleRemovalResultRow(results[i]);
      list.appendChild(row);
    }
    refreshUtilityActionAvailability();
  }

  function renderUtilitySubtitleRemovalResultRow(result) {
    var row = document.createElement("div");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var path = document.createElement("code");
    var actions = document.createElement("div");
    var importButton = document.createElement("button");
    var addButton = document.createElement("button");
    var preview;
    row.className = "utility-subtitle-result-row";
    title.textContent = result.name || libraryBaseName(result.path || "");
    meta.textContent = (result.previewOnly ? "10초 미리보기" : "전체 처리") + (result.showArea ? " · show=1" : " · show=0") + " · " + (result.filter || "");
    path.textContent = result.path || "";
    row.appendChild(title);
    row.appendChild(meta);
    if (result.path && canPreviewVideo(result.extension || utilitySubtitleExtension(result.path))) {
      preview = document.createElement("video");
      preview.src = localFileUrl(result.path);
      preview.playsInline = true;
      configureLibraryPreviewMedia(preview);
      row.appendChild(preview);
    }
    row.appendChild(path);
    actions.className = "utility-subtitle-result-actions";
    importButton.type = "button";
    importButton.setAttribute("data-utility-busy-control", "true");
    importButton.disabled = state.utilityBusy;
    importButton.textContent = "Premiere 가져오기";
    importButton.addEventListener("click", function () { importUtilitySubtitleRemovalResult(result); });
    addButton.type = "button";
    addButton.setAttribute("data-utility-busy-control", "true");
    addButton.disabled = state.utilityBusy;
    addButton.textContent = "타임라인 추가";
    addButton.addEventListener("click", function () { addUtilitySubtitleRemovalResultToTimeline(result); });
    actions.appendChild(importButton);
    actions.appendChild(addButton);
    row.appendChild(actions);
    return row;
  }
