// Disabled: intentionally not loaded by client/index.html or client/index.js.
  function setUtilityChapterStatus(message, isError) {
    if (els.utilityChapterStatus) {
      els.utilityChapterStatus.textContent = message || "";
      els.utilityChapterStatus.classList.toggle("error", !!isError);
    }
  }

  function updateUtilityChapterStatusCards() {
    var scan = state.utilityChapterScan;
    var runner = findCodexRunner();
    if (els.utilityChapterSequenceStatus) {
      els.utilityChapterSequenceStatus.textContent = scan && scan.sequenceName ? scan.sequenceName : "대기 중";
    }
    if (els.utilityChapterSourceStatus) {
      els.utilityChapterSourceStatus.textContent = scan && scan.sourceLabel ? scan.sourceLabel : "확인 전";
    }
    if (els.utilityChapterCaptionCount) {
      els.utilityChapterCaptionCount.textContent = scan && scan.captionCount !== undefined ? String(scan.captionCount) : "-";
    }
    if (els.utilityChapterCodexStatus) {
      els.utilityChapterCodexStatus.textContent = runner && runner.command ? runner.label || "codex" : "확인 필요";
    }
    if (els.utilityChapterLastResult) {
      if (state.utilityChapterLastResult) {
        els.utilityChapterLastResult.textContent = "적용 " + String(state.utilityChapterLastResult.created || 0) + "개";
      } else if (state.utilityChapterPreview) {
        els.utilityChapterLastResult.textContent = "미리보기 " + String((state.utilityChapterPreview.reviewedChapters || []).length) + "개";
      } else if (state.utilityChapterReview.length) {
        els.utilityChapterLastResult.textContent = "분석 " + String(state.utilityChapterReview.length) + "개";
      } else {
        els.utilityChapterLastResult.textContent = "분석 필요";
      }
    }
    refreshUtilityActionAvailability();
  }

  function invalidateUtilityChapterPlan() {
    state.utilityChapterReview = [];
    state.utilityChapterPreview = null;
    renderUtilityChapterMarkers();
    updateUtilityChapterStatusCards();
  }

  function invalidateUtilityChapterPreview() {
    state.utilityChapterPreview = null;
    renderUtilityChapterMarkers();
    updateUtilityChapterStatusCards();
  }

  function utilityChapterOptions() {
    return {
      rangeMode: els.utilityChapterRangeInput ? els.utilityChapterRangeInput.value : "full",
      targetCount: els.utilityChapterTargetCountInput ? els.utilityChapterTargetCountInput.value : "auto",
      minGapSeconds: Math.max(5, Number(els.utilityChapterMinGapInput && els.utilityChapterMinGapInput.value ? els.utilityChapterMinGapInput.value : 45) || 45),
      markerColor: Number(els.utilityChapterMarkerColorInput && els.utilityChapterMarkerColorInput.value ? els.utilityChapterMarkerColorInput.value : 0) || 0,
      titlePrefix: els.utilityChapterPrefixInput ? els.utilityChapterPrefixInput.value.trim() : "",
      includeDescription: els.utilityChapterDescriptionCheck ? !!els.utilityChapterDescriptionCheck.checked : true,
      previewOnly: els.utilityChapterPreviewOnlyCheck ? !!els.utilityChapterPreviewOnlyCheck.checked : true
    };
  }

  async function utilityChapterScanFromSubtitleResult() {
    var result = state.subtitleResult;
    var entries;
    var captions = [];
    var target;
    var context;
    var sequenceName;
    var i;
    if (!result) {
      return null;
    }
    entries = subtitleEntriesForVariant(result, state.subtitlePreviewVariant || state.subtitleCaptionVariant || "processed");
    if (!entries || !entries.length) {
      return null;
    }
    target = result.target || {};
    if (subtitleSequenceKeyFromTarget(target)) {
      context = await fetchSubtitleProjectContext();
      if (!subtitleTargetMatchesCurrentSequence(target, context)) {
        throw new Error("자막 탭 결과가 현재 활성 시퀀스와 다릅니다. 현재 시퀀스에서 자막을 다시 생성하거나 해당 시퀀스로 전환하세요.");
      }
    }
    for (i = 0; i < entries.length; i += 1) {
      if (entries[i] && !isNaN(Number(entries[i].start)) && !isNaN(Number(entries[i].end)) && Number(entries[i].end) > Number(entries[i].start) && trimText(entries[i].text || "")) {
        captions.push({
          index: captions.length + 1,
          start: Math.round(Number(entries[i].start || 0) * 1000) / 1000,
          end: Math.round(Number(entries[i].end || 0) * 1000) / 1000,
          text: trimText(entries[i].text || ""),
          trackIndex: -1,
          itemIndex: i,
          source: "subtitleResult"
        });
      }
    }
    if (!captions.length) {
      return null;
    }
    sequenceName = trimText(target.sequenceName || target.name || (context && context.activeSequence && context.activeSequence.name) || "자막 탭 결과");
    return {
      type: "scanUtilityCaptionMarkers",
      supported: true,
      source: "subtitleResult",
      sourceLabel: "자막 탭 결과",
      captionTrackCount: 0,
      captionCount: captions.length,
      captions: captions,
      errors: [],
      sequenceKey: subtitleSequenceKeyFromTarget(target) || subtitleSequenceKeyFromContext(context),
      sequenceID: target.sequenceID || target.id || "",
      sequenceName: sequenceName,
      sequenceTimebase: target.sequenceTimebase || target.timebase || (context && context.activeSequence && context.activeSequence.timebase) || "",
      sequenceZeroPoint: target.sequenceZeroPoint !== undefined ? target.sequenceZeroPoint : (target.zeroPoint !== undefined ? target.zeroPoint : ""),
      sequenceEnd: target.sequenceEnd !== undefined ? target.sequenceEnd : (target.end !== undefined ? target.end : "")
    };
  }

  async function scanUtilityCaptionMarkers() {
    var raw;
    var result;
    var subtitleScan;
    if (state.utilityBusy) {
      return;
    }
    setUtilityBusy(true);
    setUtilityChapterStatus("자막 탭 결과와 타임라인 캡션을 확인하는 중입니다.");
    try {
      subtitleScan = await utilityChapterScanFromSubtitleResult();
      if (subtitleScan && subtitleScan.captionCount) {
        state.utilityChapterScan = subtitleScan;
        state.utilityChapterReview = [];
        state.utilityChapterPreview = null;
        setUtilityChapterStatus("자막 탭 결과 사용: Premiere 캡션 API가 막혀 있어도 " + String(subtitleScan.captionCount || 0) + "개 자막을 챕터 분석에 사용할 수 있습니다.");
        return;
      }
      raw = await hostJsonCall("scanUtilityCaptionMarkers", { rangeMode: utilityChapterOptions().rangeMode }, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        state.utilityChapterScan = result.data || {};
        state.utilityChapterScan.sourceLabel = state.utilityChapterScan.sourceLabel || "Premiere 캡션";
        state.utilityChapterReview = [];
        state.utilityChapterPreview = null;
        if (state.utilityChapterScan.supported === false) {
          setUtilityChapterStatus(((state.utilityChapterScan.errors || ["현재 Premiere host에서 캡션을 읽을 수 없습니다."])[0]) + " 자막 탭에 결과가 없으면 먼저 자막을 생성하세요.", true);
        } else if (!state.utilityChapterScan.captionCount) {
          setUtilityChapterStatus(((state.utilityChapterScan.errors || ["읽을 수 있는 캡션이 없습니다."])[0]) + " 자막 탭의 현재 결과가 있으면 자막/캡션 스캔에서 우선 사용됩니다.", true);
        } else {
          setUtilityChapterStatus("캡션 스캔 완료: " + String(state.utilityChapterScan.captionCount || 0) + "개");
        }
      } else {
        setUtilityChapterStatus(result && result.error ? result.error : "캡션 스캔에 실패했습니다.", true);
      }
    } catch (error) {
      setUtilityChapterStatus(error && error.message ? error.message : String(error), true);
    } finally {
      setUtilityBusy(false);
      renderUtilityChapterMarkers();
      updateUtilityChapterStatusCards();
    }
  }

  function buildUtilityChapterCodexPrompt(captions, options) {
    var payload = {
      task: "timelineChapterMarkers",
      rules: [
        "Return JSON only.",
        "Use only the supplied caption time ranges.",
        "Title must be short and suitable for a Premiere marker.",
        "Description must be one short sentence.",
        "Avoid too many chapters, ads, chatter, and duplicate explanations."
      ],
      options: {
        rangeMode: options.rangeMode,
        targetCount: options.targetCount,
        minGapSeconds: options.minGapSeconds
      },
      captions: (captions || []).map(function (caption, index) {
        return {
          index: caption.index || index + 1,
          timeRange: { start: Number(caption.start || 0), end: Number(caption.end || 0) },
          captionText: String(caption.text || "")
        };
      }),
      outputSchema: {
        chapters: [
          {
            start: 12.3,
            end: 45.0,
            title: "핵심 질문 제시",
            description: "영상의 주요 문제를 설명하는 구간",
            captionRefs: [1, 2, 3],
            confidence: 0.86
          }
        ]
      }
    };
    return "Analyze these Premiere timeline captions and propose chapter markers.\n" + JSON.stringify(payload, null, 2);
  }

  function extractUtilityChapterJson(text) {
    var raw = String(text || "").trim();
    var match;
    if (!raw) {
      throw new Error("Codex CLI가 빈 응답을 반환했습니다.");
    }
    try {
      return JSON.parse(raw);
    } catch (_) {}
    match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error("Codex CLI 응답에서 JSON을 찾지 못했습니다.");
  }

  function validateUtilityChapterAnalysis(output, captions) {
    var chapters = output && output.chapters && output.chapters.length ? output.chapters : [];
    var captionCount = captions ? captions.length : 0;
    var result = [];
    var chapter;
    var start;
    var end;
    var refs;
    var i;
    var j;
    if (!chapters.length) {
      throw new Error("Codex CLI가 챕터 후보를 반환하지 않았습니다.");
    }
    for (i = 0; i < chapters.length; i += 1) {
      chapter = chapters[i] || {};
      start = Number(chapter.start);
      end = Number(chapter.end);
      refs = Array.isArray(chapter.captionRefs) ? chapter.captionRefs : [];
      if (isNaN(start) || start < 0 || isNaN(end) || end <= start) {
        throw new Error("Codex CLI가 잘못된 챕터 시간을 반환했습니다.");
      }
      for (j = 0; j < refs.length; j += 1) {
        if (Number(refs[j]) < 0 || Number(refs[j]) > captionCount + 1) {
          throw new Error("Codex CLI가 존재하지 않는 captionRefs를 반환했습니다.");
        }
      }
      result.push({
        id: "chapter-" + i + "-" + Math.round(start * 1000),
        keep: true,
        start: Math.round(start * 1000) / 1000,
        end: Math.round(end * 1000) / 1000,
        title: String(chapter.title || "Chapter " + (i + 1)).slice(0, 80),
        description: String(chapter.description || "").slice(0, 240),
        captionRefs: refs,
        confidence: Math.max(0, Math.min(1, Number(chapter.confidence || 0)))
      });
    }
    return result;
  }

  async function analyzeUtilityChapterMarkers() {
    var runner;
    var captions;
    var options;
    var prompt;
    var outputPath;
    var runResult;
    var output;
    if (state.utilityBusy) {
      return;
    }
    captions = state.utilityChapterScan && state.utilityChapterScan.captions ? state.utilityChapterScan.captions : [];
    if (!captions.length) {
      setUtilityChapterStatus("분석할 캡션이 없습니다. 먼저 캡션 스캔을 실행하세요.", true);
      return;
    }
    runner = findCodexRunner();
    if (!runner || !runner.command) {
      setUtilityChapterStatus("Codex CLI 확인 필요: codex 명령을 찾지 못했습니다.", true);
      return;
    }
    options = utilityChapterOptions();
    prompt = buildUtilityChapterCodexPrompt(captions, options);
    outputPath = subtitleCodexLastMessagePath();
    setUtilityBusy(true);
    setUtilityChapterStatus("Codex CLI로 캡션을 분석하는 중입니다.");
    try {
      runResult = await runCodexCli(runner, prompt, {
        outputFile: outputPath,
        softTimeoutMs: SUBTITLE_CODEX_TIMEOUT_MS,
        timeoutMs: SUBTITLE_CODEX_HARD_TIMEOUT_MS,
        onSoftTimeout: function () {
          setUtilityChapterStatus("Codex 챕터 분석이 예상보다 오래 걸리고 있습니다. 프로세스를 유지한 채 결과 파일을 기다립니다.");
        }
      });
      output = extractUtilityChapterJson(readCodexOutputText(runResult, outputPath));
      state.utilityChapterReview = validateUtilityChapterAnalysis(output, captions);
      state.utilityChapterPreview = null;
      state.utilityChapterLastResult = null;
      setUtilityChapterStatus("챕터 분석 완료: " + String(state.utilityChapterReview.length) + "개 후보");
    } catch (error) {
      state.utilityChapterReview = [];
      state.utilityChapterPreview = null;
      setUtilityChapterStatus(subtitleCodexErrorMessage ? subtitleCodexErrorMessage(error) : (error && error.message ? error.message : String(error)), true);
    } finally {
      setUtilityBusy(false);
      renderUtilityChapterMarkers();
      updateUtilityChapterStatusCards();
    }
  }

  function readCodexOutputText(runResult, outputPath) {
    if (outputPath && node.available && node.fs && node.fs.existsSync(outputPath)) {
      return node.fs.readFileSync(outputPath, "utf8");
    }
    return (runResult && (runResult.stdout || runResult.stderr)) || "";
  }

  function filterUtilityReviewedChapters() {
    return state.utilityChapterReview.filter(function (chapter) {
      return chapter && chapter.keep !== false;
    }).map(function (chapter, index) {
      var prefix = utilityChapterOptions().titlePrefix;
      return {
        start: Number(chapter.start || 0),
        end: Number(chapter.end || chapter.start || 0),
        title: (prefix ? prefix + " " : "") + String(chapter.title || "Chapter " + (index + 1)),
        description: String(chapter.description || ""),
        captionRefs: chapter.captionRefs || [],
        confidence: Number(chapter.confidence || 0)
      };
    });
  }

  function utilityChapterPayload(previewOnly) {
    var options = utilityChapterOptions();
    return {
      sequenceKey: state.utilityChapterScan ? state.utilityChapterScan.sequenceKey : "",
      sequenceID: state.utilityChapterScan ? state.utilityChapterScan.sequenceID : "",
      sequenceName: state.utilityChapterScan ? state.utilityChapterScan.sequenceName : "",
      analysisRange: { mode: options.rangeMode },
      markerColor: options.markerColor,
      includeDescription: options.includeDescription,
      previewOnly: !!previewOnly,
      sourceAnalysisMetadata: {
        source: "codex-cli",
        captionCount: state.utilityChapterScan ? state.utilityChapterScan.captionCount : 0
      },
      reviewedChapters: filterUtilityReviewedChapters()
    };
  }

  async function previewUtilityChapterMarkers() {
    var payload;
    var raw;
    var result;
    if (state.utilityBusy || !state.utilityChapterReview.length) {
      return;
    }
    payload = utilityChapterPayload(true);
    setUtilityBusy(true);
    setUtilityChapterStatus("챕터 마커 미리보기를 검증하는 중입니다.");
    try {
      raw = await hostJsonCall("previewUtilityChapterMarkers", payload, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        state.utilityChapterPreview = result.data || {};
        setUtilityChapterStatus("마커 미리보기 완료: " + String((state.utilityChapterPreview.reviewedChapters || []).length) + "개 적용 예정");
      } else {
        state.utilityChapterPreview = null;
        setUtilityChapterStatus(result && result.error ? result.error : "마커 미리보기에 실패했습니다.", true);
      }
    } catch (error) {
      state.utilityChapterPreview = null;
      setUtilityChapterStatus(error && error.message ? error.message : String(error), true);
    } finally {
      setUtilityBusy(false);
      renderUtilityChapterMarkers();
      updateUtilityChapterStatusCards();
    }
  }

  async function applyUtilityChapterMarkers() {
    var payload;
    var reviewedChapters;
    var raw;
    var result;
    if (state.utilityBusy || !state.utilityChapterPreview) {
      return;
    }
    reviewedChapters = filterUtilityReviewedChapters();
    payload = utilityChapterPayload(false);
    payload.reviewedChapters = reviewedChapters;
    if (!reviewedChapters.length) {
      setUtilityChapterStatus("적용할 reviewedChapters가 없습니다.", true);
      return;
    }
    setUtilityBusy(true);
    setUtilityChapterStatus("Premiere 시퀀스에 챕터 마커를 적용하는 중입니다.");
    try {
      raw = await hostJsonCall("applyUtilityChapterMarkers", payload, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        state.utilityChapterLastResult = result.data || {};
        state.utilityChapterPreview = null;
        setUtilityChapterStatus("챕터 마커 적용 완료: " + String(state.utilityChapterLastResult.created || 0) + "개 생성");
      } else {
        setUtilityChapterStatus(result && result.error ? result.error : "챕터 마커 적용에 실패했습니다.", true);
      }
    } catch (error) {
      setUtilityChapterStatus(error && error.message ? error.message : String(error), true);
    } finally {
      setUtilityBusy(false);
      renderUtilityChapterMarkers();
      updateUtilityChapterStatusCards();
    }
  }

  function seekUtilityChapterMarker(chapter) {
    var time = chapter && !isNaN(Number(chapter.start)) ? Number(chapter.start) : 0;
    hostJsonCall("seekTimeline", { time: time }, HOST_SEEK_TIMEOUT_MS).catch(function () {});
  }


  function renderUtilityChapterMarkers() {
    var list = els.utilityChapterMarkerList;
    var summary = els.utilityChapterSummary;
    var chapters = state.utilityChapterReview || [];
    var i;
    var row;
    var keep;
    var title;
    var desc;
    var meta;
    if (summary) {
      summary.textContent = chapters.length
        ? "리뷰 후보 " + String(chapters.length) + "개 · 유지 " + String(filterUtilityReviewedChapters().length) + "개"
        : "아직 챕터 분석 결과가 없습니다.";
    }
    if (!list) {
      return;
    }
    while (list.firstChild) {
      list.removeChild(list.firstChild);
    }
    if (!chapters.length) {
      row = document.createElement("div");
      row.className = "utility-preview-empty";
      row.textContent = "캡션 스캔 후 챕터 분석을 실행하면 여기에 리뷰 리스트가 표시됩니다.";
      list.appendChild(row);
      refreshUtilityActionAvailability();
      return;
    }
    for (i = 0; i < chapters.length; i += 1) {
      row = document.createElement("div");
      row.className = "utility-chapter-row";
      row.setAttribute("data-index", String(i));
      keep = document.createElement("input");
      keep.type = "checkbox";
      keep.checked = chapters[i].keep !== false;
      keep.addEventListener("change", (function (index, input) {
        return function () {
          state.utilityChapterReview[index].keep = input.checked;
          state.utilityChapterPreview = null;
          renderUtilityChapterMarkers();
          updateUtilityChapterStatusCards();
        };
      })(i, keep));
      title = document.createElement("input");
      title.type = "text";
      title.value = chapters[i].title || "";
      title.addEventListener("input", (function (index, input) {
        return function () {
          state.utilityChapterReview[index].title = input.value;
          state.utilityChapterPreview = null;
        };
      })(i, title));
      desc = document.createElement("textarea");
      desc.rows = 2;
      desc.value = chapters[i].description || "";
      desc.addEventListener("input", (function (index, input) {
        return function () {
          state.utilityChapterReview[index].description = input.value;
          state.utilityChapterPreview = null;
        };
      })(i, desc));
      meta = document.createElement("button");
      meta.type = "button";
      meta.className = "utility-chapter-meta";
      meta.textContent = formatTimeLabel(chapters[i].start) + " · refs " + (chapters[i].captionRefs || []).join(", ") + " · " + Math.round((chapters[i].confidence || 0) * 100) + "%";
      meta.addEventListener("click", (function (chapter) {
        return function () { seekUtilityChapterMarker(chapter); };
      })(chapters[i]));
      row.appendChild(keep);
      row.appendChild(meta);
      row.appendChild(title);
      row.appendChild(desc);
      list.appendChild(row);
    }
    refreshUtilityActionAvailability();
  }
