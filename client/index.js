(function () {
  "use strict";

  var FEATURE_DEFAULTS_STORAGE_KEY = "premiereAgent.featureDefaults";
  var LIBRARY_FOLDERS_STORAGE_KEY = "premiereAgent.libraryFolders";
  var LIBRARY_VIEW_STORAGE_KEY = "premiereAgent.libraryView";
  var LIBRARY_FAVORITES_STORAGE_KEY = "premiereAgent.libraryFavorites";
  var LIBRARY_SESSION_STORAGE_KEY = "premiereAgent.librarySession";
  var MEDIA_API_KEYS_STORAGE_KEY = "premiereAgent.mediaApiKeys";
  var MEDIA_SEARCH_STORAGE_KEY = "premiereAgent.mediaSearch";
  var MEDIA_ARCHIVE_STORAGE_KEY = "premiereAgent.mediaArchive";
  var SUBTITLE_SETTINGS_STORAGE_KEY = "premiereAgent.subtitleSettings";
  var SILENCE_LAYOUT_STORAGE_KEY = "premiereAgent.silenceLayout";
  var MEDIA_CACHE_DIR_NAME = "media-cache";
  var MEDIA_ARCHIVE_DIR_NAME = "media-archive";
  var MEDIA_ARCHIVE_FILE_NAME = "archive.json";
  var PASTE_IMAGE_DIR_NAME = "paste-images";
  var LIBRARY_SVG_PROXY_DIR_NAME = "library-proxies/svg";
  var LIBRARY_SVG_MAX_TEXT_BYTES = 2 * 1024 * 1024;
  var LIBRARY_AEPX_MAX_TEXT_BYTES = 512 * 1024;
  var PASTE_PROJECT_BIN_NAME = "TF agent Paste";
  var PASTE_IMAGE_DURATION_SECONDS = 5;
  var SCREENSHOT_CANDIDATE_LIMIT = 6;
  var SCREENSHOT_REFRESH_SETTLE_MS = 180;
  var TOOLS_SIDEBAR_STORAGE_KEY = "premiereAgent.toolsSidebarCollapsed";
  var LIBRARY_STATE_FILE_NAME = "library-state.json";
  var HOST_ACTION_TIMEOUT_MS = 12 * 60 * 1000;
  var LIBRARY_TIMELINE_TIMEOUT_MS = 60 * 1000;
  var MEDIA_SEARCH_TIMEOUT_MS = 25000;
  var MEDIA_DOWNLOAD_TIMEOUT_MS = 5 * 60 * 1000;
  var MEDIA_SEARCH_PER_PAGE = 18;
  var HOST_SEEK_TIMEOUT_MS = 8000;
  var SILENCE_TARGET_TIMEOUT_MS = 5 * 60 * 1000;
  var SILENCE_RESOLVE_TIMEOUT_MS = 10 * 60 * 1000;
  var SILENCE_SCAN_TIMEOUT_MS = 24 * 60 * 60 * 1000;
  var SUBTITLE_RESOLVE_TIMEOUT_MS = 30 * 1000;
  var SUBTITLE_TRANSCRIBE_TIMEOUT_MS = 90 * 60 * 1000;
  var silenceUiModel = window.PremiereSilenceUiModel || {
    DEFAULTS: { silenceDb: -35, minSilence: 0.5, silencePadding: 0.3 },
    summarizeRanges: null,
    groupRangesByTarget: null,
    groupSilenceTargetsBySource: null
  };
  var mediaSearchModel = window.TFAgentMediaSearchModel || {};
  var subtitleNgModel = window.TFAgentSubtitleNgModel || requireOptionalSubtitleNgModel();
  var subtitleCodexModel = window.TFAgentSubtitleCodexModel || requireOptionalSubtitleCodexModel();
  var subtitleHistoryModel = window.TFAgentSubtitleHistoryModel || requireOptionalSubtitleHistoryModel();
  var ttsTextModel = window.TFAgentTtsTextModel || requireOptionalTtsTextModel();
  var ttsCatalogModel = window.TFAgentTtsVoiceCatalogModel || {};
  var ttsProviderApi = window.TFAgentTtsProviderApi || {};
  var audioToolModel = ensureAudioToolModel(window.TFAgentAudioToolModel || requireOptionalAudioToolModel());
  var multicamModel = window.TFAgentMulticamModel || requireOptionalMulticamModel();
  var codexAdapter = window.TFAgentCodexAdapter || requireOptionalCodexAdapter();
  var utilitySubtitleRemovalModel = window.TFAgentUtilitySubtitleRemovalModel || requireOptionalUtilitySubtitleRemovalModel();
  var SILENCE_DEFAULT_DB = silenceUiModel.DEFAULTS.silenceDb;
  var SILENCE_DEFAULT_MIN_DURATION = silenceUiModel.DEFAULTS.minSilence;
  var SILENCE_DEFAULT_PADDING = silenceUiModel.DEFAULTS.silencePadding;
  var SILENCE_RANGE_MERGE_GAP_SECONDS = 0.6;
  var SILENCE_MAX_APPLY_RANGES = 5000;
  var SUBTITLE_ALLOWED_MODELS = ["large-v3-turbo", "medium"];
  var SUBTITLE_DEFAULT_MODEL = "large-v3-turbo";
  var SUBTITLE_ENGINE_PYTHON_PACKAGE = "whisperx";
  var SUBTITLE_HISTORY_TAB_REFRESH_TTL_MS = 5000;
  var SUBTITLE_CODEX_TIMEOUT_MS = 8 * 60 * 1000;
  var SUBTITLE_CODEX_HARD_TIMEOUT_MS = Math.max(SUBTITLE_CODEX_TIMEOUT_MS, 30 * 60 * 1000);
  var AUTO_EDIT_MAX_ACTIONS = 20;
  var SUBTITLE_AUDIO_EXTRACT_HARD_TIMEOUT_MS = Math.max(HOST_ACTION_TIMEOUT_MS, 30 * 60 * 1000);
  var SUBTITLE_TRANSCRIBE_HARD_TIMEOUT_MS = Math.max(SUBTITLE_TRANSCRIBE_TIMEOUT_MS, 3 * 60 * 60 * 1000);
  var FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS = 10 * 60 * 1000;
  var FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS = 45 * 60 * 1000;
  var FRAME_AI_IMAGE_DURATION_SECONDS = 5;
  var FRAME_AI_OUTPUT_POLL_INTERVAL_MS = 5000;
  var FRAME_AI_OUTPUT_STABLE_DELAY_MS = 1200;
  var FRAME_AI_REFERENCE_THUMBNAIL_TIMEOUT_MS = 45 * 1000;
  var EFFECT_QUICK_PALETTE_EXTENSION_ID = "com.dnal.premiereagent.effectPalette";
  var EFFECT_QUICK_PALETTE_WINDOW_WIDTH = 520;
  var EFFECT_QUICK_PALETTE_WINDOW_HEIGHT = 640;
  var EFFECT_QUICK_OPEN_REQUEST_FILE_NAME = "effect-palette-open-request.json";
  var EFFECT_QUICK_NATIVE_STATE_FILE_NAME = "effect-palette-native-state.json";
  var EFFECT_QUICK_NATIVE_ACTION_FILE_NAME = "effect-palette-native-action.json";
  var EFFECT_QUICK_NATIVE_DIAGNOSTICS_FILE_NAME = "effect-palette-native-diagnostics.json";
  var EFFECT_QUICK_NATIVE_OVERLAY_SCRIPT = "client/effect-palette-overlay.ps1";
  var EFFECT_QUICK_NATIVE_ACTION_POLL_INTERVAL_MS = 150;
  var EFFECT_QUICK_NATIVE_VISIBILITY_ACK_TIMEOUT_MS = 1200;
  var EFFECT_QUICK_FAVORITES_STORAGE_KEY = "premiereAgent.effectFavorites";
  var EFFECT_QUICK_CLOSE_AFTER_APPLY_STORAGE_KEY = "premiereAgent.effectCloseAfterApply";
  var EFFECT_QUICK_OPEN_RETRY_DELAYS_MS = [120, 360];
  var EFFECT_QUICK_OPEN_RETRY_INTERVAL_MS = 180;
  var EFFECT_QUICK_OPEN_ACK_TIMEOUT_MS = 8000;
  var FRAME_AI_PROGRESS_META = {
    idle: { percent: 0, label: "프레임 없음", text: "먼저 현재 프레임을 가져오세요." },
    captureFrame: { percent: 18, label: "프레임 준비됨", text: "원본 프레임이 준비되었습니다." },
    codexImagegen2: { percent: 48, label: "생성 중", text: "imagegen2가 새 이미지를 만들고 있습니다." },
    verifyOutput: { percent: 68, label: "생성 마무리", text: "생성된 파일을 검증하고 있습니다." },
    import: { percent: 82, label: "추가 중", text: "Premiere 프로젝트에 이미지를 추가하고 있습니다." },
    timelineAdd: { percent: 94, label: "타임라인 추가", text: "현재 playhead 위치에 이미지를 추가하고 있습니다." },
    done: { percent: 100, label: "타임라인 추가 완료", text: "Frame AI 작업이 완료되었습니다." },
    failed: { percent: 100, label: "실패", text: "상태 메시지를 확인하세요." }
  };
  var TTS_GPU_ONLY = true;
  var TTS_BIN_NAME = "TF agent TTS";
  var TTS_ENGINE_DIR_NAME = "tts";
  var TTS_OUTPUT_DIR_NAME = "tts";
  var TTS_RESULTS_FILE_NAME = "tts-results.json";
  var TTS_SAMPLE_DIR_NAME = "samples";
  var TTS_INSTALL_TIMEOUT_MS = 90 * 60 * 1000;
  var TTS_GENERATE_TIMEOUT_MS = 30 * 60 * 1000;
  var TTS_GENERATE_HARD_TIMEOUT_MS = Math.max(TTS_GENERATE_TIMEOUT_MS, 60 * 60 * 1000);
  var TTS_FIXED_SPEED = 1.0;
  var TTS_FIXED_QUALITY_STEPS = 8;
  var AUDIO_SPEED_DEFAULT_PERCENT = 100;
  var AUDIO_SPEED_MIN_PERCENT = 50;
  var AUDIO_SPEED_MAX_PERCENT = 200;
  var AUDIO_PITCH_REFERENCE_SPEEDS = [50, 75, 100, 125, 150, 200];
  var TTS_DEFAULT_SAMPLE_TEXT = "안녕하세요. 샘플 음성입니다.";
  var UTILITY_REUSE_EXISTING_FOLDERS_DEFAULT = false;
  var UTILITY_CREATE_EMPTY_FOLDERS_DEFAULT = false;
  var UTILITY_SKIP_SEQUENCES_DEFAULT = false;
  var UTILITY_INCLUDE_OFFLINE_DEFAULT = true;
  var UTILITY_SUBTITLE_REMOVAL_HARD_TIMEOUT_MS = Math.max(HOST_ACTION_TIMEOUT_MS, 30 * 60 * 1000);
  var TTS_VOICES = [
    { voiceId: "F1", label: "서윤", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "F2", label: "민서", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "F3", label: "지아", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "F4", label: "하린", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "F5", label: "나은", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "M1", label: "지훈", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "M2", label: "도현", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "M3", label: "민준", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "M4", label: "서준", sampleText: TTS_DEFAULT_SAMPLE_TEXT },
    { voiceId: "M5", label: "현우", sampleText: TTS_DEFAULT_SAMPLE_TEXT }
  ];
  var MAX_LIBRARY_ASSETS = 1200;
  var LIBRARY_EXTENSIONS = {
    video: ["mp4", "mov", "m4v", "avi", "mxf", "mkv", "webm", "3gp", "mpg", "mpeg", "wmv", "ogv", "ogm"],
    image: ["png", "jpg", "jpeg", "gif", "webp", "tif", "tiff", "bmp", "psd", "ai", "eps", "svg", "exr", "dpx", "apng"],
    audio: ["wav", "mp3", "aif", "aiff", "m4a", "aac", "flac", "ogg", "oga", "wma", "ac3", "mp2", "mpa"],
    project: ["prproj", "aep", "aepx", "aet", "mogrt", "ffx", "prfpset", "prpreset", "sqpreset"],
    other: ["jsx", "jsxbin", "json", "mgjson", "csv", "tsv", "txt", "srt", "vtt", "c4d"]
  };
  var cs = createCSInterface();
  var node = loadNode();
  var state = {
    extensionRoot: normalizePath(extensionRootPath()),
    hostPremiere: null,
    activeTool: "silence",
    codexRunner: null,
    autoEditBusy: false,
    autoEditProjectSequences: [],
    autoEditSequenceListBusy: false,
    autoEditSequenceListPromise: null,
    autoEditSelectedSequenceKey: "",
    autoEditSelectedSequenceID: "",
    autoEditSelectedSequenceName: "",
    autoEditCurrentSequenceKey: "",
    autoEditCurrentSequenceName: "",
    autoEditValidatedSequenceKey: "",
    autoEditValidatedSequenceID: "",
    autoEditValidatedSequenceName: "",
    autoEditScan: null,
    autoEditProposal: null,
    autoEditLastResult: null,
    frameAiBusy: false,
    frameAiGenerating: false,
    frameAiStage: "idle",
    frameAiSource: null,
    frameAiGenerated: null,
    frameAiLastImport: null,
    frameAiPendingOutput: null,
    frameAiPollToken: 0,
    frameAiAutoAddedOutputPath: "",
    frameAiThumbnailSubtitleInsight: null,
    frameAiThumbnailStatusText: "",
    frameAiThumbnailStatusError: false,
    effectQuickPointer: null,
    effectQuickOpenSequence: 0,
    effectQuickOpenRetryTimer: null,
    effectQuickNativeRequestId: "",
    effectQuickNativeEffects: [],
    effectQuickNativeListMeta: null,
    effectQuickNativeOverlayProcess: null,
    effectQuickNativeVisibilityFallbackTimer: null,
    effectQuickNativeActionPollTimer: null,
    effectQuickNativeLastActionId: "",
    effectQuickNativeLastStatus: "",
    effectQuickNativeLastError: false,
    toolsSidebarCollapsed: false,
    libraryBusy: false,
    libraryFolders: [],
    activeLibraryFolder: "",
    libraryCurrentPath: "",
    libraryAssets: [],
    libraryFilteredAssets: [],
    selectedLibraryAsset: null,
    libraryBrowseMode: "folder",
    libraryViewMode: "thumb",
    libraryThumbSize: 132,
    librarySearchQuery: "",
    libraryTypeFilter: "all",
    libraryExtensionFilter: "all",
    libraryPage: 1,
    libraryPageSize: 120,
    librarySidebarWidth: 204,
    libraryPreviewWidth: 320,
    libraryPreviewLayout: "side",
    libraryPreviewInfoExpanded: null,
    libraryVideoThumbs: {},
    libraryThumbRunId: 0,
    libraryFavoriteGroups: [],
    activeLibraryFavoriteGroupId: "default",
    libraryFavoritesOnly: false,
    utilityBusy: false,
    activeUtilitySubtab: "folder",
    utilityScan: null,
    utilityPreview: null,
    utilityLastResult: null,
    utilityChapterScan: null,
    utilityChapterReview: [],
    utilityChapterPreview: null,
    utilityChapterLastResult: null,
    utilitySubtitleRemovalScan: null,
    utilitySubtitleRemovalClips: [],
    utilitySubtitleRemovalResults: [],
    utilitySubtitleRemovalLastResult: null,
    utilitySubtitleRemovalProgressStage: "idle",
    mediaBusy: false,
    mediaView: "search",
    mediaType: "photo",
    mediaProviderFilter: "all",
    mediaQuery: "",
    mediaPage: 1,
    mediaPerPage: MEDIA_SEARCH_PER_PAGE,
    mediaResults: [],
    mediaSearchStorage: null,
    mediaProjectContext: null,
    mediaProjectKey: "project-unsaved",
    mediaSearchStatusText: "",
    mediaSearchStatusError: false,
    mediaArchiveItems: [],
    mediaApiKeys: { pexels: "", unsplash: "", pixabay: "" },
    pasteBusy: false,
    pasteLastResult: null,
    pasteLastError: "",
    pasteImageCandidates: [],
    pasteSelectedCandidateId: "",
    silenceBusy: false,
    silenceAdvancedOpen: false,
    silenceWorkflowStep: "select",
    silenceTargetPanelWidth: 320,
    silenceListExpanded: false,
    silenceSubtitleContextBefore: true,
    silenceSubtitleContextAfter: true,
    silenceProjectSequences: [],
    silenceSequenceListBusy: false,
    silenceSequenceListPromise: null,
    silenceSelectedSequenceKey: "",
    silenceSelectedSequenceID: "",
    silenceSelectedSequenceName: "",
    silenceCurrentSequenceKey: "",
    silenceCurrentSequenceName: "",
    silenceValidatedSequenceKey: "",
    silenceValidatedSequenceID: "",
    silenceValidatedSequenceName: "",
    silenceTargets: [],
    silenceDefaultTargetIds: [],
    silenceTargetSequenceKey: "",
    silenceTargetSequenceName: "",
    activeSilenceTargetId: "",
    activeSilenceRangeId: "",
    silencePreview: null,
    silenceScanInProgress: false,
    silenceScanCancelToken: null,
    silenceScanRunId: 0,
    subtitleBusy: false,
    subtitleStage: "idle",
    subtitleStageStartedAt: 0,
    subtitleProgressTimer: null,
    subtitleProcess: null,
    subtitleEngineBusy: false,
    subtitleSourceBusy: false,
    subtitleSourceRefreshPromise: null,
    subtitleEngine: null,
    subtitleProjectSequences: [],
    subtitleSequenceListBusy: false,
    subtitleSequenceListPromise: null,
    subtitleSelectedSequenceKey: "",
    subtitleSelectedSequenceID: "",
    subtitleSelectedSequenceName: "",
    subtitleCurrentSequenceKey: "",
    subtitleCurrentSequenceName: "",
    subtitleValidatedSequenceKey: "",
    subtitleValidatedSequenceID: "",
    subtitleValidatedSequenceName: "",
    subtitleTargets: [],
    subtitleDefaultTargetIds: [],
    subtitleTargetSequenceKey: "",
    subtitleResult: null,
    subtitleInsight: null,
    activeSubtitleInsightPlatform: "all",
    subtitleNgCandidates: [],
    subtitleSplitSettings: subtitleNgModel.normalizeSubtitleSplitSettings({}),
    activeSubtitleStage: "create",
    activeSubtitleSubtab: "preview",
    activeSubtitlePreviewIndex: -1,
    subtitleProjectContext: null,
    subtitleProjectKey: "",
    subtitleHistoryRecords: [],
    activeSubtitleHistoryId: "",
    subtitleHistorySkipped: 0,
    subtitleHistoryLoadBusy: false,
    subtitleHistoryRefreshPromise: null,
    subtitleHistoryLastRefreshAt: 0,
    subtitleInstallProcess: null,
    subtitleCodexBusy: false,
    subtitleCodexStage: "idle",
    subtitleCodexStageStartedAt: 0,
    subtitleCodexRunner: null,
    subtitlePreviewVariant: "processed",
    subtitleCaptionVariant: "processed",
    subtitleCaptionMode: "korean",
    subtitleCorrectionLanguage: subtitleCodexModel.DEFAULT_CORRECTION_LANGUAGE || "ko",
    subtitleCleanupFillers: false,
    subtitleTranslationLanguage: subtitleCodexModel.DEFAULT_TRANSLATION_LANGUAGE || "en",
    ttsBusy: false,
    ttsEngine: null,
    ttsResults: [],
    selectedTtsResultId: "",
    selectedTtsVoiceId: "F1",
    activeTtsSubtab: "voice",
    ttsResultsAutoRevealed: false,
    ttsInstallProcess: null,
    ttsProvider: "supertonic",
    ttsProviderClient: null,
    ttsRemoteCatalogs: { typecast: [], elevenlabs: [] },
    ttsPendingSharedSave: null,
    ttsRemoteFilters: { search: "", language: "all", gender: "all", age: "all", useCase: "all", favoriteOnly: false, page: 1 },
    ttsFavoriteStates: {},
    ttsSelectedRemoteVoices: { typecast: "", elevenlabs: "" },
    audioBusy: false,
    audioSpeedPercent: AUDIO_SPEED_DEFAULT_PERCENT,
    audioPitchRatio: 1,
    audioLastResult: null,
    multicamBusy: false,
    multicamContext: null,
    multicamAnalysis: null,
    multicamSegments: [],
    multicamSpeakerMappings: [],
    multicamSourceMode: "separateAudio",
    multicamRangeMode: "full",
    multicamEditPolicy: "disableNonSpeaker"
  };

  var els = {};
  var commandLookupCache = {};

  window.onerror = function (message, source, line) {
    if (!isAppReady()) {
      showBootError("패널 스크립트 오류", String(message || "알 수 없는 오류") + (line ? " (" + line + ")" : ""));
    }
  };
  window.onunhandledrejection = function (event) {
    if (!isAppReady()) {
      showBootError("패널 비동기 오류", errorMessage(event && event.reason ? event.reason : event));
    }
  };
  window.addEventListener("beforeunload", cleanupSubtitleRuntimeState);
  window.addEventListener("beforeunload", cleanupEffectQuickPaletteRuntime);

  document.addEventListener("DOMContentLoaded", function () {
    try {
      setBootMessage("TF agent 로딩 중", "패널 UI를 초기화하고 있습니다.", false);
      cacheElements();
      wireEvents();
      installEffectPaletteBridge();
      loadToolsSidebarState();
      loadFeatureDefaults();
      loadSubtitleSplitSettings();
      loadSilenceLayoutSettings();
      setSilenceAdvancedOpen(false);
      updateSilenceStepFlow("select");
      updateSilenceActionAvailability();
      loadLibrarySessionState();
      loadLibraryFolders();
      loadMediaApiKeys();
      loadMediaSearchSettings();
      loadMediaArchive();
      renderMediaControls();
      renderMediaResults();
      loadTtsResults();
      renderTtsResults();
      selectTtsVoice(state.selectedTtsVoiceId);
      updateTtsCharCount();
      setTtsSubtab("voice");
      revealStoredTtsResultsOnce();
      syncAudioSpeedControls("init");
      renderAudioResult(null);
      renderMulticamTracks();
      renderMulticamSpeakerMappings();
      renderMulticamSegments();
      setMulticamBusy(false);
      setUtilitySubtab("folder");
      renderUtilityOrganizationPreview();
      renderUtilityChapterMarkers();
      setUtilityBusy(false);
      setWorkspaceTab("tools");
      setToolDetail("silence");
      renderSilenceRefreshGate();
      setSubtitleBusy(false);
      setSubtitleEngineBusy(false);
      setSubtitleSourceBusy(false);
      setTtsBusy(false);
      setAudioBusy(false);
      markAppReady();
      detectHost();
    } catch (error) {
      showBootError("TF agent 초기화 실패", errorMessage(error));
      try {
        addMessage("system error", "패널 초기화 실패: " + errorMessage(error));
      } catch (_) {}
    }
  });

  function loadNode() {
    if (typeof require !== "function") {
      return { available: false };
    }
    try {
      return {
        available: true,
        fs: require("fs"),
        path: require("path"),
        os: require("os"),
        http: require("http"),
        https: require("https"),
        crypto: require("crypto"),
        childProcess: require("child_process"),
        Buffer: require("buffer").Buffer
      };
    } catch (error) {
      return { available: false, error: error };
    }
  }

  function requireOptionalTtsTextModel() {
    try {
      if (typeof require === "function") {
        return require("./tts-text-model.js");
      }
    } catch (_) {}
    return {
      normalizeTtsScript: function (text) {
        return String(text || "").trim();
      }
    };
  }

  function requireOptionalAudioToolModel() {
    try {
      if (typeof require === "function") {
        return require("./audio-tool-model.js");
      }
    } catch (_) {}
    return {
      DEFAULT_SPEED_PERCENT: 100,
      MIN_SPEED_PERCENT: 50,
      MAX_SPEED_PERCENT: 200,
      normalizeSpeedPercent: function (value) {
        var number = Number(value);
        if (!isFinite(number) || number <= 0) {
          return 100;
        }
        return Math.max(50, Math.min(200, Math.round(number * 100) / 100));
      },
      pitchRatioForSpeed: function (speedPercent) {
        var speed = this.normalizeSpeedPercent(speedPercent);
        return Math.round((100 / speed) * 100) / 100;
      },
      buildAudioSpeedPitchPayload: function (options) {
        var speedPercent = this.normalizeSpeedPercent(options && options.speedPercent);
        var pitchRatio = options && typeof options.pitchRatio === "number" ? options.pitchRatio : this.pitchRatioForSpeed(speedPercent);
        pitchRatio = Math.round(Number(pitchRatio || 1) * 100) / 100;
        return {
          type: "applyAudioSpeedPitch",
          selectedOnly: true,
          speedPercent: speedPercent,
          pitchRatio: pitchRatio,
          pitchParamValue: pitchRatio,
          pitchEffectName: "Pitch Shifter"
        };
      },
      buildAudioPitchDisplayGuide: function (options) {
        return audioPitchDisplayGuideFromModel(this, options || {});
      }
    };
  }

  function audioPitchDisplayGuideFromModel(model, options) {
    var normalize = model && typeof model.normalizeSpeedPercent === "function"
      ? function (value) { return model.normalizeSpeedPercent(value); }
      : function (value) {
        var number = Number(value);
        if (!isFinite(number) || number <= 0) {
          return 100;
        }
        return Math.max(50, Math.min(200, Math.round(number * 100) / 100));
      };
    var ratioForSpeed = model && typeof model.pitchRatioForSpeed === "function"
      ? function (value) { return model.pitchRatioForSpeed(value); }
      : function (value) {
        var speed = normalize(value);
        return Math.round((100 / speed) * 100) / 100;
      };
    var speedPercent = normalize(options && options.speedPercent);
    var pitchRatio = options && typeof options.pitchRatio === "number"
      ? Math.round(Number(options.pitchRatio || 1) * 100) / 100
      : ratioForSpeed(speedPercent);
    var effectName = "Pitch Shifter";
    var effectPath = "Effects > Audio Effects > Pitch Shifter";
    var pitchDisplay = Number(pitchRatio || 1).toFixed(2);
    var speedDisplay = speedPercent + "%";
    var koreanGuide = "Premiere Pro에서 오디오 클립을 선택한 뒤 Effects > Audio Effects > Pitch Shifter 효과를 적용하세요. Pitch 값을 위에 표시된 값으로 조정하면 됩니다.";
    var englishGuide = "Select the audio clip in Premiere Pro, then apply Effects > Audio Effects > Pitch Shifter. Set Pitch to the value shown above.";
    return {
      speedPercent: speedPercent,
      speedDisplay: speedDisplay,
      pitchRatio: pitchRatio,
      pitchDisplay: pitchDisplay,
      effectName: effectName,
      effectPath: effectPath,
      koreanGuide: koreanGuide,
      englishGuide: englishGuide,
      copyText: [
        "Speed: " + speedDisplay,
        "Pitch: " + pitchDisplay,
        "Effect: " + effectName,
        "Path: " + effectPath
      ].join("\n")
    };
  }

  function ensureAudioToolModel(model) {
    var next = model || {};
    if (typeof next.normalizeSpeedPercent !== "function") {
      next.normalizeSpeedPercent = function (value) {
        var number = Number(value);
        if (!isFinite(number) || number <= 0) {
          return 100;
        }
        return Math.max(50, Math.min(200, Math.round(number * 100) / 100));
      };
    }
    if (typeof next.pitchRatioForSpeed !== "function") {
      next.pitchRatioForSpeed = function (speedPercent) {
        var speed = next.normalizeSpeedPercent(speedPercent);
        return Math.round((100 / speed) * 100) / 100;
      };
    }
    if (typeof next.buildAudioSpeedPitchPayload !== "function") {
      next.buildAudioSpeedPitchPayload = function (options) {
        var speedPercent = next.normalizeSpeedPercent(options && options.speedPercent);
        var pitchRatio = options && typeof options.pitchRatio === "number" ? options.pitchRatio : next.pitchRatioForSpeed(speedPercent);
        pitchRatio = Math.round(Number(pitchRatio || 1) * 100) / 100;
        return {
          type: "applyAudioSpeedPitch",
          selectedOnly: true,
          speedPercent: speedPercent,
          pitchRatio: pitchRatio,
          pitchParamValue: pitchRatio,
          pitchEffectName: "Pitch Shifter"
        };
      };
    }
    if (typeof next.buildAudioPitchDisplayGuide !== "function") {
      next.buildAudioPitchDisplayGuide = function (options) {
        return audioPitchDisplayGuideFromModel(next, options || {});
      };
    }
    return next;
  }

  function requireOptionalMulticamModel() {
    function fallbackTrackIndexes(context, mediaType) {
      var group = context && (mediaType === "video" ? context.videoTracks : context.audioTracks);
      var tracks = group && group.tracks ? group.tracks : [];
      var count = Number(group && group.count !== undefined ? group.count : tracks.length) || 0;
      var indexes = [];
      var i;
      if (tracks.length) {
        for (i = 0; i < tracks.length; i += 1) {
          indexes.push(Number(tracks[i] && tracks[i].index !== undefined ? tracks[i].index : i) || 0);
        }
        return indexes;
      }
      for (i = 0; i < count; i += 1) {
        indexes.push(i);
      }
      return indexes;
    }
    function fallbackTrackIndex(value, fallback) {
      var text = String(value === undefined || value === null ? "" : value).toLowerCase();
      var parsed = /^[av]\d+$/.test(text) ? Number(text.slice(1)) - 1 : Math.round(Number(value));
      return isFinite(parsed) ? Math.max(0, parsed) : fallback;
    }
    function fallbackSpeakerCapacity(context) {
      var audio = fallbackTrackIndexes(context, "audio");
      var video = fallbackTrackIndexes(context, "video");
      return audio.length && video.length ? Math.min(audio.length, video.length) : 0;
    }
    function fallbackNormalize(mappings, context) {
      var source = mappings && mappings.length ? mappings : [];
      var audio = fallbackTrackIndexes(context, "audio");
      var video = fallbackTrackIndexes(context, "video");
      var capacity = fallbackSpeakerCapacity(context);
      var usedAudio = {};
      var usedVideo = {};
      var result = [];
      var item;
      var videoTrackIndex;
      var audioTrackIndex;
      var i;
      if (!capacity) {
        return [];
      }
      for (i = 0; i < source.length; i += 1) {
        item = source[i] || {};
        videoTrackIndex = fallbackTrackIndex(item.videoTrackIndex, i);
        audioTrackIndex = fallbackTrackIndex(item.audioTrackIndex, i);
        if (video.indexOf(videoTrackIndex) === -1 || audio.indexOf(audioTrackIndex) === -1) {
          continue;
        }
        if (usedVideo[String(videoTrackIndex)] || usedAudio[String(audioTrackIndex)]) {
          continue;
        }
        result.push({
          speakerId: item.speakerId || item.id || "speaker-" + (i + 1),
          speakerLabel: item.speakerLabel || item.label || item.name || "화자 " + (i + 1),
          videoTrackIndex: videoTrackIndex,
          audioTrackIndex: audioTrackIndex,
          enabled: item.enabled === false ? false : true
        });
        usedVideo[String(videoTrackIndex)] = true;
        usedAudio[String(audioTrackIndex)] = true;
        if (result.length >= capacity) {
          break;
        }
      }
      return result;
    }
    function fallbackDefaultMappings(context) {
      var audio = fallbackTrackIndexes(context, "audio");
      var video = fallbackTrackIndexes(context, "video");
      var capacity = fallbackSpeakerCapacity(context);
      var result = [];
      var i;
      for (i = 0; i < capacity; i += 1) {
        result.push({
          speakerId: "speaker-" + (i + 1),
          speakerLabel: "화자 " + (i + 1),
          videoTrackIndex: video[i],
          audioTrackIndex: audio[i],
          enabled: true
        });
      }
      return result;
    }
    try {
      if (typeof require === "function") {
        return require("./multicam-model.js");
      }
    } catch (_) {}
    return {
      DEFAULT_EDIT_POLICY: "disableNonSpeaker",
      DEFAULT_SOURCE_MODE: "separateAudio",
      GPU_ONLY: true,
      speakerMappingCapacity: fallbackSpeakerCapacity,
      normalizeSpeakerMappings: function (mappings, context) {
        return fallbackNormalize(mappings, context);
      },
      reconcileSpeakerMappingsForContext: function (mappings, previousContext, nextContext) {
        var sameSequence = previousContext && nextContext && String(previousContext.sequenceKey || previousContext.sequenceID || "") === String(nextContext.sequenceKey || nextContext.sequenceID || "");
        var defaults = fallbackDefaultMappings(nextContext);
        var source = sameSequence ? fallbackNormalize(mappings, nextContext) : [];
        var result = [];
        var usedAudio = {};
        var usedVideo = {};
        var i;
        for (i = 0; i < source.length; i += 1) {
          result.push(source[i]);
          usedAudio[String(source[i].audioTrackIndex)] = true;
          usedVideo[String(source[i].videoTrackIndex)] = true;
        }
        for (i = 0; i < defaults.length; i += 1) {
          if (!usedAudio[String(defaults[i].audioTrackIndex)] && !usedVideo[String(defaults[i].videoTrackIndex)]) {
            result.push(defaults[i]);
          }
        }
        return fallbackNormalize(result, nextContext);
      },
      nextSpeakerMappingForContext: function (mappings, context) {
        var current = fallbackNormalize(mappings, context);
        var defaults = fallbackDefaultMappings(context);
        var usedAudio = {};
        var usedVideo = {};
        var i;
        for (i = 0; i < current.length; i += 1) {
          usedAudio[String(current[i].audioTrackIndex)] = true;
          usedVideo[String(current[i].videoTrackIndex)] = true;
        }
        for (i = 0; i < defaults.length; i += 1) {
          if (!usedAudio[String(defaults[i].audioTrackIndex)] && !usedVideo[String(defaults[i].videoTrackIndex)]) {
            return defaults[i];
          }
        }
        return null;
      },
      buildAnalyzePayload: function (options) {
        return {
          type: "analyzeMulticamSpeakers",
          sequenceKey: options && options.context ? options.context.sequenceKey : "",
          sourceMode: options && options.sourceMode ? options.sourceMode : "separateAudio",
          applyImmediately: false,
          reviewRequired: true,
          gpuOnly: true,
          speakerMappings: options && options.speakerMappings ? options.speakerMappings : []
        };
      },
      buildApplyPayload: function (options) {
        return {
          type: "applyMulticamCutPlan",
          sequenceKey: options && options.context ? options.context.sequenceKey : "",
          editPolicy: "disableNonSpeaker",
          reviewedSegments: options && options.segments ? options.segments : [],
          speakerMappings: options && options.speakerMappings ? options.speakerMappings : []
        };
      },
      buildSeekPayload: function (segment) {
        return { time: Number(segment && segment.start ? segment.start : 0), source: "multicam", segmentId: segment && segment.id ? String(segment.id) : "" };
      }
    };
  }

  function requireOptionalCodexAdapter() {
    try {
      if (typeof require === "function") {
        return require("./codex-adapter.js");
      }
    } catch (_) {}
    return {
      CODEX_TIMEOUT_MS: SUBTITLE_CODEX_TIMEOUT_MS,
      findCodexRunner: function () { return null; },
      runCodexImagegenAppServer: function () { return Promise.reject(new Error("Codex app-server adapter unavailable.")); },
      runCodexCli: function () { return Promise.reject(new Error("Codex CLI adapter를 사용할 수 없습니다.")); },
      cancelRun: function () { return false; }
    };
  }

  function requireOptionalUtilitySubtitleRemovalModel() {
    try {
      if (typeof require === "function") {
        return require("./utility-subtitle-removal-model.js");
      }
    } catch (_) {}
    return {
      buildDelogoFilter: function () {
        throw new Error("Subtitle removal model is not loaded.");
      },
      buildFfmpegDelogoArgs: function () {
        throw new Error("Subtitle removal model is not loaded.");
      },
      uniqueSubtitleRemovalOutputPath: function () {
        throw new Error("Subtitle removal model is not loaded.");
      },
      resolvedDelogoConfigForClip: function () {
        throw new Error("Subtitle removal model is not loaded.");
      },
      validateCodexAnalysis: function () {
        throw new Error("Subtitle removal model is not loaded.");
      }
    };
  }

  function requireOptionalSubtitleHistoryModel() {
    try {
      if (typeof require === "function") {
        return require("./subtitle-history-model.js");
      }
    } catch (_) {}
    return {
      sequenceIdentity: function () { return { sequenceID: "", sequenceKey: "", ownerKey: "" }; },
      sequenceOwnerKey: function () { return ""; },
      recordSequenceIdentity: function () { return { sequenceID: "", sequenceKey: "", ownerKey: "" }; },
      recordSequenceOwnerKey: function () { return ""; },
      recordMatchesSequence: function () { return false; },
      collapseRecordsBySequence: function () { return { records: [], skipped: 0 }; },
      replaceRecordForSequence: function (records) { return (records || []).slice(); },
      recordForSequence: function () { return null; },
      buildIndex: function (projectKey) { return { version: 2, projectKey: projectKey || "", updatedAt: "", recordsBySequence: {} }; }
    };
  }

  function requireOptionalSubtitleNgModel() {
    try {
      if (typeof require === "function") {
        return require("./subtitle-ng-model.js");
      }
    } catch (_) {}
    return {
      normalizeSubtitleSplitSettings: function () {
        return { mode: "semantic", maxChars: 42, punctuation: [".", "?", "!"], timingStartPadding: 0.1, timingEndPadding: 0.2, fillGaps: false };
      },
      parseSrtEntries: function () { return []; },
      parseWhisperxJsonText: function () { return []; },
      formatSrtEntries: function (entries) { return String(entries && entries.length ? "" : ""); },
      applySubtitleDisplayTiming: function (entries) { return entries || []; },
      reflowSrtText: function (text, settings) {
        return { srt: String(text || ""), entries: [], settings: settings || {} };
      },
      reflowWhisperxJsonText: function (_, settings) {
        return { srt: "", entries: [], sourceEntries: [], settings: settings || {} };
      },
      splitSubtitleEntryAtOffset: function (entries) {
        return { ok: false, entries: entries || [], error: "자막 분할 기능을 사용할 수 없습니다." };
      },
      mergeSubtitleEntryWithNext: function (entries) {
        return { ok: false, entries: entries || [], error: "자막 병합 기능을 사용할 수 없습니다." };
      }
    };
  }

  function requireOptionalSubtitleCodexModel() {
    try {
      if (typeof require === "function") {
        return require("./subtitle-codex-model.js");
      }
    } catch (_) {}
    return {
      CORRECTION_LANGUAGES: [
        { id: "ko", label: "한국어", trackSuffix: "KO" },
        { id: "en", label: "영어", trackSuffix: "EN" },
        { id: "ja", label: "일본어", trackSuffix: "JA" },
        { id: "zh-Hans", label: "중국어 간체", trackSuffix: "ZH" },
        { id: "es", label: "스페인어", trackSuffix: "ES" }
      ],
      TRANSLATION_LANGUAGES: [
        { id: "en", label: "영어", trackSuffix: "EN" },
        { id: "ja", label: "일본어", trackSuffix: "JA" },
        { id: "zh-Hans", label: "중국어 간체", trackSuffix: "ZH" },
        { id: "es", label: "스페인어", trackSuffix: "ES" }
      ],
      DEFAULT_CORRECTION_LANGUAGE: "ko",
      DEFAULT_TRANSLATION_LANGUAGE: "en",
      normalizeCorrectionLanguage: function (value) {
        return /^(ko|en|ja|zh-Hans|es)$/.test(String(value || "")) ? String(value) : "ko";
      },
      normalizeTranslationLanguage: function (value) {
        return /^(en|ja|zh-Hans|es)$/.test(String(value || "")) ? String(value) : "en";
      },
      normalizeSubtitleVariant: function (value) {
        return /^(processed|corrected|translated)$/.test(String(value || "")) ? String(value) : "processed";
      },
      buildSubtitleCorrectionPrompt: function (entries, options) {
        var language = this.normalizeCorrectionLanguage(options && options.language);
        return language + " 자막 전사 오류와 영어/외래어 오인식을 문맥 보정하세요. 타임코드 절대 변경 금지. 자막 개수와 순서 유지.\n" + subtitleNgModel.formatSrtEntries(entries || []);
      },
      buildSubtitleTranslationPrompt: function (entries) {
        return "자막을 번역하세요. 타임코드 절대 변경 금지. 자막 개수와 순서 유지.\n" + subtitleNgModel.formatSrtEntries(entries || []);
      },
      validateSubtitleCodexOutput: function (sourceEntries, outputText) {
        var entries = subtitleNgModel.parseSrtEntries(outputText);
        return entries.length === (sourceEntries || []).length
          ? { ok: true, entries: entries, srt: subtitleNgModel.formatSrtEntries(entries) }
          : { ok: false, error: "Codex 결과의 자막 개수가 원본과 다릅니다." };
      },
      subtitleVariantLabel: function (variant) {
        return variant === "corrected" ? "문맥 보정" : (variant === "translated" ? "번역" : "원본");
      }
    };
  }

  function createCSInterface() {
    try {
      if (typeof CSInterface === "function") {
        return new CSInterface();
      }
    } catch (_) {}
    return {
      getSystemPath: function () {
        var href = String(window.location && window.location.href ? window.location.href : "");
        href = href.replace(/\\/g, "/").replace(/\/client\/index\.html(?:[?#].*)?$/i, "");
        return href;
      },
      evalScript: function (_, callback) {
        if (callback) {
          callback(JSON.stringify({ ok: false, error: "CSInterface를 사용할 수 없습니다." }));
        }
      }
    };
  }

  function extensionRootPath() {
    try {
      return cs.getSystemPath(typeof SystemPath !== "undefined" ? SystemPath.EXTENSION : "extension");
    } catch (_) {
      return "";
    }
  }

  function cacheElements() {
    [
      "bootFallback",
      "bootFallbackTitle",
      "bootFallbackMessage",
      "toolsView",
      "effectPaletteButton",
      "effectPaletteHostOverlay",
      "effectPaletteFrame",
      "toggleToolSidebarButton",
      "frameAiToolButton",
      "autoEditToolButton",
      "silenceToolButton",
      "utilityToolButton",
      "libraryToolButton",
      "mediaToolButton",
      "pasteToolButton",
      "pasteImageModal",
      "pasteImageModalTitle",
      "pasteImageModalLimitNotice",
      "pasteImageCandidateList",
      "pasteImageModalStatus",
      "refreshPasteImageCandidatesButton",
      "addSelectedPasteImageButton",
      "closePasteImageModalButton",
      "pasteImagePreviewModal",
      "pasteImagePreviewTitle",
      "pasteImagePreviewMeta",
      "pasteImagePreviewImage",
      "closePasteImagePreviewButton",
      "subtitleToolButton",
      "multicamToolButton",
      "ttsToolButton",
      "frameAiDetail",
      "autoEditDetail",
      "silenceDetail",
      "utilityDetail",
      "libraryDetail",
      "mediaDetail",
      "subtitleDetail",
      "multicamDetail",
      "ttsDetail",
      "frameAiImagePanel",
      "captureFrameAiSourceButton",
      "generateFrameAiImageButton",
      "addFrameAiImageButton",
      "frameAiAutoAddCheck",
      "frameAiPromptInput",
      "frameAiSourcePreview",
      "frameAiGeneratedPreview",
      "frameAiSourcePreviewButton",
      "frameAiGeneratedPreviewButton",
      "frameAiThumbnailGeneratedPreview",
      "frameAiThumbnailGeneratedPreviewButton",
      "openFrameAiGeneratedFolderButton",
      "frameAiStatus",
      "frameAiProgress",
      "frameAiProgressStage",
      "frameAiProgressText",
      "autoEditSequenceGate",
      "autoEditSequenceGateTitle",
      "autoEditSequenceGateMessage",
      "autoEditSequenceSelect",
      "refreshAutoEditSequencesButton",
      "autoEditModeInput",
      "scanAutoEditSequenceButton",
      "generateAutoEditProposalButton",
      "applyAutoEditProposalButton",
      "autoEditStatus",
      "autoEditStateLabel",
      "autoEditSequenceName",
      "autoEditClipCount",
      "autoEditCaptionCount",
      "autoEditCodexStatus",
      "autoEditSequenceSummary",
      "autoEditProposalSummary",
      "autoEditActionList",
      "frameAiThumbnailPanel",
      "frameAiThumbnailReferenceUrlInput",
      "frameAiThumbnailPromptInput",
      "refreshFrameAiThumbnailSubtitleButton",
      "generateFrameAiThumbnailButton",
      "frameAiThumbnailSummary",
      "mediaSearchPanel",
      "mediaSearchViewButton",
      "mediaArchiveViewButton",
      "mediaSearchInput",
      "mediaProviderFilter",
      "searchMediaButton",
      "mediaLoadMoreButton",
      "mediaResultGrid",
      "mediaSearchStatus",
      "mediaArchiveSummary",
      "chooseLibraryFolderButton",
      "libraryDirectoryInput",
      "connectLibraryFolderPathButton",
      "libraryFolderPathInput",
      "removeLibraryFolderButton",
      "libraryFavoriteSummary",
      "libraryFavoriteGroupInput",
      "addLibraryFavoriteGroupButton",
      "removeLibraryFavoriteGroupButton",
      "libraryFavoritesOnlyButton",
      "utilityProjectStatus",
      "utilityItemCount",
      "utilityModeStatus",
      "utilityLastResult",
      "scanUtilityProjectButton",
      "utilityFolderTabButton",
      "utilityChapterTabButton",
      "utilitySubtitleRemovalTabButton",
      "utilityAudioTabButton",
      "utilityFolderPanel",
      "utilityChapterPanel",
      "utilitySubtitleRemovalPanel",
      "utilityAudioPanel",
      "utilityOrganizeModeInput",
      "utilityRootBinNameInput",
      "utilityReuseBinsCheck",
      "utilityCreateEmptyBinsCheck",
      "utilitySkipSequencesCheck",
      "utilityOfflineBinCheck",
      "previewUtilityOrganizationButton",
      "applyUtilityOrganizationButton",
      "utilityStatus",
      "utilityOrganizationSummary",
      "utilityOrganizationPreviewList",
      "scanUtilityCaptionMarkersButton",
      "utilityChapterSequenceStatus",
      "utilityChapterSourceStatus",
      "utilityChapterCaptionCount",
      "utilityChapterCodexStatus",
      "utilityChapterLastResult",
      "utilityChapterRangeInput",
      "utilityChapterTargetCountInput",
      "utilityChapterMinGapInput",
      "utilityChapterMarkerColorInput",
      "utilityChapterPrefixInput",
      "utilityChapterDescriptionCheck",
      "utilityChapterPreviewOnlyCheck",
      "analyzeUtilityChapterMarkersButton",
      "previewUtilityChapterMarkersButton",
      "applyUtilityChapterMarkersButton",
      "utilityChapterStatus",
      "utilityChapterSummary",
      "utilityChapterMarkerList",
      "scanUtilitySubtitleRemovalClipsButton",
      "analyzeUtilitySubtitleAreasButton",
      "previewUtilitySubtitleRemovalButton",
      "applyUtilitySubtitleRemovalButton",
      "applyUtilitySubtitleManualAreaButton",
      "utilitySubtitleSequenceStatus",
      "utilitySubtitleClipCount",
      "utilitySubtitleFfmpegStatus",
      "utilitySubtitleCodexStatus",
      "utilitySubtitleRemovalStatus",
      "utilitySubtitleRemovalProgress",
      "utilitySubtitleRemovalProgressBar",
      "utilitySubtitleRemovalProgressStage",
      "utilitySubtitleRemovalProgressText",
      "utilitySubtitleRemovalProgressPercent",
      "utilitySubtitleRemovalProgressSteps",
      "utilitySubtitleRemovalSummary",
      "utilitySubtitleRemovalClipList",
      "utilitySubtitleRemovalResultList",
      "utilitySubtitleXInput",
      "utilitySubtitleYInput",
      "utilitySubtitleWidthInput",
      "utilitySubtitleHeightInput",
      "utilitySubtitleShowAreaCheck",
      "utilitySubtitlePreviewOnlyCheck",
      "librarySidebarResizer",
      "libraryFolderList",
      "libraryFolderSummary",
      "librarySearchInput",
      "libraryBrowseModeInput",
      "libraryTypeFilter",
      "libraryExtensionFilter",
      "libraryViewModeInput",
      "libraryThumbSizeRange",
      "toggleLibraryPreviewLayoutButton",
      "pinLibraryCurrentPathButton",
      "refreshLibraryButton",
      "libraryAssetGrid",
      "libraryAssetSummary",
      "libraryUpFolderButton",
      "libraryCurrentPathLabel",
      "libraryPrevPageButton",
      "libraryNextPageButton",
      "libraryPageLabel",
      "libraryPageSizeInput",
      "libraryPreviewResizer",
      "libraryPreviewTitle",
      "libraryPreviewMeta",
      "toggleLibraryInfoButton",
      "libraryPreview",
      "libraryAssetInspector",
      "libraryTimelineStatus",
      "libraryTimelineModeInput",
      "libraryVideoTrackInput",
      "libraryAudioTrackInput",
      "importLibraryAssetButton",
      "addLibraryAssetButton",
      "revealLibraryAssetButton",
      "libraryStatus",
      "silenceDbRange",
      "silenceDbInput",
      "silenceDbLabel",
      "silenceDefaultSummary",
      "toggleSilenceAdvancedButton",
      "silenceAdvancedPanel",
      "silenceScopeInput",
      "silenceMinDurationInput",
      "silencePaddingInput",
      "silenceRippleCheck",
      "silenceCleanupCheck",
      "scanSilenceButton",
      "cancelSilenceScanButton",
      "applySilenceButton",
      "silenceRefreshGate",
      "silenceRefreshGateTitle",
      "silenceRefreshGateMessage",
      "silenceSequenceSelect",
      "refreshSilenceSequencesButton",
      "refreshSilenceGateButton",
      "refreshSilenceTargetsButton",
      "silenceReviewLayout",
      "silenceActions",
      "silenceTargetList",
      "silenceRangeList",
      "silenceTargetInfo",
      "silencePanelResizer",
      "toggleSilenceListExpandedButton",
      "silenceContextBeforeCheck",
      "silenceContextAfterCheck",
      "silenceTargetSummary",
      "silencePreviewSummary",
      "silenceDbMarker",
      "selectAllSilenceRangesButton",
      "keepAllSilenceRangesButton",
      "openSettingsFromSilenceButton",
      "silenceScanProgress",
      "silenceScanProgressBar",
      "silenceScanProgressText",
      "silenceStatus",
      "subtitleEngineStatus",
      "refreshSubtitleStatusButton",
      "installSubtitleEngineButton",
      "subtitleRefreshGate",
      "subtitleRefreshGateTitle",
      "subtitleRefreshGateMessage",
      "subtitleSequenceSelect",
      "refreshSubtitleSequencesButton",
      "refreshSubtitleGateButton",
      "subtitleSetupGrid",
      "subtitleSourceSummary",
      "refreshSubtitleSourcesButton",
      "subtitleSourceList",
      "subtitleLanguageInput",
      "subtitleModelInput",
      "subtitleSplitModeInput",
      "subtitleMaxCharsInput",
      "subtitleFillGapsCheck",
      "subtitleCodexStatus",
      "correctSubtitleButton",
      "subtitleCorrectionLanguageInput",
      "subtitleCleanupFillersCheck",
      "subtitleTranslationLanguageInput",
      "translateSubtitleButton",
      "subtitleCaptionVariantInput",
      "subtitleCaptionModeInput",
      "subtitleResultSummary",
      "subtitlePreviewHint",
      "subtitlePreviewVariantTabs",
      "showSubtitleCorrectionDiffButton",
      "subtitlePreview",
      "subtitleInsightStatus",
      "refreshSubtitleInsightsButton",
      "analyzeSubtitleInsightsButton",
      "copySubtitleInsightTitlesButton",
      "copySubtitleInsightDescriptionButton",
      "subtitleInsightCommonMessage",
      "subtitleInsightTitleList",
      "subtitleInsightDescription",
      "subtitleInsightKeywordList",
      "subtitleInsightPlatformTabs",
      "subtitleInsightPlatformOutput",
      "subtitleHistorySummary",
      "subtitleHistoryList",
      "subtitleWordSearchInput",
      "subtitleWordCountFilterInput",
      "subtitleWordList",
      "subtitleWordSummary",
      "subtitleNgSummary",
      "subtitleNgCandidateList",
      "createSubtitleNgMarkersButton",
      "subtitleGenerateActions",
      "generateSubtitleButton",
      "recognizeSequenceCaptionsButton",
      "importSubtitleButton",
      "exportSubtitleSrtButton",
      "exportSubtitleBackupButton",
      "importSubtitleBackupButton",
      "subtitleBackupFileInput",
      "subtitleProgress",
      "subtitleProgressBar",
      "subtitleProgressStage",
      "subtitleProgressText",
      "subtitleProgressPercent",
      "subtitleProgressSteps",
      "subtitleStatus",
      "ttsEngineStatus",
      "refreshTtsEngineButton",
      "installTtsEngineButton",
      "ttsProgress",
      "ttsProgressBar",
      "ttsProgressText",
      "ttsScriptInput",
      "ttsCharCount",
      "ttsAutoNormalizeCheck",
      "ttsNormalizedPreview",
      "ttsVoiceInput",
      "ttsSelectedVoiceSummary",
      "ttsSelectedVoiceInline",
      "ttsVoiceList",
      "openTtsVoiceTabButton",
      "generateTtsButton",
      "ttsPreviewAudio",
      "ttsResultList",
      "ttsStatus",
      "ttsProviderCards",
      "ttsRemoteCatalog",
      "ttsVoiceSearchInput",
      "ttsLanguageFilter",
      "ttsGenderFilter",
      "ttsAgeFilter",
      "ttsUseCaseFilter",
      "ttsFavoriteOnlyInput",
      "ttsCatalogCount",
      "ttsCatalogStatus",
      "ttsSaveSharedVoiceButton",
      "ttsVoicePager",
      "ttsPreviousPageButton",
      "ttsNextPageButton",
      "ttsPageStatus",
      "ttsTypecastEmotionInput",
      "ttsTypecastEmotionTypeInput",
      "ttsTypecastEmotionIntensityInput",
      "ttsTypecastSplitCharsInput",
      "ttsTypecastSpeedInput",
      "ttsTypecastPitchInput",
      "ttsElevenStabilityInput",
      "ttsElevenSimilarityInput",
      "ttsElevenStyleInput",
      "ttsElevenSpeedInput",
      "ttsElevenNormalizationInput",
      "ttsElevenModelInput",
      "ttsElevenOutputFormatInput",
      "ttsElevenSpeakerBoostInput",
      "audioSelectionSummary",
      "audioApiStatus",
      "audioSpeedPanel",
      "audioPitchPanel",
      "refreshAudioSelectionButton",
      "audioSpeedRange",
      "audioSpeedInput",
      "audioPitchValue",
      "audioPitchCurrentSpeed",
      "audioPitchRecommendedValue",
      "audioPitchSpeedNote",
      "audioPitchEffectName",
      "audioPitchEffectPath",
      "audioPitchKoreanGuide",
      "audioPitchEnglishGuide",
      "audioPitchCopyButton",
      "audioPitchReferenceTable",
      "audioPitchReferenceRows",
      "audioResultList",
      "audioStatus",
      "multicamSequenceStatus",
      "multicamRangeModeInput",
      "multicamSourceModeInput",
      "multicamEditPolicyInput",
      "multicamEngineStatus",
      "refreshMulticamTracksButton",
      "repairMulticamEngineButton",
      "addMulticamSpeakerButton",
      "multicamTrackSummary",
      "multicamSpeakerMapList",
      "multicamSegmentSummary",
      "multicamSegmentList",
      "analyzeMulticamButton",
      "previewMulticamButton",
      "applyMulticamButton",
      "multicamStatus",
      "settingsButton",
      "closeSettingsButton",
      "settingsPanel",
      "pexelsApiKeyInput",
      "unsplashApiKeyInput",
      "pixabayApiKeyInput",
      "pexelsApiKeyMask",
      "unsplashApiKeyMask",
      "pixabayApiKeyMask",
      "saveMediaApiKeysButton",
      "clearMediaApiKeysButton",
      "testMediaApiKeysButton",
      "mediaSettingsStatus",
      "defaultSilenceDbInput",
      "defaultMinSilenceInput",
      "defaultSilencePaddingInput",
      "saveFeatureDefaultsButton",
      "resetFeatureDefaultsButton"
    ].forEach(function (id) {
      els[id] = document.getElementById(id);
    });
  }

  function isAppReady() {
    return !!(document.body && document.body.classList && document.body.classList.contains("app-ready"));
  }

  function markAppReady() {
    if (document.body && document.body.classList) {
      document.body.classList.add("app-ready");
    }
  }

  function setBootMessage(title, message, isError) {
    var fallback = document.getElementById("bootFallback");
    var titleEl = document.getElementById("bootFallbackTitle");
    var messageEl = document.getElementById("bootFallbackMessage");
    if (titleEl) {
      titleEl.textContent = title || "TF agent";
    }
    if (messageEl) {
      messageEl.textContent = message || "";
    }
    if (fallback && fallback.classList) {
      fallback.classList.toggle("error", !!isError);
    }
  }

  function showBootError(title, message) {
    setBootMessage(title, message, true);
  }

  function wireEvents() {
    on(els.toggleToolSidebarButton, "click", toggleToolsSidebar);
    on(els.effectPaletteButton, "click", function () { openEffectQuickPalette({ source: "panelButton" }); });
    on(els.effectPaletteHostOverlay, "click", function (event) {
      if (event.target === els.effectPaletteHostOverlay) {
        closeEffectQuickEmbeddedPalette();
      }
    });
    on(els.frameAiToolButton, "click", openFrameAiWorkflow);
    on(els.autoEditToolButton, "click", openAutoEditWorkflow);
    on(els.refreshAutoEditSequencesButton, "click", refreshAutoEditSequences);
    on(els.autoEditSequenceSelect, "change", handleAutoEditSequenceSelectionChange);
    on(els.scanAutoEditSequenceButton, "click", scanAutoEditSequence);
    on(els.generateAutoEditProposalButton, "click", generateAutoEditProposal);
    on(els.applyAutoEditProposalButton, "click", applyAutoEditProposal);
    on(els.autoEditModeInput, "change", function () {
      state.autoEditProposal = null;
      state.autoEditLastResult = null;
      setAutoEditStatus("편집 모드가 바뀌었습니다. 제안을 다시 생성하세요.");
      renderAutoEditPanel();
    });
    on(els.captureFrameAiSourceButton, "click", captureFrameAiSourceImage);
    on(els.generateFrameAiImageButton, "click", generateFrameAiImage);
    on(els.addFrameAiImageButton, "click", addFrameAiImageToTimeline);
    on(els.frameAiSourcePreviewButton, "click", function () { openFrameAiImagePreview("source"); });
    on(els.frameAiGeneratedPreviewButton, "click", function () { openFrameAiImagePreview("generated"); });
    on(els.frameAiThumbnailGeneratedPreviewButton, "click", function () { openFrameAiImagePreview("generated"); });
    on(els.openFrameAiGeneratedFolderButton, "click", openFrameAiGeneratedFolder);
    on(els.frameAiPromptInput, "input", refreshFrameAiActionAvailability);
    on(els.frameAiAutoAddCheck, "change", refreshFrameAiActionAvailability);
    on(els.frameAiThumbnailReferenceUrlInput, "input", refreshFrameAiActionAvailability);
    on(els.frameAiThumbnailPromptInput, "input", refreshFrameAiActionAvailability);
    on(els.refreshFrameAiThumbnailSubtitleButton, "click", refreshFrameAiThumbnailSubtitleInsight);
    on(els.generateFrameAiThumbnailButton, "click", generateFrameAiThumbnailImage);
    on(els.silenceToolButton, "click", openSilenceWorkflow);
    on(els.utilityToolButton, "click", openUtilityWorkflow);
    on(els.libraryToolButton, "click", openLibraryWorkflow);
    on(els.mediaToolButton, "click", openMediaWorkflow);
    on(els.pasteToolButton, "click", handlePasteSidebarAction);
    on(els.refreshPasteImageCandidatesButton, "click", refreshPasteImageCandidates);
    on(els.addSelectedPasteImageButton, "click", addSelectedPasteImageToTimeline);
    on(els.closePasteImageModalButton, "click", closePasteImageModal);
    on(els.closePasteImagePreviewButton, "click", closePasteImagePreview);
    on(els.pasteImageCandidateList, "click", handlePasteCandidateListClick);
    on(els.pasteImageCandidateList, "keydown", handlePasteCandidateListKeydown);
    on(document, "mousemove", rememberEffectQuickPointer);
    on(document, "pointerdown", rememberEffectQuickPointer);
    on(els.pasteImageModal, "click", function (event) {
      if (event.target === els.pasteImageModal) {
        closePasteImageModal();
      }
    });
    on(els.pasteImagePreviewModal, "click", function (event) {
      if (event.target === els.pasteImagePreviewModal) {
        closePasteImagePreview();
      }
    });
    on(els.subtitleToolButton, "click", openSubtitleWorkflow);
    on(els.multicamToolButton, "click", openMulticamWorkflow);
    on(els.ttsToolButton, "click", openTtsWorkflow);
    on(els.refreshAudioSelectionButton, "click", refreshAudioSelection);
    on(els.audioSpeedRange, "input", function () { syncAudioSpeedControls("range"); });
    on(els.audioSpeedInput, "input", function () { syncAudioSpeedControls("input"); });
    on(els.audioSpeedInput, "change", function () { syncAudioSpeedControls("input"); });
    on(els.audioPitchCopyButton, "click", copyAudioPitchGuide);
    on(els.refreshMulticamTracksButton, "click", refreshMulticamTracks);
    on(els.repairMulticamEngineButton, "click", refreshMulticamTracks);
    on(els.addMulticamSpeakerButton, "click", addMulticamSpeakerMapping);
    on(els.multicamRangeModeInput, "change", handleMulticamOptionChange);
    on(els.multicamSourceModeInput, "change", handleMulticamOptionChange);
    on(els.multicamEditPolicyInput, "change", handleMulticamOptionChange);
    on(els.analyzeMulticamButton, "click", analyzeMulticamSpeakers);
    on(els.previewMulticamButton, "click", previewMulticamCutPlan);
    on(els.applyMulticamButton, "click", applyMulticamCutPlan);
    on(els.multicamSpeakerMapList, "input", handleMulticamSpeakerMapChange);
    on(els.multicamSpeakerMapList, "change", handleMulticamSpeakerMapChange);
    on(els.multicamSegmentList, "click", handleMulticamSegmentClick);
    on(els.multicamSegmentList, "keydown", handleMulticamSegmentKeydown);
    on(els.chooseLibraryFolderButton, "click", chooseLibraryFolder);
    on(els.libraryDirectoryInput, "change", handleLibraryDirectoryInput);
    on(els.connectLibraryFolderPathButton, "click", connectLibraryFolderPath);
    on(els.libraryFolderPathInput, "keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        connectLibraryFolderPath();
      }
    });
    on(els.removeLibraryFolderButton, "click", removeActiveLibraryFolder);
    on(els.libraryFavoriteGroupInput, "change", changeLibraryFavoriteGroup);
    on(els.addLibraryFavoriteGroupButton, "click", addLibraryFavoriteGroup);
    on(els.removeLibraryFavoriteGroupButton, "click", removeLibraryFavoriteGroup);
    on(els.libraryFavoritesOnlyButton, "click", toggleLibraryFavoritesOnly);
    on(els.utilityFolderTabButton, "click", function () { setUtilitySubtab("folder"); });
    on(els.utilityChapterTabButton, "click", function () { setUtilitySubtab("chapter"); });
    on(els.utilitySubtitleRemovalTabButton, "click", function () { setUtilitySubtab("subtitleRemoval"); });
    on(els.utilityAudioTabButton, "click", function () { setUtilitySubtab("audio"); });
    on(els.scanUtilityProjectButton, "click", scanUtilityProjectLibrary);
    on(els.scanUtilityCaptionMarkersButton, "click", scanUtilityCaptionMarkers);
    on(els.analyzeUtilityChapterMarkersButton, "click", analyzeUtilityChapterMarkers);
    on(els.previewUtilityChapterMarkersButton, "click", previewUtilityChapterMarkers);
    on(els.applyUtilityChapterMarkersButton, "click", applyUtilityChapterMarkers);
    on(els.scanUtilitySubtitleRemovalClipsButton, "click", scanUtilitySubtitleRemovalClips);
    on(els.analyzeUtilitySubtitleAreasButton, "click", analyzeUtilitySubtitleAreas);
    on(els.previewUtilitySubtitleRemovalButton, "click", function () { runUtilitySubtitleRemoval(true); });
    on(els.applyUtilitySubtitleRemovalButton, "click", function () { runUtilitySubtitleRemoval(false); });
    on(els.applyUtilitySubtitleManualAreaButton, "click", applyUtilitySubtitleManualAreaToSelection);
    on(els.previewUtilityOrganizationButton, "click", previewUtilityFolderOrganization);
    on(els.applyUtilityOrganizationButton, "click", applyUtilityFolderOrganization);
    on(els.utilityChapterRangeInput, "change", invalidateUtilityChapterPlan);
    on(els.utilityChapterTargetCountInput, "change", invalidateUtilityChapterPlan);
    on(els.utilityChapterMinGapInput, "change", invalidateUtilityChapterPlan);
    on(els.utilityChapterMarkerColorInput, "change", invalidateUtilityChapterPreview);
    on(els.utilityChapterPrefixInput, "input", invalidateUtilityChapterPreview);
    on(els.utilityChapterDescriptionCheck, "change", invalidateUtilityChapterPreview);
    on(els.utilityChapterPreviewOnlyCheck, "change", refreshUtilityActionAvailability);
    on(els.utilitySubtitleXInput, "input", handleUtilitySubtitleDefaultAreaChange);
    on(els.utilitySubtitleYInput, "input", handleUtilitySubtitleDefaultAreaChange);
    on(els.utilitySubtitleWidthInput, "input", handleUtilitySubtitleDefaultAreaChange);
    on(els.utilitySubtitleHeightInput, "input", handleUtilitySubtitleDefaultAreaChange);
    on(els.utilitySubtitleShowAreaCheck, "change", handleUtilitySubtitleOptionChange);
    on(els.utilitySubtitlePreviewOnlyCheck, "change", refreshUtilityActionAvailability);
    on(els.utilityOrganizeModeInput, "change", function () {
      state.utilityPreview = null;
      renderUtilityOrganizationPreview();
      updateUtilityStatusCards();
    });
    on(els.utilityRootBinNameInput, "input", function () {
      state.utilityPreview = null;
      renderUtilityOrganizationPreview();
    });
    on(els.utilityReuseBinsCheck, "change", function () { state.utilityPreview = null; renderUtilityOrganizationPreview(); });
    on(els.utilityCreateEmptyBinsCheck, "change", function () { state.utilityPreview = null; renderUtilityOrganizationPreview(); });
    on(els.utilitySkipSequencesCheck, "change", function () { state.utilityPreview = null; renderUtilityOrganizationPreview(); });
    on(els.utilityOfflineBinCheck, "change", function () { state.utilityPreview = null; renderUtilityOrganizationPreview(); });
    on(els.refreshLibraryButton, "click", refreshLibraryAssets);
    on(els.librarySearchInput, "input", function () {
      state.librarySearchQuery = els.librarySearchInput ? els.librarySearchInput.value : "";
      state.libraryPage = 1;
      saveLibrarySessionState();
      renderLibraryAssets();
    });
    on(els.libraryBrowseModeInput, "change", updateLibraryBrowseMode);
    on(els.libraryTypeFilter, "change", function () {
      state.libraryTypeFilter = libraryTypeFilterValue(els.libraryTypeFilter ? els.libraryTypeFilter.value : "all");
      state.libraryPage = 1;
      renderLibraryExtensionFilter();
      saveLibrarySessionState();
      renderLibraryAssets();
    });
    on(els.libraryExtensionFilter, "change", function () {
      state.libraryExtensionFilter = els.libraryExtensionFilter.value || "all";
      state.libraryPage = 1;
      saveLibrarySessionState();
      renderLibraryAssets();
    });
    on(els.libraryViewModeInput, "change", updateLibraryViewSettings);
    on(els.libraryThumbSizeRange, "input", updateLibraryViewSettings);
    on(els.toggleLibraryPreviewLayoutButton, "click", toggleLibraryPreviewLayout);
    on(els.toggleLibraryInfoButton, "click", toggleLibraryPreviewInfo);
    on(els.pinLibraryCurrentPathButton, "click", pinCurrentLibraryPathAsSourceFolder);
    on(els.libraryUpFolderButton, "click", goLibraryParentFolder);
    on(els.libraryPrevPageButton, "click", function () { setLibraryPage(state.libraryPage - 1); });
    on(els.libraryNextPageButton, "click", function () { setLibraryPage(state.libraryPage + 1); });
    on(els.libraryPageSizeInput, "change", updateLibraryPageSize);
    on(els.librarySidebarResizer, "mousedown", function (event) { beginLibraryResize("sidebar", event); });
    on(els.libraryPreviewResizer, "mousedown", function (event) { beginLibraryResize("preview", event); });
    on(els.importLibraryAssetButton, "click", importSelectedLibraryAsset);
    on(els.addLibraryAssetButton, "click", addSelectedLibraryAssetToTimeline);
    on(els.revealLibraryAssetButton, "click", revealSelectedLibraryAsset);
    window.addEventListener("resize", handleLibraryViewportResize);
    on(els.silenceDbRange, "input", function () {
      syncSilenceDb("range");
      markSilencePreviewStale();
    });
    on(els.silenceDbInput, "input", function () {
      syncSilenceDb("number");
      markSilencePreviewStale();
    });
    on(els.toggleSilenceAdvancedButton, "click", function () {
      setSilenceAdvancedOpen(!state.silenceAdvancedOpen);
      updateSilenceStepFlow(state.silenceAdvancedOpen ? "settings" : currentSilenceWorkflowStep());
      if (state.silenceAdvancedOpen) {
        focusSilenceWorkflowElement(els.silenceDbInput || els.silenceDbRange || els.silenceAdvancedPanel);
      }
    });
    on(els.silenceScopeInput, "change", function () {
      updateSilenceDefaultSummary();
      markSilencePreviewStale();
      refreshSilenceTargets();
    });
    on(els.silenceMinDurationInput, "input", handleSilenceSettingChange);
    on(els.silenceMinDurationInput, "change", handleSilenceSettingChange);
    on(els.silencePaddingInput, "input", handleSilenceSettingChange);
    on(els.silencePaddingInput, "change", handleSilenceSettingChange);
    on(els.silenceRippleCheck, "change", markSilencePreviewStale);
    on(els.scanSilenceButton, "click", scanSilenceRemoval);
    on(els.cancelSilenceScanButton, "click", cancelSilenceScan);
    on(els.applySilenceButton, "click", applySilenceRemoval);
    on(els.refreshSilenceSequencesButton, "click", refreshSilenceSequences);
    on(els.refreshSilenceGateButton, "click", refreshSilenceTargets);
    on(els.silenceSequenceSelect, "change", handleSilenceSequenceSelectionChange);
    on(els.refreshSilenceTargetsButton, "click", refreshSilenceTargets);
    on(els.silencePanelResizer, "mousedown", beginSilencePanelResize);
    on(els.toggleSilenceListExpandedButton, "click", toggleSilenceListExpanded);
    on(els.silenceContextBeforeCheck, "change", handleSilenceContextToggleChange);
    on(els.silenceContextAfterCheck, "change", handleSilenceContextToggleChange);
    on(els.silenceRangeList, "keydown", handleSilenceRangeListKeydown);
    wireSilenceStepTabs();
    on(els.selectAllSilenceRangesButton, "click", function () { setAllSilenceRangeChecks(true); });
    on(els.keepAllSilenceRangesButton, "click", function () { setAllSilenceRangeChecks(false); });
    on(els.openSettingsFromSilenceButton, "click", openSettingsPanel);
    on(els.refreshSubtitleStatusButton, "click", refreshSubtitleEngineStatus);
    on(els.installSubtitleEngineButton, "click", installWhisperxFromPanel);
    on(els.refreshSubtitleSequencesButton, "click", refreshSubtitleSequences);
    on(els.refreshSubtitleGateButton, "click", applySelectedSubtitleSequence);
    on(els.subtitleSequenceSelect, "change", handleSubtitleSequenceSelectionChange);
    on(els.refreshSubtitleSourcesButton, "click", refreshSubtitleSources);
    on(els.generateSubtitleButton, "click", generateSubtitleFromSelection);
    on(els.recognizeSequenceCaptionsButton, "click", recognizeSequenceCaptions);
    on(els.importSubtitleButton, "click", importGeneratedSubtitle);
    on(els.exportSubtitleSrtButton, "click", exportSubtitleSrt);
    on(els.exportSubtitleBackupButton, "click", exportSubtitleBackup);
    on(els.importSubtitleBackupButton, "click", importSubtitleBackupFromFile);
    on(els.subtitleBackupFileInput, "change", handleSubtitleBackupFileSelected);
    on(els.subtitleHistoryList, "click", handleSubtitleHistoryListClick);
    on(els.subtitleSplitModeInput, "change", handleSubtitleSplitSettingChange);
    on(els.subtitleMaxCharsInput, "input", handleSubtitleMaxCharsInput);
    on(els.subtitleMaxCharsInput, "change", handleSubtitleMaxCharsChange);
    on(els.subtitleFillGapsCheck, "change", handleSubtitleSplitSettingChange);
    on(els.correctSubtitleButton, "click", correctCurrentSubtitleWithCodex);
    on(els.subtitleCorrectionLanguageInput, "change", handleSubtitleCorrectionLanguageChange);
    on(els.subtitleCleanupFillersCheck, "change", handleSubtitleCleanupFillersChange);
    on(els.subtitleTranslationLanguageInput, "change", handleSubtitleTranslationLanguageChange);
    on(els.translateSubtitleButton, "click", translateCurrentSubtitleWithCodex);
    on(els.subtitleCaptionVariantInput, "change", handleSubtitleCaptionVariantChange);
    on(els.subtitleCaptionModeInput, "change", handleSubtitleCaptionModeChange);
    on(els.subtitlePreviewVariantTabs, "click", handleSubtitlePreviewVariantTabClick);
    on(els.showSubtitleCorrectionDiffButton, "click", showSubtitleCorrectionDiffModal);
    on(els.refreshSubtitleInsightsButton, "click", refreshSubtitleInsightsFromActiveCaptions);
    on(els.analyzeSubtitleInsightsButton, "click", analyzeCurrentSubtitleInsights);
    on(els.copySubtitleInsightTitlesButton, "click", copySubtitleInsightTitles);
    on(els.copySubtitleInsightDescriptionButton, "click", copySubtitleInsightDescription);
    on(els.subtitleInsightPlatformTabs, "click", handleSubtitleInsightPlatformTabClick);
    on(els.subtitleInsightPlatformOutput, "click", handleSubtitleInsightPlatformAction);
    wireSubtitleInsightPlatformTabs();
    on(els.subtitleWordSearchInput, "input", renderSubtitleWordList);
    on(els.subtitleWordCountFilterInput, "change", renderSubtitleWordList);
    on(els.subtitleNgCandidateList, "click", handleSubtitleNgCandidateListClick);
    on(els.createSubtitleNgMarkersButton, "click", createSubtitleNgMarkers);
    on(els.subtitlePreview, "click", handleSubtitlePreviewClick);
    on(els.subtitlePreview, "focusin", handleSubtitlePreviewClick);
    on(els.subtitlePreview, "input", handleSubtitlePreviewInput);
    on(els.subtitlePreview, "focusout", handleSubtitlePreviewFocusOut);
    on(els.subtitlePreview, "keydown", handleSubtitlePreviewKeydown);
    wireSubtitleStageTabs();
    wireSubtitleSubtabs();
    wireSubtitlePunctuationControls();
    on(els.refreshTtsEngineButton, "click", refreshTtsEngineStatus);
    on(els.installTtsEngineButton, "click", installTtsEngineFromPanel);
    on(els.ttsScriptInput, "input", updateTtsCharCount);
    on(els.ttsAutoNormalizeCheck, "change", updateTtsNormalizedPreview);
    on(els.ttsVoiceInput, "change", function () {
      selectTtsVoice(els.ttsVoiceInput ? els.ttsVoiceInput.value : "");
    });
    on(els.openTtsVoiceTabButton, "click", function () {
      setTtsSubtab("voice");
    });
    on(els.generateTtsButton, "click", generateTtsFromInput);
    on(els.ttsSaveSharedVoiceButton, "click", resumeTtsAfterExplicitSharedSave);
    on(els.ttsProviderCards, "click", handleTtsProviderClick);
    [els.ttsVoiceSearchInput, els.ttsLanguageFilter, els.ttsGenderFilter, els.ttsAgeFilter, els.ttsUseCaseFilter, els.ttsFavoriteOnlyInput].forEach(function (control) {
      on(control, control && control.type === "search" ? "input" : "change", handleRemoteTtsFilterChange);
    });
    on(els.ttsPreviousPageButton, "click", function () { changeRemoteTtsPage(-1); });
    on(els.ttsNextPageButton, "click", function () { changeRemoteTtsPage(1); });
    window.addEventListener("storage", handleTtsFavoriteStorage);
    window.addEventListener("resize", renderTtsVoices);
    window.addEventListener("beforeunload", cleanupRemoteTtsOperation);
    wireTtsSubtabs();
    wireMediaViewTabs();
    wireMediaTypeTabs();
    on(els.searchMediaButton, "click", function () { searchMedia(true); });
    on(els.mediaSearchInput, "input", function () {
      state.mediaQuery = els.mediaSearchInput ? els.mediaSearchInput.value : "";
      saveCurrentMediaSearchSnapshot();
    });
    on(els.mediaSearchInput, "keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        searchMedia(true);
      }
    });
    on(els.mediaProviderFilter, "change", function () {
      state.mediaProviderFilter = els.mediaProviderFilter.value || "all";
      saveCurrentMediaSearchSnapshot();
      renderMediaControls();
    });
    on(els.mediaLoadMoreButton, "click", function () { searchMedia(false); });
    on(els.saveFeatureDefaultsButton, "click", saveFeatureDefaults);
    on(els.resetFeatureDefaultsButton, "click", resetFeatureDefaults);
    on(els.settingsButton, "click", openSettingsPanel);
    on(els.closeSettingsButton, "click", function () {
      els.settingsPanel.classList.remove("open");
    });
    on(els.saveMediaApiKeysButton, "click", saveMediaApiKeys);
    on(els.clearMediaApiKeysButton, "click", clearMediaApiKeys);
    on(els.testMediaApiKeysButton, "click", function () { testMediaApiKeys(); });
  }

  function on(element, eventName, handler) {
    if (!element || !element.addEventListener) {
      return;
    }
    element.addEventListener(eventName, handler);
  }

  function wireSubtitleStageTabs() {
    var buttons = document.querySelectorAll("[data-subtitle-stage-tab]");
    var i;
    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        setSubtitleStagePanel(event.currentTarget.getAttribute("data-subtitle-stage-tab"));
      });
    }
    setSubtitleStagePanel(state.activeSubtitleStage || "create");
  }

  function setSubtitleStagePanel(stage) {
    var target = /^(create|review)$/.test(String(stage || "")) ? String(stage || "") : "create";
    var buttons = document.querySelectorAll("[data-subtitle-stage-tab]");
    var panels = document.querySelectorAll("[data-subtitle-stage-panel]");
    var active;
    var i;
    state.activeSubtitleStage = target;
    for (i = 0; i < buttons.length; i += 1) {
      active = buttons[i].getAttribute("data-subtitle-stage-tab") === target;
      buttons[i].classList.toggle("active", active);
      buttons[i].setAttribute("aria-selected", active ? "true" : "false");
      buttons[i].setAttribute("tabindex", active ? "0" : "-1");
    }
    for (i = 0; i < panels.length; i += 1) {
      active = panels[i].getAttribute("data-subtitle-stage-panel") === target;
      panels[i].classList.toggle("active", active);
      panels[i].hidden = !active;
    }
    if (target === "review") {
      setSubtitleSubtab(state.activeSubtitleSubtab || "preview");
    }
  }

  function wireSubtitleSubtabs() {
    var buttons = document.querySelectorAll("[data-subtitle-subtab]");
    var i;
    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        setSubtitleSubtab(event.currentTarget.getAttribute("data-subtitle-subtab"));
      });
    }
    setSubtitleSubtab("preview");
  }

  function setSubtitleSubtab(target) {
    var tab = /^(preview|words|ngCandidates|insights)$/.test(String(target || "")) ? String(target || "") : "preview";
    var buttons = document.querySelectorAll("[data-subtitle-subtab]");
    var panels = document.querySelectorAll("[data-subtitle-panel]");
    var active;
    var i;
    state.activeSubtitleSubtab = tab;
    for (i = 0; i < buttons.length; i += 1) {
      active = buttons[i].getAttribute("data-subtitle-subtab") === tab;
      buttons[i].classList.toggle("active", active);
      buttons[i].setAttribute("aria-selected", active ? "true" : "false");
    }
    for (i = 0; i < panels.length; i += 1) {
      active = panels[i].getAttribute("data-subtitle-panel") === tab;
      panels[i].classList.toggle("active", active);
      panels[i].hidden = !active;
    }
    if (tab === "words") {
      renderSubtitleWordList();
    } else if (tab === "ngCandidates") {
      renderSubtitleNgCandidates();
    } else if (tab === "insights") {
      renderSubtitleInsightResult();
    }
  }

  function wireTtsSubtabs() {
    var buttons = document.querySelectorAll("[data-tts-subtab]");
    var i;
    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        setTtsSubtab(event.currentTarget.getAttribute("data-tts-subtab"));
      });
    }
  }

  function setTtsSubtab(subtab) {
    var target = /^(voice|generate|results)$/.test(String(subtab || "")) ? String(subtab || "") : "voice";
    var buttons = document.querySelectorAll("[data-tts-subtab]");
    var panels = document.querySelectorAll("[data-tts-panel]");
    var active;
    var i;
    state.activeTtsSubtab = target;
    for (i = 0; i < buttons.length; i += 1) {
      active = buttons[i].getAttribute("data-tts-subtab") === target;
      buttons[i].classList.toggle("active", active);
      buttons[i].setAttribute("aria-selected", active ? "true" : "false");
    }
    for (i = 0; i < panels.length; i += 1) {
      active = panels[i].getAttribute("data-tts-panel") === target;
      panels[i].classList.toggle("active", active);
      panels[i].hidden = !active;
    }
  }

  function wireMediaTypeTabs() {
    var buttons = document.querySelectorAll("[data-media-type]");
    var i;
    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var type = event.currentTarget.getAttribute("data-media-type") || "photo";
        var nextType = mediaSearchModel.normalizeMediaType ? mediaSearchModel.normalizeMediaType(type) : type;
        if (nextType === state.mediaType) {
          return;
        }
        if (state.mediaView === "search") {
          saveCurrentMediaSearchSnapshot();
        }
        state.mediaType = nextType;
        if (state.mediaView === "search") {
          restoreMediaSearchSnapshot();
        } else {
          saveMediaSearchSettings();
          renderMediaControls();
          renderMediaResults();
          updateMediaArchiveStatus();
        }
      });
    }
  }

  function wireMediaViewTabs() {
    var buttons = document.querySelectorAll("[data-media-view]");
    var i;
    for (i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        setMediaView(event.currentTarget.getAttribute("data-media-view") || "search");
      });
    }
  }

  function setMediaView(view) {
    var next = view === "archive" ? "archive" : "search";
    if (next === state.mediaView) {
      return;
    }
    if (state.mediaView === "search") {
      saveCurrentMediaSearchSnapshot();
    }
    state.mediaView = next;
    if (state.mediaView === "search") {
      restoreMediaSearchSnapshot();
    } else {
      saveMediaSearchSettings();
      renderMediaControls();
      renderMediaResults();
      updateMediaArchiveStatus();
    }
  }

  function loadMediaApiKeys() {
    var stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(MEDIA_API_KEYS_STORAGE_KEY) || "{}");
    } catch (_) {
      stored = {};
    }
    state.mediaApiKeys = normalizeMediaApiKeys(stored);
    updateMediaApiKeyInputs();
  }

  function normalizeMediaApiKeys(keys) {
    if (mediaSearchModel.normalizeMediaApiKeys) {
      return mediaSearchModel.normalizeMediaApiKeys(keys);
    }
    keys = keys || {};
    return {
      pexels: String(keys.pexels || "").trim(),
      unsplash: String(keys.unsplash || "").trim(),
      pixabay: String(keys.pixabay || "").trim()
    };
  }

  function saveMediaApiKeys() {
    var next = normalizeMediaApiKeys(state.mediaApiKeys);
    if (els.pexelsApiKeyInput && els.pexelsApiKeyInput.value.trim()) {
      next.pexels = els.pexelsApiKeyInput.value.trim();
    }
    if (els.unsplashApiKeyInput && els.unsplashApiKeyInput.value.trim()) {
      next.unsplash = els.unsplashApiKeyInput.value.trim();
    }
    if (els.pixabayApiKeyInput && els.pixabayApiKeyInput.value.trim()) {
      next.pixabay = els.pixabayApiKeyInput.value.trim();
    }
    state.mediaApiKeys = next;
    persistMediaApiKeys();
    updateMediaApiKeyInputs();
    setMediaSettingsStatus("사진/미디어 API 키 설정을 저장했습니다.");
  }

  async function clearMediaApiKeys() {
    if (!(await showPanelConfirm({
      title: "사진/미디어 API 키 삭제",
      message: "저장된 Pexels, Unsplash, Pixabay 키를 모두 삭제할까요?",
      confirmText: "삭제",
      danger: true
    }))) {
      return;
    }
    state.mediaApiKeys = { pexels: "", unsplash: "", pixabay: "" };
    persistMediaApiKeys();
    updateMediaApiKeyInputs();
    setMediaSettingsStatus("사진/미디어 API 키를 삭제했습니다.");
  }

  function persistMediaApiKeys() {
    try {
      localStorage.setItem(MEDIA_API_KEYS_STORAGE_KEY, JSON.stringify(normalizeMediaApiKeys(state.mediaApiKeys)));
    } catch (error) {
      setMediaSettingsStatus("API 키 저장에 실패했습니다: " + errorMessage(error), true);
    }
  }

  function updateMediaApiKeyInputs() {
    var keys = normalizeMediaApiKeys(state.mediaApiKeys);
    setMediaKeyMask(els.pexelsApiKeyMask, keys.pexels);
    setMediaKeyMask(els.unsplashApiKeyMask, keys.unsplash);
    setMediaKeyMask(els.pixabayApiKeyMask, keys.pixabay);
    if (els.pexelsApiKeyInput) {
      els.pexelsApiKeyInput.value = "";
    }
    if (els.unsplashApiKeyInput) {
      els.unsplashApiKeyInput.value = "";
    }
    if (els.pixabayApiKeyInput) {
      els.pixabayApiKeyInput.value = "";
    }
  }

  function setMediaKeyMask(element, value) {
    if (!element) {
      return;
    }
    element.textContent = value
      ? (mediaSearchModel.maskedMediaApiKey ? mediaSearchModel.maskedMediaApiKey(value) : "저장됨")
      : "미설정";
    element.classList.toggle("configured", !!value);
  }

  function loadMediaSearchSettings() {
    var stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(MEDIA_SEARCH_STORAGE_KEY) || "{}");
    } catch (_) {
      stored = {};
    }
    state.mediaSearchStorage = normalizeMediaSearchStorage(stored);
    state.mediaProjectKey = normalizeMediaProjectKey(state.mediaSearchStorage.activeProjectKey);
    state.mediaType = mediaSearchActiveType(state.mediaSearchStorage, state.mediaProjectKey, stored.type || "photo");
    restoreMediaSearchSnapshot();
  }

  function saveMediaSearchSettings() {
    saveCurrentMediaSearchSnapshot();
  }

  function saveCurrentMediaSearchSnapshot() {
    var statusText = state.mediaSearchStatusText || (els.mediaSearchStatus ? els.mediaSearchStatus.textContent : "");
    if (state.mediaView !== "search") {
      persistMediaSearchStorage();
      return;
    }
    if (els.mediaSearchInput) {
      state.mediaQuery = els.mediaSearchInput.value || "";
    }
    if (els.mediaProviderFilter) {
      state.mediaProviderFilter = els.mediaProviderFilter.value || "all";
    }
    state.mediaSearchStorage = upsertMediaSearchSnapshot(state.mediaSearchStorage, {
      projectKey: state.mediaProjectKey,
      mediaType: state.mediaType,
      query: state.mediaQuery,
      providerFilter: state.mediaProviderFilter,
      page: state.mediaPage,
      results: state.mediaResults,
      statusText: statusText,
      statusError: !!state.mediaSearchStatusError
    });
    persistMediaSearchStorage();
  }

  function persistMediaSearchStorage() {
    try {
      if (state.mediaSearchStorage) {
        state.mediaSearchStorage.activeProjectKey = normalizeMediaProjectKey(state.mediaProjectKey);
      }
      localStorage.setItem(MEDIA_SEARCH_STORAGE_KEY, JSON.stringify(state.mediaSearchStorage || normalizeMediaSearchStorage({})));
    } catch (_) {}
  }

  function normalizeMediaSearchStorage(stored) {
    if (mediaSearchModel.normalizeMediaSearchStorage) {
      return mediaSearchModel.normalizeMediaSearchStorage(stored || {});
    }
    return { version: 2, activeProjectKey: "project-unsaved", projects: {} };
  }

  function normalizeMediaProjectKey(value) {
    return String(value || "project-unsaved").trim() || "project-unsaved";
  }

  function mediaSearchProjectKeyFromContext(context) {
    if (mediaSearchModel.mediaSearchProjectKeyFromContext) {
      return mediaSearchModel.mediaSearchProjectKeyFromContext(context || {});
    }
    return normalizeMediaProjectKey(context && context.projectPath ? context.projectPath : "");
  }

  function mediaSearchActiveType(storage, projectKey, fallbackType) {
    if (mediaSearchModel.mediaSearchActiveType) {
      return mediaSearchModel.mediaSearchActiveType(storage || {}, projectKey, fallbackType || "photo");
    }
    return mediaSearchModel.normalizeMediaType ? mediaSearchModel.normalizeMediaType(fallbackType || "photo") : (fallbackType || "photo");
  }

  function mediaSearchSnapshot(storage, projectKey, mediaType) {
    if (mediaSearchModel.mediaSearchSnapshot) {
      return mediaSearchModel.mediaSearchSnapshot(storage || {}, projectKey, mediaType);
    }
    return {
      mediaType: mediaSearchModel.normalizeMediaType ? mediaSearchModel.normalizeMediaType(mediaType || "photo") : (mediaType || "photo"),
      query: "",
      providerFilter: "all",
      page: 1,
      results: [],
      statusText: "",
      statusError: false
    };
  }

  function upsertMediaSearchSnapshot(storage, snapshot) {
    if (mediaSearchModel.upsertMediaSearchSnapshot) {
      return mediaSearchModel.upsertMediaSearchSnapshot(storage || {}, snapshot || {});
    }
    return storage || normalizeMediaSearchStorage({});
  }

  function restoreMediaSearchSnapshot() {
    var snapshot = mediaSearchSnapshot(state.mediaSearchStorage, state.mediaProjectKey, state.mediaType);
    state.mediaType = snapshot.mediaType || state.mediaType || "photo";
    state.mediaQuery = snapshot.query || "";
    state.mediaProviderFilter = snapshot.providerFilter || "all";
    state.mediaProviderFilter = mediaProviderFilterSupported(state.mediaProviderFilter) ? state.mediaProviderFilter : "all";
    state.mediaPage = snapshot.page || 1;
    state.mediaResults = snapshot.results || [];
    state.mediaSearchStatusText = snapshot.statusText || defaultMediaSearchStatus();
    state.mediaSearchStatusError = !!snapshot.statusError;
    if (els.mediaSearchInput) {
      els.mediaSearchInput.value = state.mediaQuery;
    }
    if (els.mediaProviderFilter) {
      els.mediaProviderFilter.value = state.mediaProviderFilter;
    }
    renderMediaControls();
    renderMediaResults();
    setMediaSearchStatus(state.mediaSearchStatusText, state.mediaSearchStatusError);
    updateMediaLoadMoreButton();
  }

  function defaultMediaSearchStatus() {
    if (state.mediaView === "archive") {
      return "보관함에서 사용할 미디어를 고르세요.";
    }
    return "API 키를 설정한 뒤 미디어를 검색하세요.";
  }

  function renderMediaControls() {
    var typeButtons = document.querySelectorAll("[data-media-type]");
    var viewButtons = document.querySelectorAll("[data-media-view]");
    var searchRows = document.querySelectorAll(".media-search-row");
    var providers = mediaProvidersForType(state.mediaType, "all");
    var i;
    var button;
    var type;
    var view;
    var options;
    var option;
    for (i = 0; i < viewButtons.length; i += 1) {
      button = viewButtons[i];
      view = button.getAttribute("data-media-view") || "search";
      button.classList.toggle("active", view === state.mediaView);
      button.setAttribute("aria-selected", view === state.mediaView ? "true" : "false");
      button.disabled = !!state.mediaBusy;
    }
    for (i = 0; i < typeButtons.length; i += 1) {
      button = typeButtons[i];
      type = button.getAttribute("data-media-type") || "photo";
      button.classList.toggle("active", type === state.mediaType);
      button.setAttribute("aria-pressed", type === state.mediaType ? "true" : "false");
      button.disabled = !!state.mediaBusy;
    }
    for (i = 0; i < searchRows.length; i += 1) {
      searchRows[i].hidden = state.mediaView === "archive";
    }
    if (els.mediaProviderFilter) {
      options = els.mediaProviderFilter.options || [];
      for (i = 0; i < options.length; i += 1) {
        option = options[i];
        if (option.value === "all") {
          option.disabled = false;
          option.textContent = "전체";
        } else {
          option.disabled = providers.indexOf(option.value) < 0;
          option.textContent = mediaProviderLabel(option.value) + (option.disabled ? " (지원 안 함)" : "");
        }
      }
      if (!mediaProviderFilterSupported(state.mediaProviderFilter)) {
        state.mediaProviderFilter = "all";
      }
      els.mediaProviderFilter.value = state.mediaProviderFilter;
    }
    if (els.searchMediaButton) {
      els.searchMediaButton.disabled = !!state.mediaBusy || state.mediaView === "archive";
    }
    if (els.mediaLoadMoreButton) {
      els.mediaLoadMoreButton.disabled = !!state.mediaBusy;
    }
    updateMediaArchiveSummary();
  }

  function mediaProviderFilterSupported(filter) {
    return mediaProvidersForType(state.mediaType || "photo", filter || "all").length > 0;
  }

  function mediaProvidersForType(type, filter) {
    if (mediaSearchModel.mediaProvidersForType) {
      return mediaSearchModel.mediaProvidersForType(type, filter);
    }
    return ["pexels", "unsplash", "pixabay"];
  }

  function mediaProviderLabel(provider) {
    return mediaSearchModel.providerLabel ? mediaSearchModel.providerLabel(provider) : provider;
  }

  function mediaTypeLabel(type) {
    return mediaSearchModel.mediaTypeLabel ? mediaSearchModel.mediaTypeLabel(type) : type;
  }

  function renderMediaResults() {
    var grid = els.mediaResultGrid;
    var results = currentMediaResults();
    var i;
    var skeletonCount = 9;
    if (!grid) {
      return;
    }
    grid.innerHTML = "";
    grid.classList.toggle("loading", !!state.mediaBusy);
    grid.classList.toggle("empty", !state.mediaBusy && !results.length);
    grid.classList.toggle("archive", state.mediaView === "archive");
    updateMediaArchiveSummary();
    if (state.mediaBusy && !results.length) {
      for (i = 0; i < skeletonCount; i += 1) {
        grid.appendChild(mediaSkeletonCard());
      }
      return;
    }
    if (!results.length) {
      grid.textContent = state.mediaView === "archive"
        ? mediaTypeLabel(state.mediaType) + " 보관함이 비어 있습니다."
        : "검색어와 API 키를 확인한 뒤 검색하세요.";
      return;
    }
    for (i = 0; i < results.length; i += 1) {
      grid.appendChild(mediaResultCard(results[i], i));
    }
    wireMediaResultActions(grid);
  }

  function currentMediaResults() {
    if (state.mediaView === "archive") {
      return filterMediaArchiveItems(state.mediaArchiveItems, state.mediaType);
    }
    return state.mediaResults || [];
  }

  function mediaResultByIndex(index) {
    return currentMediaResults()[index];
  }

  function mediaSkeletonCard() {
    var card = document.createElement("div");
    var thumb = document.createElement("span");
    var line1 = document.createElement("span");
    var line2 = document.createElement("span");
    var actions = document.createElement("span");
    card.className = "media-card media-card-skeleton";
    thumb.className = "media-skeleton-thumb";
    line1.className = "media-skeleton-line wide";
    line2.className = "media-skeleton-line";
    actions.className = "media-skeleton-actions";
    card.appendChild(thumb);
    card.appendChild(line1);
    card.appendChild(line2);
    card.appendChild(actions);
    return card;
  }

  function mediaResultCard(result, index) {
    var card = document.createElement("article");
    var thumb = document.createElement("div");
    var image = document.createElement("img");
    var typeBadge = document.createElement("span");
    var body = document.createElement("div");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var source = document.createElement("span");
    var actions = document.createElement("div");
    var addButton = document.createElement("button");
    var archiveButton = document.createElement("button");
    var editButton = document.createElement("button");
    var sourceButton = document.createElement("button");
    var dimensions = result && result.width && result.height ? result.width + "x" + result.height : "해상도 미상";
    var archived = mediaArchiveHasResult(result);
    card.className = "media-card";
    card.setAttribute("data-provider", result.provider || "");
    card.setAttribute("data-media-result-index", String(index));
    thumb.className = "media-card-thumb";
    image.src = result.thumbnailUrl || result.previewUrl || "";
    image.alt = result.title || "media thumbnail";
    image.loading = "lazy";
    thumb.appendChild(image);
    typeBadge.className = "media-type-badge";
    typeBadge.textContent = mediaTypeLabel(result.mediaType);
    thumb.appendChild(typeBadge);
    body.className = "media-card-body";
    title.textContent = result.title || result.id || "미디어";
    meta.textContent = mediaProviderLabel(result.provider) + " · " + (result.author || "작가 미상");
    source.textContent = dimensions + " · " + mediaTypeLabel(result.mediaType);
    body.appendChild(title);
    body.appendChild(meta);
    body.appendChild(source);
    actions.className = "media-card-actions";
    addButton.type = "button";
    addButton.textContent = "시퀀스에 추가";
    addButton.setAttribute("data-media-add-index", String(index));
    archiveButton.type = "button";
    archiveButton.className = "media-archive-add-button";
    archiveButton.textContent = archived ? "보관됨" : "보관함 추가";
    archiveButton.setAttribute("data-media-archive-add-index", String(index));
    archiveButton.disabled = archived || state.mediaView === "archive";
    editButton.type = "button";
    editButton.textContent = "편집하기";
    editButton.setAttribute("data-media-edit-index", String(index));
    sourceButton.type = "button";
    sourceButton.textContent = "출처";
    sourceButton.setAttribute("data-media-source-index", String(index));
    sourceButton.disabled = !result.sourceUrl;
    actions.appendChild(addButton);
    if (state.mediaView === "search") {
      actions.appendChild(archiveButton);
    }
    actions.appendChild(editButton);
    actions.appendChild(sourceButton);
    card.appendChild(thumb);
    card.appendChild(body);
    card.appendChild(actions);
    return card;
  }

  function wireMediaResultActions(grid) {
    var addButtons = grid.querySelectorAll("[data-media-add-index]");
    var archiveButtons = grid.querySelectorAll("[data-media-archive-add-index]");
    var editButtons = grid.querySelectorAll("[data-media-edit-index]");
    var sourceButtons = grid.querySelectorAll("[data-media-source-index]");
    var i;
    for (i = 0; i < addButtons.length; i += 1) {
      addButtons[i].addEventListener("click", function (event) {
        addMediaResultToTimeline(Number(event.currentTarget.getAttribute("data-media-add-index")));
      });
    }
    for (i = 0; i < archiveButtons.length; i += 1) {
      archiveButtons[i].addEventListener("click", function (event) {
        addMediaResultToArchive(Number(event.currentTarget.getAttribute("data-media-archive-add-index")));
      });
    }
    for (i = 0; i < editButtons.length; i += 1) {
      editButtons[i].addEventListener("click", function (event) {
        importMediaResultForEdit(Number(event.currentTarget.getAttribute("data-media-edit-index")));
      });
    }
    for (i = 0; i < sourceButtons.length; i += 1) {
      sourceButtons[i].addEventListener("click", function (event) {
        var result = mediaResultByIndex(Number(event.currentTarget.getAttribute("data-media-source-index")));
        if (result && result.sourceUrl) {
          openExternalUrl(result.sourceUrl);
        }
      });
    }
  }

  async function searchMedia(reset) {
    var query = els.mediaSearchInput ? els.mediaSearchInput.value.trim() : "";
    var page = reset ? 1 : state.mediaPage + 1;
    var providers;
    var enabledProviders;
    var batches;
    var errors = [];
    var results = [];
    var searchType = state.mediaType;
    var i;
    if (state.mediaBusy) {
      return;
    }
    if (!query) {
      setMediaSearchStatus("검색어를 입력하세요.", true);
      saveCurrentMediaSearchSnapshot();
      return;
    }
    state.mediaQuery = query;
    state.mediaProviderFilter = els.mediaProviderFilter ? els.mediaProviderFilter.value || "all" : state.mediaProviderFilter;
    providers = mediaProvidersForType(searchType, state.mediaProviderFilter);
    enabledProviders = providers.filter(function (provider) {
      return !!(state.mediaApiKeys && state.mediaApiKeys[provider]);
    });
    if (!providers.length) {
      setMediaSearchStatus(mediaTypeLabel(searchType) + " 타입을 지원하는 소스가 없습니다.", true);
      saveCurrentMediaSearchSnapshot();
      return;
    }
    if (!enabledProviders.length) {
      setMediaSearchStatus("API 키가 없습니다. 설정에서 " + providers.map(mediaProviderLabel).join(", ") + " 키를 저장하세요.", true);
      saveCurrentMediaSearchSnapshot();
      return;
    }
    saveMediaSearchSettings();
    state.mediaBusy = true;
    if (reset) {
      state.mediaResults = [];
    }
    renderMediaControls();
    renderMediaResults();
    setMediaSearchStatus("검색 중입니다: " + enabledProviders.map(mediaProviderLabel).join(", "));
    try {
      batches = await Promise.all(enabledProviders.map(function (provider) {
        return searchProviderMedia(provider, searchType, query, page).catch(function (error) {
          errors.push(mediaProviderLabel(provider) + ": " + safeMediaErrorMessage(error));
          return [];
        });
      }));
      for (i = 0; i < batches.length; i += 1) {
        results = results.concat(batches[i]);
      }
      state.mediaPage = page;
      state.mediaResults = reset ? dedupeMediaResults(results) : dedupeMediaResults(state.mediaResults.concat(results));
      if (!state.mediaResults.length) {
        setMediaSearchStatus(errors.length ? errors.join(" / ") : "검색 결과가 없습니다.", !!errors.length);
      } else {
        setMediaSearchStatus(state.mediaResults.length + "개 결과를 표시합니다." + (errors.length ? " 일부 소스 오류: " + errors.join(" / ") : ""));
      }
    } finally {
      state.mediaBusy = false;
      saveCurrentMediaSearchSnapshot();
      renderMediaControls();
      renderMediaResults();
      updateMediaLoadMoreButton();
    }
  }

  async function searchProviderMedia(provider, mediaType, query, page) {
    var request = mediaSearchModel.buildProviderRequest(provider, mediaType, query, page, state.mediaPerPage, state.mediaApiKeys);
    var payload = await mediaRequestJson(request, MEDIA_SEARCH_TIMEOUT_MS);
    return mediaSearchModel.normalizeProviderResponse(provider, mediaType, payload);
  }

  function dedupeMediaResults(results) {
    var seen = {};
    var output = [];
    var item;
    var key;
    var i;
    for (i = 0; i < results.length; i += 1) {
      item = results[i];
      key = item && item.provider && item.mediaType && item.id ? item.provider + ":" + item.mediaType + ":" + item.id : "";
      if (!key || seen[key]) {
        continue;
      }
      seen[key] = true;
      output.push(item);
    }
    return output;
  }

  function updateMediaLoadMoreButton() {
    if (!els.mediaLoadMoreButton) {
      return;
    }
    els.mediaLoadMoreButton.hidden = state.mediaView === "archive" || !state.mediaResults.length;
    els.mediaLoadMoreButton.disabled = !!state.mediaBusy;
  }

  function normalizeMediaArchiveItems(items) {
    if (mediaSearchModel.normalizeMediaArchiveItems) {
      return mediaSearchModel.normalizeMediaArchiveItems(items || []);
    }
    return Array.isArray(items) ? items.slice() : [];
  }

  function filterMediaArchiveItems(items, mediaType) {
    if (mediaSearchModel.filterMediaArchiveItems) {
      return mediaSearchModel.filterMediaArchiveItems(items || [], mediaType);
    }
    return normalizeMediaArchiveItems(items).filter(function (item) {
      return item && item.mediaType === mediaType;
    });
  }

  function mediaArchiveHasResult(result) {
    if (!result) {
      return false;
    }
    if (mediaSearchModel.mediaArchiveHasItem) {
      return mediaSearchModel.mediaArchiveHasItem(state.mediaArchiveItems || [], result);
    }
    return false;
  }

  function updateMediaArchiveSummary() {
    var total = normalizeMediaArchiveItems(state.mediaArchiveItems).length;
    var filtered = filterMediaArchiveItems(state.mediaArchiveItems, state.mediaType).length;
    if (els.mediaArchiveSummary) {
      els.mediaArchiveSummary.textContent = state.mediaView === "archive"
        ? "보관함 " + filtered + " / 전체 " + total
        : "보관함 " + total + "개";
    }
  }

  function updateMediaArchiveStatus() {
    var filtered = filterMediaArchiveItems(state.mediaArchiveItems, state.mediaType).length;
    setMediaSearchStatus(filtered
      ? mediaTypeLabel(state.mediaType) + " 보관함 " + filtered + "개를 표시합니다."
      : mediaTypeLabel(state.mediaType) + " 보관함이 비어 있습니다.");
    updateMediaLoadMoreButton();
  }

  function addMediaResultToArchive(index) {
    var result = mediaResultByIndex(index);
    var saved;
    if (!result) {
      setMediaSearchStatus("보관할 미디어를 찾을 수 없습니다.", true);
      return;
    }
    if (!mediaSearchModel.addMediaArchiveItem) {
      setMediaSearchStatus("보관함 기능을 사용할 수 없습니다.", true);
      return;
    }
    try {
      saved = mediaSearchModel.addMediaArchiveItem(state.mediaArchiveItems || [], result);
      state.mediaArchiveItems = saved.items || [];
      saveMediaArchive();
      setMediaSearchStatus(saved.added
        ? "보관함에 추가했습니다: " + (result.title || result.id || "미디어")
        : "이미 보관함에 있는 미디어입니다.");
      renderMediaResults();
      updateMediaArchiveSummary();
    } catch (error) {
      setMediaSearchStatus("보관함 저장에 실패했습니다: " + errorMessage(error), true);
    }
  }

  async function mediaRequestJson(request, timeoutMs) {
    var response;
    var text;
    var payload;
    if (typeof fetch === "function") {
      try {
        response = await mediaFetchWithTimeout(request, timeoutMs);
        text = await response.text();
        payload = text ? JSON.parse(text) : {};
        if (!response.ok) {
          throw new Error(payload && (payload.message || payload.error) ? (payload.message || payload.error) : "HTTP " + response.status);
        }
        return payload;
      } catch (error) {
        if (!node.available || !node.https) {
          throw error;
        }
      }
    }
    return mediaRequestJsonViaNode(request, timeoutMs);
  }

  function mediaFetchWithTimeout(request, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        reject(new Error("요청 시간이 초과되었습니다."));
      }, timeoutMs || MEDIA_SEARCH_TIMEOUT_MS);
      fetch(request.url, {
        method: request.method || "GET",
        headers: request.headers || {}
      }).then(function (response) {
        clearTimeout(timer);
        resolve(response);
      }).catch(function (error) {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  function mediaRequestJsonViaNode(request, timeoutMs) {
    return new Promise(function (resolve, reject) {
      mediaNodeGet(request.url, request.headers || {}, timeoutMs || MEDIA_SEARCH_TIMEOUT_MS, 0, function (error, result) {
        var payload;
        if (error) {
          reject(error);
          return;
        }
        try {
          payload = result.body ? JSON.parse(result.body) : {};
        } catch (parseError) {
          reject(new Error("응답 JSON을 해석하지 못했습니다."));
          return;
        }
        if (result.statusCode < 200 || result.statusCode >= 300) {
          reject(new Error(payload && (payload.message || payload.error) ? (payload.message || payload.error) : "HTTP " + result.statusCode));
          return;
        }
        resolve(payload);
      });
    });
  }

  function mediaNodeGet(url, headers, timeoutMs, redirectCount, callback) {
    var parsed;
    var protocol;
    var request;
    var chunks = [];
    if (!node.available || !node.https || !node.http) {
      callback(new Error("CEP Node 네트워크 fallback을 사용할 수 없습니다."));
      return;
    }
    if (redirectCount > 5) {
      callback(new Error("리다이렉트가 너무 많습니다."));
      return;
    }
    try {
      parsed = new URL(url);
    } catch (_) {
      callback(new Error("잘못된 URL입니다."));
      return;
    }
    protocol = parsed.protocol === "http:" ? node.http : node.https;
    request = protocol.request({
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname + parsed.search,
      method: "GET",
      headers: headers || {}
    }, function (response) {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        mediaNodeGet(new URL(response.headers.location, url).toString(), headers, timeoutMs, redirectCount + 1, callback);
        return;
      }
      response.setEncoding("utf8");
      response.on("data", function (chunk) {
        chunks.push(chunk);
      });
      response.on("end", function () {
        callback(null, { statusCode: response.statusCode || 0, headers: response.headers || {}, body: chunks.join("") });
      });
    });
    request.setTimeout(timeoutMs || MEDIA_SEARCH_TIMEOUT_MS, function () {
      request.destroy(new Error("요청 시간이 초과되었습니다."));
    });
    request.on("error", function (error) {
      callback(error);
    });
    request.end();
  }

  async function addMediaResultToTimeline(index) {
    var result = mediaResultByIndex(index);
    var localPath;
    var payload;
    var raw;
    var hostResult;
    if (!result) {
      setMediaSearchStatus("추가할 미디어를 찾을 수 없습니다.", true);
      return;
    }
    if (state.hostPremiere === false) {
      setMediaSearchStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    setMediaBusy(true, "다운로드 후 시퀀스에 추가하는 중입니다.");
    try {
      localPath = await downloadMediaResult(result);
      payload = mediaTimelinePayload(localPath, result, true);
      raw = await hostJsonCall("addLibraryAssetToTimeline", payload, LIBRARY_TIMELINE_TIMEOUT_MS);
      hostResult = parseHostResult(raw);
      if (hostResult && hostResult.ok) {
        setMediaSearchStatus("시퀀스에 추가했습니다: " + (result.title || result.id));
      } else {
        setMediaSearchStatus(hostResult && hostResult.error ? hostResult.error : "시퀀스 추가에 실패했습니다.", true);
      }
    } catch (error) {
      setMediaSearchStatus("시퀀스 추가에 실패했습니다: " + safeMediaErrorMessage(error), true);
    } finally {
      setMediaBusy(false);
    }
  }

  async function importMediaResultForEdit(index) {
    var result = mediaResultByIndex(index);
    var localPath;
    var payload;
    var raw;
    var hostResult;
    if (!result) {
      setMediaSearchStatus("가져올 미디어를 찾을 수 없습니다.", true);
      return;
    }
    setMediaBusy(true, "다운로드 후 Premiere 프로젝트로 가져오는 중입니다.");
    try {
      localPath = await downloadMediaResult(result);
      payload = mediaTimelinePayload(localPath, result, false);
      raw = await hostJsonCall("importLibraryAsset", payload, HOST_ACTION_TIMEOUT_MS);
      hostResult = parseHostResult(raw);
      if (hostResult && hostResult.ok) {
        setMediaSearchStatus("프로젝트로 가져왔습니다. Premiere에서 편집할 수 있습니다.");
      } else {
        setMediaSearchStatus(hostResult && hostResult.error ? hostResult.error : "프로젝트 가져오기에 실패했습니다.", true);
      }
    } catch (error) {
      setMediaSearchStatus("프로젝트 가져오기에 실패했습니다: " + safeMediaErrorMessage(error), true);
    } finally {
      setMediaBusy(false);
    }
  }

  function setMediaBusy(busy, message) {
    state.mediaBusy = !!busy;
    renderMediaControls();
    updateMediaLoadMoreButton();
    if (message) {
      setMediaSearchStatus(message);
    }
  }

  async function downloadMediaResult(result) {
    var url;
    var fileName;
    var targetPath;
    var cacheDir;
    if (!node.available || !node.fs || !node.path) {
      throw new Error("CEP Node 연동을 사용할 수 없어 미디어를 다운로드할 수 없습니다.");
    }
    url = await resolveMediaDownloadUrl(result);
    cacheDir = mediaCacheDir();
    fileName = mediaSearchModel.mediaResultFileName ? mediaSearchModel.mediaResultFileName(Object.assign({}, result, { downloadUrl: url })) : libraryBaseName(url);
    targetPath = uniqueMediaCacheFilePath(cacheDir, fileName);
    await downloadUrlToFile(url, targetPath, MEDIA_DOWNLOAD_TIMEOUT_MS);
    return targetPath;
  }

  function uniqueMediaCacheFilePath(cacheDir, fileName) {
    var uniqueName;
    function existsInCache(candidate) {
      return node.fs.existsSync(node.path.join(cacheDir, candidate));
    }
    if (mediaSearchModel.uniqueMediaFileName) {
      uniqueName = mediaSearchModel.uniqueMediaFileName(fileName, existsInCache);
    } else {
      uniqueName = fallbackUniqueMediaFileName(fileName, existsInCache);
    }
    return node.path.join(cacheDir, uniqueName);
  }

  function fallbackUniqueMediaFileName(fileName, exists) {
    var safe = sanitizeFilePart(fileName || "media");
    var dot = safe.lastIndexOf(".");
    var stem = dot > 0 ? safe.slice(0, dot) : safe;
    var ext = dot > 0 ? safe.slice(dot) : "";
    var candidate = stem + ext;
    var index = 2;
    while (exists(candidate)) {
      candidate = stem + "-" + index + ext;
      index += 1;
    }
    return candidate;
  }

  function sanitizeFilePart(value) {
    var text = String(value || "file")
      .replace(/[\\\/:\*\?"<>\|]/g, "_")
      .replace(/[\x00-\x1f]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^\.+/, "")
      .replace(/[\. ]+$/, "");
    if (!text) {
      text = "file";
    }
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(text)) {
      text = "_" + text;
    }
    return text.slice(0, 160);
  }

  async function resolveMediaDownloadUrl(result) {
    var key;
    var payload;
    if (!result || !result.downloadUrl) {
      throw new Error("다운로드 URL이 없습니다.");
    }
    if (result.provider === "unsplash" && result.downloadTrackUrl) {
      key = state.mediaApiKeys && state.mediaApiKeys.unsplash ? state.mediaApiKeys.unsplash : "";
      if (!key) {
        throw new Error("Unsplash Access Key가 없습니다.");
      }
      payload = await mediaRequestJson({
        method: "GET",
        url: result.downloadTrackUrl,
        headers: { Authorization: "Client-ID " + key }
      }, MEDIA_SEARCH_TIMEOUT_MS);
      return payload && payload.url ? payload.url : result.downloadUrl;
    }
    return result.downloadUrl;
  }

  function mediaCacheDir() {
    var root;
    if (!node.available || !node.path || !node.fs) {
      throw new Error("CEP Node 연동을 사용할 수 없습니다.");
    }
    if (typeof process !== "undefined" && process.platform === "win32" && process.env && process.env.LOCALAPPDATA) {
      root = node.path.join(process.env.LOCALAPPDATA, "TFAgent");
    } else if (typeof process !== "undefined" && process.platform === "darwin") {
      root = node.path.join(node.os.homedir(), "Library", "Application Support", "TFAgent");
    } else {
      root = node.path.join(node.os.homedir(), ".local", "share", "TFAgent");
    }
    root = node.path.join(root, MEDIA_CACHE_DIR_NAME);
    node.fs.mkdirSync(root, { recursive: true });
    return root;
  }

  function agentLocalRoot() {
    if (!node.available || !node.path || !node.os) {
      return "";
    }
    if (typeof process !== "undefined" && process.platform === "win32" && process.env && process.env.LOCALAPPDATA) {
      return node.path.join(process.env.LOCALAPPDATA, "TFAgent");
    }
    if (typeof process !== "undefined" && process.platform === "darwin") {
      return node.path.join(node.os.homedir(), "Library", "Application Support", "TFAgent");
    }
    return node.path.join(node.os.homedir(), ".local", "share", "TFAgent");
  }

  function mediaArchiveDir() {
    var root;
    if (!node.available || !node.path || !node.fs) {
      throw new Error("CEP Node integration is required to save the media archive.");
    }
    root = node.path.join(agentLocalRoot(), MEDIA_ARCHIVE_DIR_NAME);
    node.fs.mkdirSync(root, { recursive: true });
    (mediaSearchModel.MEDIA_TYPES || ["photo", "video", "gif", "sticker"]).forEach(function (type) {
      try {
        node.fs.mkdirSync(node.path.join(root, type), { recursive: true });
      } catch (_) {}
    });
    return root;
  }

  function mediaArchiveIndexPath() {
    return node.path.join(mediaArchiveDir(), MEDIA_ARCHIVE_FILE_NAME);
  }

  function loadMediaArchive() {
    var payload = {};
    var text;
    try {
      if (node.available && node.fs && node.path) {
        mediaArchiveDir();
        if (node.fs.existsSync(mediaArchiveIndexPath())) {
          text = node.fs.readFileSync(mediaArchiveIndexPath(), "utf8");
          payload = JSON.parse(text || "{}");
        }
      } else {
        payload = JSON.parse(localStorage.getItem(MEDIA_ARCHIVE_STORAGE_KEY) || "{}");
      }
    } catch (error) {
      payload = {};
      setMediaSearchStatus("보관함을 불러오지 못했습니다: " + errorMessage(error), true);
    }
    state.mediaArchiveItems = normalizeMediaArchiveItems(payload.items || payload);
    updateMediaArchiveSummary();
  }

  function saveMediaArchive() {
    var payload = {
      version: 1,
      savedAt: new Date().toISOString(),
      items: normalizeMediaArchiveItems(state.mediaArchiveItems)
    };
    state.mediaArchiveItems = payload.items;
    if (node.available && node.fs && node.path) {
      node.fs.writeFileSync(mediaArchiveIndexPath(), JSON.stringify(payload, null, 2), "utf8");
      return;
    }
    localStorage.setItem(MEDIA_ARCHIVE_STORAGE_KEY, JSON.stringify(payload));
  }

  function pasteImageDir() {
    var root;
    if (!node.available || !node.path || !node.fs) {
      throw new Error("CEP Node integration is required to save clipboard images.");
    }
    root = node.path.join(agentLocalRoot(), PASTE_IMAGE_DIR_NAME);
    node.fs.mkdirSync(root, { recursive: true });
    return root;
  }

  function pasteTimestamp(date) {
    function pad(value) {
      return String(value < 10 ? "0" + value : value);
    }
    return String(date.getFullYear()) +
      pad(date.getMonth() + 1) +
      pad(date.getDate()) +
      "-" +
      pad(date.getHours()) +
      pad(date.getMinutes()) +
      pad(date.getSeconds());
  }

  function uniquePasteImagePath() {
    var dir = pasteImageDir();
    var name = "tf-paste-" + pasteTimestamp(new Date()) + ".png";
    var uniqueName = fallbackUniqueMediaFileName(name, function (candidate) {
      return node.fs.existsSync(node.path.join(dir, candidate));
    });
    return node.path.join(dir, uniqueName);
  }

  function writeArrayBufferToFile(arrayBuffer, targetPath) {
    var BufferRef = node.Buffer || (typeof Buffer !== "undefined" ? Buffer : null);
    if (!BufferRef) {
      throw new Error("Node Buffer is unavailable in this CEP runtime.");
    }
    node.fs.writeFileSync(targetPath, BufferRef.from(new Uint8Array(arrayBuffer)), { flag: "wx" });
  }

  function librarySvgProxyDir() {
    var root;
    if (!node.available || !node.path || !node.fs) {
      throw new Error("CEP Node integration is required to create SVG timeline proxies.");
    }
    root = node.path.join(agentLocalRoot(), LIBRARY_SVG_PROXY_DIR_NAME);
    node.fs.mkdirSync(root, { recursive: true });
    return root;
  }

  function libraryReadTextFileLimited(filePath, maxBytes, label) {
    var stat;
    var text;
    if (!node.available || !node.fs) {
      return { ok: false, reason: "nodeUnavailable", message: "CEP Node integration is not available." };
    }
    try {
      stat = node.fs.statSync(filePath);
      if (stat && typeof stat.isFile === "function" && !stat.isFile()) {
        return { ok: false, reason: "notFile", message: (label || "File") + " is not a regular file." };
      }
      if (stat.size > maxBytes) {
        return {
          ok: false,
          reason: "oversized",
          message: (label || "File") + " is too large for safe inline inspection (" + formatBytes(stat.size) + ").",
          size: stat.size,
          modifiedAt: stat.mtime ? stat.mtime.toISOString() : ""
        };
      }
      text = node.fs.readFileSync(filePath, "utf8");
      return {
        ok: true,
        text: text,
        size: stat.size,
        modifiedAt: stat.mtime ? stat.mtime.toISOString() : ""
      };
    } catch (error) {
      return { ok: false, reason: "readFailed", message: errorMessage(error) };
    }
  }

  function libraryReadFileHeader(filePath, byteCount) {
    var fd = null;
    var buffer;
    var count;
    if (!node.available || !node.fs || !node.Buffer) {
      return "";
    }
    try {
      buffer = node.Buffer.alloc(byteCount);
      fd = node.fs.openSync(filePath, "r");
      count = node.fs.readSync(fd, buffer, 0, byteCount, 0);
      return buffer.slice(0, count).toString("latin1");
    } catch (_) {
      return "";
    } finally {
      if (fd !== null) {
        try {
          node.fs.closeSync(fd);
        } catch (_) {}
      }
    }
  }

  function unsafeSvgReason(svgText) {
    var checks = [
      { pattern: /<\s*script(?:\s|>|\/)/i, reason: "script element" },
      { pattern: /<\s*foreignObject(?:\s|>|\/)/i, reason: "foreignObject element" },
      { pattern: /<\s*(?:iframe|object|embed)(?:\s|>|\/)/i, reason: "embedded active content" },
      { pattern: /\son[a-z0-9_-]+\s*=/i, reason: "event handler attribute" },
      { pattern: /javascript\s*:/i, reason: "javascript URL" },
      { pattern: /<\s*(?:image|audio|video|use)\b[\s\S]*?(?:href|xlink:href|src)\s*=\s*["']\s*(?!#)[^"']+["']/i, reason: "linked resource reference" },
      { pattern: /(?:href|xlink:href|src)\s*=\s*["']\s*(?:https?:|file:|ftp:|\/\/)/i, reason: "external resource reference" },
      { pattern: /url\s*\(\s*["']?\s*(?:https?:|file:|ftp:|\/\/)/i, reason: "external CSS resource" },
      { pattern: /@import/i, reason: "external CSS import" },
      { pattern: /data\s*:\s*image\/svg\+xml/i, reason: "nested SVG data resource" },
      { pattern: /<!doctype/i, reason: "doctype declaration" },
      { pattern: /<!entity/i, reason: "entity declaration" }
    ];
    var i;
    var text = String(svgText || "");
    for (i = 0; i < checks.length; i += 1) {
      if (checks[i].pattern.test(text)) {
        return checks[i].reason;
      }
    }
    return "";
  }

  function parseSvgDocument(svgText) {
    var parser;
    var doc;
    var root;
    var tag;
    if (typeof DOMParser !== "function") {
      return { ok: false, reason: "parserUnavailable", message: "DOMParser is not available in this panel runtime." };
    }
    try {
      parser = new DOMParser();
      doc = parser.parseFromString(String(svgText || ""), "image/svg+xml");
      if (!doc || doc.getElementsByTagName("parsererror").length) {
        return { ok: false, reason: "parseError", message: "SVG XML could not be parsed." };
      }
      root = doc.documentElement;
      tag = String(root && (root.tagName || root.nodeName) || "").toLowerCase();
      if (tag !== "svg" && tag !== "svg:svg") {
        return { ok: false, reason: "notSvg", message: "File does not contain an SVG document root." };
      }
      return { ok: true, root: root };
    } catch (error) {
      return { ok: false, reason: "parseFailed", message: errorMessage(error) };
    }
  }

  function svgMetadataFromRoot(root) {
    if (!root || !root.getAttribute) {
      return {};
    }
    return {
      width: root.getAttribute("width") || "",
      height: root.getAttribute("height") || "",
      viewBox: root.getAttribute("viewBox") || root.getAttribute("viewbox") || ""
    };
  }

  function inspectSvgAsset(asset) {
    var read;
    var unsafe;
    var parsed;
    var metadata;
    read = libraryReadTextFileLimited(asset && asset.path ? asset.path : "", LIBRARY_SVG_MAX_TEXT_BYTES, "SVG");
    if (!read.ok) {
      return {
        ok: false,
        safe: false,
        reason: read.reason,
        message: read.message,
        size: read.size || (asset && asset.size) || 0,
        modifiedAt: read.modifiedAt || ""
      };
    }
    unsafe = unsafeSvgReason(read.text);
    if (unsafe) {
      return {
        ok: true,
        safe: false,
        reason: unsafe,
        message: "SVG preview/timeline add blocked: " + unsafe + ".",
        size: read.size,
        modifiedAt: read.modifiedAt
      };
    }
    parsed = parseSvgDocument(read.text);
    if (!parsed.ok) {
      return {
        ok: true,
        safe: false,
        reason: parsed.reason,
        message: parsed.message,
        size: read.size,
        modifiedAt: read.modifiedAt
      };
    }
    metadata = svgMetadataFromRoot(parsed.root);
    return {
      ok: true,
      safe: true,
      text: read.text,
      size: read.size,
      modifiedAt: read.modifiedAt,
      width: metadata.width || "",
      height: metadata.height || "",
      viewBox: metadata.viewBox || ""
    };
  }

  function appendLibraryFilePreview(preview, titleText, lines, filePath) {
    var info = document.createElement("div");
    var title = document.createElement("strong");
    var pathNode = document.createElement("code");
    var line;
    var i;
    info.className = "library-file-preview";
    title.textContent = titleText || "";
    info.appendChild(title);
    for (i = 0; i < (lines || []).length; i += 1) {
      line = document.createElement("span");
      line.textContent = lines[i];
      info.appendChild(line);
    }
    pathNode.textContent = filePath || "";
    info.appendChild(pathNode);
    preview.appendChild(info);
  }

  function svgPreviewDetailText(inspection) {
    var details = [];
    if (inspection && inspection.width) {
      details.push("width " + inspection.width);
    }
    if (inspection && inspection.height) {
      details.push("height " + inspection.height);
    }
    if (inspection && inspection.viewBox) {
      details.push("viewBox " + inspection.viewBox);
    }
    return details.join(" / ");
  }

  function renderLibrarySvgPreview(preview, asset) {
    var inspection = inspectSvgAsset(asset);
    var media;
    var lines = [];
    asset.svgTimelineSafe = !!inspection.safe;
    asset.svgTimelineReason = inspection.message || inspection.reason || "";
    if (inspection.safe) {
      media = document.createElement("img");
      media.src = localFileUrl(asset.path);
      media.alt = asset.name || "library SVG";
      media.title = svgPreviewDetailText(inspection) || "Safe SVG preview";
      preview.appendChild(media);
      return;
    }
    lines.push(inspection.message || "SVG preview is unavailable.");
    lines.push(libraryAssetCardMetaText(asset));
    appendLibraryFilePreview(preview, asset.name || libraryBaseName(asset.path), lines, asset.path);
  }

  function renderLibraryAiPreview(preview, asset) {
    var header = libraryReadFileHeader(asset && asset.path ? asset.path : "", 8);
    var lines = [libraryAssetCardMetaText(asset)];
    if (header.indexOf("%PDF-") === 0) {
      lines.push("PDF-compatible Illustrator asset detected.");
      lines.push("Direct AI rendering is unavailable; import remains available.");
    } else {
      lines.push("Illustrator preview requires a converter or PDF-compatible AI file.");
      lines.push("Metadata fallback shown; timeline add is disabled.");
    }
    appendLibraryFilePreview(preview, asset.name || libraryBaseName(asset.path), lines, asset.path);
  }

  function afterEffectsPreviewLines(asset) {
    var lines = [libraryAssetCardMetaText(asset)];
    var read;
    var version;
    var compMatches;
    if (asset && asset.ext === "aepx") {
      read = libraryReadTextFileLimited(asset.path, LIBRARY_AEPX_MAX_TEXT_BYTES, "AEPX");
      if (read.ok) {
        version = String(read.text || "").match(/(?:appVersion|version)\s*=\s*["']([^"']+)["']/i);
        compMatches = String(read.text || "").match(/<\s*(?:composition|CompItem)\b/gi);
        lines.push("After Effects XML project detected.");
        if (version && version[1]) {
          lines.push("Version: " + version[1]);
        }
        if (compMatches && compMatches.length) {
          lines.push("Composition references: " + compMatches.length);
        }
      } else {
        lines.push(read.message || "AEPX metadata could not be read.");
      }
    } else {
      lines.push("After Effects binary project detected.");
      lines.push("Preview requires an After Effects render/convert backend.");
    }
    lines.push("Metadata fallback shown; timeline add is disabled.");
    return lines;
  }

  function renderLibraryAfterEffectsPreview(preview, asset) {
    appendLibraryFilePreview(preview, asset.name || libraryBaseName(asset.path), afterEffectsPreviewLines(asset), asset.path);
  }

  function renderLibrarySpecialPreview(preview, asset) {
    if (!asset || !asset.ext) {
      return false;
    }
    if (asset.ext === "svg") {
      renderLibrarySvgPreview(preview, asset);
      return true;
    }
    if (asset.ext === "ai") {
      renderLibraryAiPreview(preview, asset);
      return true;
    }
    if (asset.ext === "aep" || asset.ext === "aepx") {
      renderLibraryAfterEffectsPreview(preview, asset);
      return true;
    }
    return false;
  }

  function libraryTimelineAvailability(asset) {
    if (!asset) {
      return {
        supported: false,
        state: "empty",
        label: "선택 없음",
        reason: "라이브러리 항목을 선택하면 타임라인 추가 가능 여부를 확인합니다."
      };
    }
    if (asset.favoriteMissing) {
      return {
        supported: false,
        state: "blocked",
        label: "파일 없음",
        reason: "원본 파일을 찾을 수 없어 타임라인에 추가할 수 없습니다."
      };
    }
    if (asset.kind === "parent") {
      return {
        supported: false,
        state: "browse",
        label: "폴더 이동",
        reason: "상위 폴더 이동 항목은 타임라인 추가 대상이 아닙니다."
      };
    }
    if (asset.kind === "folder") {
      return {
        supported: false,
        state: "browse",
        label: "폴더 열기",
        reason: "폴더는 탐색용 항목입니다. 안의 미디어 파일을 선택하세요."
      };
    }
    if (asset.ext === "mogrt") {
      return {
        supported: true,
        state: "direct",
        label: "바로 추가 가능",
        reason: "MOGRT는 Premiere 타임라인에 직접 추가됩니다."
      };
    }
    if (asset.ext === "svg") {
      if (asset.svgTimelineSafe === false) {
        return {
          supported: false,
          state: "blocked",
          label: "추가 불가",
          reason: asset.svgTimelineReason || "SVG 안전 검사에서 차단되어 타임라인에 추가할 수 없습니다."
        };
      }
      if (!(node.available && node.fs && node.path && typeof Image === "function" && typeof document !== "undefined")) {
        return {
          supported: false,
          state: "blocked",
          label: "준비 불가",
          reason: "SVG를 PNG 프록시로 변환할 CEP Node/브라우저 기능을 사용할 수 없습니다."
        };
      }
      return {
        supported: true,
        state: "prepare",
        label: "준비 후 추가",
        reason: "SVG는 안전 검사 후 PNG 프록시를 만들어 타임라인에 추가합니다."
      };
    }
    if (asset.ext === "ai") {
      return {
        supported: false,
        state: "prepare",
        label: "변환 필요",
        reason: "Illustrator 파일은 변환기가 준비되기 전까지 미리보기/가져오기만 가능합니다."
      };
    }
    if (asset.ext === "aep" || asset.ext === "aepx" || asset.ext === "aet" || asset.ext === "ffx") {
      return {
        supported: false,
        state: "prepare",
        label: "변환 필요",
        reason: "After Effects 프로젝트/프리셋은 렌더 또는 변환 후 미디어 파일로 추가해야 합니다."
      };
    }
    if (asset.ext === "prproj" || asset.ext === "prfpset" || asset.ext === "prpreset" || asset.ext === "sqpreset") {
      return {
        supported: false,
        state: "blocked",
        label: "직접 추가 불가",
        reason: "Premiere 프로젝트/프리셋 파일은 타임라인 클립이 아니므로 직접 추가할 수 없습니다."
      };
    }
    if (asset.kind === "project") {
      return {
        supported: false,
        state: "blocked",
        label: "직접 추가 불가",
        reason: "프로젝트/프리셋 항목은 타임라인 직접 추가 대상이 아닙니다."
      };
    }
    if (asset.kind === "video" || asset.kind === "image" || asset.kind === "audio") {
      return {
        supported: true,
        state: "direct",
        label: "바로 추가 가능",
        reason: "Premiere로 가져온 뒤 현재 playhead의 빈 트랙에 추가합니다."
      };
    }
    return {
      supported: false,
      state: "blocked",
      label: "지원 안 함",
      reason: "Premiere에서 타임라인 클립으로 바로 추가할 수 없는 형식입니다."
    };
  }

  function libraryTimelineAvailabilityClass(availability) {
    var stateName = availability && availability.state ? availability.state : "blocked";
    if (stateName === "direct") {
      return "is-ready";
    }
    if (stateName === "prepare") {
      return availability && availability.supported ? "is-prepare" : "is-waiting";
    }
    if (stateName === "browse" || stateName === "empty") {
      return "is-neutral";
    }
    return "is-blocked";
  }

  function libraryTimelineSupported(asset) {
    return libraryTimelineAvailability(asset).supported === true;
  }

  function libraryTimelineUnsupportedReason(asset) {
    return libraryTimelineAvailability(asset).reason;
  }

  function libraryTimelineActionBlockedMessage(asset) {
    return libraryTimelineAvailability(asset).reason;
  }

  function safeLibraryProxyName(name) {
    var base = String(name || "svg").replace(/\.[^.]+$/, "");
    base = base.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "");
    if (base.length > 64) {
      base = base.slice(0, 64).replace(/[-_.]+$/g, "");
    }
    return base || "svg";
  }

  function librarySvgProxyKey(asset) {
    var stat;
    var source;
    var hash;
    var i;
    var chr;
    try {
      stat = node.fs.statSync(asset.path);
    } catch (_) {
      stat = null;
    }
    source = normalizePath(asset && asset.path ? asset.path : "") + "|" +
      String(stat && stat.size !== undefined ? stat.size : (asset && asset.size) || 0) + "|" +
      String(stat && stat.mtimeMs !== undefined ? stat.mtimeMs : (asset && asset.modifiedAt) || "");
    if (node.crypto && node.crypto.createHash) {
      return node.crypto.createHash("sha1").update(source).digest("hex");
    }
    hash = 0;
    for (i = 0; i < source.length; i += 1) {
      chr = source.charCodeAt(i);
      hash = ((hash << 5) - hash) + chr;
      hash |= 0;
    }
    return String(Math.abs(hash));
  }

  function librarySvgProxyPath(asset) {
    var name = safeLibraryProxyName(asset && (asset.name || libraryBaseName(asset.path)));
    return node.path.join(librarySvgProxyDir(), name + "-" + librarySvgProxyKey(asset) + ".png");
  }

  function svgDimensionNumber(value) {
    var number = parseFloat(String(value || "").replace(/,/g, "."));
    return isFinite(number) && number > 0 ? number : 0;
  }

  function svgViewBoxNumbers(viewBox) {
    var parts = String(viewBox || "").trim().split(/[\s,]+/);
    if (parts.length !== 4) {
      return null;
    }
    return {
      width: svgDimensionNumber(parts[2]),
      height: svgDimensionNumber(parts[3])
    };
  }

  function svgProxyCanvasSize(inspection, image) {
    var viewBox = svgViewBoxNumbers(inspection && inspection.viewBox);
    var width = image && (image.naturalWidth || image.width) ? Number(image.naturalWidth || image.width) : 0;
    var height = image && (image.naturalHeight || image.height) ? Number(image.naturalHeight || image.height) : 0;
    var ratio;
    var scale;
    if (!width) {
      width = svgDimensionNumber(inspection && inspection.width) || (viewBox && viewBox.width) || 512;
    }
    if (!height) {
      height = svgDimensionNumber(inspection && inspection.height) || (viewBox && viewBox.height) || 512;
    }
    if (width && !height) {
      height = width;
    }
    if (height && !width) {
      width = height;
    }
    ratio = width / height;
    if (!isFinite(ratio) || ratio <= 0) {
      ratio = 1;
    }
    width = Math.max(16, Math.round(width || 512));
    height = Math.max(16, Math.round(height || 512));
    if (Math.max(width, height) > 4096) {
      scale = 4096 / Math.max(width, height);
      width = Math.max(16, Math.round(width * scale));
      height = Math.max(16, Math.round(height * scale));
    }
    if (!isFinite(width / height) || width / height <= 0) {
      width = height * ratio;
    }
    return { width: Math.round(width), height: Math.round(height) };
  }

  function svgTextToObjectUrl(svgText) {
    var urlApi = window.URL || window.webkitURL;
    var blob;
    if (typeof Blob === "function" && urlApi && urlApi.createObjectURL) {
      blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      return { url: urlApi.createObjectURL(blob), revoke: function (url) { urlApi.revokeObjectURL(url); } };
    }
    return { url: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText), revoke: function () {} };
  }

  function svgTextToPngDataUrl(svgText, inspection) {
    return new Promise(function (resolve, reject) {
      var source = svgTextToObjectUrl(svgText);
      var image = new Image();
      var done = false;
      function finish(error, value) {
        if (done) {
          return;
        }
        done = true;
        try {
          source.revoke(source.url);
        } catch (_) {}
        if (error) {
          reject(error);
        } else {
          resolve(value);
        }
      }
      image.onload = function () {
        var size;
        var canvas;
        var context;
        try {
          size = svgProxyCanvasSize(inspection, image);
          canvas = document.createElement("canvas");
          canvas.width = size.width;
          canvas.height = size.height;
          context = canvas.getContext("2d");
          context.clearRect(0, 0, size.width, size.height);
          context.drawImage(image, 0, 0, size.width, size.height);
          finish(null, canvas.toDataURL("image/png"));
        } catch (error) {
          finish(error);
        }
      };
      image.onerror = function () {
        finish(new Error("SVG could not be loaded by the browser image renderer."));
      };
      image.src = source.url;
    });
  }

  function writePngDataUrlToFile(dataUrl, targetPath) {
    var match = String(dataUrl || "").match(/^data:image\/png;base64,([\s\S]+)$/);
    var BufferRef = node.Buffer || (typeof Buffer !== "undefined" ? Buffer : null);
    if (!match) {
      throw new Error("SVG proxy renderer did not produce a PNG data URL.");
    }
    if (!BufferRef) {
      throw new Error("Node Buffer is unavailable in this CEP runtime.");
    }
    node.fs.writeFileSync(targetPath, BufferRef.from(match[1], "base64"), { flag: "wx" });
  }

  async function createSvgProxyPng(asset, inspection) {
    var proxyPath = librarySvgProxyPath(asset);
    var pngDataUrl;
    if (node.fs.existsSync(proxyPath)) {
      if (node.fs.statSync(proxyPath).size > 0) {
        return proxyPath;
      }
    }
    inspection = inspection || inspectSvgAsset(asset);
    if (!inspection.safe) {
      throw new Error(inspection.message || "SVG did not pass the safe preview checks.");
    }
    pngDataUrl = await svgTextToPngDataUrl(inspection.text, inspection);
    try {
      writePngDataUrlToFile(pngDataUrl, proxyPath);
    } catch (error) {
      if (isExistingFileError(error) && node.fs.existsSync(proxyPath) && node.fs.statSync(proxyPath).size > 0) {
        return proxyPath;
      }
      throw error;
    }
    return proxyPath;
  }

  async function librarySvgTimelinePayload(asset, basePayload) {
    var inspection = inspectSvgAsset(asset);
    var proxyPath;
    var payload;
    asset.svgTimelineSafe = !!inspection.safe;
    asset.svgTimelineReason = inspection.message || inspection.reason || "";
    if (!inspection.safe) {
      throw new Error(inspection.message || "SVG was blocked by the safe preview checks.");
    }
    proxyPath = await createSvgProxyPng(asset, inspection);
    payload = Object.assign({}, basePayload);
    payload.path = proxyPath;
    payload.name = safeLibraryProxyName(asset && (asset.name || libraryBaseName(asset.path))) + ".png";
    payload.assetType = "image";
    payload.extension = "png";
    payload.importAsStills = false;
    payload.sourcePath = asset.path;
    payload.sourceExtension = "svg";
    payload.assetId = "library-svg:" + normalizePath(asset.path);
    return payload;
  }

  async function saveClipboardImageWithBrowserApi(targetPath) {
    var items;
    var item;
    var type;
    var blob;
    var i;
    var j;
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      throw new Error("Browser Clipboard API is unavailable.");
    }
    items = await navigator.clipboard.read();
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      for (j = 0; item && item.types && j < item.types.length; j += 1) {
        type = item.types[j];
        if (String(type || "").indexOf("image/") === 0) {
          blob = await item.getType(type);
          await writeClipboardImageBlobToPng(blob, targetPath, type);
          return { path: targetPath, method: "clipboard-api", mimeType: type };
        }
      }
    }
    throw new Error("Clipboard does not contain an image.");
  }

  async function saveClipboardImageWithPowerShell(targetPath) {
    var script;
    if (typeof process === "undefined" || process.platform !== "win32") {
      throw new Error("PowerShell clipboard fallback is only available on Windows.");
    }
    if (!node.available || !node.childProcess) {
      throw new Error("CEP Node child_process is required for clipboard fallback.");
    }
    script = [
      "Add-Type -AssemblyName System.Windows.Forms",
      "Add-Type -AssemblyName System.Drawing",
      "$target = $env:TF_AGENT_PASTE_OUTPUT",
      "if ([string]::IsNullOrWhiteSpace($target)) { throw 'Paste output path is missing.' }",
      "if (-not [System.Windows.Forms.Clipboard]::ContainsImage()) { throw 'Clipboard does not contain an image.' }",
      "$image = [System.Windows.Forms.Clipboard]::GetImage()",
      "if ($null -eq $image) { throw 'Clipboard image could not be read.' }",
      "$image.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)",
      "Write-Output $target"
    ].join("; ");
    await runProcess("powershell.exe", ["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-Command", script], {
      timeoutMs: 30000,
      env: { TF_AGENT_PASTE_OUTPUT: targetPath }
    });
    if (!node.fs.existsSync(targetPath) || node.fs.statSync(targetPath).size <= 0) {
      throw new Error("Clipboard image save finished but PNG file was not created.");
    }
    return { path: targetPath, method: "powershell-clipboard", mimeType: "image/png" };
  }

  async function saveClipboardImageToPng() {
    var targetPath = uniquePasteImagePath();
    var browserError = null;
    try {
      return await saveClipboardImageWithBrowserApi(targetPath);
    } catch (error) {
      browserError = error;
      if (node.fs && node.fs.existsSync(targetPath)) {
        try { node.fs.unlinkSync(targetPath); } catch (_) {}
      }
    }
    try {
      return await saveClipboardImageWithPowerShell(targetPath);
    } catch (fallbackError) {
      if (node.fs && node.fs.existsSync(targetPath)) {
        try { node.fs.unlinkSync(targetPath); } catch (_) {}
      }
      throw new Error(errorMessage(fallbackError) + (browserError ? " / Clipboard API: " + errorMessage(browserError) : ""));
    }
  }

  function readBlobAsDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader;
      if (typeof FileReader === "undefined") {
        reject(new Error("Clipboard image conversion requires FileReader."));
        return;
      }
      reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("Clipboard image could not be read for PNG conversion.")); };
      reader.readAsDataURL(blob);
    });
  }

  function loadImageForCanvas(dataUrl) {
    return new Promise(function (resolve, reject) {
      var image;
      if (typeof Image === "undefined") {
        reject(new Error("Clipboard image conversion requires browser Image support."));
        return;
      }
      image = new Image();
      image.onload = function () { resolve(image); };
      image.onerror = function () { reject(new Error("Clipboard image could not be decoded for PNG conversion.")); };
      image.src = dataUrl;
    });
  }

  function canvasToPngBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (!canvas || typeof canvas.toBlob !== "function") {
        reject(new Error("Clipboard image conversion requires canvas.toBlob support."));
        return;
      }
      canvas.toBlob(function (pngBlob) {
        if (!pngBlob) {
          reject(new Error("Clipboard image could not be converted to PNG."));
          return;
        }
        resolve(pngBlob);
      }, "image/png");
    });
  }

  async function writeClipboardImageBlobToPng(blob, targetPath, mimeType) {
    var dataUrl;
    var image;
    var canvas;
    var context;
    var pngBlob;
    var type = String((mimeType || (blob && blob.type) || "")).toLowerCase();
    if (type === "image/png") {
      writeArrayBufferToFile(await blob.arrayBuffer(), targetPath);
      return;
    }
    if (typeof document === "undefined" || !document.createElement) {
      throw new Error("Clipboard image conversion to PNG is unavailable in this runtime.");
    }
    dataUrl = await readBlobAsDataUrl(blob);
    image = await loadImageForCanvas(dataUrl);
    canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    if (!canvas.width || !canvas.height) {
      throw new Error("Clipboard image has invalid dimensions.");
    }
    context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Clipboard image conversion requires 2D canvas support.");
    }
    context.drawImage(image, 0, 0);
    pngBlob = await canvasToPngBlob(canvas);
    writeArrayBufferToFile(await pngBlob.arrayBuffer(), targetPath);
  }

  function pasteImageCandidateMeta(filePath) {
    var stat = null;
    var capturedAtMs;
    if (node.fs && filePath && node.fs.existsSync(filePath)) {
      try {
        stat = node.fs.statSync(filePath);
      } catch (_) {
        stat = null;
      }
    }
    capturedAtMs = stat ? Math.max(Number(stat.birthtimeMs || 0), Number(stat.mtimeMs || 0)) : Date.now();
    if (!isFinite(capturedAtMs) || capturedAtMs <= 0) {
      capturedAtMs = Date.now();
    }
    return {
      sizeBytes: stat ? stat.size : 0,
      capturedAtMs: capturedAtMs,
      createdAt: new Date(capturedAtMs).toISOString()
    };
  }

  function pasteImageCandidateFromSaved(saved, index, options) {
    var meta = pasteImageCandidateMeta(saved && saved.path);
    var candidate = {
      id: "paste-candidate-" + String(Date.now()) + "-" + String(index),
      path: saved && saved.path ? saved.path : "",
      name: libraryBaseName(saved && saved.path),
      sourceLabel: options && options.sourceLabel ? options.sourceLabel : "Clipboard image",
      method: saved && saved.method ? saved.method : "",
      mimeType: saved && saved.mimeType ? saved.mimeType : "image/png",
      sizeBytes: meta.sizeBytes,
      capturedAtMs: meta.capturedAtMs,
      createdAt: meta.createdAt,
      note: options && options.note ? options.note : "",
      singleCandidateOnly: !!(options && options.singleCandidateOnly),
      clipboardHistoryAvailable: !!(options && options.clipboardHistoryAvailable)
    };
    return candidate;
  }

  function pasteImageCandidatePathKey(filePath) {
    return normalizePath(filePath || "").toLowerCase();
  }

  function sortPasteImageCandidatesByCaptureTime(candidates) {
    return (candidates || []).slice().sort(function (left, right) {
      return Number(right && right.capturedAtMs || 0) - Number(left && left.capturedAtMs || 0);
    });
  }

  function mergePasteImageCandidatesByPath(candidates, limit) {
    var seen = {};
    var merged = [];
    var sorted;
    var candidate;
    var key;
    var i;
    for (i = 0; candidates && i < candidates.length; i += 1) {
      candidate = candidates[i];
      key = pasteImageCandidatePathKey(candidate && candidate.path);
      if (!key || seen[key]) {
        continue;
      }
      seen[key] = true;
      merged.push(candidate);
    }
    sorted = sortPasteImageCandidatesByCaptureTime(merged);
    return sorted.slice(0, limit || sorted.length);
  }

  function processEnvValue(name) {
    if (typeof process === "undefined" || !process.env) {
      return "";
    }
    return trimText(process.env[name] || "");
  }

  function addUniqueDirectory(result, seen, dir) {
    var normalized = normalizePath(dir || "");
    var key;
    if (!normalized) {
      return;
    }
    key = normalized.toLowerCase();
    if (seen[key]) {
      return;
    }
    seen[key] = true;
    result.push(normalized);
  }

  function defaultScreenshotFolders() {
    var folders = [];
    var seen = {};
    var profile;
    var oneDriveKeys = ["OneDrive", "OneDriveConsumer", "OneDriveCommercial"];
    var oneDrive;
    var i;
    if (!node.available || !node.path) {
      return folders;
    }
    profile = processEnvValue("USERPROFILE") || (node.os && node.os.homedir ? node.os.homedir() : "");
    if (profile) {
      addUniqueDirectory(folders, seen, node.path.join(profile, "Pictures", "Screenshots"));
    }
    for (i = 0; i < oneDriveKeys.length; i += 1) {
      oneDrive = processEnvValue(oneDriveKeys[i]);
      if (oneDrive) {
        addUniqueDirectory(folders, seen, node.path.join(oneDrive, "Pictures", "Screenshots"));
      }
    }
    return folders;
  }

  function screenshotImageMimeType(filePath) {
    var name = lowerText(libraryBaseName(filePath));
    if (/\.jpe?g$/.test(name)) {
      return "image/jpeg";
    }
    if (/\.webp$/.test(name)) {
      return "image/webp";
    }
    return "image/png";
  }

  function collectRecentScreenshotCandidates(existingPaths, limit) {
    var folders = defaultScreenshotFolders();
    var max = limit || SCREENSHOT_CANDIDATE_LIMIT;
    var seen = existingPaths || {};
    var entries = [];
    var recent = [];
    var names;
    var folder;
    var name;
    var filePath;
    var stat;
    var capturedAtMs;
    var key;
    var i;
    var j;
    if (!node.available || !node.fs || !node.path) {
      return recent;
    }
    for (i = 0; i < folders.length; i += 1) {
      folder = folders[i];
      try {
        names = node.fs.readdirSync(folder);
      } catch (_) {
        continue;
      }
      for (j = 0; j < names.length; j += 1) {
        name = String(names[j] || "");
        if (!/\.(png|jpe?g|webp)$/i.test(name)) {
          continue;
        }
        filePath = node.path.join(folder, name);
        key = pasteImageCandidatePathKey(filePath);
        if (seen[key]) {
          continue;
        }
        try {
          stat = node.fs.statSync(filePath);
        } catch (_) {
          stat = null;
        }
        if (!stat || !stat.isFile || !stat.isFile()) {
          continue;
        }
        capturedAtMs = Math.max(Number(stat.birthtimeMs || 0), Number(stat.mtimeMs || 0));
        if (!isFinite(capturedAtMs) || capturedAtMs <= 0) {
          capturedAtMs = Number(stat.mtimeMs || Date.now());
        }
        seen[key] = true;
        entries.push({
          path: filePath,
          capturedAtMs: capturedAtMs
        });
      }
    }
    entries.sort(function (left, right) {
      return right.capturedAtMs - left.capturedAtMs;
    });
    for (i = 0; i < entries.length && i < max; i += 1) {
      recent.push(pasteImageCandidateFromSaved({
        path: entries[i].path,
        method: "screenshot-folder",
        mimeType: screenshotImageMimeType(entries[i].path)
      }, i, {
        sourceLabel: "스크린샷",
        note: "Pictures\\Screenshots 또는 OneDrive Screenshots의 최근 캡쳐 파일입니다.",
        clipboardHistoryAvailable: false
      }));
    }
    return recent;
  }

  async function collectScreenshotImageCandidates() {
    var firstScan = collectRecentScreenshotCandidates({}, SCREENSHOT_CANDIDATE_LIMIT);
    var secondScan;
    var candidates;
    await delay(SCREENSHOT_REFRESH_SETTLE_MS);
    secondScan = collectRecentScreenshotCandidates({}, SCREENSHOT_CANDIDATE_LIMIT);
    candidates = mergePasteImageCandidatesByPath(firstScan.concat(secondScan), SCREENSHOT_CANDIDATE_LIMIT);
    return {
      candidates: candidates,
      method: "screenshot-folder",
      clipboardHistoryAvailable: false,
      status: candidates.length
        ? "최근 스크린샷 " + String(candidates.length) + "개를 최신순으로 불러왔습니다. 클립보드 이미지와 최근 Paste 이미지는 제외했습니다."
        : "Pictures\\Screenshots 또는 OneDrive Screenshots에서 표시할 스크린샷을 찾지 못했습니다."
    };
  }

  async function collectClipboardImageCandidatesWithBrowserApi() {
    var items;
    var item;
    var type;
    var blob;
    var targetPath;
    var candidates = [];
    var i;
    var j;
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      throw new Error("Browser Clipboard API is unavailable.");
    }
    items = await navigator.clipboard.read();
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      for (j = 0; item && item.types && j < item.types.length; j += 1) {
        type = item.types[j];
        if (String(type || "").indexOf("image/") === 0) {
          targetPath = uniquePasteImagePath();
          try {
            blob = await item.getType(type);
            if (String(type || "").toLowerCase() === "image/png") {
              writeArrayBufferToFile(await blob.arrayBuffer(), targetPath);
            } else {
              await writeClipboardImageBlobToPng(blob, targetPath, type);
            }
            candidates.push(pasteImageCandidateFromSaved({
              path: targetPath,
              method: "clipboard-api",
              mimeType: type
            }, candidates.length, {
              sourceLabel: "Clipboard item " + String(i + 1),
              clipboardHistoryAvailable: false
            }));
          } catch (error) {
            if (node.fs && targetPath && node.fs.existsSync(targetPath)) {
              try { node.fs.unlinkSync(targetPath); } catch (_) {}
            }
            throw error;
          }
        }
      }
    }
    if (!candidates.length) {
      throw new Error("Clipboard does not contain an image.");
    }
    return {
      candidates: candidates,
      method: "clipboard-api",
      clipboardHistoryAvailable: false,
      status: "Browser Clipboard API에서 현재 클립보드 이미지 후보 " + String(candidates.length) + "개를 읽었습니다. OS 클립보드 히스토리 전체는 읽을 수 없습니다."
    };
  }

  async function collectClipboardImageCandidatesWithPowerShell(browserError) {
    var targetPath = uniquePasteImagePath();
    var saved;
    var note = "PowerShell fallback은 현재 클립보드의 단일 이미지만 읽을 수 있습니다. OS 클립보드 히스토리 전체는 읽을 수 없습니다.";
    try {
      saved = await saveClipboardImageWithPowerShell(targetPath);
    } catch (error) {
      if (node.fs && node.fs.existsSync(targetPath)) {
        try { node.fs.unlinkSync(targetPath); } catch (_) {}
      }
      throw new Error(errorMessage(error) + (browserError ? " / Clipboard API: " + errorMessage(browserError) : ""));
    }
    return {
      candidates: [pasteImageCandidateFromSaved(saved, 0, {
        sourceLabel: "Current clipboard image",
        note: note,
        singleCandidateOnly: true,
        clipboardHistoryAvailable: false
      })],
      method: "powershell-clipboard",
      singleCandidateOnly: true,
      clipboardHistoryAvailable: false,
      status: note
    };
  }

  async function collectClipboardImageCandidates() {
    return collectScreenshotImageCandidates();
  }

  async function inspectClipboardWithBrowserApi() {
    var items;
    var item;
    var type;
    var text = "";
    var hasImage = false;
    var hasText = false;
    var i;
    var j;
    if (!navigator.clipboard) {
      throw new Error("Browser Clipboard API is unavailable.");
    }
    if (typeof navigator.clipboard.read === "function") {
      items = await navigator.clipboard.read();
      for (i = 0; i < items.length; i += 1) {
        item = items[i];
        for (j = 0; item && item.types && j < item.types.length; j += 1) {
          type = lowerText(item.types[j]);
          if (type.indexOf("image/") === 0) {
            hasImage = true;
          }
          if (type === "text/plain") {
            hasText = true;
          }
        }
      }
    }
    if (!hasImage && typeof navigator.clipboard.readText === "function") {
      try {
        text = await navigator.clipboard.readText();
        hasText = trimText(text).length > 0;
      } catch (_) {}
    }
    if (typeof navigator.clipboard.read !== "function" && typeof navigator.clipboard.readText !== "function") {
      throw new Error("Browser Clipboard API cannot read clipboard contents.");
    }
    return {
      hasImage: hasImage,
      hasText: hasText,
      method: "clipboard-api"
    };
  }

  async function inspectClipboardWithPowerShell() {
    var script;
    var result;
    var output;
    var lines;
    var payload;
    if (typeof process === "undefined" || process.platform !== "win32") {
      throw new Error("PowerShell clipboard fallback is only available on Windows.");
    }
    if (!node.available || !node.childProcess) {
      throw new Error("CEP Node child_process is required for clipboard fallback.");
    }
    script = [
      "Add-Type -AssemblyName System.Windows.Forms",
      "$result = [pscustomobject]@{ hasImage = [System.Windows.Forms.Clipboard]::ContainsImage(); hasText = [System.Windows.Forms.Clipboard]::ContainsText(); method = 'powershell-clipboard' }",
      "$result | ConvertTo-Json -Compress"
    ].join("; ");
    result = await runProcess("powershell.exe", ["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-Command", script], {
      timeoutMs: 10000
    });
    output = String(result && result.stdout ? result.stdout : "").trim();
    lines = output ? output.split(/\r?\n/) : [];
    payload = JSON.parse(lines.length ? lines[lines.length - 1] : "{}");
    return {
      hasImage: !!payload.hasImage,
      hasText: !!payload.hasText,
      method: payload.method || "powershell-clipboard"
    };
  }

  async function inspectClipboardContent() {
    var browserError = null;
    var result;
    try {
      return await inspectClipboardWithBrowserApi();
    } catch (error) {
      browserError = error;
    }
    try {
      result = await inspectClipboardWithPowerShell();
      result.browserError = browserError ? errorMessage(browserError) : "";
      return result;
    } catch (fallbackError) {
      return {
        hasImage: false,
        hasText: false,
        method: "unavailable",
        error: errorMessage(fallbackError) + (browserError ? " / Clipboard API: " + errorMessage(browserError) : "")
      };
    }
  }

  function managedToolsRoot() {
    var root = agentLocalRoot();
    return root ? node.path.join(root, "tools") : "";
  }

  function sharedPythonToolRoot() {
    var root = managedToolsRoot();
    return root ? node.path.join(root, "python") : "";
  }

  function sharedManagedPythonPath() {
    var root;
    var pythonPath;
    if (!node.available || !node.path || !node.fs) {
      return "";
    }
    root = sharedPythonToolRoot();
    if (!root) {
      return "";
    }
    pythonPath = process.platform === "win32"
      ? node.path.join(root, ".venv", "Scripts", "python.exe")
      : node.path.join(root, ".venv", "bin", "python");
    return node.fs.existsSync(pythonPath) ? pythonPath : "";
  }

  function downloadUrlToFile(url, targetPath, timeoutMs) {
    return new Promise(function (resolve, reject) {
      downloadNodeFile(url, targetPath, timeoutMs || MEDIA_DOWNLOAD_TIMEOUT_MS, 0, function (error) {
        if (error) {
          try {
            if (!isExistingFileError(error) && node.fs.existsSync(targetPath)) {
              node.fs.unlinkSync(targetPath);
            }
          } catch (_) {}
          reject(error);
          return;
        }
        resolve(targetPath);
      });
    });
  }

  function isExistingFileError(error) {
    return !!(error && (error.code === "EEXIST" || /exist/i.test(String(error.message || ""))));
  }

  function downloadNodeFile(url, targetPath, timeoutMs, redirectCount, callback) {
    var parsed;
    var protocol;
    var file;
    var request;
    var done = false;
    function finish(error) {
      if (done) {
        return;
      }
      done = true;
      if (error && request) {
        try {
          request.destroy();
        } catch (_) {}
      }
      callback(error || null);
    }
    if (redirectCount > 5) {
      callback(new Error("리다이렉트가 너무 많습니다."));
      return;
    }
    try {
      parsed = new URL(url);
    } catch (_) {
      callback(new Error("잘못된 다운로드 URL입니다."));
      return;
    }
    protocol = parsed.protocol === "http:" ? node.http : node.https;
    file = node.fs.createWriteStream(targetPath, { flags: "wx" });
    file.on("error", finish);
    request = protocol.get({
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname + parsed.search,
      headers: {}
    }, function (response) {
      if (done) {
        return;
      }
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        done = true;
        file.close(function () {
          try { node.fs.unlinkSync(targetPath); } catch (_) {}
          downloadNodeFile(new URL(response.headers.location, url).toString(), targetPath, timeoutMs, redirectCount + 1, callback);
        });
        return;
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        file.close(function () {
          finish(new Error("다운로드 HTTP " + response.statusCode));
        });
        return;
      }
      response.pipe(file);
      file.on("finish", function () {
        file.close(function () {
          finish(null);
        });
      });
    });
    request.setTimeout(timeoutMs || MEDIA_DOWNLOAD_TIMEOUT_MS, function () {
      request.destroy(new Error("다운로드 시간이 초과되었습니다."));
    });
    request.on("error", function (error) {
      file.close(function () {
        finish(error);
      });
    });
  }

  function mediaTimelinePayload(localPath, result, includeTimelineOptions) {
    var options = {
      includeTimelineOptions: includeTimelineOptions,
      mode: "insert",
      videoTrackIndex: 0,
      audioTrackIndex: 0
    };
    if (els.libraryTimelineModeInput) {
      options.mode = els.libraryTimelineModeInput.value || "insert";
    }
    if (els.libraryVideoTrackInput) {
      options.videoTrackIndex = Math.max(0, Math.round(Number(els.libraryVideoTrackInput.value || 1)) - 1);
    }
    if (els.libraryAudioTrackInput) {
      options.audioTrackIndex = Math.max(0, Math.round(Number(els.libraryAudioTrackInput.value || 1)) - 1);
    }
    return mediaSearchModel.mediaTimelinePayload(localPath, result, options);
  }

  function setMediaSearchStatus(text, isError) {
    state.mediaSearchStatusText = text || "";
    state.mediaSearchStatusError = !!isError;
    if (!els.mediaSearchStatus) {
      return;
    }
    els.mediaSearchStatus.textContent = state.mediaSearchStatusText;
    els.mediaSearchStatus.classList.toggle("error-text", !!isError);
  }

  function setMediaSettingsStatus(text, isError) {
    if (!els.mediaSettingsStatus) {
      return;
    }
    els.mediaSettingsStatus.textContent = text || "";
    els.mediaSettingsStatus.classList.toggle("error-text", !!isError);
  }

  async function testMediaApiKeys(provider) {
    var providers = provider ? [provider] : ["pexels", "unsplash", "pixabay"].filter(function (source) {
      return !!(state.mediaApiKeys && state.mediaApiKeys[source]);
    });
    var ok = [];
    var errors = [];
    var type;
    var request;
    var i;
    if (!providers.length) {
      setMediaSettingsStatus("테스트할 API 키가 없습니다. 먼저 키를 저장하세요.", true);
      return;
    }
    setMediaSettingsStatus("연결 테스트 중입니다.");
    for (i = 0; i < providers.length; i += 1) {
      try {
        type = providers[i] === "unsplash" ? "photo" : mediaSearchModel.providerSupportsMediaType(providers[i], state.mediaType) ? state.mediaType : "photo";
        request = mediaSearchModel.buildProviderRequest(providers[i], type, "test", 1, 3, state.mediaApiKeys);
        await mediaRequestJson(request, MEDIA_SEARCH_TIMEOUT_MS);
        ok.push(mediaProviderLabel(providers[i]));
      } catch (error) {
        errors.push(mediaProviderLabel(providers[i]) + ": " + safeMediaErrorMessage(error));
      }
    }
    if (errors.length) {
      setMediaSettingsStatus("연결 테스트 일부 실패: " + errors.join(" / "), true);
      return;
    }
    setMediaSettingsStatus("연결 테스트 성공: " + ok.join(", "));
  }

  function safeMediaErrorMessage(error) {
    var text = errorMessage(error);
    text = text.replace(/key=[^&\s]+/gi, "key=***");
    text = text.replace(/Authorization:\s*[^\s]+/gi, "Authorization: ***");
    return text;
  }

  function openExternalUrl(url) {
    var child;
    if (!url) {
      return;
    }
    try {
      if (node.available && node.childProcess) {
        if (process.platform === "win32") {
          child = node.childProcess.spawn("cmd.exe", ["/c", "start", "", url], { detached: true, stdio: "ignore", windowsHide: true });
        } else if (process.platform === "darwin") {
          child = node.childProcess.spawn("open", [url], { detached: true, stdio: "ignore" });
        } else {
          child = node.childProcess.spawn("xdg-open", [url], { detached: true, stdio: "ignore" });
        }
        if (child && child.unref) {
          child.unref();
        }
      } else if (window.open) {
        window.open(url, "_blank");
      }
    } catch (error) {
      setMediaSearchStatus("링크를 열지 못했습니다: " + errorMessage(error), true);
    }
  }

  function closePanel(panel) {
    if (panel && panel.classList) {
      panel.classList.remove("open");
    }
  }

  function openSettingsPanel() {
    if (els.settingsPanel) {
      els.settingsPanel.classList.add("open");
    }
  }

  function rememberEffectQuickPointer(event) {
    var x = Number(event && event.clientX);
    var y = Number(event && event.clientY);
    if (!isNaN(x) && !isNaN(y)) {
      state.effectQuickPointer = {
        x: x,
        y: y,
        screenX: Number(event && event.screenX),
        screenY: Number(event && event.screenY)
      };
    }
  }

  function effectQuickOpenRequestPath() {
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    return node.path.join(agentLocalRoot(), EFFECT_QUICK_OPEN_REQUEST_FILE_NAME);
  }

  function readEffectQuickOpenRequest() {
    var requestPath = effectQuickOpenRequestPath();
    if (!requestPath || !node.available || !node.fs || !node.fs.existsSync(requestPath)) {
      return null;
    }
    try {
      return JSON.parse(node.fs.readFileSync(requestPath, "utf8"));
    } catch (_) {
      return null;
    }
  }

  function effectQuickOpenRequestConsumed(request) {
    var current = readEffectQuickOpenRequest();
    return !!(request && current && current.requestId === request.requestId && current.consumedAt);
  }

  function markEffectQuickOpenRequestConsumed(request, readiness) {
    var requestPath = effectQuickOpenRequestPath();
    var current = readEffectQuickOpenRequest();
    var next;
    if (!request || !requestPath || !node.available || !node.fs) {
      return false;
    }
    if (current && current.requestId && request.requestId && current.requestId !== request.requestId) {
      return false;
    }
    next = {
      requestId: request.requestId || (current && current.requestId) || "",
      openSequence: request.openSequence !== undefined ? request.openSequence : current && current.openSequence,
      requestedAt: request.requestedAt || (current && current.requestedAt) || "",
      source: request.source || (current && current.source) || "",
      screenX: request.screenX !== undefined ? request.screenX : current && current.screenX,
      screenY: request.screenY !== undefined ? request.screenY : current && current.screenY,
      prewarm: request.prewarm !== undefined ? !!request.prewarm : !!(current && current.prewarm),
      consumedAt: new Date().toISOString(),
      shellReadyAt: readiness && readiness.shellReadyAt ? readiness.shellReadyAt : new Date().toISOString(),
      windowReadyAt: readiness && readiness.windowReadyAt ? readiness.windowReadyAt : new Date().toISOString(),
      openMode: readiness && readiness.openMode ? readiness.openMode : "popup"
    };
    try {
      node.fs.mkdirSync(node.path.dirname(requestPath), { recursive: true });
      node.fs.writeFileSync(requestPath, JSON.stringify(next), "utf8");
      return true;
    } catch (_) {
      return false;
    }
  }

  function installEffectPaletteBridge() {
    window.TFAgentEffectPaletteBridge = {
      hostJsonCall: hostJsonCall,
      readOpenRequest: readEffectQuickOpenRequest,
      markOpenRequestConsumed: markEffectQuickOpenRequestConsumed,
      closeEmbeddedPalette: closeEffectQuickEmbeddedPalette,
      focusEmbeddedPalette: focusEffectQuickEmbeddedPalette
    };
  }

  function createEffectQuickOpenRequest(options) {
    var pointer = state.effectQuickPointer || {};
    var request;
    state.effectQuickOpenSequence += 1;
    request = {
      requestId: String(Date.now()) + "-" + Math.round(Math.random() * 1000000),
      openSequence: state.effectQuickOpenSequence,
      requestedAt: new Date().toISOString(),
      source: options && options.source ? String(options.source) : "panel",
      screenX: Number(options && options.screenX !== undefined ? options.screenX : pointer.screenX),
      screenY: Number(options && options.screenY !== undefined ? options.screenY : pointer.screenY)
    };
    if (options && options.prewarm) {
      request.prewarm = true;
    }
    if (isNaN(request.screenX) || isNaN(request.screenY)) {
      request.screenX = Number(window.screenX || window.screenLeft || 0) + Math.round((pointer.x || window.innerWidth / 2));
      request.screenY = Number(window.screenY || window.screenTop || 0) + Math.round((pointer.y || window.innerHeight * 0.18));
    }
    return request;
  }

  function writeEffectQuickOpenRequest(options, existingRequest) {
    var requestPath = effectQuickOpenRequestPath();
    var request = existingRequest || createEffectQuickOpenRequest(options || {});
    var pending;
    if (!requestPath) {
      return null;
    }
    pending = {
      requestId: request.requestId,
      openSequence: request.openSequence,
      requestedAt: request.requestedAt,
      source: request.source,
      screenX: request.screenX,
      screenY: request.screenY,
      prewarm: !!request.prewarm
    };
    try {
      node.fs.mkdirSync(node.path.dirname(requestPath), { recursive: true });
      node.fs.writeFileSync(requestPath, JSON.stringify(pending), "utf8");
      return pending;
    } catch (_) {
      return pending;
    }
  }

  function effectQuickPaletteWindowFeatures(request) {
    var gap = 14;
    var width = EFFECT_QUICK_PALETTE_WINDOW_WIDTH;
    var height = EFFECT_QUICK_PALETTE_WINDOW_HEIGHT;
    var x = Number(request && request.screenX);
    var y = Number(request && request.screenY);
    var maxX = screen && screen.availWidth ? screen.availWidth - width - gap : x;
    var maxY = screen && screen.availHeight ? screen.availHeight - height - gap : y;
    if (isNaN(x) || isNaN(y)) {
      x = Number(window.screenX || window.screenLeft || 0) + Math.round(window.innerWidth / 2);
      y = Number(window.screenY || window.screenTop || 0) + Math.round(window.innerHeight * 0.18);
    }
    x += gap;
    y += gap;
    if (!isNaN(maxX)) {
      x = Math.max(gap, Math.min(maxX, x));
    }
    if (!isNaN(maxY)) {
      y = Math.max(gap, Math.min(maxY, y));
    }
    return "width=" + width + ",height=" + height + ",left=" + Math.round(x) + ",top=" + Math.round(y) + ",resizable=yes,scrollbars=no";
  }

  function openEffectQuickPalettePopup(request) {
    var url;
    var popup;
    try {
      if (!window.open) {
        return false;
      }
      url = "./effect-palette.html?popup=1&requestId=" + encodeURIComponent(request && request.requestId ? request.requestId : "");
      popup = window.open(url, "tf-agent-effect-palette", effectQuickPaletteWindowFeatures(request));
      if (!popup) {
        return false;
      }
      try {
        popup.focus();
      } catch (_) {}
      return true;
    } catch (_) {
      return false;
    }
  }

  function requestEffectQuickPaletteExtension(request) {
    var requested = false;
    if (openEffectQuickPalettePopup(request)) {
      return true;
    }
    try {
      if (cs && typeof cs.requestOpenExtension === "function") {
        cs.requestOpenExtension(EFFECT_QUICK_PALETTE_EXTENSION_ID, "");
        requested = true;
      }
    } catch (_) {}
    if (requested) {
      return true;
    }
    try {
      if (window.open) {
        window.open("./effect-palette.html", "tf-agent-effect-palette", "width=" + EFFECT_QUICK_PALETTE_WINDOW_WIDTH + ",height=" + EFFECT_QUICK_PALETTE_WINDOW_HEIGHT);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function focusEffectQuickEmbeddedPalette() {
    var frame = els.effectPaletteFrame;
    if (!frame) {
      return false;
    }
    try {
      frame.focus();
    } catch (_) {}
    try {
      if (frame.contentWindow) {
        frame.contentWindow.focus();
      }
    } catch (_) {}
    try {
      if (frame.contentWindow && frame.contentWindow.TFAgentEffectPaletteFrame &&
          typeof frame.contentWindow.TFAgentEffectPaletteFrame.focusSearch === "function") {
        frame.contentWindow.TFAgentEffectPaletteFrame.focusSearch();
      }
    } catch (_) {}
    return true;
  }

  function openEffectQuickEmbeddedPalette(request) {
    var frame = els.effectPaletteFrame;
    var overlay = els.effectPaletteHostOverlay;
    if (!frame || !overlay) {
      return false;
    }
    try {
      closePanel(els.settingsPanel);
    } catch (_) {}
    overlay.hidden = false;
    overlay.classList.add("open");
    if (!frame.getAttribute("src")) {
      frame.setAttribute("src", "./effect-palette.html?embedded=1");
    }
    setTimeout(function () {
      try {
        if (frame.contentWindow && frame.contentWindow.TFAgentEffectPaletteFrame &&
            typeof frame.contentWindow.TFAgentEffectPaletteFrame.applyOpenRequest === "function") {
          frame.contentWindow.TFAgentEffectPaletteFrame.applyOpenRequest(request);
        }
      } catch (_) {}
      focusEffectQuickEmbeddedPalette();
    }, 40);
    setTimeout(function () {
      focusEffectQuickEmbeddedPalette();
    }, 180);
    return true;
  }

  function closeEffectQuickEmbeddedPalette() {
    if (!els.effectPaletteHostOverlay) {
      return false;
    }
    els.effectPaletteHostOverlay.classList.remove("open");
    els.effectPaletteHostOverlay.hidden = true;
    try {
      window.focus();
    } catch (_) {}
    return true;
  }

  function effectQuickNativeStatePath() {
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    return node.path.join(agentLocalRoot(), EFFECT_QUICK_NATIVE_STATE_FILE_NAME);
  }

  function effectQuickNativeActionPath() {
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    return node.path.join(agentLocalRoot(), EFFECT_QUICK_NATIVE_ACTION_FILE_NAME);
  }

  function effectQuickNativeDiagnosticsPath() {
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    return node.path.join(agentLocalRoot(), EFFECT_QUICK_NATIVE_DIAGNOSTICS_FILE_NAME);
  }

  function effectQuickNativeOverlayScriptPath() {
    if (!node.available || !node.path) {
      return "";
    }
    return node.path.join(state.extensionRoot, EFFECT_QUICK_NATIVE_OVERLAY_SCRIPT);
  }

  function effectQuickReadFavoriteIds() {
    var ids = {};
    var values;
    var i;
    try {
      values = JSON.parse(localStorage.getItem(EFFECT_QUICK_FAVORITES_STORAGE_KEY) || "[]");
    } catch (_) {
      values = [];
    }
    if (!Array.isArray(values)) {
      values = [];
    }
    for (i = 0; i < values.length; i += 1) {
      ids[String(values[i])] = true;
    }
    return ids;
  }

  function effectQuickSaveFavoriteIds(ids) {
    var values = [];
    var key;
    for (key in ids) {
      if (ids.hasOwnProperty(key) && ids[key]) {
        values.push(key);
      }
    }
    values.sort();
    try {
      localStorage.setItem(EFFECT_QUICK_FAVORITES_STORAGE_KEY, JSON.stringify(values));
    } catch (_) {}
  }

  function effectQuickCloseAfterApplySetting() {
    try {
      return localStorage.getItem(EFFECT_QUICK_CLOSE_AFTER_APPLY_STORAGE_KEY) !== "false";
    } catch (_) {
      return true;
    }
  }

  function saveEffectQuickCloseAfterApplySetting(value) {
    try {
      localStorage.setItem(EFFECT_QUICK_CLOSE_AFTER_APPLY_STORAGE_KEY, value ? "true" : "false");
    } catch (_) {}
  }

  function effectQuickEffectKey(item) {
    return lowerText((item && item.itemType || "effect") + ":" + (item && item.effectType || "video") + ":" + (item && item.category || "Effect") + ":" + (item && item.name || ""));
  }

  function normalizeEffectQuickItem(item, index, favoriteIds) {
    var itemType = lowerText(item && item.itemType) === "preset" ? "preset" : "effect";
    var effectType = lowerText(item && (item.effectType || item.mediaType)) === "audio" ? "audio" : "video";
    var name = trimText(item && (item.name || item.displayName || item.label)) || "Effect " + String(index + 1);
    var category = trimText(item && (item.category || item.group || item.type)) || (itemType === "preset" ? "Presets" : "Effect");
    var normalized = {
      id: trimText(item && (item.id || item.hostRef || item.matchName)) || itemType + ":" + effectType + ":" + lowerText(category + ":" + name),
      hostRef: trimText(item && (item.hostRef || item.matchName)),
      name: name,
      category: category,
      effectType: effectType,
      itemType: itemType,
      applySupported: item && item.applySupported !== undefined ? !!item.applySupported : itemType === "effect",
      index: index,
      source: trimText(item && item.source),
      fallback: !!(item && item.fallback)
    };
    normalized.matchText = lowerText(item && item.matchText ? item.matchText : [name, category, effectType, itemType, normalized.source, normalized.hostRef].join(" "));
    normalized.favoriteKey = effectQuickEffectKey(normalized);
    normalized.favorite = !!(favoriteIds && favoriteIds[normalized.favoriteKey]);
    return normalized;
  }

  function normalizeEffectQuickItems(items) {
    var favoriteIds = effectQuickReadFavoriteIds();
    var list = Array.isArray(items) ? items : [];
    var result = [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      result.push(normalizeEffectQuickItem(list[i], i, favoriteIds));
    }
    return result;
  }

  function writeJsonFile(path, payload) {
    if (!path || !node.available || !node.fs || !node.path) {
      return false;
    }
    try {
      node.fs.mkdirSync(node.path.dirname(path), { recursive: true });
      node.fs.writeFileSync(path, JSON.stringify(payload), "utf8");
      return true;
    } catch (_) {
      return false;
    }
  }

  function readJsonFile(path) {
    if (!path || !node.available || !node.fs || !node.fs.existsSync(path)) {
      return null;
    }
    try {
      return JSON.parse(node.fs.readFileSync(path, "utf8"));
    } catch (_) {
      return null;
    }
  }

  function readEffectQuickNativeDiagnostics() {
    return readJsonFile(effectQuickNativeDiagnosticsPath());
  }

  function writeEffectQuickNativePaletteState(extra) {
    var payload = extra || {};
    var statePath = effectQuickNativeStatePath();
    var effects = payload.effects || state.effectQuickNativeEffects || [];
    var normalizedEffects = normalizeEffectQuickItems(effects);
    var next = {
      requestId: state.effectQuickNativeRequestId || payload.requestId || "",
      updatedAt: new Date().toISOString(),
      loading: !!payload.loading,
      statusMessage: payload.statusMessage || state.effectQuickNativeLastStatus || "",
      statusKind: payload.statusKind || (state.effectQuickNativeLastError ? "error" : "info"),
      effects: normalizedEffects,
      meta: payload.meta || state.effectQuickNativeListMeta || null,
      closeAfterApply: effectQuickCloseAfterApplySetting(),
      lastActionId: payload.lastActionId || "",
      lastApplyResult: payload.lastApplyResult || null
    };
    writeJsonFile(statePath, next);
  }

  function clearEffectQuickNativeActionFile(requestId) {
    writeJsonFile(effectQuickNativeActionPath(), {
      actionId: "",
      requestId: requestId || "",
      action: "",
      effect: null,
      value: null,
      clearedAt: new Date().toISOString()
    });
  }

  function stopEffectQuickNativeOverlay() {
    if (state.effectQuickNativeVisibilityFallbackTimer) {
      clearTimeout(state.effectQuickNativeVisibilityFallbackTimer);
      state.effectQuickNativeVisibilityFallbackTimer = null;
    }
    if (state.effectQuickNativeActionPollTimer) {
      clearInterval(state.effectQuickNativeActionPollTimer);
      state.effectQuickNativeActionPollTimer = null;
    }
    if (state.effectQuickNativeOverlayProcess && state.effectQuickNativeOverlayProcess.kill) {
      try {
        state.effectQuickNativeOverlayProcess.kill();
      } catch (_) {}
      state.effectQuickNativeOverlayProcess = null;
    }
    state.effectQuickNativeRequestId = "";
  }

  function startEffectQuickNativeActionPolling() {
    if (state.effectQuickNativeActionPollTimer) {
      return;
    }
    state.effectQuickNativeActionPollTimer = setInterval(pollEffectQuickNativeAction, EFFECT_QUICK_NATIVE_ACTION_POLL_INTERVAL_MS);
  }

  function pollEffectQuickNativeAction() {
    var action = readJsonFile(effectQuickNativeActionPath());
    if (!action || !action.actionId || action.actionId === state.effectQuickNativeLastActionId) {
      return;
    }
    if (action.requestId && state.effectQuickNativeRequestId && action.requestId !== state.effectQuickNativeRequestId) {
      state.effectQuickNativeLastActionId = action.actionId;
      writeEffectQuickNativePaletteState({
        loading: false,
        statusMessage: "Ignored stale effect palette action.",
        statusKind: "info",
        lastActionId: action.actionId
      });
      return;
    }
    state.effectQuickNativeLastActionId = action.actionId;
    handleEffectQuickNativeAction(action);
  }

  function handleEffectQuickNativeAction(action) {
    var ids;
    var key;
    if (!action || !action.action) {
      return;
    }
    if (action.action === "setCloseAfterApply") {
      saveEffectQuickCloseAfterApplySetting(!!action.value);
      writeEffectQuickNativePaletteState({});
      return;
    }
    if (action.action === "toggleFavorite" && action.effect) {
      ids = effectQuickReadFavoriteIds();
      key = action.effect.favoriteKey || effectQuickEffectKey(action.effect);
      if (ids[key]) {
        delete ids[key];
      } else {
        ids[key] = true;
      }
      effectQuickSaveFavoriteIds(ids);
      writeEffectQuickNativePaletteState({ statusMessage: ids[key] ? "즐겨찾기에 추가했습니다." : "즐겨찾기를 해제했습니다." });
      return;
    }
    if (action.action === "apply" && action.effect) {
      if (action.effect.applySupported === false) {
        state.effectQuickNativeLastStatus = "Manual apply required: open Effects > Presets in Premiere and apply this preset there.";
        state.effectQuickNativeLastError = true;
        writeEffectQuickNativePaletteState({
          loading: false,
          statusMessage: state.effectQuickNativeLastStatus,
          statusKind: "error",
          lastActionId: action.actionId,
          lastApplyResult: {
            ok: false,
            actionId: action.actionId,
            message: state.effectQuickNativeLastStatus,
            applySupported: false
          }
        });
        return;
      }
      applyEffectQuickNativeEffect(action.effect, action.actionId);
    }
  }

  async function applyEffectQuickNativeEffect(effect, actionId) {
    var raw;
    var parsed;
    state.effectQuickNativeLastStatus = "효과 적용 중: " + (effect && effect.name ? effect.name : "Effect");
    state.effectQuickNativeLastError = false;
    writeEffectQuickNativePaletteState({ loading: true, statusMessage: state.effectQuickNativeLastStatus, statusKind: "info" });
    try {
      raw = await hostJsonCall("applyPremiereEffectToSelection", { effect: effect }, HOST_ACTION_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      if (!parsed || !parsed.ok) {
        throw new Error(parsed && parsed.error ? parsed.error : "효과 적용에 실패했습니다.");
      }
      state.effectQuickNativeLastStatus = (effect && effect.name ? effect.name : "Effect") + " 적용 완료";
      state.effectQuickNativeLastError = false;
      writeEffectQuickNativePaletteState({
        loading: false,
        statusMessage: state.effectQuickNativeLastStatus,
        statusKind: "success",
        lastActionId: actionId,
        lastApplyResult: { ok: true, actionId: actionId, message: state.effectQuickNativeLastStatus, data: parsed.data || null }
      });
    } catch (error) {
      state.effectQuickNativeLastStatus = errorMessage(error).indexOf("타임라인") >= 0
        ? "타임라인에서 클립을 선택한 뒤 효과를 적용하세요."
        : "효과 적용 실패: " + errorMessage(error);
      state.effectQuickNativeLastError = true;
      writeEffectQuickNativePaletteState({
        loading: false,
        statusMessage: state.effectQuickNativeLastStatus,
        statusKind: "error",
        lastActionId: actionId,
        lastApplyResult: { ok: false, actionId: actionId, message: state.effectQuickNativeLastStatus, error: errorMessage(error) }
      });
    }
  }

  function spawnEffectQuickNativeOverlay(request) {
    var scriptPath = effectQuickNativeOverlayScriptPath();
    var statePath = effectQuickNativeStatePath();
    var actionPath = effectQuickNativeActionPath();
    var diagnosticsPath = effectQuickNativeDiagnosticsPath();
    var child;
    if (!node.available || !node.childProcess || !node.fs || !scriptPath || !node.fs.existsSync(scriptPath) ||
        typeof process === "undefined" || process.platform !== "win32") {
      return false;
    }
    if (state.effectQuickNativeOverlayProcess && state.effectQuickNativeOverlayProcess.kill) {
      try {
        state.effectQuickNativeOverlayProcess.kill();
      } catch (_) {}
      state.effectQuickNativeOverlayProcess = null;
    }
    try {
      clearEffectQuickNativeActionFile(request.requestId || "");
      writeJsonFile(diagnosticsPath, {
        requestId: request.requestId || "",
        updatedAt: new Date().toISOString(),
        stage: "spawning",
        message: "",
        processId: ""
      });
      child = node.childProcess.spawn("powershell.exe", [
        "-NoProfile",
        "-STA",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        scriptPath,
        "-StatePath",
        statePath,
        "-ActionPath",
        actionPath,
        "-RequestId",
        request.requestId || "",
        "-DiagnosticsPath",
        diagnosticsPath,
        "-X",
        String(Math.round(Number(request.screenX) || 0)),
        "-Y",
        String(Math.round(Number(request.screenY) || 0))
      ], { windowsHide: false });
      state.effectQuickNativeOverlayProcess = child;
      writeJsonFile(diagnosticsPath, {
        requestId: request.requestId || "",
        updatedAt: new Date().toISOString(),
        stage: "spawned",
        message: "",
        processId: child && child.pid ? child.pid : ""
      });
      if (child.stderr && child.stderr.setEncoding) {
        child.stderr.setEncoding("utf8");
      }
      if (child.stderr && child.stderr.on) {
        child.stderr.on("data", function (chunk) {
          var previous = readEffectQuickNativeDiagnostics() || {};
          writeJsonFile(diagnosticsPath, {
            requestId: request.requestId || "",
            updatedAt: new Date().toISOString(),
            stage: "stderr",
            message: String(chunk || ""),
            processId: child && child.pid ? child.pid : "",
            shownAt: previous.shownAt || ""
          });
        });
      }
      if (child.on) {
        child.on("exit", function (code, signal) {
          var previous = readEffectQuickNativeDiagnostics() || {};
          writeJsonFile(diagnosticsPath, {
            requestId: request.requestId || "",
            updatedAt: new Date().toISOString(),
            stage: "exited",
            message: "",
            processId: child && child.pid ? child.pid : "",
            code: code,
            signal: signal || "",
            shownAt: previous.shownAt || ""
          });
          if (state.effectQuickNativeOverlayProcess === child) {
            state.effectQuickNativeOverlayProcess = null;
          }
        });
      }
      return true;
    } catch (error) {
      state.effectQuickNativeOverlayProcess = null;
      writeJsonFile(diagnosticsPath, {
        requestId: request.requestId || "",
        updatedAt: new Date().toISOString(),
        stage: "spawn-error",
        message: errorMessage(error),
        processId: ""
      });
      return false;
    }
  }

  function scheduleEffectQuickNativeVisibilityFallback(request) {
    if (!request || !request.requestId) {
      return;
    }
    if (state.effectQuickNativeVisibilityFallbackTimer) {
      clearTimeout(state.effectQuickNativeVisibilityFallbackTimer);
      state.effectQuickNativeVisibilityFallbackTimer = null;
    }
    state.effectQuickNativeVisibilityFallbackTimer = setTimeout(function () {
      var diagnostics;
      state.effectQuickNativeVisibilityFallbackTimer = null;
      if (state.effectQuickNativeRequestId !== request.requestId) {
        return;
      }
      diagnostics = readEffectQuickNativeDiagnostics();
      if (diagnostics && diagnostics.requestId === request.requestId && (diagnostics.stage === "shown" || diagnostics.shownAt)) {
        return;
      }
      if (state.effectQuickNativeOverlayProcess && state.effectQuickNativeOverlayProcess.kill) {
        try {
          state.effectQuickNativeOverlayProcess.kill();
        } catch (_) {}
        state.effectQuickNativeOverlayProcess = null;
      }
      writeEffectQuickNativePaletteState({
        loading: false,
        statusMessage: "Native effect palette did not report a visible window. Opening CEP fallback.",
        statusKind: "error"
      });
      writeEffectQuickOpenRequest({}, request);
      requestEffectQuickPaletteExtension(request);
      scheduleEffectQuickOpenRetry(request);
    }, EFFECT_QUICK_NATIVE_VISIBILITY_ACK_TIMEOUT_MS);
  }

  function openEffectQuickNativePalette(options) {
    var request = createEffectQuickOpenRequest(options || {});
    var spawned;
    state.effectQuickNativeRequestId = request.requestId;
    state.effectQuickNativeLastStatus = "Premiere 효과 목록을 불러오는 중입니다.";
    state.effectQuickNativeLastError = false;
    startEffectQuickNativeActionPolling();
    writeEffectQuickNativePaletteState({
      requestId: request.requestId,
      loading: true,
      statusMessage: state.effectQuickNativeLastStatus,
      statusKind: "info",
      effects: state.effectQuickNativeEffects
    });
    spawned = spawnEffectQuickNativeOverlay(request);
    if (!spawned) {
      writeEffectQuickNativePaletteState({
        loading: false,
        statusMessage: "네이티브 효과 팔레트를 열 수 없어 CEP fallback을 사용합니다.",
        statusKind: "error"
      });
      return false;
    }
    scheduleEffectQuickNativeVisibilityFallback(request);
    hostJsonCall("listPremiereEffects", {}, HOST_ACTION_TIMEOUT_MS).then(function (raw) {
      var parsed = parseHostResult(raw);
      var effects;
      if (!parsed || !parsed.ok) {
        throw new Error(parsed && parsed.error ? parsed.error : "효과 목록을 불러오지 못했습니다.");
      }
      effects = parsed.data && Array.isArray(parsed.data.effects) ? parsed.data.effects : [];
      state.effectQuickNativeEffects = effects;
      state.effectQuickNativeListMeta = parsed.data || null;
      state.effectQuickNativeLastStatus = String(effects.length) + "개 효과 준비됨";
      state.effectQuickNativeLastError = false;
      writeEffectQuickNativePaletteState({
        loading: false,
        statusMessage: state.effectQuickNativeLastStatus,
        statusKind: "success",
        effects: effects,
        meta: parsed.data || null
      });
    }).catch(function (error) {
      state.effectQuickNativeLastStatus = "효과 목록 로딩 실패: " + errorMessage(error);
      state.effectQuickNativeLastError = true;
      writeEffectQuickNativePaletteState({
        loading: false,
        statusMessage: state.effectQuickNativeLastStatus,
        statusKind: "error",
        effects: state.effectQuickNativeEffects
      });
    });
    return true;
  }

  function scheduleEffectQuickOpenRetry(request) {
    var startedAt = Date.now();
    if (state.effectQuickOpenRetryTimer) {
      clearTimeout(state.effectQuickOpenRetryTimer);
      state.effectQuickOpenRetryTimer = null;
    }
    function retryUntilConsumed() {
      if (effectQuickOpenRequestConsumed(request)) {
        state.effectQuickOpenRetryTimer = null;
        return;
      }
      if (Date.now() - startedAt > EFFECT_QUICK_OPEN_ACK_TIMEOUT_MS) {
        state.effectQuickOpenRetryTimer = null;
        return;
      }
      writeEffectQuickOpenRequest({}, request);
      requestEffectQuickPaletteExtension(request);
      state.effectQuickOpenRetryTimer = setTimeout(retryUntilConsumed, EFFECT_QUICK_OPEN_RETRY_INTERVAL_MS);
    }
    state.effectQuickOpenRetryTimer = setTimeout(retryUntilConsumed, EFFECT_QUICK_OPEN_RETRY_INTERVAL_MS);
  }

  function openEffectQuickPaletteWindow(options) {
    var requestOptions = options || {};
    var request;
    stopEffectQuickNativeOverlay();
    request = createEffectQuickOpenRequest(requestOptions);
    request = writeEffectQuickOpenRequest(requestOptions, request) || request;
    clearEffectQuickNativeActionFile(request && request.requestId || "");
    if (openEffectQuickEmbeddedPalette(request)) {
      return;
    }
    requestEffectQuickPaletteExtension(request);
    if (request) {
      scheduleEffectQuickOpenRetry(request);
    }
  }

  function openEffectQuickPalette(options) {
    openEffectQuickPaletteWindow(options || {});
  }

  function cleanupEffectQuickPaletteRuntime() {
    if (state.effectQuickOpenRetryTimer) {
      clearTimeout(state.effectQuickOpenRetryTimer);
      state.effectQuickOpenRetryTimer = null;
    }
    if (state.effectQuickNativeVisibilityFallbackTimer) {
      clearTimeout(state.effectQuickNativeVisibilityFallbackTimer);
      state.effectQuickNativeVisibilityFallbackTimer = null;
    }
    if (state.effectQuickNativeActionPollTimer) {
      clearInterval(state.effectQuickNativeActionPollTimer);
      state.effectQuickNativeActionPollTimer = null;
    }
    if (state.effectQuickNativeOverlayProcess && state.effectQuickNativeOverlayProcess.kill) {
      try {
        state.effectQuickNativeOverlayProcess.kill();
      } catch (_) {}
      state.effectQuickNativeOverlayProcess = null;
    }
  }

  function openSilenceWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("silence");
    renderSilenceRefreshGate();
    if (!state.silenceProjectSequences.length && !state.silenceSequenceListBusy) {
      refreshSilenceSequences({ silent: true });
    }
  }

  function openLibraryWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("library");
    applyLibrarySessionControls();
    renderLibraryExtensionFilter();
    renderLibraryAssets();
    if (!state.libraryFavoritesOnly && state.activeLibraryFolder && !state.libraryAssets.length && !state.libraryBusy) {
      refreshLibraryAssets();
    }
  }

  function openUtilityWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("utility");
    setUtilitySubtab("folder");
    updateUtilityStatusCards();
    renderUtilityOrganizationPreview();
    if (!state.utilityScan && !state.utilityBusy) {
      scanUtilityProjectLibrary();
    }
  }

  function openMediaWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("media");
    renderMediaControls();
    renderMediaResults();
    refreshMediaProjectContext();
  }

  async function refreshMediaProjectContext() {
    var raw;
    var result;
    var context;
    var nextKey;
    try {
      raw = await hostJsonCall("getContext", {}, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      context = result && result.ok && result.data ? result.data : null;
    } catch (_) {
      context = null;
    }
    nextKey = normalizeMediaProjectKey(mediaSearchProjectKeyFromContext(context || {}));
    if (nextKey === state.mediaProjectKey) {
      state.mediaProjectContext = context;
      return;
    }
    if (state.mediaView === "search") {
      saveCurrentMediaSearchSnapshot();
    }
    state.mediaProjectContext = context;
    state.mediaProjectKey = nextKey;
    state.mediaSearchStorage = normalizeMediaSearchStorage(state.mediaSearchStorage || {});
    state.mediaType = mediaSearchActiveType(state.mediaSearchStorage, state.mediaProjectKey, state.mediaType);
    if (state.mediaView === "search") {
      restoreMediaSearchSnapshot();
    } else {
      renderMediaControls();
      renderMediaResults();
      updateMediaArchiveStatus();
    }
  }

  function openSubtitleWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("subtitle");
    refreshSubtitleActionAvailability();
    refreshSubtitleProjectHistoryOnTabOpen();
    if (!state.subtitleProjectSequences.length && !state.subtitleSequenceListBusy) {
      refreshSubtitleSequences({ silent: true });
    }
    if (!state.subtitleEngine && !state.subtitleEngineBusy) {
      refreshSubtitleEngineStatus();
    }
  }

  function openMulticamWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("multicam");
    renderMulticamTracks();
    renderMulticamSpeakerMappings();
    renderMulticamSegments();
    if (!state.multicamContext && !state.multicamBusy) {
      refreshMulticamTracks();
    }
  }

  function openTtsWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("tts");
    loadTtsResults();
    renderTtsResults();
    revealStoredTtsResultsOnce();
    selectTtsVoice(state.selectedTtsVoiceId);
    updateTtsCharCount();
    if (!state.ttsEngine && !state.ttsBusy) {
      refreshTtsEngineStatus();
    }
  }

  function openAudioWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("utility");
    setUtilitySubtab("audio");
    syncAudioSpeedControls("init");
    renderAudioResult(state.audioLastResult);
  }

  function openFrameAiWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("frameAi");
    renderFrameAiPanel();
    refreshFrameAiActionAvailability();
  }

  function openAutoEditWorkflow() {
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("autoEdit");
    renderAutoEditPanel();
    refreshAutoEditActionAvailability();
    if (!state.autoEditProjectSequences.length && !state.autoEditSequenceListBusy) {
      refreshAutoEditSequences({ silent: true });
    }
  }

  function setAutoEditStatus(message, isError) {
    if (els.autoEditStatus) {
      els.autoEditStatus.textContent = message || "";
      els.autoEditStatus.classList.toggle("error", !!isError);
    }
  }

  function setAutoEditBusy(isBusy) {
    state.autoEditBusy = !!isBusy;
    [
      els.autoEditSequenceSelect,
      els.refreshAutoEditSequencesButton,
      els.autoEditModeInput,
      els.scanAutoEditSequenceButton,
      els.generateAutoEditProposalButton,
      els.applyAutoEditProposalButton
    ].forEach(function (element) {
      if (element) {
        element.disabled = state.autoEditBusy;
      }
    });
    refreshAutoEditActionAvailability();
  }

  function autoEditMode() {
    return els.autoEditModeInput ? String(els.autoEditModeInput.value || "reviewMarkers") : "reviewMarkers";
  }

  function autoEditStateLabel() {
    if (state.autoEditBusy) {
      return "진행 중";
    }
    if (state.autoEditLastResult) {
      return "완료";
    }
    if (state.autoEditProposal) {
      return "검토 필요";
    }
    if (state.autoEditScan) {
      return "분석 완료";
    }
    return "준비됨";
  }

  function autoEditSequenceKeyFromContext(context) {
    return subtitleSequenceKeyFromContext(context || {});
  }

  function autoEditActiveSequence(context) {
    return context && context.activeSequence ? context.activeSequence : null;
  }

  function autoEditSequenceNameFromParts(source) {
    var data = source || {};
    return trimText(data.sequenceName || data.name || "");
  }

  function normalizeAutoEditSequenceOption(source) {
    var data = source || {};
    var key = trimText(data.sequenceKey || "") || subtitleSequenceKeyFromParts(data);
    return {
      sequenceKey: key,
      sequenceID: trimText(data.sequenceID || data.id || ""),
      sequenceName: autoEditSequenceNameFromParts(data) || "Untitled sequence",
      sequenceTimebase: trimText(data.sequenceTimebase || data.timebase || ""),
      sequenceZeroPoint: data.sequenceZeroPoint !== undefined ? data.sequenceZeroPoint : data.zeroPoint,
      sequenceEnd: data.sequenceEnd !== undefined ? data.sequenceEnd : data.end,
      active: !!data.active,
      index: data.index !== undefined ? data.index : -1
    };
  }

  function autoEditSequenceOptionByKey(key, sequenceID) {
    var list = state.autoEditProjectSequences || [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      if ((key && list[i].sequenceKey === key) || (sequenceID && list[i].sequenceID === sequenceID)) {
        return list[i];
      }
    }
    return null;
  }

  function selectedAutoEditSequenceOption() {
    return autoEditSequenceOptionByKey(state.autoEditSelectedSequenceKey, state.autoEditSelectedSequenceID);
  }

  function setAutoEditSelectedSequence(option) {
    var sequence = option ? normalizeAutoEditSequenceOption(option) : null;
    state.autoEditSelectedSequenceKey = sequence ? sequence.sequenceKey : "";
    state.autoEditSelectedSequenceID = sequence ? sequence.sequenceID : "";
    state.autoEditSelectedSequenceName = sequence ? sequence.sequenceName : "";
  }

  function setAutoEditCurrentSequenceFromData(source) {
    var sequence = source ? normalizeAutoEditSequenceOption(source) : null;
    state.autoEditCurrentSequenceKey = sequence ? sequence.sequenceKey : "";
    state.autoEditCurrentSequenceName = sequence ? sequence.sequenceName : "";
  }

  function setAutoEditValidatedSequenceFromData(source) {
    var sequence = source ? normalizeAutoEditSequenceOption(source) : null;
    state.autoEditValidatedSequenceKey = sequence ? sequence.sequenceKey : "";
    state.autoEditValidatedSequenceID = sequence ? sequence.sequenceID : "";
    state.autoEditValidatedSequenceName = sequence ? sequence.sequenceName : "";
  }

  function autoEditSelectedSequenceKey() {
    return state.autoEditSelectedSequenceKey || "";
  }

  function clearAutoEditAnalysisForSequenceChange() {
    state.autoEditScan = null;
    state.autoEditProposal = null;
    state.autoEditLastResult = null;
    state.autoEditValidatedSequenceKey = "";
    state.autoEditValidatedSequenceID = "";
    state.autoEditValidatedSequenceName = "";
  }

  function autoEditScanValidatedForSelection() {
    var selectedKey = autoEditSelectedSequenceKey();
    return !!(selectedKey &&
      state.autoEditScan &&
      state.autoEditValidatedSequenceKey &&
      state.autoEditScan.sequenceKey === selectedKey &&
      state.autoEditValidatedSequenceKey === selectedKey);
  }

  function autoEditSequenceGateMessage() {
    var selectedName = state.autoEditSelectedSequenceName || state.autoEditCurrentSequenceName || "";
    var currentName = state.autoEditCurrentSequenceName || "현재 활성 시퀀스";
    var selectedKey = autoEditSelectedSequenceKey();
    if (state.hostPremiere === false) {
      return "Premiere Pro에서 패널을 다시 열어 시퀀스 목록을 확인하세요.";
    }
    if (state.autoEditSequenceListBusy) {
      return "프로젝트 시퀀스 목록을 불러오는 중입니다.";
    }
    if (state.autoEditBusy) {
      return "선택한 시퀀스의 클립과 자막을 처리하는 중입니다.";
    }
    if (!state.autoEditProjectSequences.length) {
      return "프로젝트 시퀀스 목록을 먼저 새로고침하세요.";
    }
    if (!selectedKey) {
      return "자동 편집할 시퀀스를 선택하세요.";
    }
    if (state.autoEditCurrentSequenceKey && selectedKey !== state.autoEditCurrentSequenceKey) {
      return "현재 활성 시퀀스는 " + currentName + "입니다. 분석을 누르면 " + selectedName + " 시퀀스로 전환합니다.";
    }
    if (state.autoEditScan && !autoEditScanValidatedForSelection()) {
      return "선택한 시퀀스가 마지막 분석 결과와 다릅니다. 시퀀스 분석을 다시 실행하세요.";
    }
    if (autoEditScanValidatedForSelection()) {
      return "분석 완료. 제안 생성 또는 적용 전 검토를 진행할 수 있습니다.";
    }
    return (selectedName ? selectedName + " 기준으로 " : "") + "시퀀스 분석을 실행하세요.";
  }

  function renderAutoEditSequenceOptions() {
    var select = els.autoEditSequenceSelect;
    var list = state.autoEditProjectSequences || [];
    var selectedValue = state.autoEditSelectedSequenceKey || state.autoEditSelectedSequenceID || "";
    var option;
    var sequence;
    var i;
    if (!select) {
      return;
    }
    select.innerHTML = "";
    if (!list.length) {
      option = document.createElement("option");
      option.value = "";
      option.textContent = state.autoEditSequenceListBusy ? "시퀀스 목록 불러오는 중" : "시퀀스 목록 없음";
      select.appendChild(option);
      select.value = "";
      select.disabled = !!state.autoEditSequenceListBusy || !!state.autoEditBusy || state.hostPremiere === false;
      return;
    }
    for (i = 0; i < list.length; i += 1) {
      sequence = list[i];
      option = document.createElement("option");
      option.value = sequence.sequenceKey || sequence.sequenceID || String(i);
      option.textContent = (sequence.sequenceName || "Untitled sequence") + (sequence.active ? " (현재 열림)" : "");
      option.setAttribute("data-sequence-id", sequence.sequenceID || "");
      select.appendChild(option);
    }
    if (selectedValue) {
      select.value = selectedValue;
    }
    if (!select.value && list.length) {
      setAutoEditSelectedSequence(list[0]);
      select.value = list[0].sequenceKey || list[0].sequenceID || "0";
    }
    select.disabled = !!state.autoEditSequenceListBusy || !!state.autoEditBusy || state.hostPremiere === false;
  }

  function renderAutoEditSequenceGate() {
    var ready = autoEditScanValidatedForSelection();
    var message = autoEditSequenceGateMessage();
    renderAutoEditSequenceOptions();
    if (els.autoEditSequenceGateTitle) {
      els.autoEditSequenceGateTitle.textContent = ready ? "시퀀스 분석 완료" : "시퀀스 선택";
    }
    if (els.autoEditSequenceGateMessage) {
      els.autoEditSequenceGateMessage.textContent = message;
    }
    if (els.autoEditSequenceGate) {
      els.autoEditSequenceGate.classList.toggle("is-ready", ready);
    }
    if (els.refreshAutoEditSequencesButton) {
      els.refreshAutoEditSequencesButton.disabled = !!state.autoEditSequenceListBusy || !!state.autoEditBusy || state.hostPremiere === false;
    }
  }

  function handleAutoEditSequenceSelectionChange() {
    var select = els.autoEditSequenceSelect;
    var option;
    if (!select) {
      return;
    }
    option = autoEditSequenceOptionByKey(select.value, select.options[select.selectedIndex] ? select.options[select.selectedIndex].getAttribute("data-sequence-id") : "");
    setAutoEditSelectedSequence(option);
    if (!autoEditScanValidatedForSelection()) {
      clearAutoEditAnalysisForSequenceChange();
    }
    setAutoEditStatus("선택한 시퀀스를 분석한 뒤 제안을 생성하세요.");
    renderAutoEditPanel();
  }

  async function refreshAutoEditSequences(options) {
    var settings = options || {};
    if (state.autoEditSequenceListBusy) {
      if (state.autoEditSequenceListPromise) {
        return state.autoEditSequenceListPromise;
      }
      state.autoEditSequenceListBusy = false;
    }
    if (state.hostPremiere === false) {
      setAutoEditStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      renderAutoEditPanel();
      return [];
    }
    state.autoEditSequenceListPromise = (async function () {
      var raw;
      var parsed;
      var data;
      var list = [];
      var activeSequence;
      var activeKey = "";
      var selected;
      var i;
      state.autoEditSequenceListBusy = true;
      renderAutoEditPanel();
      if (!settings.silent) {
        setAutoEditStatus("프로젝트 시퀀스 목록을 불러오는 중입니다.");
      }
      try {
        raw = await hostJsonCall("listProjectSequences", {}, HOST_SEEK_TIMEOUT_MS);
        parsed = parseHostResult(raw);
        if (!parsed || !parsed.ok) {
          throw new Error(parsed && parsed.error ? parsed.error : "프로젝트 시퀀스 목록을 불러오지 못했습니다.");
        }
        data = parsed.data || {};
        for (i = 0; i < (data.sequences || []).length; i += 1) {
          list.push(normalizeAutoEditSequenceOption(data.sequences[i]));
        }
        state.autoEditProjectSequences = list;
        activeSequence = data.activeSequence || null;
        activeKey = activeSequence ? (activeSequence.sequenceKey || subtitleSequenceKeyFromParts(activeSequence)) : "";
        setAutoEditCurrentSequenceFromData(activeSequence);
        selected = autoEditSequenceOptionByKey(state.autoEditSelectedSequenceKey, state.autoEditSelectedSequenceID);
        if (!selected) {
          selected = autoEditSequenceOptionByKey(activeKey, activeSequence && activeSequence.sequenceID) || list[0] || null;
        }
        setAutoEditSelectedSequence(selected);
        if (state.autoEditScan && !autoEditScanValidatedForSelection()) {
          clearAutoEditAnalysisForSequenceChange();
        }
        if (!settings.silent) {
          setAutoEditStatus(list.length ? "프로젝트 시퀀스 " + String(list.length) + "개를 불러왔습니다. 작업할 시퀀스를 선택하고 분석하세요." : "프로젝트에서 사용할 수 있는 시퀀스를 찾지 못했습니다.", !list.length);
        }
        return list;
      } catch (error) {
        state.autoEditProjectSequences = [];
        setAutoEditSelectedSequence(null);
        setAutoEditCurrentSequenceFromData(null);
        clearAutoEditAnalysisForSequenceChange();
        setAutoEditStatus("프로젝트 시퀀스 목록을 불러오지 못했습니다: " + errorMessage(error), true);
        return [];
      } finally {
        state.autoEditSequenceListBusy = false;
        state.autoEditSequenceListPromise = null;
        renderAutoEditPanel();
      }
    }());
    return state.autoEditSequenceListPromise;
  }

  async function openSelectedAutoEditSequenceForScan() {
    var selected = selectedAutoEditSequenceOption();
    var raw;
    var parsed;
    var data;
    if (!selected && !state.autoEditProjectSequences.length) {
      await refreshAutoEditSequences({ silent: true });
      selected = selectedAutoEditSequenceOption();
    }
    if (!selected && state.autoEditSelectedSequenceKey) {
      selected = normalizeAutoEditSequenceOption({
        sequenceKey: state.autoEditSelectedSequenceKey,
        sequenceID: state.autoEditSelectedSequenceID,
        sequenceName: state.autoEditSelectedSequenceName
      });
    }
    if (!selected) {
      throw new Error("자동 편집할 시퀀스를 먼저 선택하세요.");
    }
    if (state.autoEditCurrentSequenceKey && selected.sequenceKey && state.autoEditCurrentSequenceKey !== selected.sequenceKey) {
      setAutoEditStatus("현재 활성 시퀀스가 아닙니다. 선택 시퀀스로 전환한 뒤 분석합니다.");
    }
    if (state.autoEditCurrentSequenceKey && selected.sequenceKey && state.autoEditCurrentSequenceKey === selected.sequenceKey) {
      return selected;
    }
    if (!selected.sequenceID) {
      throw new Error("선택한 시퀀스에 sequenceID가 없어 안전하게 열 수 없습니다. Premiere에서 해당 시퀀스를 직접 연 뒤 목록을 새로고침하세요.");
    }
    raw = await hostJsonCall("openProjectSequence", {
      sequenceID: selected.sequenceID,
      sequenceKey: selected.sequenceKey
    }, HOST_SEEK_TIMEOUT_MS);
    parsed = parseHostResult(raw);
    if (!parsed || !parsed.ok) {
      throw new Error(parsed && parsed.error ? parsed.error : "선택한 시퀀스를 열지 못했습니다.");
    }
    data = parsed.data || {};
    setAutoEditCurrentSequenceFromData(data.activeSequence || data);
    setAutoEditSelectedSequence(autoEditSequenceOptionByKey(data.sequenceKey, data.sequenceID) || data);
    return normalizeAutoEditSequenceOption(data);
  }

  function autoEditTrackClipCount(trackList) {
    var tracks = trackList && trackList.tracks ? trackList.tracks : [];
    var total = 0;
    var i;
    for (i = 0; i < tracks.length; i += 1) {
      total += Number(tracks[i] && tracks[i].clipCount ? tracks[i].clipCount : 0) || 0;
    }
    return total;
  }

  function autoEditClipCountFromContext(context) {
    var sequence = autoEditActiveSequence(context);
    if (!sequence) {
      return 0;
    }
    return autoEditTrackClipCount(sequence.videoTracks) + autoEditTrackClipCount(sequence.audioTracks);
  }

  function autoEditSequenceEnd(scan) {
    var value = scan && scan.sequenceEnd !== undefined ? Number(scan.sequenceEnd) : NaN;
    if (!isNaN(value) && value > 0 && value <= 24 * 60 * 60) {
      return value;
    }
    return 0;
  }

  function autoEditSubtitleTargetMatchesCurrentSequence(target, context) {
    var targetKey = subtitleSequenceKeyFromTarget(target || {});
    var currentKey = subtitleSequenceKeyFromContext(context || {});
    return !!targetKey && !!currentKey && targetKey === currentKey;
  }

  function autoEditContextSignature(context) {
    var sequence = autoEditActiveSequence(context || {}) || {};
    return JSON.stringify({
      sequenceKey: autoEditSequenceKeyFromContext(context || {}),
      video: autoEditTrackPromptData(sequence.videoTracks, "video"),
      audio: autoEditTrackPromptData(sequence.audioTracks, "audio")
    });
  }

  function autoEditCaptionSignature(captions) {
    return JSON.stringify((captions || []).map(function (caption) {
      return {
        start: Math.round(Number(caption.start || 0) * 1000) / 1000,
        end: Math.round(Number(caption.end || caption.start || 0) * 1000) / 1000,
        text: trimText(caption.text || "")
      };
    }));
  }

  function autoEditCaptionScanFromSubtitleResult(context) {
    var result = state.subtitleResult;
    var entries;
    var captions = [];
    var target;
    var i;
    if (!result) {
      return null;
    }
    target = result.target || {};
    if (!autoEditSubtitleTargetMatchesCurrentSequence(target, context)) {
      return null;
    }
    entries = subtitleEntriesForVariant(result, state.subtitlePreviewVariant || state.subtitleCaptionVariant || "processed");
    if (!entries || !entries.length) {
      return null;
    }
    for (i = 0; i < entries.length; i += 1) {
      if (entries[i] && !isNaN(Number(entries[i].start)) && !isNaN(Number(entries[i].end)) && Number(entries[i].end) > Number(entries[i].start) && trimText(entries[i].text || "")) {
        captions.push({
          index: captions.length + 1,
          start: Math.round(Number(entries[i].start || 0) * 1000) / 1000,
          end: Math.round(Number(entries[i].end || 0) * 1000) / 1000,
          text: trimText(entries[i].text || ""),
          source: "subtitleResult"
        });
      }
    }
    return captions.length ? {
      source: "subtitleResult",
      sourceLabel: "자막 생성 결과",
      captions: captions
    } : null;
  }

  function autoEditNormalizeHostCaptions(data) {
    var source = data && data.captions ? data.captions : [];
    var captions = [];
    var i;
    for (i = 0; i < source.length; i += 1) {
      if (source[i] && !isNaN(Number(source[i].start)) && trimText(source[i].text || "")) {
        captions.push({
          index: captions.length + 1,
          start: Math.round(Number(source[i].start || 0) * 1000) / 1000,
          end: Math.round(Number(source[i].end || source[i].start || 0) * 1000) / 1000,
          text: trimText(source[i].text || ""),
          source: "premiereCaption"
        });
      }
    }
    return captions;
  }

  function autoEditTrackPromptData(trackList, mediaType) {
    var tracks = trackList && trackList.tracks ? trackList.tracks : [];
    return tracks.slice(0, 12).map(function (track) {
      return {
        mediaType: mediaType,
        trackIndex: Number(track.index || 0),
        name: String(track.name || ""),
        clipCount: Number(track.clipCount || 0),
        clips: (track.clips || []).slice(0, 40).map(function (clip) {
          return {
            clipIndex: Number(clip.index || 0),
            name: String(clip.name || ""),
            start: clip.start,
            end: clip.end,
            inPoint: clip.inPoint,
            outPoint: clip.outPoint
          };
        })
      };
    });
  }

  function autoEditContextMatches(scan, context) {
    var expected = scan && scan.sequenceKey ? scan.sequenceKey : "";
    var actual = autoEditSequenceKeyFromContext(context || {});
    return !!expected && !!actual && expected === actual;
  }

  function autoEditFindTrackInContext(context, mediaType, trackIndex) {
    var sequence = autoEditActiveSequence(context || {});
    var trackList = sequence && mediaType === "audio" ? sequence.audioTracks : sequence ? sequence.videoTracks : null;
    var tracks = trackList && trackList.tracks ? trackList.tracks : [];
    var i;
    for (i = 0; i < tracks.length; i += 1) {
      if (Number(tracks[i].index || 0) === Number(trackIndex)) {
        return tracks[i];
      }
    }
    return tracks[Number(trackIndex)] || null;
  }

  function autoEditFindTrack(scan, mediaType, trackIndex) {
    return autoEditFindTrackInContext(scan && scan.context ? scan.context : null, mediaType, trackIndex);
  }

  function autoEditFindClipInContext(context, action) {
    var mediaType = action && action.mediaType === "audio" ? "audio" : "video";
    var track = autoEditFindTrackInContext(context, mediaType, Number(action && action.trackIndex));
    var clips = track && track.clips ? track.clips : [];
    return clips[Number(action && action.clipIndex)] || null;
  }

  function autoEditClipSnapshot(clip) {
    clip = clip || {};
    return {
      name: String(clip.name || ""),
      start: String(clip.start === undefined || clip.start === null ? "" : clip.start),
      end: String(clip.end === undefined || clip.end === null ? "" : clip.end),
      inPoint: String(clip.inPoint === undefined || clip.inPoint === null ? "" : clip.inPoint),
      outPoint: String(clip.outPoint === undefined || clip.outPoint === null ? "" : clip.outPoint)
    };
  }

  function autoEditClipSnapshotMatches(expected, clip) {
    var actual = autoEditClipSnapshot(clip);
    if (!expected) {
      return false;
    }
    return String(expected.name || "") === actual.name &&
      String(expected.start || "") === actual.start &&
      String(expected.end || "") === actual.end &&
      String(expected.inPoint || "") === actual.inPoint &&
      String(expected.outPoint || "") === actual.outPoint;
  }

  function autoEditClipExists(scan, action) {
    return !!autoEditFindClipInContext(scan && scan.context ? scan.context : null, action);
  }

  function autoEditValidateLiveContext(scan, proposal, context) {
    var actions = proposal && proposal.actions ? proposal.actions : [];
    var action;
    var clip;
    var i;
    if (!autoEditContextMatches(scan, context || {})) {
      throw new Error("Active sequence changed after analysis. Run Auto Edit analysis again.");
    }
    if (scan && scan.contextSignature && scan.contextSignature !== autoEditContextSignature(context || {})) {
      throw new Error("Timeline clips changed after analysis. Run Auto Edit analysis again.");
    }
    for (i = 0; i < actions.length; i += 1) {
      action = actions[i] || {};
      if (action.type === "selectClip") {
        clip = autoEditFindClipInContext(context, action);
        if (!clip || !autoEditClipSnapshotMatches(action.clipSnapshot, clip)) {
          throw new Error("Timeline clips changed after analysis. Run Auto Edit analysis again.");
        }
      }
    }
    return true;
  }

  async function autoEditValidateLiveCaptions(scan, context) {
    var sequence;
    var raw;
    var result;
    var captions = [];
    var subtitleScan;
    if (!scan || !(scan.captions || []).length) {
      return true;
    }
    if (scan.captionSourceType === "subtitleResult") {
      subtitleScan = autoEditCaptionScanFromSubtitleResult(context || {});
      if (!subtitleScan) {
        throw new Error("Captions changed after analysis. Run Auto Edit analysis again.");
      }
      captions = subtitleScan.captions || [];
    } else {
      sequence = autoEditActiveSequence(context || {}) || {};
      raw = await hostJsonCall("readSequenceCaptions", {
        target: {
          sequenceKey: autoEditSequenceKeyFromContext(context || {}),
          sequenceID: sequence.sequenceID || "",
          sequenceName: sequence.name || ""
        }
      }, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        throw new Error("Captions changed after analysis. Run Auto Edit analysis again.");
      }
      captions = autoEditNormalizeHostCaptions(result.data || {});
    }
    if (autoEditCaptionSignature(captions) !== scan.captionSignature) {
      throw new Error("Captions changed after analysis. Run Auto Edit analysis again.");
    }
    return true;
  }

  function refreshAutoEditActionAvailability() {
    if (els.generateAutoEditProposalButton) {
      els.generateAutoEditProposalButton.disabled = state.autoEditBusy || !state.autoEditScan || !autoEditScanValidatedForSelection();
    }
    if (els.applyAutoEditProposalButton) {
      els.applyAutoEditProposalButton.disabled = state.autoEditBusy || !state.autoEditProposal || !(state.autoEditProposal.actions || []).length || !autoEditScanValidatedForSelection();
    }
    if (els.scanAutoEditSequenceButton) {
      els.scanAutoEditSequenceButton.disabled = state.autoEditBusy || state.autoEditSequenceListBusy || !autoEditSelectedSequenceKey() || state.hostPremiere === false;
    }
    if (els.autoEditModeInput) {
      els.autoEditModeInput.disabled = state.autoEditBusy;
    }
    if (els.autoEditSequenceSelect) {
      els.autoEditSequenceSelect.disabled = state.autoEditBusy || state.autoEditSequenceListBusy || state.hostPremiere === false || !(state.autoEditProjectSequences || []).length;
    }
    if (els.refreshAutoEditSequencesButton) {
      els.refreshAutoEditSequencesButton.disabled = state.autoEditBusy || state.autoEditSequenceListBusy || state.hostPremiere === false;
    }
  }

  async function scanAutoEditSequence() {
    var raw;
    var result;
    var context;
    var sequence;
    var captions = [];
    var captionSource = "none";
    var captionSourceType = "none";
    var subtitleScan;
    var captionRaw;
    var captionResult;
    if (state.autoEditBusy) {
      return;
    }
    setAutoEditBusy(true);
    state.autoEditProposal = null;
    state.autoEditLastResult = null;
    setAutoEditStatus("선택한 시퀀스의 클립과 자막을 분석하는 중입니다.");
    try {
      await openSelectedAutoEditSequenceForScan();
      raw = await hostJsonCall("getContext", {}, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok || !result.data || !result.data.activeSequence) {
        throw new Error(result && result.error ? result.error : "활성 시퀀스를 찾을 수 없습니다.");
      }
      context = result.data;
      sequence = autoEditActiveSequence(context);
      setAutoEditCurrentSequenceFromData(sequence);
      if (autoEditSelectedSequenceKey() && autoEditSequenceKeyFromContext(context) !== autoEditSelectedSequenceKey()) {
        throw new Error("선택한 시퀀스와 Premiere 활성 시퀀스가 다릅니다. 목록을 새로고침한 뒤 다시 분석하세요.");
      }
      subtitleScan = autoEditCaptionScanFromSubtitleResult(context);
      if (subtitleScan) {
        captions = subtitleScan.captions;
        captionSource = subtitleScan.sourceLabel;
        captionSourceType = subtitleScan.source || "subtitleResult";
      } else {
        try {
          captionRaw = await hostJsonCall("readSequenceCaptions", {
            target: {
              sequenceKey: autoEditSequenceKeyFromContext(context),
              sequenceID: sequence.sequenceID || "",
              sequenceName: sequence.name || ""
            }
          }, HOST_ACTION_TIMEOUT_MS);
          captionResult = parseHostResult(captionRaw);
          if (captionResult && captionResult.ok && captionResult.data) {
            captions = autoEditNormalizeHostCaptions(captionResult.data);
            captionSourceType = captions.length ? "premiereCaption" : "none";
            captionSource = captions.length ? "Premiere 캡션" : "없음";
          }
        } catch (_) {
          captionSource = "확인 실패";
        }
      }
      state.autoEditScan = {
        context: context,
        sequenceKey: autoEditSequenceKeyFromContext(context),
        sequenceID: sequence.sequenceID || "",
        sequenceName: sequence.name || "",
        sequenceTimebase: sequence.timebase || "",
        sequenceEnd: sequence.end,
        contextSignature: autoEditContextSignature(context),
        clipCount: autoEditClipCountFromContext(context),
        captions: captions,
        captionSignature: autoEditCaptionSignature(captions),
        captionSourceType: captionSourceType,
        captionSource: captionSource
      };
      setAutoEditValidatedSequenceFromData(state.autoEditScan);
      setAutoEditStatus("시퀀스 분석 완료: 클립 " + String(state.autoEditScan.clipCount) + "개, 자막 " + String(captions.length) + "개");
    } catch (error) {
      clearAutoEditAnalysisForSequenceChange();
      setAutoEditStatus(errorMessage(error), true);
    } finally {
      setAutoEditBusy(false);
      renderAutoEditPanel();
    }
  }

  function buildAutoEditCodexPrompt(scan, options) {
    var context = scan && scan.context ? scan.context : {};
    var sequence = autoEditActiveSequence(context) || {};
    var payload = {
      task: "premiereAutoEditV1",
      rules: [
        "Return JSON only.",
        "Analyze only the supplied Premiere sequence, clip, caption, and timing data.",
        "Do not invent tracks, clips, captions, or times.",
        "Use only these action types: addSequenceMarker, setSequenceInOut, setWorkArea, selectClip.",
        "Generate a proposal for review. The panel applies it only after the user presses the apply button.",
        "Keep the result short and useful for a shorts editor."
      ],
      mode: options && options.mode ? options.mode : "reviewMarkers",
      sequenceSummary: {
        name: scan && scan.sequenceName ? scan.sequenceName : "",
        sequenceID: scan && scan.sequenceID ? scan.sequenceID : "",
        timebase: scan && scan.sequenceTimebase ? scan.sequenceTimebase : "",
        end: scan && scan.sequenceEnd !== undefined ? scan.sequenceEnd : "",
        clipCount: scan && scan.clipCount ? scan.clipCount : 0,
        captionCount: scan && scan.captions ? scan.captions.length : 0,
        captionSource: scan && scan.captionSource ? scan.captionSource : "none"
      },
      tracks: {
        video: autoEditTrackPromptData(sequence.videoTracks, "video"),
        audio: autoEditTrackPromptData(sequence.audioTracks, "audio")
      },
      captions: (scan && scan.captions ? scan.captions : []).slice(0, 160).map(function (caption, index) {
        return {
          index: caption.index || index + 1,
          timeRange: { start: Number(caption.start || 0), end: Number(caption.end || caption.start || 0) },
          captionText: String(caption.text || "")
        };
      }),
      outputSchema: {
        summary: "짧은 한국어 편집 요약",
        warnings: ["주의할 점"],
        actions: [
          { type: "addSequenceMarker", time: 12.3, name: "컷 후보", comments: "이 구간을 짧게 유지", duration: 0.2 },
          { type: "setWorkArea", start: 0, end: 45, enabled: true },
          { type: "selectClip", mediaType: "video", trackIndex: 0, clipIndex: 0, selected: true }
        ]
      }
    };
    return "Analyze the active Premiere Pro sequence and return an auto-edit proposal.\n" + JSON.stringify(payload, null, 2);
  }

  function extractAutoEditJson(text) {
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

  function autoEditBoundedText(value, fallback, limit) {
    var text = trimText(value || "");
    return (text || fallback || "").slice(0, limit || 200);
  }

  function autoEditBoundedTime(value, fallback, maxEnd) {
    var time = Number(value !== undefined && value !== null ? value : fallback);
    if (isNaN(time) || time < 0) {
      throw new Error("Codex CLI가 잘못된 시간을 반환했습니다.");
    }
    if (maxEnd && time > maxEnd + 1) {
      throw new Error("Codex CLI가 시퀀스 범위를 벗어난 시간을 반환했습니다.");
    }
    return Math.round(time * 1000) / 1000;
  }

  function validateAutoEditProposal(output, scan) {
    var sourceActions = output && Array.isArray(output.actions) ? output.actions : [];
    var warnings = output && Array.isArray(output.warnings) ? output.warnings : [];
    var actions = [];
    var maxEnd = autoEditSequenceEnd(scan);
    var i;
    var action;
    var type;
    var start;
    var end;
    var clip;
    if (sourceActions.length > AUTO_EDIT_MAX_ACTIONS) {
      throw new Error("Codex CLI가 너무 많은 액션을 반환했습니다.");
    }
    for (i = 0; i < sourceActions.length; i += 1) {
      action = sourceActions[i] || {};
      type = String(action.type || "");
      if (type === "addSequenceMarker") {
        actions.push({
          type: "addSequenceMarker",
          time: autoEditBoundedTime(action.time !== undefined ? action.time : action.start, 0, maxEnd),
          name: autoEditBoundedText(action.name, "Auto edit", 80),
          comments: autoEditBoundedText(action.comments || action.reason, "", 500),
          duration: Math.max(0, Math.min(30, Number(action.duration || 0) || 0))
        });
      } else if (type === "setSequenceInOut") {
        start = autoEditBoundedTime(action.inPoint !== undefined ? action.inPoint : action.start, 0, maxEnd);
        end = autoEditBoundedTime(action.outPoint !== undefined ? action.outPoint : action.end, start, maxEnd);
        if (end <= start) {
          throw new Error("Codex CLI가 잘못된 In/Out 범위를 반환했습니다.");
        }
        actions.push({ type: "setSequenceInOut", inPoint: start, outPoint: end });
      } else if (type === "setWorkArea") {
        start = autoEditBoundedTime(action.start !== undefined ? action.start : action.inPoint, 0, maxEnd);
        end = autoEditBoundedTime(action.end !== undefined ? action.end : action.outPoint, start, maxEnd);
        if (end <= start) {
          throw new Error("Codex CLI가 잘못된 작업 영역을 반환했습니다.");
        }
        actions.push({ type: "setWorkArea", start: start, end: end, enabled: action.enabled !== false });
      } else if (type === "selectClip") {
        clip = autoEditFindClipInContext(scan && scan.context ? scan.context : null, action);
        if (!clip || !autoEditClipExists(scan, action)) {
          throw new Error("Codex CLI가 존재하지 않는 클립을 참조했습니다.");
        }
        actions.push({
          type: "selectClip",
          mediaType: action.mediaType === "audio" ? "audio" : "video",
          trackIndex: Number(action.trackIndex || 0),
          clipIndex: Number(action.clipIndex || 0),
          clipSnapshot: autoEditClipSnapshot(clip),
          selected: action.selected !== false
        });
      } else {
        throw new Error("Codex CLI가 지원하지 않는 액션을 반환했습니다: " + type);
      }
    }
    return {
      summary: autoEditBoundedText(output && output.summary, "자동 편집 제안이 생성되었습니다.", 500),
      warnings: warnings.slice(0, 8).map(function (warning) { return autoEditBoundedText(warning, "", 220); }).filter(Boolean),
      actions: actions,
      sequenceKey: scan && scan.sequenceKey ? scan.sequenceKey : "",
      sequenceName: scan && scan.sequenceName ? scan.sequenceName : "",
      mode: autoEditMode()
    };
  }

  function autoEditCodexRootPath() {
    var root;
    var dir;
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    root = agentLocalRoot();
    if (!root) {
      return "";
    }
    dir = node.path.join(root, "auto-edit", "codex");
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function autoEditCodexWorkspacePath() {
    var root = autoEditCodexRootPath();
    var dir;
    if (!root || !node.fs || !node.path) {
      return "";
    }
    dir = node.path.join(root, "workspace");
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function autoEditCodexSchemaPath() {
    var root = autoEditCodexRootPath();
    var schemaPath;
    var schema;
    if (!root || !node.fs || !node.path) {
      return "";
    }
    schemaPath = node.path.join(root, "auto-edit-proposal.schema.json");
    schema = {
      type: "object",
      additionalProperties: false,
      required: ["summary", "actions"],
      properties: {
        summary: { type: "string" },
        warnings: {
          type: "array",
          items: { type: "string" },
          maxItems: 8
        },
        actions: {
          type: "array",
          maxItems: AUTO_EDIT_MAX_ACTIONS,
          items: {
            oneOf: [
              {
                type: "object",
                additionalProperties: false,
                required: ["type", "time", "name"],
                properties: {
                  type: { const: "addSequenceMarker" },
                  time: { type: "number", minimum: 0 },
                  name: { type: "string" },
                  comments: { type: "string" },
                  reason: { type: "string" },
                  duration: { type: "number", minimum: 0, maximum: 30 }
                }
              },
              {
                type: "object",
                additionalProperties: false,
                required: ["type", "start", "end"],
                properties: {
                  type: { const: "setWorkArea" },
                  start: { type: "number", minimum: 0 },
                  end: { type: "number", minimum: 0 },
                  enabled: { type: "boolean" }
                }
              },
              {
                type: "object",
                additionalProperties: false,
                required: ["type", "inPoint", "outPoint"],
                properties: {
                  type: { const: "setSequenceInOut" },
                  inPoint: { type: "number", minimum: 0 },
                  outPoint: { type: "number", minimum: 0 }
                }
              },
              {
                type: "object",
                additionalProperties: false,
                required: ["type", "mediaType", "trackIndex", "clipIndex"],
                properties: {
                  type: { const: "selectClip" },
                  mediaType: { enum: ["video", "audio"] },
                  trackIndex: { type: "integer", minimum: 0 },
                  clipIndex: { type: "integer", minimum: 0 },
                  selected: { type: "boolean" }
                }
              }
            ]
          }
        }
      }
    };
    node.fs.writeFileSync(schemaPath, JSON.stringify(schema, null, 2), "utf8");
    return schemaPath;
  }

  async function generateAutoEditProposal() {
    var runner;
    var prompt;
    var outputPath;
    var runResult;
    var output;
    var workspacePath;
    var schemaPath;
    if (state.autoEditBusy) {
      return;
    }
    if (!state.autoEditScan) {
      setAutoEditStatus("먼저 시퀀스 분석을 실행하세요.", true);
      return;
    }
    if (!autoEditScanValidatedForSelection()) {
      setAutoEditStatus("선택한 시퀀스를 다시 분석한 뒤 제안을 생성하세요.", true);
      renderAutoEditPanel();
      return;
    }
    if (!state.autoEditScan.captions || !state.autoEditScan.captions.length) {
      setAutoEditStatus("자막 없이 클립 구조와 타이밍만으로 제안을 생성합니다.");
    }
    runner = findCodexRunner();
    if (!runner || !runner.command) {
      state.autoEditProposal = null;
      setAutoEditStatus("Codex CLI 확인 필요: codex 명령을 찾지 못했습니다.", true);
      renderAutoEditPanel();
      return;
    }
    try {
      workspacePath = autoEditCodexWorkspacePath();
      schemaPath = autoEditCodexSchemaPath();
    } catch (setupError) {
      state.autoEditProposal = null;
      setAutoEditStatus(errorMessage(setupError), true);
      renderAutoEditPanel();
      return;
    }
    if (!workspacePath || !schemaPath) {
      state.autoEditProposal = null;
      setAutoEditStatus("Codex CLI 실행 격리 폴더를 준비하지 못했습니다.", true);
      renderAutoEditPanel();
      return;
    }
    prompt = buildAutoEditCodexPrompt(state.autoEditScan, { mode: autoEditMode() });
    outputPath = subtitleCodexLastMessagePath();
    setAutoEditBusy(true);
    setAutoEditStatus("Codex CLI로 자동 편집 제안을 생성하는 중입니다.");
    try {
      runResult = await runCodexCli(runner, prompt, {
        cwd: workspacePath,
        outputSchema: schemaPath,
        ignoreUserConfig: true,
        outputFile: outputPath,
        softTimeoutMs: SUBTITLE_CODEX_TIMEOUT_MS,
        timeoutMs: SUBTITLE_CODEX_HARD_TIMEOUT_MS,
        onSoftTimeout: function () {
          setAutoEditStatus("Codex 분석이 예상보다 오래 걸리고 있습니다. 완료 파일을 기다립니다.");
        }
      });
      output = extractAutoEditJson(readCodexOutputText(runResult, outputPath));
      state.autoEditProposal = validateAutoEditProposal(output, state.autoEditScan);
      state.autoEditLastResult = null;
      setAutoEditStatus("자동 편집 제안 생성 완료: 액션 " + String(state.autoEditProposal.actions.length) + "개");
    } catch (error) {
      state.autoEditProposal = null;
      setAutoEditStatus(subtitleCodexErrorMessage ? subtitleCodexErrorMessage(error) : errorMessage(error), true);
    } finally {
      setAutoEditBusy(false);
      renderAutoEditPanel();
    }
  }

  async function applyAutoEditProposal() {
    var raw;
    var result;
    var contextRaw;
    var contextResult;
    if (state.autoEditBusy || !state.autoEditProposal || !(state.autoEditProposal.actions || []).length) {
      return;
    }
    if (!autoEditScanValidatedForSelection()) {
      setAutoEditStatus("선택한 시퀀스를 다시 분석한 뒤 적용하세요.", true);
      renderAutoEditPanel();
      return;
    }
    setAutoEditBusy(true);
    setAutoEditStatus("현재 시퀀스가 분석 시점과 같은지 확인하는 중입니다.");
    try {
      contextRaw = await hostJsonCall("getContext", {}, HOST_SEEK_TIMEOUT_MS);
      contextResult = parseHostResult(contextRaw);
      if (!contextResult || !contextResult.ok) {
        throw new Error("활성 시퀀스가 분석 이후 변경되었습니다. 다시 분석하세요.");
      }
      setAutoEditStatus("Premiere 시퀀스에 검토된 액션을 적용하는 중입니다.");
      autoEditValidateLiveContext(state.autoEditScan, state.autoEditProposal, contextResult.data || {});
      await autoEditValidateLiveCaptions(state.autoEditScan, contextResult.data || {});
      raw = await hostJsonCall("applyAutoEditActions", {
        sequenceKey: state.autoEditScan.sequenceKey,
        actions: state.autoEditProposal.actions
      }, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        throw new Error(result && result.error ? result.error : "자동 편집 적용에 실패했습니다.");
      }
      state.autoEditLastResult = result.data || {};
      state.autoEditProposal = null;
      if (Number(state.autoEditLastResult.failed || 0) > 0) {
        setAutoEditStatus("자동 편집 일부 실패: 성공 " + String(state.autoEditLastResult.applied || 0) + "개, 실패 " + String(state.autoEditLastResult.failed || 0) + "개", true);
      } else {
        setAutoEditStatus("자동 편집 적용 완료: " + String(state.autoEditLastResult.applied || 0) + "개 액션");
      }
    } catch (error) {
      state.autoEditLastResult = null;
      state.autoEditProposal = null;
      setAutoEditStatus(errorMessage(error), true);
    } finally {
      setAutoEditBusy(false);
      renderAutoEditProposal();
      refreshAutoEditActionAvailability();
    }
  }

  function renderAutoEditProposal() {
    var proposal = state.autoEditProposal;
    var scan = state.autoEditScan;
    var actions = proposal && proposal.actions ? proposal.actions : [];
    var list = els.autoEditActionList;
    var i;
    var row;
    var title;
    var meta;
    if (els.autoEditSequenceSummary) {
      if (scan) {
        els.autoEditSequenceSummary.textContent = String(scan.sequenceName || "활성 시퀀스") + " · 클립 " + String(scan.clipCount || 0) + "개 · 자막 " + String((scan.captions || []).length) + "개 · " + String(scan.captionSource || "자막 없음");
      } else {
        els.autoEditSequenceSummary.textContent = "아직 분석된 시퀀스가 없습니다.";
      }
    }
    if (els.autoEditProposalSummary) {
      if (proposal) {
        els.autoEditProposalSummary.textContent = proposal.summary + " · 적용 액션 " + String(actions.length) + "개";
      } else if (state.autoEditLastResult) {
        els.autoEditProposalSummary.textContent = "마지막 적용: 성공 " + String(state.autoEditLastResult.applied || 0) + "개, 실패 " + String(state.autoEditLastResult.failed || 0) + "개";
      } else {
        els.autoEditProposalSummary.textContent = "제안 생성 후 적용할 액션을 확인할 수 있습니다.";
      }
    }
    if (!list) {
      return;
    }
    while (list.firstChild) {
      list.removeChild(list.firstChild);
    }
    list.classList.toggle("empty", !actions.length);
    if (!actions.length) {
      list.textContent = "적용할 액션이 없습니다.";
      return;
    }
    for (i = 0; i < actions.length; i += 1) {
      row = document.createElement("div");
      row.className = "silence-row auto-edit-action-row";
      title = document.createElement("strong");
      meta = document.createElement("span");
      title.textContent = autoEditActionTitle(actions[i], i);
      meta.textContent = autoEditActionMeta(actions[i]);
      row.appendChild(title);
      row.appendChild(meta);
      list.appendChild(row);
    }
  }

  function autoEditActionTitle(action, index) {
    if (action.type === "addSequenceMarker") {
      return String(index + 1) + ". 마커: " + String(action.name || "Auto edit");
    }
    if (action.type === "setSequenceInOut") {
      return String(index + 1) + ". In/Out 설정";
    }
    if (action.type === "setWorkArea") {
      return String(index + 1) + ". 작업 영역 설정";
    }
    if (action.type === "selectClip") {
      return String(index + 1) + ". 클립 선택";
    }
    return String(index + 1) + ". " + String(action.type || "action");
  }

  function autoEditActionMeta(action) {
    if (action.type === "addSequenceMarker") {
      return "time " + String(action.time || 0) + "s";
    }
    if (action.type === "setSequenceInOut") {
      return String(action.inPoint || 0) + "s - " + String(action.outPoint || 0) + "s";
    }
    if (action.type === "setWorkArea") {
      return String(action.start || 0) + "s - " + String(action.end || 0) + "s";
    }
    if (action.type === "selectClip") {
      return String(action.mediaType || "video") + " V/A" + String(Number(action.trackIndex || 0) + 1) + " #" + String(Number(action.clipIndex || 0) + 1);
    }
    return "";
  }

  function renderAutoEditPanel() {
    var scan = state.autoEditScan;
    var runner = findCodexRunner();
    renderAutoEditSequenceGate();
    if (els.autoEditStateLabel) {
      els.autoEditStateLabel.textContent = autoEditStateLabel();
    }
    if (els.autoEditSequenceName) {
      els.autoEditSequenceName.textContent = scan && scan.sequenceName ? scan.sequenceName : "-";
    }
    if (els.autoEditClipCount) {
      els.autoEditClipCount.textContent = scan ? String(scan.clipCount || 0) : "-";
    }
    if (els.autoEditCaptionCount) {
      els.autoEditCaptionCount.textContent = scan ? String((scan.captions || []).length) : "-";
    }
    if (els.autoEditCodexStatus) {
      els.autoEditCodexStatus.textContent = runner && runner.command ? runner.label || "codex" : "확인 필요";
    }
    renderAutoEditProposal();
    refreshAutoEditActionAvailability();
  }

  function setFrameAiThumbnailStatus(text, isError) {
    state.frameAiThumbnailStatusText = text || "";
    state.frameAiThumbnailStatusError = !!isError;
    renderFrameAiThumbnailSummary();
  }

  function compactInsightTextList(value, limit) {
    var source = Array.isArray(value) ? value : [];
    var result = [];
    var seen = {};
    var i;
    var text;
    for (i = 0; i < source.length; i += 1) {
      text = trimText(source[i]);
      if (!text || seen[text]) {
        continue;
      }
      seen[text] = true;
      result.push(text);
      if (result.length >= (limit || 8)) {
        break;
      }
    }
    return result;
  }

  function subtitleInsightFromEntries(entries, options) {
    var source = (entries || []).filter(function (entry) {
      return !!trimText(entry && entry.text);
    });
    var sequenceName = trimText(options && options.sequenceName ? options.sequenceName : "");
    var texts = source.map(function (entry) { return trimText(entry.text); });
    var joined = texts.join(" ");
    var keyPoints = [];
    var keywords;
    var titleBase;
    if (texts[0]) {
      keyPoints.push(texts[0].slice(0, 120));
    }
    if (texts.length > 2) {
      keyPoints.push(texts[Math.floor(texts.length / 2)].slice(0, 120));
    }
    if (texts.length > 1) {
      keyPoints.push(texts[texts.length - 1].slice(0, 120));
    }
    keywords = compactInsightTextList(joined.split(/[\s,./!?()"'“”‘’·]+/).filter(function (word) {
      return trimText(word).length >= 2;
    }), 12);
    titleBase = sequenceName || (texts[0] ? texts[0].slice(0, 28) : "활성 자막");
    return {
      recommendedTitles: compactInsightTextList([
        titleBase,
        keywords.slice(0, 4).join(" "),
        texts[0] ? texts[0].slice(0, 42) : ""
      ], 5),
      descriptionSummary: joined.slice(0, 520),
      keywords: keywords,
      keyPoints: compactInsightTextList(keyPoints, 6)
    };
  }

  function renderFrameAiThumbnailSummary() {
    var box = els.frameAiThumbnailSummary;
    var insight = state.frameAiThumbnailSubtitleInsight || null;
    var title;
    var meta;
    var tags;
    var i;
    if (!box) {
      return;
    }
    box.innerHTML = "";
    box.classList.toggle("error-text", !!state.frameAiThumbnailStatusError);
    box.classList.toggle("empty", !insight);
    if (!insight) {
      box.textContent = state.frameAiThumbnailStatusText || "현재 활성 자막을 반영하면 핵심 메시지가 표시됩니다.";
      return;
    }
    title = document.createElement("strong");
    title.textContent = (insight.recommendedTitles && insight.recommendedTitles[0]) || "활성 자막 반영됨";
    meta = document.createElement("span");
    meta.textContent = insight.descriptionSummary || "설명 핵심 없음";
    tags = document.createElement("small");
    tags.textContent = (insight.keywords || []).slice(0, 8).join(" · ");
    box.appendChild(title);
    box.appendChild(meta);
    if (tags.textContent) {
      box.appendChild(tags);
    }
    if (insight.keyPoints && insight.keyPoints.length) {
      for (i = 0; i < Math.min(3, insight.keyPoints.length); i += 1) {
        var point = document.createElement("em");
        point.textContent = insight.keyPoints[i];
        box.appendChild(point);
      }
    }
  }

  async function refreshFrameAiThumbnailSubtitleInsight() {
    var entries;
    var result;
    if (state.subtitleBusy || state.subtitleCodexBusy) {
      return;
    }
    setSubtitleBusy(true);
    setFrameAiThumbnailStatus("현재 활성 자막을 읽는 중입니다.");
    try {
      result = await refreshActiveSubtitleResultForAnalysis("프레임 AI 썸네일");
      entries = subtitleInsightEntries();
      if (!entries.length) {
        throw new Error("활성 시퀀스에서 분석할 자막이 없습니다.");
      }
      state.frameAiThumbnailSubtitleInsight = subtitleInsightFromEntries(entries, {
        sequenceName: result && result.target ? result.target.sequenceName : ""
      });
      setFrameAiThumbnailStatus("활성 자막 " + String(entries.length) + "개를 썸네일 요청에 반영했습니다.");
    } catch (error) {
      state.frameAiThumbnailSubtitleInsight = null;
      setFrameAiThumbnailStatus("자막 반영 실패: " + errorMessage(error), true);
    } finally {
      setSubtitleBusy(false);
      refreshFrameAiActionAvailability();
    }
  }

  async function generateFrameAiThumbnailImage() {
    var referenceUrl = frameAiThumbnailReferenceUrl();
    var userRequest = frameAiThumbnailUserRequest();
    var reference;
    var entries;
    var result;
    var thumbnailRequest;
    if (state.frameAiBusy || state.frameAiGenerating) {
      return;
    }
    if (!isLikelyYouTubeUrl(referenceUrl)) {
      setFrameAiThumbnailStatus("레퍼런스 유튜브 링크를 확인하세요.", true);
      refreshFrameAiActionAvailability();
      return;
    }
    if (!userRequest) {
      setFrameAiThumbnailStatus("썸네일 요청 내용을 입력하세요.", true);
      refreshFrameAiActionAvailability();
      return;
    }
    reference = frameAiThumbnailReferenceFromUrl(referenceUrl);
    if (!reference.videoId) {
      setFrameAiThumbnailStatus("레퍼런스 유튜브 링크에서 영상 ID를 찾지 못했습니다.", true);
      refreshFrameAiActionAvailability();
      return;
    }
    if (!state.frameAiSource || !state.frameAiSource.sourceFramePath) {
      try {
        setFrameAiThumbnailStatus("현재 프레임을 자동으로 가져오는 중입니다.");
        await captureFrameAiSourceImage();
      } catch (captureError) {
        setFrameAiThumbnailStatus("현재 프레임 가져오기 실패: " + errorMessage(captureError), true);
        refreshFrameAiActionAvailability();
        return;
      }
      if (!state.frameAiSource || !state.frameAiSource.sourceFramePath) {
        setFrameAiThumbnailStatus("현재 프레임을 가져오지 못했습니다. Premiere 타임라인의 playhead를 확인하세요.", true);
        refreshFrameAiActionAvailability();
        return;
      }
    }
    try {
      setFrameAiThumbnailStatus("레퍼런스 영상 썸네일을 가져오는 중입니다.");
      reference = await prepareFrameAiThumbnailReference(reference);
      if (reference.downloadError) {
        setFrameAiThumbnailStatus("레퍼런스 썸네일 로컬 저장은 실패했습니다. 원본 썸네일 URL로 계속 진행합니다.");
      }
    } catch (referenceError) {
      reference.downloadError = errorMessage(referenceError);
      setFrameAiThumbnailStatus("레퍼런스 썸네일 로컬 저장은 실패했습니다. 원본 썸네일 URL로 계속 진행합니다.");
    }
    try {
      setSubtitleBusy(true);
      setFrameAiThumbnailStatus("최신 활성 자막을 다시 반영하는 중입니다.");
      result = await refreshActiveSubtitleResultForAnalysis("프레임 AI 썸네일");
      entries = subtitleInsightEntries();
      if (!entries.length) {
        throw new Error("활성 시퀀스에서 분석할 자막이 없습니다.");
      }
      state.frameAiThumbnailSubtitleInsight = subtitleInsightFromEntries(entries, {
        sequenceName: result && result.target ? result.target.sequenceName : ""
      });
      thumbnailRequest = codexAdapter.buildThumbnailUserRequest({
        referenceUrl: reference.videoUrl || referenceUrl,
        referenceVideoId: reference.videoId,
        referenceThumbnailUrl: reference.thumbnailUrl,
        referenceThumbnailPath: reference.thumbnailPath,
        referenceThumbnailCandidates: reference.thumbnailCandidates,
        referenceThumbnailDownloadError: reference.downloadError,
        userRequest: userRequest,
        subtitleInsight: state.frameAiThumbnailSubtitleInsight
      });
      setFrameAiThumbnailStatus("최신 자막을 반영한 썸네일 생성 요청을 실행합니다.");
    } catch (error) {
      state.frameAiThumbnailSubtitleInsight = null;
      setFrameAiThumbnailStatus("썸네일 생성 준비 실패: " + errorMessage(error), true);
      setSubtitleBusy(false);
      refreshFrameAiActionAvailability();
      return;
    }
    setSubtitleBusy(false);
    if (els.frameAiPromptInput) {
      els.frameAiPromptInput.value = thumbnailRequest;
    }
    await generateFrameAiImageWithRequest(thumbnailRequest, {
      referenceUrl: reference.videoUrl || referenceUrl,
      referenceVideoId: reference.videoId,
      referenceThumbnailUrl: reference.thumbnailUrl,
      referenceThumbnailPath: reference.thumbnailPath,
      referenceThumbnailCandidates: reference.thumbnailCandidates,
      referenceThumbnailDownloadError: reference.downloadError
    });
  }

  function frameAiStageKey() {
    if (state.frameAiStage === "failed") {
      return "failed";
    }
    if (state.frameAiBusy) {
      return "busy";
    }
    if (state.frameAiGenerating) {
      return "generating";
    }
    if (state.frameAiGenerated && state.frameAiGenerated.outputPath) {
      return "readyToAdd";
    }
    if (state.frameAiStage === "done") {
      return "done";
    }
    if (state.frameAiPendingOutput && state.frameAiPendingOutput.outputPath) {
      return "verify";
    }
    if (state.frameAiSource && state.frameAiSource.sourceFramePath) {
      return "readyToGenerate";
    }
    return "capture";
  }

  function updateFrameAiPrimaryAction(request) {
    var action = frameAiStageKey();
    if (els.captureFrameAiSourceButton) {
      els.captureFrameAiSourceButton.classList.toggle("primary-action", action === "capture");
    }
    if (els.generateFrameAiImageButton) {
      els.generateFrameAiImageButton.classList.toggle("primary-action", action === "readyToGenerate");
    }
    if (els.addFrameAiImageButton) {
      els.addFrameAiImageButton.classList.toggle("primary-action", action === "readyToAdd");
    }
  }

  function frameAiProgressShouldShow(stageKey) {
    return !!state.frameAiGenerating && (stageKey === "codexImagegen2" || stageKey === "verifyOutput" ||
      stageKey === "import" || stageKey === "timelineAdd");
  }

  function refreshFrameAiProgressVisibility() {
    if (els.frameAiProgress) {
      els.frameAiProgress.hidden = !frameAiProgressShouldShow(state.frameAiStage || "idle");
    }
  }

  function setFrameAiStage(stage, text, options) {
    var stageKey = stage || "idle";
    var meta = FRAME_AI_PROGRESS_META[stageKey] || FRAME_AI_PROGRESS_META.idle;
    var isError = !!(options && options.error) || stageKey === "failed";
    var isComplete = !!(options && options.complete) || stageKey === "done";
    var percent = stageKey === "done" ? 100 : Math.max(0, Math.min(100, Math.round(meta.percent || 0)));
    var label = meta.label || stageKey;
    var message = String(text || meta.text || "");
    state.frameAiStage = stageKey;
    if (els.frameAiProgress) {
      els.frameAiProgress.hidden = !frameAiProgressShouldShow(stageKey);
      if (els.frameAiProgress.style && els.frameAiProgress.style.setProperty) {
        els.frameAiProgress.style.setProperty("--frame-ai-progress", percent + "%");
      }
      els.frameAiProgress.setAttribute("aria-valuenow", String(percent));
      els.frameAiProgress.setAttribute("aria-valuetext", label + " " + percent + "%");
      els.frameAiProgress.classList.toggle("frame-ai-progress-complete", isComplete && !isError);
      els.frameAiProgress.classList.toggle("frame-ai-progress-error", isError);
      els.frameAiProgress.setAttribute("data-frame-ai-state", stageKey);
    }
    if (els.frameAiProgressStage) {
      els.frameAiProgressStage.textContent = label;
    }
    if (els.frameAiProgressText) {
      els.frameAiProgressText.textContent = message;
    }
    refreshFrameAiActionAvailability();
  }

  function setFrameAiStatus(text, isError) {
    if (!els.frameAiStatus) {
      return;
    }
    els.frameAiStatus.textContent = text || "";
    els.frameAiStatus.classList.toggle("error-text", !!isError);
  }

  function ensureFrameAiNodeFs() {
    if (!node.available || !node.path || !node.fs) {
      throw new Error("CEP Node integration is required for current frame AI image files.");
    }
  }

  function frameAiDir(kind) {
    var root;
    var dir;
    ensureFrameAiNodeFs();
    root = agentLocalRoot();
    if (!root) {
      throw new Error("TF agent local folder is unavailable.");
    }
    dir = node.path.join(root, "frame-ai", kind);
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function frameAiSourceDir() {
    return frameAiDir("source");
  }

  function frameAiGeneratedDir() {
    return frameAiDir("generated");
  }

  function frameAiCodexDir() {
    return frameAiDir("codex");
  }

  function frameAiReferenceDir() {
    return frameAiDir("reference");
  }

  function uniqueFrameAiFilePath(dir, prefix, extension) {
    var name = prefix + "-" + pasteTimestamp(new Date()) + "." + extension;
    var uniqueName = fallbackUniqueMediaFileName(name, function (candidate) {
      return node.fs.existsSync(node.path.join(dir, candidate));
    });
    return node.path.join(dir, uniqueName);
  }

  function uniqueFrameAiSourcePath() {
    return uniqueFrameAiFilePath(frameAiSourceDir(), "tf-frame-source", "png");
  }

  function uniqueFrameAiOutputPath() {
    return uniqueFrameAiFilePath(frameAiGeneratedDir(), "tf-frame-imagegen2", "png");
  }

  function uniqueFrameAiResponsePath() {
    return uniqueFrameAiFilePath(frameAiCodexDir(), "tf-frame-imagegen2-response", "json");
  }

  function uniqueFrameAiReferenceThumbnailPath(videoId) {
    var safeVideoId = sanitizeFilePart(String(videoId || "youtube-thumbnail")).slice(0, 64) || "youtube-thumbnail";
    return uniqueFrameAiFilePath(frameAiReferenceDir(), "tf-frame-reference-" + safeVideoId, "jpg");
  }

  function canonicalFrameAiPath(value) {
    var resolved;
    ensureFrameAiNodeFs();
    resolved = node.path.resolve(String(value || ""));
    if (typeof process !== "undefined" && process.platform === "win32") {
      resolved = resolved.toLowerCase();
    }
    return resolved.replace(/[\\\/]+$/, "");
  }

  function isPathInsideDirectory(filePath, dirPath) {
    var file = canonicalFrameAiPath(filePath);
    var dir = canonicalFrameAiPath(dirPath);
    return !!file && !!dir && (file === dir || file.indexOf(dir + node.path.sep) === 0);
  }

  function verifyExistingFrameAiFile(outputPath) {
    var stat;
    ensureFrameAiNodeFs();
    outputPath = normalizePath(outputPath);
    if (!outputPath || !node.fs.existsSync(outputPath)) {
      throw new Error("Frame AI output file was not found: " + outputPath);
    }
    stat = node.fs.statSync(outputPath);
    if (!stat || stat.size <= 0) {
      throw new Error("Frame AI output file is empty: " + outputPath);
    }
    return outputPath;
  }

  function parseFrameAiImagegen2Response(text) {
    var source = String(text || "").trim();
    var start;
    var end;
    if (!source) {
      throw new Error("Codex imagegen2 returned an empty response.");
    }
    try {
      return JSON.parse(source);
    } catch (_) {}
    start = source.indexOf("{");
    end = source.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(source.slice(start, end + 1));
      } catch (_) {}
    }
    throw new Error("Codex imagegen2 response was not valid JSON.");
  }

  function verifyFrameAiImagegen2Output(result, sourceFramePath, expectedOutputPath) {
    var outputPath = normalizePath(result && result.outputPath ? result.outputPath : expectedOutputPath);
    var notes = result && Array.isArray(result.notes) ? result.notes : [];
    var promptUsed = String(result && result.promptUsed ? result.promptUsed : "");
    sourceFramePath = normalizePath(result && result.sourceFramePath ? result.sourceFramePath : sourceFramePath);
    if (!result || result.ok !== true) {
      throw new Error(notes.length ? notes.join(" / ") : "Codex imagegen2 did not report success.");
    }
    if (!outputPath) {
      throw new Error("Codex imagegen2 did not return outputPath.");
    }
    if (!isPathInsideDirectory(outputPath, frameAiGeneratedDir())) {
      throw new Error("Codex imagegen2 outputPath is outside TF agent frame-ai/generated: " + outputPath);
    }
    if (outputPath === sourceFramePath || canonicalFrameAiPath(outputPath) === canonicalFrameAiPath(sourceFramePath)) {
      throw new Error("Codex imagegen2 outputPath must be different from sourceFramePath.");
    }
    outputPath = verifyExistingFrameAiFile(outputPath);
    return {
      ok: true,
      outputPath: outputPath,
      sourceFramePath: sourceFramePath,
      promptUsed: promptUsed,
      notes: notes,
      expectedOutputPath: normalizePath(expectedOutputPath)
    };
  }

  function frameAiPreviewMeta(filePath) {
    var stat;
    var pathText = normalizePath(filePath);
    var parts = [];
    if (!pathText) {
      return "";
    }
    parts.push(libraryBaseName(pathText));
    try {
      if (!node.fs || !node.fs.statSync) {
        throw new Error("fs unavailable");
      }
      stat = node.fs.statSync(pathText);
      if (stat && stat.size > 0) {
        parts.push(formatBytes(stat.size));
      }
    } catch (_) {}
    return parts.filter(Boolean).join(" · ");
  }

  function frameAiPreviewPath(kind) {
    if (kind === "source") {
      return normalizePath(state.frameAiSource && (state.frameAiSource.sourceFramePath || state.frameAiSource.path));
    }
    if (kind === "generated") {
      return normalizePath(state.frameAiGenerated && (state.frameAiGenerated.outputPath || state.frameAiGenerated.path));
    }
    return "";
  }

  function openFrameAiImagePreview(kind) {
    var pathText = frameAiPreviewPath(kind);
    var title = kind === "source" ? "원본 프레임 확대 보기" : "생성 결과 확대 보기";
    if (!pathText || !els.pasteImagePreviewModal || !els.pasteImagePreviewImage) {
      return;
    }
    if (els.pasteImagePreviewTitle) {
      els.pasteImagePreviewTitle.textContent = title;
    }
    if (els.pasteImagePreviewMeta) {
      els.pasteImagePreviewMeta.textContent = frameAiPreviewMeta(pathText);
    }
    els.pasteImagePreviewImage.src = localFileUrl(pathText);
    els.pasteImagePreviewImage.alt = title;
    els.pasteImagePreviewModal.hidden = false;
    setTimeout(function () {
      try {
        if (els.closePasteImagePreviewButton) {
          els.closePasteImagePreviewButton.focus();
        }
      } catch (_) {}
    }, 0);
  }

  function renderFrameAiPreview(image, filePath) {
    var shell;
    var empty;
    var button;
    if (!image) {
      return;
    }
    shell = image.parentNode && image.parentNode.classList ? image.parentNode : null;
    empty = shell ? shell.querySelector(".frame-ai-preview-empty") : null;
    button = shell ? shell.querySelector(".frame-ai-preview-zoom") : null;
    if (!image.getAttribute("data-frame-ai-error-bound")) {
      image.setAttribute("data-frame-ai-error-bound", "1");
      image.onerror = function () {
        image.removeAttribute("src");
        image.hidden = true;
        if (button) {
          button.disabled = true;
          button.hidden = true;
          button.removeAttribute("data-frame-ai-preview-path");
        }
        if (shell && shell.classList) {
          shell.classList.remove("has-image", "is-empty");
          shell.classList.add("is-error");
        }
        if (empty) {
          empty.innerHTML = "<strong>미리보기 오류</strong><span>이미지 파일을 열 수 없습니다.</span>";
        }
      };
    }
    if (filePath) {
      if (empty) {
        empty.innerHTML = "<strong>불러오는 중</strong><span>이미지를 준비하고 있습니다.</span>";
      }
      if (shell && shell.classList) {
        shell.classList.remove("is-empty", "is-error");
        shell.classList.add("has-image");
      }
      if (button) {
        button.disabled = false;
        button.hidden = false;
        button.setAttribute("data-frame-ai-preview-path", normalizePath(filePath));
      }
      image.hidden = false;
      image.src = localFileUrl(filePath);
    } else {
      image.removeAttribute("src");
      image.hidden = true;
      if (button) {
        button.disabled = true;
        button.hidden = true;
        button.removeAttribute("data-frame-ai-preview-path");
      }
      if (shell && shell.classList) {
        shell.classList.remove("has-image", "is-error");
        shell.classList.add("is-empty");
      }
    }
  }

  function setFrameAiGeneratedFolderStatus(text, isError) {
    setFrameAiStatus(text, isError);
    setFrameAiThumbnailStatus(text, isError);
  }

  function openFrameAiGeneratedFolder() {
    var generatedPath = normalizePath(state.frameAiGenerated && (state.frameAiGenerated.outputPath || state.frameAiGenerated.path));
    var folderPath;
    var stat;
    var child;
    if (!generatedPath) {
      setFrameAiGeneratedFolderStatus("저장된 Frame AI 이미지 경로가 없습니다.", true);
      refreshFrameAiActionAvailability();
      return;
    }
    if (!node.available || !node.childProcess || !node.path || !node.fs) {
      setFrameAiGeneratedFolderStatus("CEP Node 연동을 사용할 수 없어 저장 폴더를 열 수 없습니다.", true);
      return;
    }
    try {
      if (!node.fs.existsSync(generatedPath)) {
        throw new Error("파일을 찾을 수 없습니다: " + generatedPath);
      }
      stat = node.fs.statSync(generatedPath);
      folderPath = stat && stat.isDirectory && stat.isDirectory() ? generatedPath : node.path.dirname(generatedPath);
      if (!folderPath || !node.fs.existsSync(folderPath)) {
        throw new Error("저장 폴더를 찾을 수 없습니다: " + folderPath);
      }
      if (typeof process !== "undefined" && process.platform === "win32") {
        child = node.childProcess.spawn("explorer.exe", [folderPath], { detached: true, stdio: "ignore", windowsHide: false });
      } else if (typeof process !== "undefined" && process.platform === "darwin") {
        child = node.childProcess.spawn("open", [folderPath], { detached: true, stdio: "ignore" });
      } else {
        child = node.childProcess.spawn("xdg-open", [folderPath], { detached: true, stdio: "ignore" });
      }
      if (child && child.unref) {
        child.unref();
      }
      setFrameAiGeneratedFolderStatus("Frame AI 이미지 저장 폴더를 열었습니다.");
    } catch (error) {
      setFrameAiGeneratedFolderStatus("저장 폴더를 열지 못했습니다: " + errorMessage(error), true);
    }
  }

  function renderFrameAiPanel() {
    var source = state.frameAiSource || {};
    var generated = state.frameAiGenerated || {};
    renderFrameAiPreview(els.frameAiSourcePreview, source.sourceFramePath || source.path || "");
    renderFrameAiPreview(els.frameAiGeneratedPreview, generated.outputPath || generated.path || "");
    renderFrameAiPreview(els.frameAiThumbnailGeneratedPreview, generated.outputPath || generated.path || "");
    renderFrameAiThumbnailSummary();
    if (!source.sourceFramePath && !state.frameAiBusy && state.frameAiStage === "idle") {
      setFrameAiStatus("현재 프레임을 캡처하고 imagegen2 결과를 new image asset으로 추가합니다. Source clips are not overwrite targets.", false);
    }
    refreshFrameAiActionAvailability();
  }

  function frameAiAutoAddEnabled() {
    return !els.frameAiAutoAddCheck || els.frameAiAutoAddCheck.checked !== false;
  }

  function sameFrameAiPath(left, right) {
    if (!left || !right) {
      return false;
    }
    try {
      return canonicalFrameAiPath(left) === canonicalFrameAiPath(right);
    } catch (_) {
      return normalizePath(left) === normalizePath(right);
    }
  }

  function frameAiOutputAlreadyAutoAdded(outputPath) {
    return !!(outputPath && state.frameAiAutoAddedOutputPath && sameFrameAiPath(outputPath, state.frameAiAutoAddedOutputPath));
  }

  function frameAiThumbnailReferenceUrl() {
    return trimText(els.frameAiThumbnailReferenceUrlInput ? els.frameAiThumbnailReferenceUrlInput.value : "");
  }

  function frameAiThumbnailUserRequest() {
    return trimText(els.frameAiThumbnailPromptInput ? els.frameAiThumbnailPromptInput.value : "");
  }

  function youtubeVideoIdFromUrl(value) {
    var text = trimText(value || "");
    var parsed;
    var host;
    var parts;
    var videoId = "";
    if (!text) {
      return "";
    }
    try {
      parsed = new URL(text);
    } catch (_) {
      return "";
    }
    host = String(parsed.hostname || "").replace(/^www\./i, "").toLowerCase();
    parts = String(parsed.pathname || "").split("/").filter(function (part) {
      return !!part;
    });
    if (host === "youtu.be") {
      videoId = parts[0] || "";
    } else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com" || /\.youtube\.com$/i.test(host)) {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v") || "";
      } else if ((parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") && parts[1]) {
        videoId = parts[1];
      }
    }
    videoId = String(videoId || "").replace(/[?#&].*$/, "").trim();
    return /^[A-Za-z0-9_-]{6,}$/.test(videoId) ? videoId : "";
  }

  function youtubeThumbnailCandidates(videoId) {
    var id = String(videoId || "").trim();
    if (!id) {
      return [];
    }
    return [
      "https://i.ytimg.com/vi/" + id + "/maxresdefault.jpg",
      "https://i.ytimg.com/vi/" + id + "/sddefault.jpg",
      "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
      "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg"
    ];
  }

  function frameAiThumbnailReferenceFromUrl(referenceUrl) {
    var videoId = youtubeVideoIdFromUrl(referenceUrl);
    var candidates = youtubeThumbnailCandidates(videoId);
    return {
      videoUrl: trimText(referenceUrl || ""),
      videoId: videoId,
      thumbnailUrl: candidates[0] || "",
      thumbnailPath: "",
      thumbnailCandidates: candidates,
      downloadError: ""
    };
  }

  async function prepareFrameAiThumbnailReference(reference) {
    var prepared = Object.assign({}, reference || {});
    var candidates = Array.isArray(prepared.thumbnailCandidates) ? prepared.thumbnailCandidates : [];
    var errors = [];
    var i;
    var candidateUrl;
    var targetPath;
    if (!prepared.videoId || !candidates.length) {
      return prepared;
    }
    if (!node.available || !node.fs || !node.path) {
      prepared.downloadError = "CEP Node integration is unavailable; using reference thumbnail URL only.";
      return prepared;
    }
    for (i = 0; i < candidates.length; i += 1) {
      candidateUrl = candidates[i];
      targetPath = uniqueFrameAiReferenceThumbnailPath(prepared.videoId);
      try {
        await downloadUrlToFile(candidateUrl, targetPath, FRAME_AI_REFERENCE_THUMBNAIL_TIMEOUT_MS);
        prepared.thumbnailUrl = candidateUrl;
        prepared.thumbnailPath = targetPath;
        prepared.downloadError = "";
        return prepared;
      } catch (error) {
        errors.push(candidateUrl + ": " + errorMessage(error));
      }
    }
    prepared.downloadError = errors.join(" | ");
    return prepared;
  }

  function isLikelyYouTubeUrl(value) {
    return !!youtubeVideoIdFromUrl(value);
  }

  function refreshFrameAiActionAvailability() {
    var request = els.frameAiPromptInput ? trimText(els.frameAiPromptInput.value) : "";
    var thumbnailReferenceUrl = frameAiThumbnailReferenceUrl();
    var thumbnailRequest = frameAiThumbnailUserRequest();
    var hasSourceFrame = !!(state.frameAiSource && state.frameAiSource.sourceFramePath);
    var hasThumbnailInsight = !!(state.frameAiThumbnailSubtitleInsight && (
      (state.frameAiThumbnailSubtitleInsight.recommendedTitles || []).length ||
      state.frameAiThumbnailSubtitleInsight.descriptionSummary ||
      (state.frameAiThumbnailSubtitleInsight.keywords || []).length ||
      (state.frameAiThumbnailSubtitleInsight.keyPoints || []).length
    ));
    var isGenerating = !!state.frameAiGenerating;
    var isBusy = !!state.frameAiBusy;
    var pendingPath = state.frameAiPendingOutput && state.frameAiPendingOutput.outputPath;
    var generatedPath = state.frameAiGenerated && state.frameAiGenerated.outputPath;
    var pendingUnverified = !!(pendingPath && !generatedPath);
    if (els.captureFrameAiSourceButton) {
      els.captureFrameAiSourceButton.disabled = isBusy || isGenerating;
      els.captureFrameAiSourceButton.title = isGenerating ? "이미지 생성 중에는 새 프레임을 가져올 수 없습니다." : "현재 playhead 프레임을 가져옵니다.";
    }
    if (els.generateFrameAiImageButton) {
      els.generateFrameAiImageButton.disabled = isBusy || isGenerating || pendingUnverified || !hasSourceFrame || !request;
      els.generateFrameAiImageButton.title = !hasSourceFrame
        ? "먼저 현재 프레임을 가져오세요."
        : (pendingUnverified ? "생성 결과를 자동으로 확인 중입니다." : (!request ? "이미지 수정 요청을 입력하세요." : "imagegen2로 새 이미지를 생성합니다."));
    }
    if (els.addFrameAiImageButton) {
      els.addFrameAiImageButton.disabled = isBusy || isGenerating || !state.frameAiGenerated || !generatedPath;
      els.addFrameAiImageButton.title = generatedPath
        ? "현재 playhead 위치에 생성 이미지를 추가합니다. 이미 추가한 이미지도 다시 넣을 수 있습니다."
        : "검증된 imagegen2 결과가 필요합니다.";
    }
    if (els.refreshFrameAiThumbnailSubtitleButton) {
      els.refreshFrameAiThumbnailSubtitleButton.disabled = isBusy || isGenerating || state.subtitleBusy || state.subtitleCodexBusy || state.hostPremiere === false;
    }
    if (els.generateFrameAiThumbnailButton) {
      els.generateFrameAiThumbnailButton.disabled = isBusy || isGenerating || pendingUnverified || (state.hostPremiere === false && !hasSourceFrame) ||
        !thumbnailRequest || !isLikelyYouTubeUrl(thumbnailReferenceUrl) || !hasThumbnailInsight;
      els.generateFrameAiThumbnailButton.title = pendingUnverified
        ? "생성 결과를 자동으로 확인 중입니다."
        : (!isLikelyYouTubeUrl(thumbnailReferenceUrl)
          ? "레퍼런스 유튜브 링크를 입력하세요."
          : (!thumbnailRequest
            ? "썸네일 요청 내용을 입력하세요."
            : (!hasThumbnailInsight
              ? "현재 활성 자막을 먼저 반영하세요."
              : (hasSourceFrame ? "현재 프레임과 자막을 반영해 썸네일을 생성합니다." : "현재 프레임은 생성 시 자동으로 가져옵니다."))));
    }
    if (els.openFrameAiGeneratedFolderButton) {
      els.openFrameAiGeneratedFolderButton.disabled = isBusy || isGenerating || !generatedPath;
      els.openFrameAiGeneratedFolderButton.title = generatedPath
        ? "생성된 이미지가 저장된 폴더를 엽니다."
        : "생성된 Frame AI 이미지가 아직 없습니다.";
    }
    updateFrameAiPrimaryAction(request);
  }

  function setFrameAiGenerating(isGenerating) {
    state.frameAiGenerating = !!isGenerating;
    if (els.frameAiImagePanel && els.frameAiImagePanel.setAttribute) {
      els.frameAiImagePanel.setAttribute("data-generating", state.frameAiGenerating ? "true" : "false");
    }
    refreshFrameAiProgressVisibility();
    refreshFrameAiActionAvailability();
  }

  async function verifyFrameAiOutputFileReady(sourceFramePath, outputPath, metadata) {
    var firstStat;
    var secondStat;
    sourceFramePath = normalizePath(sourceFramePath || "");
    outputPath = normalizePath(outputPath || "");
    if (!outputPath) {
      throw new Error("Frame AI output path is not ready.");
    }
    if (!isPathInsideDirectory(outputPath, frameAiGeneratedDir())) {
      throw new Error("Frame AI output path is outside TF agent frame-ai/generated: " + outputPath);
    }
    if (outputPath === sourceFramePath || canonicalFrameAiPath(outputPath) === canonicalFrameAiPath(sourceFramePath)) {
      throw new Error("Frame AI output path must be different from sourceFramePath.");
    }
    verifyExistingFrameAiFile(outputPath);
    firstStat = node.fs.statSync(outputPath);
    await delay(FRAME_AI_OUTPUT_STABLE_DELAY_MS);
    verifyExistingFrameAiFile(outputPath);
    secondStat = node.fs.statSync(outputPath);
    if (!secondStat || secondStat.size <= 0 || secondStat.size !== firstStat.size) {
      throw new Error("Frame AI output file is still being written: " + outputPath);
    }
    return {
      ok: true,
      outputPath: outputPath,
      sourceFramePath: sourceFramePath,
      promptUsed: String(metadata && metadata.userRequest ? metadata.userRequest : ""),
      notes: ["output file detected by completion check"],
      expectedOutputPath: outputPath
    };
  }

  async function checkFrameAiOutputCompletion(options) {
    var opts = options && options.preventDefault ? {} : (options || {});
    var pending = state.frameAiPendingOutput || {};
    var generated = state.frameAiGenerated || {};
    var outputPath = pending.outputPath || generated.outputPath || "";
    var sourceFramePath = pending.sourceFramePath || generated.sourceFramePath || (state.frameAiSource && state.frameAiSource.sourceFramePath) || "";
    var verified;
    if (!outputPath || !sourceFramePath) {
      if (!opts.silent) {
        setFrameAiStage("failed", "확인할 imagegen2 output 경로가 없습니다.", { error: true });
        setFrameAiStatus("확인할 imagegen2 output 경로가 없습니다.", true);
      }
      return false;
    }
    try {
      if (!opts.silent) {
        setFrameAiStage("verifyOutput", "imagegen2 output 파일 완성 여부를 확인하는 중입니다.");
        setFrameAiStatus("imagegen2 output 파일을 확인하는 중입니다.");
      }
      verified = await verifyFrameAiOutputFileReady(sourceFramePath, outputPath, pending);
      state.frameAiGenerated = verified;
      setFrameAiStage("verifyOutput", "imagegen2 output 파일 확인 완료.");
      setFrameAiStatus("imagegen2 output 확인 완료" + (frameAiAutoAddEnabled() || opts.autoAdd ? ". 자동 추가를 진행합니다." : ". 타임라인에 추가할 수 있습니다."));
      renderFrameAiPanel();
      if ((opts.autoAdd || frameAiAutoAddEnabled()) && !frameAiOutputAlreadyAutoAdded(verified.outputPath)) {
        await addFrameAiImageToTimeline({ automatic: true });
      }
      return true;
    } catch (error) {
      if (!opts.silent) {
        setFrameAiStage("failed", errorMessage(error), { error: true });
        setFrameAiStatus("imagegen2 output 확인 실패: " + errorMessage(error), true);
      }
      return false;
    } finally {
      refreshFrameAiActionAvailability();
    }
  }

  function startFrameAiOutputPolling() {
    var token = state.frameAiPollToken + 1;
    state.frameAiPollToken = token;
    function tick() {
      if (token !== state.frameAiPollToken || !state.frameAiPendingOutput) {
        return;
      }
      checkFrameAiOutputCompletion({ silent: true, autoAdd: frameAiAutoAddEnabled() }).then(function (done) {
        var shouldContinue = state.frameAiGenerating || (state.frameAiPendingOutput && !state.frameAiGenerated);
        if (done || token !== state.frameAiPollToken || !shouldContinue) {
          return;
        }
        setTimeout(tick, FRAME_AI_OUTPUT_POLL_INTERVAL_MS);
      });
    }
    setTimeout(tick, FRAME_AI_OUTPUT_POLL_INTERVAL_MS);
  }

  async function captureFrameAiSourceImage() {
    var sourceFramePath;
    var raw;
    var result;
    var data;
    if (state.frameAiBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setFrameAiStage("failed", "Premiere Pro host is not available.", { error: true });
      setFrameAiStatus("Premiere Pro host is not available. Open the panel from Premiere Pro.", true);
      return;
    }
    try {
      sourceFramePath = uniqueFrameAiSourcePath();
      setFrameAiBusy(true);
      setFrameAiStage("captureFrame", "현재 playhead 프레임을 저장하는 중입니다.");
      setFrameAiStatus("현재 프레임을 캡처하는 중입니다.");
      raw = await hostJsonCall("captureCurrentFrameImage", { outputPath: sourceFramePath }, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        throw new Error(result && result.error ? result.error : "Current frame capture failed.");
      }
      data = result.data || {};
      sourceFramePath = normalizePath(data.sourceFramePath || data.path || sourceFramePath);
      verifyExistingFrameAiFile(sourceFramePath);
      state.frameAiSource = {
        sourceFramePath: sourceFramePath,
        path: sourceFramePath,
        sequenceName: String(data.sequenceName || ""),
        sequenceID: String(data.sequenceID || ""),
        sequenceKey: String(data.sequenceKey || ""),
        playheadTime: Number(data.playheadTime !== undefined ? data.playheadTime : (data.time !== undefined ? data.time : 0)),
        timecode: String(data.timecode || "")
      };
      state.frameAiGenerated = null;
      state.frameAiLastImport = null;
      state.frameAiPendingOutput = null;
      state.frameAiAutoAddedOutputPath = "";
      state.frameAiPollToken += 1;
      setFrameAiStage("captureFrame", "원본 프레임 캡처 완료. imagegen2 요청을 입력하세요.");
      setFrameAiStatus("원본 프레임 캡처 완료. 원본 덮어쓰기 없이 새 생성 이미지만 추가합니다.");
      renderFrameAiPanel();
    } catch (error) {
      state.frameAiSource = null;
      state.frameAiGenerated = null;
      state.frameAiPendingOutput = null;
      state.frameAiAutoAddedOutputPath = "";
      state.frameAiPollToken += 1;
      setFrameAiStage("failed", errorMessage(error), { error: true });
      setFrameAiStatus("현재 프레임 캡처 실패: " + errorMessage(error), true);
      renderFrameAiPanel();
    } finally {
      setFrameAiBusy(false);
    }
  }

  async function generateFrameAiImage() {
    return generateFrameAiImageWithRequest(els.frameAiPromptInput ? trimText(els.frameAiPromptInput.value) : "");
  }

  async function generateFrameAiImageWithRequest(userRequest, requestMetadata) {
    var sourceFramePath;
    var outputPath;
    var responsePath;
    var runner;
    var payload;
    var prompt;
    var runPromise;
    var runResult;
    var json;
    var verified;
    var keepPollingForPendingOutput = false;
    userRequest = trimText(userRequest || "");
    if (state.frameAiBusy || state.frameAiGenerating) {
      return;
    }
    if (!state.frameAiSource || !state.frameAiSource.sourceFramePath) {
      setFrameAiStage("failed", "먼저 현재 프레임을 가져오세요.", { error: true });
      setFrameAiStatus("먼저 현재 프레임을 가져오세요.", true);
      return;
    }
    if (!userRequest) {
      setFrameAiStage("failed", "이미지 수정 요청을 입력하세요.", { error: true });
      setFrameAiStatus("이미지 수정 요청을 입력하세요.", true);
      return;
    }
    try {
      setFrameAiGenerating(true);
      sourceFramePath = state.frameAiSource.sourceFramePath;
      verifyExistingFrameAiFile(sourceFramePath);
      outputPath = uniqueFrameAiOutputPath();
      responsePath = uniqueFrameAiResponsePath();
      state.frameAiGenerated = null;
      state.frameAiLastImport = null;
      state.frameAiAutoAddedOutputPath = "";
      state.frameAiPendingOutput = {
        sourceFramePath: sourceFramePath,
        outputPath: outputPath,
        responsePath: responsePath,
        userRequest: userRequest,
        sequenceName: state.frameAiSource.sequenceName || "",
        playheadTime: state.frameAiSource.playheadTime,
        startedAt: new Date().toISOString()
      };
      state.frameAiPendingOutput = Object.assign(state.frameAiPendingOutput, requestMetadata || {});
      runner = detectCodexRunner();
      if (!runner || !runner.command) {
        throw new Error("Codex CLI is not installed or not reachable.");
      }
      payload = Object.assign({}, requestMetadata || {}, {
        sourceFramePath: sourceFramePath,
        userRequest: userRequest,
        sequenceName: state.frameAiSource.sequenceName || "",
        playheadTime: state.frameAiSource.playheadTime,
        outputPath: outputPath,
        outputDirectory: frameAiGeneratedDir()
      });
      setFrameAiStage("codexImagegen2", "Codex app-server imageGeneration 실행 중입니다.");
      setFrameAiStatus("Codex CLI app-server imageGeneration으로 수정 이미지를 생성하는 중입니다.");
      renderFrameAiPanel();
      startFrameAiOutputPolling();
      try {
        if (typeof codexAdapter.runCodexImagegenAppServer !== "function") {
          throw new Error("Codex app-server imageGeneration adapter unavailable.");
        }
        runPromise = codexAdapter.runCodexImagegenAppServer(runner, payload, {
          cwd: agentLocalRoot(),
          softTimeoutMs: FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS,
          timeoutMs: FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS,
          outputPath: outputPath,
          outputDirectory: frameAiGeneratedDir(),
          onStdout: function () {
            setFrameAiStage("codexImagegen2", "Codex app-server 이벤트를 수신하는 중입니다.");
          },
          onSoftTimeout: function () {
            setFrameAiStage("verifyOutput", "imageGeneration 시간이 오래 걸리고 있습니다. output 파일 완성 여부를 계속 확인합니다.");
            setFrameAiStatus("Codex app-server imageGeneration이 예상보다 오래 걸리고 있습니다. TF agent가 output 파일 완성 여부를 계속 확인합니다.");
          },
          onStderr: function (chunk) {
            var text = String(chunk || "").trim();
            if (text) {
              setFrameAiStage("codexImagegen2", "Codex app-server 로그: " + text.slice(0, 160));
            }
          }
        }, codexAdapterDeps());
        runResult = await runPromise;
      } catch (error) {
        prompt = codexAdapter.buildImagegen2Prompt(payload);
        setFrameAiStage("codexImagegen2", "Codex app-server artifact를 받지 못해 legacy exec fallback을 실행합니다.");
        setFrameAiStatus("Codex app-server imageGeneration 결과를 회수하지 못했습니다. 기존 codex exec imagegen2 경로로 한 번 재시도합니다.");
        renderFrameAiPanel();
        runPromise = codexAdapter.runCodexCli(runner, prompt, {
          cwd: agentLocalRoot(),
          sandbox: "workspace-write",
          softTimeoutMs: FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS,
          timeoutMs: FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS,
          outputFile: responsePath,
          onStdout: function () {
            setFrameAiStage("codexImagegen2", "Codex imagegen2 응답을 수신하는 중입니다.");
          },
          onSoftTimeout: function () {
            setFrameAiStage("verifyOutput", "imagegen2 생성 시간이 오래 걸리고 있습니다. output 파일을 계속 확인합니다.");
            setFrameAiStatus("imagegen2가 예상보다 오래 걸리고 있습니다. TF agent가 output 파일 완성 여부를 계속 확인합니다.");
          },
          onStderr: function (chunk) {
            var text = String(chunk || "").trim();
            if (text) {
              setFrameAiStage("codexImagegen2", "Codex imagegen2 로그: " + text.slice(0, 160));
            }
          }
        }, codexAdapterDeps());
        runResult = await runPromise;
      }
      setFrameAiStage("verifyOutput", "imagegen2 JSON 응답과 output 파일을 검증하는 중입니다.");
      json = parseFrameAiImagegen2Response(runResult.stdout || "");
      try {
        verified = verifyFrameAiImagegen2Output(json, sourceFramePath, outputPath);
      } catch (verifyError) {
        if (state.frameAiGenerated && sameFrameAiPath(state.frameAiGenerated.outputPath, outputPath)) {
          verified = state.frameAiGenerated;
        } else if (json && json.ok === true) {
          keepPollingForPendingOutput = true;
          setFrameAiStage("verifyOutput", "imagegen2 응답은 완료됐지만 output 파일은 아직 확인되지 않았습니다.");
          setFrameAiStatus("output 파일을 기다리는 중입니다. 완료 여부는 자동으로 계속 확인합니다.");
          renderFrameAiPanel();
          return;
        } else {
          throw verifyError;
        }
      }
      state.frameAiGenerated = verified;
      setFrameAiStage("verifyOutput", "imagegen2 결과 파일 검증 완료.");
      setFrameAiStatus("imagegen2 결과 생성 완료" + (frameAiAutoAddEnabled() ? ". 자동으로 타임라인에 추가합니다." : ". 타임라인에 추가할 수 있습니다."));
      renderFrameAiPanel();
      if (frameAiAutoAddEnabled() && !frameAiOutputAlreadyAutoAdded(verified.outputPath)) {
        await addFrameAiImageToTimeline({ automatic: true });
      }
    } catch (error) {
      if (outputPath && !state.frameAiGenerated) {
        try {
          verified = await verifyFrameAiOutputFileReady(sourceFramePath || (state.frameAiSource && state.frameAiSource.sourceFramePath), outputPath, state.frameAiPendingOutput || {});
          state.frameAiGenerated = verified;
          setFrameAiStage("verifyOutput", "imagegen2 output 파일 확인 완료.");
          setFrameAiStatus("imagegen2 output은 확인됐습니다. Codex 종료 로그: " + errorMessage(error) +
            (frameAiAutoAddEnabled() ? ". 자동 추가를 진행합니다." : ". 타임라인에 추가할 수 있습니다."), false);
          renderFrameAiPanel();
          if (frameAiAutoAddEnabled() && !frameAiOutputAlreadyAutoAdded(verified.outputPath)) {
            await addFrameAiImageToTimeline({ automatic: true });
          }
          return;
        } catch (_) {}
      }
      if (outputPath && state.frameAiGenerated && sameFrameAiPath(state.frameAiGenerated.outputPath, outputPath)) {
        setFrameAiStatus("imagegen2 output은 확인됐습니다. Codex 종료 로그: " + errorMessage(error), false);
        renderFrameAiPanel();
      } else {
        state.frameAiGenerated = null;
        setFrameAiStage("failed", errorMessage(error), { error: true });
        if (outputPath && /timeout|시간/i.test(errorMessage(error))) {
          keepPollingForPendingOutput = true;
          setFrameAiStatus("imagegen2 생성 실패: " + errorMessage(error) + " · output 파일이 늦게 완성될 수 있어 자동 확인을 계속합니다.", true);
        } else {
          setFrameAiStatus("imagegen2 생성 실패: " + errorMessage(error), true);
        }
        renderFrameAiPanel();
      }
    } finally {
      setFrameAiGenerating(false);
      if (!keepPollingForPendingOutput) {
        state.frameAiPollToken += 1;
      }
    }
  }

  async function addFrameAiImageToTimeline(options) {
    var opts = options && options.preventDefault ? {} : (options || {});
    var payload;
    var raw;
    var result;
    if (state.frameAiBusy) {
      return;
    }
    if (state.frameAiGenerating && !opts.automatic) {
      setFrameAiStatus("imagegen2 생성 중입니다. 완료되면 자동으로 검증한 뒤 추가할 수 있습니다.");
      return;
    }
    if (!state.frameAiSource || !state.frameAiSource.sourceFramePath || !state.frameAiGenerated || !state.frameAiGenerated.outputPath) {
      setFrameAiStage("failed", "검증된 imagegen2 결과가 필요합니다.", { error: true });
      setFrameAiStatus("검증된 imagegen2 결과가 필요합니다.", true);
      return;
    }
    if (opts.automatic && frameAiOutputAlreadyAutoAdded(state.frameAiGenerated.outputPath)) {
      refreshFrameAiActionAvailability();
      return;
    }
    try {
      setFrameAiBusy(true);
      verifyFrameAiImagegen2Output(state.frameAiGenerated, state.frameAiSource.sourceFramePath, state.frameAiGenerated.outputPath);
      payload = {
        path: state.frameAiGenerated.outputPath,
        sourceFramePath: state.frameAiSource.sourceFramePath,
        name: libraryBaseName(state.frameAiGenerated.outputPath),
        extension: "png",
        assetType: "image",
        durationSeconds: FRAME_AI_IMAGE_DURATION_SECONDS,
        mode: "insert",
        preferEmptyVideoTrack: true,
        preferEmptyAudioTrack: false,
        requireEmptyTimelineTrack: true,
        allowCreateVideoTrack: true,
        time: state.frameAiSource.playheadTime,
        source: "frame-ai-imagegen2",
        assetId: "frame-ai:" + normalizePath(state.frameAiGenerated.outputPath)
      };
      setFrameAiStage("import", "검증된 생성 이미지를 Premiere 프로젝트로 가져오는 중입니다.");
      setFrameAiStatus("Premiere에 생성 이미지를 새 asset으로 추가하는 중입니다.");
      raw = await hostJsonCall("addFrameAiImageToTimeline", payload, LIBRARY_TIMELINE_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        throw new Error(result && result.error ? result.error : "Frame AI timeline add failed.");
      }
      setFrameAiStage("timelineAdd", "현재 playhead 위치에 새 이미지 asset을 추가했습니다.");
      state.frameAiLastImport = result.data || {};
      if (opts.automatic) {
        state.frameAiAutoAddedOutputPath = state.frameAiGenerated.outputPath;
      }
      setFrameAiStage("done", "Premiere 타임라인 추가 완료.", { complete: true });
      setFrameAiStatus(opts.automatic
        ? "자동 추가 완료. 같은 이미지를 다시 타임라인에 추가할 수 있습니다."
        : "Premiere 추가 완료. 같은 이미지를 다시 타임라인에 추가할 수 있습니다.");
      renderFrameAiPanel();
      addMessage("system", "Frame AI image added\n" + formatLibraryTimelineResult(result.data || {}));
    } catch (error) {
      setFrameAiStage("failed", errorMessage(error), { error: true });
      setFrameAiStatus("타임라인 추가 실패: " + errorMessage(error), true);
    } finally {
      setFrameAiBusy(false);
    }
  }

  function setFrameAiBusy(isBusy) {
    state.frameAiBusy = !!isBusy;
    if (els.frameAiImagePanel && els.frameAiImagePanel.setAttribute) {
      els.frameAiImagePanel.setAttribute("aria-busy", state.frameAiBusy ? "true" : "false");
    }
    refreshFrameAiActionAvailability();
  }

  function codexAdapterDeps() {
    return {
      fs: node.fs,
      path: node.path,
      childProcess: node.childProcess,
      process: typeof process !== "undefined" ? process : null,
      firstCommandPath: firstCommandPath
    };
  }

  function detectCodexRunner() {
    if (state.codexRunner && state.codexRunner.command) {
      return state.codexRunner;
    }
    if (!node.available || !node.childProcess) {
      return null;
    }
    state.codexRunner = codexAdapter.findCodexRunner(codexAdapterDeps());
    return state.codexRunner;
  }

  function detectHost() {
    evalHost("PremiereAgent.ping()", 3000).then(function (raw) {
      var result = parseHostResult(raw);
      var data = result && result.data ? result.data : {};
      if (result && result.ok && data.premiereHost === false) {
        state.hostPremiere = false;
        setSilenceStatus("Premiere Pro 호스트가 감지되지 않았습니다. 이 루트 패널은 Premiere Pro 전용입니다.", true);
        return;
      }
      if (result && result.ok) {
        state.hostPremiere = true;
        if (state.activeTool === "silence") {
          openSilenceWorkflow();
        } else if (state.activeTool === "autoEdit") {
          openAutoEditWorkflow();
        }
      }
    }).catch(function () {});
  }

  function setWorkspaceTab(tab) {
    if (els.toolsView && els.toolsView.classList) {
      els.toolsView.classList.add("active");
      els.toolsView.hidden = false;
    }
  }

  function loadToolsSidebarState() {
    var collapsed = false;
    try {
      collapsed = localStorage.getItem(TOOLS_SIDEBAR_STORAGE_KEY) === "1";
    } catch (_) {}
    state.toolsSidebarCollapsed = collapsed;
    applyToolsSidebarState();
  }

  function toggleToolsSidebar() {
    state.toolsSidebarCollapsed = !state.toolsSidebarCollapsed;
    try {
      localStorage.setItem(TOOLS_SIDEBAR_STORAGE_KEY, state.toolsSidebarCollapsed ? "1" : "0");
    } catch (_) {}
    applyToolsSidebarState();
  }

  function applyToolsSidebarState() {
    var collapsed = !!state.toolsSidebarCollapsed;
    if (els.toolsView && els.toolsView.classList) {
      els.toolsView.classList.toggle("tools-sidebar-collapsed", collapsed);
    }
    if (els.toggleToolSidebarButton) {
      els.toggleToolSidebarButton.textContent = collapsed ? ">" : "<";
      els.toggleToolSidebarButton.title = collapsed ? "기능 메뉴 펼치기" : "기능 메뉴 접기";
      els.toggleToolSidebarButton.setAttribute("aria-label", collapsed ? "기능 메뉴 펼치기" : "기능 메뉴 접기");
      els.toggleToolSidebarButton.setAttribute("aria-expanded", collapsed ? "false" : "true");
    }
  }

  function setToolDetail(tool) {
    var active = tool || "silence";
    state.activeTool = active;
    toggleToolButton(els.frameAiToolButton, active === "frameAi");
    toggleToolButton(els.autoEditToolButton, active === "autoEdit");
    toggleToolButton(els.silenceToolButton, active === "silence");
    toggleToolButton(els.utilityToolButton, active === "utility");
    toggleToolButton(els.libraryToolButton, active === "library");
    toggleToolButton(els.mediaToolButton, active === "media");
    toggleToolButton(els.subtitleToolButton, active === "subtitle");
    toggleToolButton(els.multicamToolButton, active === "multicam");
    toggleToolButton(els.ttsToolButton, active === "tts");
    toggleToolDetail(els.frameAiDetail, active === "frameAi");
    toggleToolDetail(els.autoEditDetail, active === "autoEdit");
    toggleToolDetail(els.silenceDetail, active === "silence");
    toggleToolDetail(els.utilityDetail, active === "utility");
    toggleToolDetail(els.libraryDetail, active === "library");
    toggleToolDetail(els.mediaDetail, active === "media");
    toggleToolDetail(els.subtitleDetail, active === "subtitle");
    toggleToolDetail(els.multicamDetail, active === "multicam");
    toggleToolDetail(els.ttsDetail, active === "tts");
  }

  function toggleToolButton(button, isActive) {
    if (button && button.classList) {
      button.classList.toggle("active", !!isActive);
      button.setAttribute("aria-pressed", isActive ? "true" : "false");
    }
  }

  function toggleToolDetail(detail, isActive) {
    if (detail && detail.classList) {
      detail.classList.toggle("active", !!isActive);
    }
  }

  function parseHostResult(raw) {
    try {
      return JSON.parse(raw);
    } catch (error) {
      return { ok: false, error: "Adobe 호스트 응답을 해석하지 못했습니다: " + String(raw || "") };
    }
  }

  function syncSilenceDb(source) {
    var value = source === "range" ? els.silenceDbRange.value : els.silenceDbInput.value;
    var db = clampNumberValue(value, SILENCE_DEFAULT_DB, -70, -10);
    if (els.silenceDbRange) {
      els.silenceDbRange.value = String(db);
    }
    if (els.silenceDbInput) {
      els.silenceDbInput.value = String(db);
    }
    if (els.silenceDbLabel) {
      els.silenceDbLabel.textContent = db + " dB";
    }
    if (els.silenceDbMarker && els.silenceDbMarker.style) {
      els.silenceDbMarker.style.setProperty("--db-marker", dbToPercent(db) + "%");
    }
    updateSilenceDefaultSummary();
  }

  function dbToPercent(value) {
    var db = clampNumberValue(value, SILENCE_DEFAULT_DB, -70, -10);
    return Math.round(((db + 70) / 60) * 1000) / 10;
  }

  function handleSilenceSettingChange() {
    updateSilenceDefaultSummary();
    markSilencePreviewStale();
  }

  function setSilenceAdvancedOpen(isOpen) {
    state.silenceAdvancedOpen = !!isOpen;
    if (els.silenceAdvancedPanel) {
      els.silenceAdvancedPanel.hidden = !state.silenceAdvancedOpen;
    }
    if (els.toggleSilenceAdvancedButton) {
      els.toggleSilenceAdvancedButton.setAttribute("aria-expanded", state.silenceAdvancedOpen ? "true" : "false");
      els.toggleSilenceAdvancedButton.textContent = state.silenceAdvancedOpen ? "세부 설정 닫기" : "세부 설정";
    }
  }

  function updateSilenceStepFlow(activeStep) {
    var order = ["settings", "select", "scan", "review"];
    var normalizedStep = activeStep === "apply" ? "review" : activeStep || "select";
    var activeIndex = Math.max(0, order.indexOf(normalizedStep));
    var steps = document.querySelectorAll("[data-silence-step]");
    var silenceDetail = els.silenceDetail;
    var i;
    var step;
    var index;
    state.silenceWorkflowStep = normalizedStep;
    if (silenceDetail && silenceDetail.classList) {
      silenceDetail.classList.toggle("settings-active", normalizedStep === "settings");
    }
    for (i = 0; i < steps.length; i += 1) {
      step = steps[i].getAttribute("data-silence-step");
      index = order.indexOf(step);
      steps[i].classList.toggle("active", index === activeIndex);
      steps[i].classList.toggle("done", index >= 0 && index < activeIndex);
      steps[i].setAttribute("aria-selected", index === activeIndex ? "true" : "false");
    }
  }

  function loadSilenceLayoutSettings() {
    var stored;
    try {
      stored = JSON.parse(localStorage.getItem(SILENCE_LAYOUT_STORAGE_KEY) || "{}");
    } catch (_) {
      stored = {};
    }
    state.silenceTargetPanelWidth = clampNumberValue(stored && stored.targetPanelWidth, 320, 220, 520);
    state.silenceListExpanded = !!(stored && stored.listExpanded);
    state.silenceSubtitleContextBefore = !(stored && stored.contextBefore === false);
    state.silenceSubtitleContextAfter = !(stored && stored.contextAfter === false);
    if (!state.silenceSubtitleContextBefore && !state.silenceSubtitleContextAfter) {
      state.silenceSubtitleContextAfter = true;
    }
    applySilenceLayoutSettings();
  }

  function applySilenceLayoutSettings() {
    if (els.silenceDetail && els.silenceDetail.style) {
      els.silenceDetail.style.setProperty("--silence-target-panel-w", String(state.silenceTargetPanelWidth || 320) + "px");
    }
    applySilenceListExpandedState();
  }

  function saveSilenceLayoutSettings() {
    try {
      localStorage.setItem(SILENCE_LAYOUT_STORAGE_KEY, JSON.stringify({
        targetPanelWidth: state.silenceTargetPanelWidth,
        listExpanded: !!state.silenceListExpanded,
        contextBefore: !!state.silenceSubtitleContextBefore,
        contextAfter: !!state.silenceSubtitleContextAfter
      }));
    } catch (_) {}
  }

  function applySilenceListExpandedState() {
    if (els.silenceDetail && els.silenceDetail.classList) {
      els.silenceDetail.classList.toggle("silence-list-expanded", !!state.silenceListExpanded);
    }
    if (els.toggleSilenceListExpandedButton) {
      els.toggleSilenceListExpandedButton.textContent = state.silenceListExpanded ? "기본 보기" : "넓게 보기";
      els.toggleSilenceListExpandedButton.setAttribute("aria-pressed", state.silenceListExpanded ? "true" : "false");
    }
    if (els.silenceContextBeforeCheck) {
      els.silenceContextBeforeCheck.checked = !!state.silenceSubtitleContextBefore;
    }
    if (els.silenceContextAfterCheck) {
      els.silenceContextAfterCheck.checked = !!state.silenceSubtitleContextAfter;
    }
  }

  function toggleSilenceListExpanded() {
    state.silenceListExpanded = !state.silenceListExpanded;
    applySilenceListExpandedState();
    saveSilenceLayoutSettings();
  }

  function handleSilenceContextToggleChange() {
    var before = els.silenceContextBeforeCheck ? !!els.silenceContextBeforeCheck.checked : true;
    var after = els.silenceContextAfterCheck ? !!els.silenceContextAfterCheck.checked : true;
    if (!before && !after) {
      after = true;
    }
    state.silenceSubtitleContextBefore = before;
    state.silenceSubtitleContextAfter = after;
    applySilenceListExpandedState();
    saveSilenceLayoutSettings();
    if (state.silencePreview && state.silencePreview.ranges) {
      renderSilenceRanges(state.silencePreview.ranges);
    }
  }

  function beginSilencePanelResize(event) {
    var layout = els.silenceDetail ? els.silenceDetail.querySelector(".silence-review-layout") : null;
    var startX = event && typeof event.clientX === "number" ? event.clientX : 0;
    var startWidth = state.silenceTargetPanelWidth || 320;
    var layoutRect = layout && layout.getBoundingClientRect ? layout.getBoundingClientRect() : null;
    if (event && event.preventDefault) {
      event.preventDefault();
    }
    if (document.body && document.body.classList) {
      document.body.classList.add("resizing-silence");
    }
    function move(moveEvent) {
      var clientX = moveEvent && typeof moveEvent.clientX === "number" ? moveEvent.clientX : startX;
      var delta = clientX - startX;
      var maxWidth = layoutRect ? Math.min(560, Math.max(260, layoutRect.width * 0.55)) : 520;
      state.silenceTargetPanelWidth = clampNumberValue(startWidth + delta, 320, 220, maxWidth);
      applySilenceLayoutSettings();
    }
    function up() {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      if (document.body && document.body.classList) {
        document.body.classList.remove("resizing-silence");
      }
      saveSilenceLayoutSettings();
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  }

  function wireSilenceStepTabs() {
    var steps = document.querySelectorAll("[data-silence-step]");
    var i;
    for (i = 0; i < steps.length; i += 1) {
      steps[i].addEventListener("click", function () {
        goToSilenceStep(this.getAttribute("data-silence-step"));
      });
    }
  }

  function focusSilenceWorkflowElement(element) {
    if (!element) {
      return;
    }
    try {
      if (element.scrollIntoView) {
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    } catch (_) {}
    try {
      if (element.focus) {
        element.focus();
      }
    } catch (_) {}
  }

  function goToSilenceStep(step) {
    var targetStep = String(step || "select");
    if (targetStep === "settings") {
      setSilenceAdvancedOpen(true);
      updateSilenceStepFlow("settings");
      setSilenceStatus("무음 기준 dB, 최소 무음 길이, 앞뒤 여유 값을 조절하세요.");
      focusSilenceWorkflowElement(els.silenceDbInput || els.silenceDbRange || els.silenceAdvancedPanel);
      return;
    }
    if (targetStep === "select") {
      setSilenceAdvancedOpen(false);
      updateSilenceStepFlow("select");
      setSilenceStatus(state.silenceTargets.length ? "스캔할 오디오 클립을 체크하세요." : "활성 시퀀스의 오디오 클립 목록을 먼저 불러오세요.");
      focusSilenceWorkflowElement(els.silenceTargetList || els.refreshSilenceTargetsButton);
      return;
    }
    if (targetStep === "scan") {
      setSilenceAdvancedOpen(false);
      updateSilenceStepFlow("scan");
      setSilenceStatus(state.silenceTargets.length ? "선택 클립 스캔 버튼으로 무음 구간을 감지하세요." : "오디오 클립 목록을 불러온 뒤 스캔하세요.");
      focusSilenceWorkflowElement(state.silenceTargets.length ? els.scanSilenceButton : els.refreshSilenceTargetsButton);
      return;
    }
    if (targetStep === "review") {
      if (state.silencePreview && state.silencePreview.ranges && state.silencePreview.ranges.length) {
        setSilenceAdvancedOpen(false);
        updateSilenceStepFlow("review");
        setSilenceStatus("유지할 무음 구간을 체크하고 구간 행을 눌러 타임라인 위치로 이동하세요.");
        focusSilenceWorkflowElement(els.silenceRangeList);
        return;
      }
      updateSilenceStepFlow(state.silenceAdvancedOpen ? "settings" : (state.silenceTargets.length ? "scan" : "select"));
      setSilenceStatus(state.silenceTargets.length ? "먼저 선택 클립을 스캔하세요." : "먼저 오디오 클립 목록을 불러오세요.", true);
      focusSilenceWorkflowElement(state.silenceTargets.length ? els.scanSilenceButton : els.refreshSilenceTargetsButton);
    }
  }

  function currentSilenceWorkflowStep() {
    if (state.silencePreview && state.silencePreview.ranges && state.silencePreview.ranges.length) {
      return "review";
    }
    if (state.silenceTargets.length) {
      return "scan";
    }
    return "select";
  }

  function updateSilenceDefaultSummary() {
    var db;
    var minDuration;
    var padding;
    var targetLabel;
    if (!els.silenceDefaultSummary) {
      return;
    }
    db = els.silenceDbInput ? clampNumberValue(els.silenceDbInput.value, SILENCE_DEFAULT_DB, -70, -10) : SILENCE_DEFAULT_DB;
    minDuration = els.silenceMinDurationInput ? clampNumberValue(els.silenceMinDurationInput.value, SILENCE_DEFAULT_MIN_DURATION, 0.05, 10) : SILENCE_DEFAULT_MIN_DURATION;
    padding = els.silencePaddingInput ? clampNumberValue(els.silencePaddingInput.value, SILENCE_DEFAULT_PADDING, 0, 3) : SILENCE_DEFAULT_PADDING;
    targetLabel = "선택 오디오 우선";
    if (els.silenceScopeInput && els.silenceScopeInput.value === "selectedOnly") {
      targetLabel = "선택 오디오만";
    } else if (els.silenceScopeInput && els.silenceScopeInput.value === "firstAudio") {
      targetLabel = "첫 오디오 클립";
    }
    els.silenceDefaultSummary.textContent = db + " dB · " + formatSeconds(minDuration) + "초 이상 · 앞뒤 " + formatSeconds(padding) + "초 유지 · " + targetLabel;
  }

  function hostJsonCall(name, payload, timeoutMs) {
    return evalHost("PremiereAgent." + name + "(" + JSON.stringify(JSON.stringify(payload || {})) + ")", timeoutMs || HOST_ACTION_TIMEOUT_MS);
  }

  function loadLibraryFolders() {
    var persisted = readLibraryStateFile();
    var stored;
    try {
      stored = persisted && persisted.libraryFolders
        ? persisted.libraryFolders
        : JSON.parse(localStorage.getItem(LIBRARY_FOLDERS_STORAGE_KEY) || "[]");
    } catch (_) {
      stored = [];
    }
    loadLibraryViewSettings(persisted && persisted.libraryView ? persisted.libraryView : null);
    loadLibraryFavorites(persisted && persisted.libraryFavorites ? persisted.libraryFavorites : null);
    state.libraryFolders = normalizeLibraryFolders(stored);
    state.activeLibraryFolder = resolveSavedLibraryFolder(persisted && persisted.activeLibraryFolder ? persisted.activeLibraryFolder : "");
    state.libraryCurrentPath = resolveSavedLibraryCurrentPath(persisted && persisted.activeLibraryPath ? persisted.activeLibraryPath : "");
    applyLibrarySessionControls();
    writeLibraryStateFile();
    renderLibraryFolders();
    renderLibraryFavoriteControls();
    renderLibraryAssets();
    renderLibraryPreview();
    setLibraryBusy(false);
  }

  function loadLibraryViewSettings(persistedView) {
    var stored;
    try {
      stored = persistedView || JSON.parse(localStorage.getItem(LIBRARY_VIEW_STORAGE_KEY) || "{}");
    } catch (_) {
      stored = {};
    }
    state.libraryViewMode = stored && /^(thumb|compact|list)$/.test(stored.mode) ? stored.mode : "thumb";
    state.libraryBrowseMode = stored && /^(folder|all)$/.test(stored.browseMode) ? stored.browseMode : "folder";
    state.libraryThumbSize = clampNumberValue(stored && stored.size, 132, 92, 220);
    state.libraryPageSize = clampPageSize(stored && stored.pageSize, 120);
    state.librarySidebarWidth = clampNumberValue(stored && stored.sidebarWidth, 204, 168, 360);
    state.libraryPreviewWidth = clampNumberValue(stored && stored.previewWidth, 320, 250, 640);
    state.libraryPreviewLayout = stored && /^(side|stack)$/.test(stored.previewLayout) ? stored.previewLayout : "side";
    state.libraryPreviewInfoExpanded = stored && typeof stored.previewInfoExpanded === "boolean" ? stored.previewInfoExpanded : null;
    if (els.libraryViewModeInput) {
      els.libraryViewModeInput.value = state.libraryViewMode;
    }
    if (els.libraryBrowseModeInput) {
      els.libraryBrowseModeInput.value = state.libraryBrowseMode;
    }
    if (els.libraryThumbSizeRange) {
      els.libraryThumbSizeRange.value = String(state.libraryThumbSize);
    }
    if (els.libraryPageSizeInput) {
      els.libraryPageSizeInput.value = String(state.libraryPageSize);
    }
    applyLibraryViewSettings();
  }

  function loadLibrarySessionState() {
    var stored = {};
    try {
      stored = JSON.parse(sessionStorage.getItem(LIBRARY_SESSION_STORAGE_KEY) || "{}");
    } catch (_) {
      stored = {};
    }
    state.librarySearchQuery = typeof stored.searchQuery === "string" ? stored.searchQuery : "";
    state.libraryTypeFilter = libraryTypeFilterValue(stored.typeFilter || "all");
    state.libraryExtensionFilter = typeof stored.extensionFilter === "string" && stored.extensionFilter ? stored.extensionFilter : "all";
    state.libraryPage = Math.max(1, Math.round(Number(stored.page) || 1));
    state.libraryFavoritesOnly = !!stored.favoritesOnly;
    applyLibrarySessionControls();
  }

  function applyLibrarySessionControls() {
    if (els.librarySearchInput) {
      els.librarySearchInput.value = state.librarySearchQuery || "";
    }
    if (els.libraryTypeFilter) {
      els.libraryTypeFilter.value = libraryTypeFilterValue(state.libraryTypeFilter || "all");
      state.libraryTypeFilter = els.libraryTypeFilter.value || "all";
    }
    if (els.libraryExtensionFilter && state.libraryExtensionFilter) {
      els.libraryExtensionFilter.value = state.libraryExtensionFilter;
    }
  }

  function saveLibrarySessionState() {
    try {
      sessionStorage.setItem(LIBRARY_SESSION_STORAGE_KEY, JSON.stringify({
        searchQuery: state.librarySearchQuery || "",
        typeFilter: libraryTypeFilterValue(state.libraryTypeFilter || "all"),
        extensionFilter: state.libraryExtensionFilter || "all",
        page: state.libraryPage || 1,
        favoritesOnly: !!state.libraryFavoritesOnly
      }));
    } catch (_) {}
  }

  function libraryTypeFilterValue(value) {
    var type = String(value || "all");
    return /^(all|video|image|audio|project|other)$/.test(type) ? type : "all";
  }

  function updateLibraryViewSettings() {
    state.libraryViewMode = els.libraryViewModeInput && /^(thumb|compact|list)$/.test(els.libraryViewModeInput.value)
      ? els.libraryViewModeInput.value
      : "thumb";
    state.libraryThumbSize = clampNumberValue(els.libraryThumbSizeRange ? els.libraryThumbSizeRange.value : 132, 132, 92, 220);
    saveLibraryViewSettings();
    applyLibraryViewSettings();
    renderLibraryAssets();
  }

  function updateLibraryBrowseMode() {
    state.libraryBrowseMode = els.libraryBrowseModeInput && /^(folder|all)$/.test(els.libraryBrowseModeInput.value)
      ? els.libraryBrowseModeInput.value
      : "folder";
    state.libraryPage = 1;
    state.selectedLibraryAsset = null;
    state.libraryAssets = [];
    state.libraryVideoThumbs = {};
    state.libraryThumbRunId += 1;
    saveLibraryViewSettings();
    saveLibrarySessionState();
    renderLibraryExtensionFilter();
    renderLibraryAssets();
    renderLibraryPreview();
    if (state.activeLibraryFolder) {
      refreshLibraryAssets();
    }
  }

  function applyLibraryViewSettings() {
    var grid = els.libraryAssetGrid;
    var size = state.libraryThumbSize || 132;
    var thumbHeight = Math.max(70, Math.round(size * 0.72));
    if (!grid || !grid.classList || !grid.style) {
      return;
    }
    grid.classList.remove("view-thumb", "view-compact", "view-list");
    grid.classList.add("view-" + (state.libraryViewMode || "thumb"));
    grid.style.setProperty("--asset-card-min", String(size) + "px");
    grid.style.setProperty("--asset-thumb-h", String(thumbHeight) + "px");
    if (els.libraryDetail && els.libraryDetail.style) {
      els.libraryDetail.style.setProperty("--library-sidebar-w", String(state.librarySidebarWidth || 204) + "px");
      els.libraryDetail.style.setProperty("--library-preview-w", String(state.libraryPreviewWidth || 320) + "px");
      els.libraryDetail.classList.toggle("library-preview-stack", state.libraryPreviewLayout === "stack");
    }
    if (els.toggleLibraryPreviewLayoutButton) {
      if (state.libraryPreviewLayout === "stack") {
        els.toggleLibraryPreviewLayoutButton.textContent = "좌우 보기";
        els.toggleLibraryPreviewLayoutButton.setAttribute("aria-pressed", "true");
        els.toggleLibraryPreviewLayoutButton.title = "목록과 미리보기를 좌우로 보기";
      } else {
        els.toggleLibraryPreviewLayoutButton.textContent = "상하 보기";
        els.toggleLibraryPreviewLayoutButton.setAttribute("aria-pressed", "false");
        els.toggleLibraryPreviewLayoutButton.title = "목록과 미리보기를 위아래로 보기";
      }
    }
    applyLibraryPreviewInfoState();
  }

  function toggleLibraryPreviewLayout() {
    state.libraryPreviewLayout = state.libraryPreviewLayout === "stack" ? "side" : "stack";
    saveLibraryViewSettings();
    applyLibraryViewSettings();
  }

  function libraryPreviewInfoAutoCollapsed() {
    return state.libraryPreviewLayout === "side" &&
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(max-height: 700px)").matches;
  }

  function libraryPreviewInfoIsExpanded() {
    if (state.libraryPreviewLayout === "stack") {
      return true;
    }
    if (typeof state.libraryPreviewInfoExpanded === "boolean") {
      return state.libraryPreviewInfoExpanded;
    }
    return !libraryPreviewInfoAutoCollapsed();
  }

  function applyLibraryPreviewInfoState() {
    var expanded = libraryPreviewInfoIsExpanded();
    var isSide = state.libraryPreviewLayout !== "stack";
    if (els.libraryDetail && els.libraryDetail.classList) {
      els.libraryDetail.classList.toggle("library-info-expanded", expanded);
      els.libraryDetail.classList.toggle("library-info-collapsed", !expanded);
    }
    if (els.toggleLibraryInfoButton) {
      els.toggleLibraryInfoButton.style.display = isSide ? "" : "none";
      els.toggleLibraryInfoButton.setAttribute("aria-expanded", expanded ? "true" : "false");
      els.toggleLibraryInfoButton.textContent = expanded ? "정보 접기" : "정보 펼치기";
      els.toggleLibraryInfoButton.title = expanded ? "텍스트 정보 접기" : "텍스트 정보 펼치기";
    }
  }

  function toggleLibraryPreviewInfo() {
    state.libraryPreviewInfoExpanded = !libraryPreviewInfoIsExpanded();
    saveLibraryViewSettings();
    applyLibraryPreviewInfoState();
  }

  function handleLibraryViewportResize() {
    applyLibraryPreviewInfoState();
  }

  function saveLibraryViewSettings() {
    try {
      localStorage.setItem(LIBRARY_VIEW_STORAGE_KEY, JSON.stringify(libraryViewSettingsPayload()));
    } catch (_) {}
    writeLibraryStateFile();
  }

  function libraryViewSettingsPayload() {
    return {
      mode: state.libraryViewMode,
      browseMode: state.libraryBrowseMode,
      size: state.libraryThumbSize,
      pageSize: state.libraryPageSize,
      sidebarWidth: state.librarySidebarWidth,
      previewWidth: state.libraryPreviewWidth,
      previewLayout: state.libraryPreviewLayout,
      previewInfoExpanded: state.libraryPreviewInfoExpanded
    };
  }

  function clampPageSize(value, fallback) {
    var parsed = Math.round(Number(value || fallback));
    if ([60, 120, 240].indexOf(parsed) >= 0) {
      return parsed;
    }
    return fallback || 120;
  }

  function updateLibraryPageSize() {
    state.libraryPageSize = clampPageSize(els.libraryPageSizeInput ? els.libraryPageSizeInput.value : 120, 120);
    state.libraryPage = 1;
    saveLibraryViewSettings();
    saveLibrarySessionState();
    renderLibraryAssets();
    scrollLibraryGridTop();
  }

  function setLibraryPage(page) {
    var totalPages = libraryTotalPages(state.libraryFilteredAssets.length);
    state.libraryPage = Math.max(1, Math.min(totalPages, Math.round(Number(page) || 1)));
    saveLibrarySessionState();
    renderLibraryAssets();
    scrollLibraryGridTop();
  }

  function scrollLibraryGridTop() {
    if (els.libraryAssetGrid) {
      els.libraryAssetGrid.scrollTop = 0;
    }
  }

  function libraryTotalPages(count) {
    return Math.max(1, Math.ceil(Number(count || 0) / Math.max(1, state.libraryPageSize || 120)));
  }

  function updateLibraryPager(totalCount) {
    var totalPages = libraryTotalPages(totalCount);
    if (state.libraryPage > totalPages) {
      state.libraryPage = totalPages;
    }
    if (state.libraryPage < 1) {
      state.libraryPage = 1;
    }
    if (els.libraryPageLabel) {
      els.libraryPageLabel.textContent = state.libraryPage + " / " + totalPages;
    }
    if (els.libraryPrevPageButton) {
      els.libraryPrevPageButton.disabled = state.libraryPage <= 1;
    }
    if (els.libraryNextPageButton) {
      els.libraryNextPageButton.disabled = state.libraryPage >= totalPages;
    }
    if (els.libraryPageSizeInput) {
      els.libraryPageSizeInput.value = String(state.libraryPageSize || 120);
    }
  }

  function beginLibraryResize(kind, event) {
    var layout = els.libraryDetail ? els.libraryDetail.querySelector(".asset-library-layout") : null;
    var main = els.libraryDetail ? els.libraryDetail.querySelector(".library-main-panel") : null;
    var startX = event && event.clientX ? event.clientX : 0;
    var startSidebar = state.librarySidebarWidth || 204;
    var startPreview = state.libraryPreviewWidth || 320;
    var layoutRect = layout && layout.getBoundingClientRect ? layout.getBoundingClientRect() : null;
    var mainRect = main && main.getBoundingClientRect ? main.getBoundingClientRect() : null;
    if (event && event.preventDefault) {
      event.preventDefault();
    }
    if (document.body && document.body.classList) {
      document.body.classList.add("resizing-library");
    }
    function move(moveEvent) {
      var delta = (moveEvent && moveEvent.clientX ? moveEvent.clientX : startX) - startX;
      var maxSidebar = layoutRect ? Math.min(360, Math.max(140, layoutRect.width * 0.4)) : 320;
      var maxPreview = mainRect ? Math.min(720, Math.max(240, mainRect.width * 0.58)) : 640;
      if (kind === "sidebar") {
        state.librarySidebarWidth = clampNumberValue(startSidebar + delta, 204, 168, maxSidebar);
      } else {
        state.libraryPreviewWidth = clampNumberValue(startPreview - delta, 320, 250, maxPreview);
      }
      applyLibraryViewSettings();
    }
    function up() {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      if (document.body && document.body.classList) {
        document.body.classList.remove("resizing-library");
      }
      saveLibraryViewSettings();
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  }

  function normalizeLibraryFolders(value) {
    var source = isArrayLike(value) ? value : [];
    var folders = [];
    var seen = {};
    var item;
    var folderPath;
    var i;
    for (i = 0; i < source.length; i += 1) {
      item = source[i];
      folderPath = typeof item === "string" ? item : (item && item.path ? item.path : "");
      folderPath = normalizePath(folderPath);
      if (!folderPath || seen[folderPath.toLowerCase()]) {
        continue;
      }
      seen[folderPath.toLowerCase()] = true;
      folders.push({
        path: folderPath,
        name: (item && item.name) || libraryBaseName(folderPath),
        addedAt: (item && item.addedAt) || new Date().toISOString()
      });
    }
    return folders;
  }

  function resolveSavedLibraryFolder(folderPath) {
    var normalized = normalizePath(folderPath);
    var i;
    if (normalized) {
      for (i = 0; i < state.libraryFolders.length; i += 1) {
        if (state.libraryFolders[i].path === normalized) {
          return normalized;
        }
      }
    }
    return state.libraryFolders.length ? state.libraryFolders[0].path : "";
  }

  function resolveSavedLibraryCurrentPath(folderPath) {
    var normalized = normalizePath(folderPath);
    if (!state.activeLibraryFolder) {
      return "";
    }
    if (!normalized || !pathInsideLibraryRoot(normalized, state.activeLibraryFolder)) {
      return state.activeLibraryFolder;
    }
    if (node.available && node.fs) {
      try {
        if (!node.fs.existsSync(normalized) || !node.fs.statSync(normalized).isDirectory()) {
          return state.activeLibraryFolder;
        }
      } catch (_) {
        return state.activeLibraryFolder;
      }
    }
    return normalized;
  }

  function saveLibraryFolders() {
    try {
      localStorage.setItem(LIBRARY_FOLDERS_STORAGE_KEY, JSON.stringify(state.libraryFolders));
    } catch (_) {}
    writeLibraryStateFile();
  }

  function readLibraryStateFile() {
    var filePath;
    var raw;
    if (!node.available || !node.fs || !node.path) {
      return null;
    }
    try {
      filePath = libraryStateFilePath();
      if (!filePath || !node.fs.existsSync(filePath)) {
        return null;
      }
      raw = node.fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeLibraryStateFile() {
    var root;
    var filePath;
    if (!node.available || !node.fs || !node.path) {
      return;
    }
    try {
      root = dataRoot();
      if (!root) {
        return;
      }
      node.fs.mkdirSync(root, { recursive: true });
      filePath = node.path.join(root, LIBRARY_STATE_FILE_NAME);
      node.fs.writeFileSync(filePath, JSON.stringify({
        version: 1,
        savedAt: new Date().toISOString(),
        activeLibraryFolder: state.activeLibraryFolder || "",
        activeLibraryPath: state.libraryCurrentPath || state.activeLibraryFolder || "",
        libraryFolders: state.libraryFolders || [],
        libraryView: libraryViewSettingsPayload(),
        libraryFavorites: libraryFavoritesPayload()
      }, null, 2), "utf8");
    } catch (_) {}
  }

  function libraryStateFilePath() {
    var root = dataRoot();
    return root && node.path ? node.path.join(root, LIBRARY_STATE_FILE_NAME) : "";
  }

  function loadLibraryFavorites(persistedFavorites) {
    var stored;
    var normalized;
    try {
      stored = persistedFavorites || JSON.parse(localStorage.getItem(LIBRARY_FAVORITES_STORAGE_KEY) || "{}");
    } catch (_) {
      stored = {};
    }
    normalized = normalizeLibraryFavorites(stored);
    state.libraryFavoriteGroups = normalized.groups;
    state.activeLibraryFavoriteGroupId = normalized.activeGroupId;
  }

  function normalizeLibraryFavorites(value) {
    var source = value && isArrayLike(value.groups) ? value.groups : [];
    var groups = [];
    var seen = {};
    var fallbackItems = value && isArrayLike(value.items) ? value.items : [];
    var group;
    var id;
    var i;
    if (!source.length && fallbackItems.length) {
      source = [{ id: "default", name: "기본", items: fallbackItems }];
    }
    for (i = 0; i < source.length; i += 1) {
      group = source[i] || {};
      id = trimText(group.id || "");
      if (!id || seen[id]) {
        id = uniqueId("fav");
      }
      seen[id] = true;
      groups.push({
        id: id,
        name: trimText(group.name || "") || "즐겨찾기",
        createdAt: group.createdAt || new Date().toISOString(),
        items: normalizeFavoriteItems(group.items)
      });
    }
    if (!groups.length) {
      groups.push(defaultFavoriteGroup());
    }
    id = trimText(value && value.activeGroupId ? value.activeGroupId : "") || groups[0].id;
    if (!findFavoriteGroupInList(groups, id)) {
      id = groups[0].id;
    }
    return { groups: groups, activeGroupId: id };
  }

  function normalizeFavoriteItems(items) {
    var source = isArrayLike(items) ? items : [];
    var result = [];
    var seen = {};
    var item;
    var path;
    var key;
    var i;
    for (i = 0; i < source.length; i += 1) {
      item = source[i] || {};
      path = normalizePath(item.path || "");
      key = favoritePathKey(path);
      if (!path || seen[key]) {
        continue;
      }
      seen[key] = true;
      result.push({
        path: path,
        name: item.name || libraryBaseName(path),
        ext: item.ext || libraryExtension(path),
        kind: item.kind || libraryKindForExtension(item.ext || libraryExtension(path)) || "other",
        folder: normalizePath(item.folder || ""),
        relativePath: item.relativePath || "",
        size: Number(item.size || 0),
        modifiedAt: item.modifiedAt || "",
        addedAt: item.addedAt || new Date().toISOString()
      });
    }
    return result;
  }

  function defaultFavoriteGroup() {
    return {
      id: "default",
      name: "기본",
      createdAt: new Date().toISOString(),
      items: []
    };
  }

  function libraryFavoritesPayload() {
    return {
      activeGroupId: state.activeLibraryFavoriteGroupId || "default",
      groups: state.libraryFavoriteGroups || []
    };
  }

  function saveLibraryFavorites() {
    try {
      localStorage.setItem(LIBRARY_FAVORITES_STORAGE_KEY, JSON.stringify(libraryFavoritesPayload()));
    } catch (_) {}
    writeLibraryStateFile();
  }

  function activeFavoriteGroup() {
    var group = findFavoriteGroup(state.activeLibraryFavoriteGroupId);
    if (group) {
      return group;
    }
    if (!state.libraryFavoriteGroups.length) {
      state.libraryFavoriteGroups.push(defaultFavoriteGroup());
    }
    state.activeLibraryFavoriteGroupId = state.libraryFavoriteGroups[0].id;
    return state.libraryFavoriteGroups[0];
  }

  function findFavoriteGroup(id) {
    return findFavoriteGroupInList(state.libraryFavoriteGroups, id);
  }

  function findFavoriteGroupInList(groups, id) {
    var i;
    for (i = 0; i < groups.length; i += 1) {
      if (groups[i].id === id) {
        return groups[i];
      }
    }
    return null;
  }

  function favoritePathKey(filePath) {
    return normalizePath(filePath).toLowerCase();
  }

  function findFavoriteItem(group, filePath) {
    var key = favoritePathKey(filePath);
    var items = group && group.items ? group.items : [];
    var i;
    for (i = 0; i < items.length; i += 1) {
      if (favoritePathKey(items[i].path) === key) {
        return items[i];
      }
    }
    return null;
  }

  function isFavoriteAsset(asset) {
    return !!(asset && findFavoriteItem(activeFavoriteGroup(), asset.path));
  }

  function toggleLibraryFavorite(asset, event) {
    var group;
    var next = [];
    var exists;
    var i;
    if (event && event.stopPropagation) {
      event.stopPropagation();
    }
    if (!asset || !asset.path) {
      return;
    }
    group = activeFavoriteGroup();
    exists = findFavoriteItem(group, asset.path);
    if (exists) {
      for (i = 0; i < group.items.length; i += 1) {
        if (favoritePathKey(group.items[i].path) !== favoritePathKey(asset.path)) {
          next.push(group.items[i]);
        }
      }
      group.items = next;
    } else {
      group.items.unshift(favoriteItemFromAsset(asset));
    }
    saveLibraryFavorites();
    renderLibraryFavoriteControls();
    renderLibraryExtensionFilter();
    renderLibraryAssets();
    setLibraryStatus(exists ? "즐겨찾기에서 제거했습니다." : "즐겨찾기에 추가했습니다.");
  }

  function favoriteItemFromAsset(asset) {
    return {
      path: normalizePath(asset.path),
      name: asset.name || libraryBaseName(asset.path),
      ext: asset.ext || libraryExtension(asset.path),
      kind: asset.kind || libraryKindForExtension(asset.ext || libraryExtension(asset.path)) || "other",
      folder: normalizePath(asset.folder || state.activeLibraryFolder || ""),
      relativePath: asset.relativePath || "",
      size: Number(asset.size || 0),
      modifiedAt: asset.modifiedAt || "",
      addedAt: new Date().toISOString()
    };
  }

  function favoriteAssetFromItem(item) {
    var path = normalizePath(item && item.path ? item.path : "");
    var stat = null;
    var missing = false;
    try {
      if (node.available && node.fs && path) {
        if (node.fs.existsSync(path)) {
          stat = node.fs.statSync(path);
        } else {
          missing = true;
        }
      }
    } catch (_) {}
    return {
      path: path,
      name: item.name || libraryBaseName(path),
      ext: item.ext || libraryExtension(path),
      kind: item.kind || libraryKindForExtension(item.ext || libraryExtension(path)) || "other",
      relativePath: item.relativePath || path,
      folder: normalizePath(item.folder || ""),
      size: stat && stat.size ? Number(stat.size) : Number(item.size || 0),
      modifiedAt: stat && stat.mtime ? stat.mtime.toISOString() : (item.modifiedAt || ""),
      favoriteMissing: missing
    };
  }

  function activeFavoriteAssets() {
    var group = activeFavoriteGroup();
    var assets = [];
    var items = group && group.items ? group.items : [];
    var i;
    for (i = 0; i < items.length; i += 1) {
      assets.push(favoriteAssetFromItem(items[i]));
    }
    return assets;
  }

  function changeLibraryFavoriteGroup() {
    state.activeLibraryFavoriteGroupId = els.libraryFavoriteGroupInput ? els.libraryFavoriteGroupInput.value : state.activeLibraryFavoriteGroupId;
    saveLibraryFavorites();
    renderLibraryFavoriteControls();
    state.libraryPage = 1;
    renderLibraryExtensionFilter();
    renderLibraryAssets();
  }

  function addLibraryFavoriteGroup() {
    var name = trimText(window.prompt("새 즐겨찾기 폴더 이름", "새 폴더") || "");
    if (!name) {
      return;
    }
    state.libraryFavoriteGroups.push({
      id: uniqueId("fav"),
      name: name,
      createdAt: new Date().toISOString(),
      items: []
    });
    state.activeLibraryFavoriteGroupId = state.libraryFavoriteGroups[state.libraryFavoriteGroups.length - 1].id;
    saveLibraryFavorites();
    renderLibraryFavoriteControls();
    state.libraryPage = 1;
    renderLibraryAssets();
  }

  function removeLibraryFavoriteGroup() {
    var active = activeFavoriteGroup();
    var next = [];
    var i;
    if (!active) {
      return;
    }
    if (state.libraryFavoriteGroups.length <= 1) {
      if (!window.confirm("현재 즐겨찾기 폴더의 항목을 모두 비울까요?")) {
        return;
      }
      active.items = [];
    } else {
      if (!window.confirm("'" + active.name + "' 즐겨찾기 폴더를 삭제할까요?")) {
        return;
      }
      for (i = 0; i < state.libraryFavoriteGroups.length; i += 1) {
        if (state.libraryFavoriteGroups[i].id !== active.id) {
          next.push(state.libraryFavoriteGroups[i]);
        }
      }
      state.libraryFavoriteGroups = next.length ? next : [defaultFavoriteGroup()];
      state.activeLibraryFavoriteGroupId = state.libraryFavoriteGroups[0].id;
    }
    saveLibraryFavorites();
    renderLibraryFavoriteControls();
    state.libraryPage = 1;
    renderLibraryExtensionFilter();
    renderLibraryAssets();
  }

  function toggleLibraryFavoritesOnly() {
    state.libraryFavoritesOnly = !state.libraryFavoritesOnly;
    state.libraryPage = 1;
    saveLibrarySessionState();
    renderLibraryFavoriteControls();
    renderLibraryExtensionFilter();
    renderLibraryAssets();
  }

  function renderLibraryFavoriteControls() {
    var group = activeFavoriteGroup();
    var select = els.libraryFavoriteGroupInput;
    var summary = els.libraryFavoriteSummary;
    var toggle = els.libraryFavoritesOnlyButton;
    var option;
    var i;
    if (select) {
      select.innerHTML = "";
      for (i = 0; i < state.libraryFavoriteGroups.length; i += 1) {
        option = document.createElement("option");
        option.value = state.libraryFavoriteGroups[i].id;
        option.textContent = state.libraryFavoriteGroups[i].name + " (" + state.libraryFavoriteGroups[i].items.length + ")";
        select.appendChild(option);
      }
      select.value = group.id;
    }
    if (summary) {
      summary.textContent = group.name + " " + group.items.length + "개";
    }
    if (toggle) {
      toggle.classList.toggle("active", state.libraryFavoritesOnly);
      toggle.setAttribute("aria-pressed", state.libraryFavoritesOnly ? "true" : "false");
      toggle.textContent = state.libraryFavoritesOnly ? "★ 전체 자산 보기" : "☆ 즐겨찾기 보기";
    }
  }

  function uniqueId(prefix) {
    return String(prefix || "id") + "-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1000000).toString(36);
  }

  async function chooseLibraryFolder() {
    var raw;
    var result;
    if (els.libraryDirectoryInput && els.libraryDirectoryInput.click) {
      try {
        els.libraryDirectoryInput.value = "";
      } catch (_) {}
      setLibraryStatus("폴더 선택 창을 열었습니다. 선택 후 자동으로 연결됩니다.");
      els.libraryDirectoryInput.click();
      return;
    }
    try {
      setLibraryBusy(true);
      setLibraryStatus("폴더 선택 창을 여는 중입니다. 창이 뜨지 않으면 경로를 직접 입력하세요.");
      raw = await evalHost("PremiereAgent.chooseLibraryFolder()", 20000);
      result = parseHostResult(raw);
      if (result && result.ok && result.data && result.data.path) {
        if (els.libraryFolderPathInput) {
          els.libraryFolderPathInput.value = result.data.path;
        }
        addLibraryFolder(result.data.path, result.data.name);
        await refreshLibraryAssets();
        return;
      }
      setLibraryStatus(result && result.error ? result.error + " 경로 직접 연결을 사용하세요." : "선택된 폴더가 없습니다. 경로 직접 연결을 사용할 수 있습니다.", true);
    } catch (error) {
      setLibraryStatus("탐색 창 응답이 없습니다. 위 경로 입력칸에 폴더 경로를 붙여 넣고 연결을 누르세요.", true);
    } finally {
      setLibraryBusy(false);
    }
  }

  async function handleLibraryDirectoryInput() {
    var files = els.libraryDirectoryInput && els.libraryDirectoryInput.files ? els.libraryDirectoryInput.files : [];
    var folderPath = "";
    if (!files || !files.length) {
      setLibraryStatus("선택된 파일이 없습니다. 경로를 직접 입력할 수도 있습니다.", true);
      return;
    }
    folderPath = folderPathFromDirectorySelection(files[0]);
    if (!folderPath) {
      setLibraryStatus("선택한 폴더의 실제 경로를 읽지 못했습니다. 경로를 직접 입력하세요.", true);
      return;
    }
    if (els.libraryFolderPathInput) {
      els.libraryFolderPathInput.value = folderPath;
    }
    await connectLibraryFolderPath();
  }

  function folderPathFromDirectorySelection(file) {
    var fullPath = file && (file.path || file.fullPath || file.name) ? String(file.path || file.fullPath || file.name) : "";
    var relative = file && file.webkitRelativePath ? String(file.webkitRelativePath) : "";
    var normalizedFull;
    var normalizedRelative;
    var rootName;
    var parentPath;
    var suffix;
    if (!fullPath || fullPath === (file && file.name ? String(file.name) : "")) {
      return "";
    }
    normalizedFull = normalizePath(fullPath);
    normalizedRelative = relative.replace(/\//g, "\\");
    if (normalizedRelative) {
      suffix = normalizedRelative;
      if (normalizedFull.toLowerCase().slice(-suffix.length).replace(/\//g, "\\") === suffix.toLowerCase()) {
        rootName = normalizedRelative.split("\\")[0] || "";
        parentPath = normalizePath(normalizedFull.slice(0, normalizedFull.length - suffix.length));
        return normalizePath(node && node.path && rootName ? node.path.join(parentPath, rootName) : parentPath + "\\" + rootName);
      }
    }
    return normalizePath(node && node.path ? node.path.dirname(normalizedFull) : normalizedFull.replace(/[\\/][^\\/]+$/, ""));
  }

  async function connectLibraryFolderPath() {
    var folderPath = els.libraryFolderPathInput ? els.libraryFolderPathInput.value : "";
    var normalized = normalizePath(folderPath);
    if (!normalized) {
      setLibraryStatus("연결할 폴더 경로를 입력하세요.", true);
      return;
    }
    if (!node.available || !node.fs) {
      setLibraryStatus("CEP Node 연동을 사용할 수 없어 직접 경로를 검증할 수 없습니다. Premiere에서 패널을 다시 열어 주세요.", true);
      return;
    }
    try {
      if (!node.fs.existsSync(normalized)) {
        setLibraryStatus("폴더를 찾을 수 없습니다: " + normalized, true);
        return;
      }
      if (!node.fs.statSync(normalized).isDirectory()) {
        setLibraryStatus("폴더 경로가 아닙니다: " + normalized, true);
        return;
      }
      addLibraryFolder(normalized, libraryBaseName(normalized));
      await refreshLibraryAssets();
    } catch (error) {
      setLibraryStatus("폴더 경로를 연결하지 못했습니다: " + errorMessage(error), true);
    }
  }

  function addLibraryFolder(folderPath, name) {
    var normalized = normalizePath(folderPath);
    var existing;
    if (!normalized) {
      return;
    }
    existing = findLibraryFolder(normalized);
    if (!existing) {
      state.libraryFolders.unshift({
        path: normalized,
        name: name || libraryBaseName(normalized),
        addedAt: new Date().toISOString()
      });
    }
    state.activeLibraryFolder = normalized;
    state.libraryCurrentPath = normalized;
    saveLibraryFolders();
    renderLibraryFolders();
  }

  function removeActiveLibraryFolder() {
    var active = state.activeLibraryFolder;
    var next = [];
    var i;
    if (!active) {
      setLibraryStatus("제거할 폴더가 없습니다.", true);
      return;
    }
    for (i = 0; i < state.libraryFolders.length; i += 1) {
      if (state.libraryFolders[i].path !== active) {
        next.push(state.libraryFolders[i]);
      }
    }
    state.libraryFolders = next;
    state.activeLibraryFolder = next.length ? next[0].path : "";
    state.libraryCurrentPath = state.activeLibraryFolder;
    state.libraryAssets = [];
    state.selectedLibraryAsset = null;
    saveLibraryFolders();
    renderLibraryFolders();
    renderLibraryAssets();
    renderLibraryPreview();
    setLibraryStatus(state.activeLibraryFolder ? "폴더를 제거했습니다. 새 폴더를 선택하세요." : "연결된 폴더가 없습니다.");
    if (state.activeLibraryFolder) {
      refreshLibraryAssets();
    }
  }

  function findLibraryFolder(folderPath) {
    var normalized = normalizePath(folderPath);
    var i;
    for (i = 0; i < state.libraryFolders.length; i += 1) {
      if (state.libraryFolders[i].path === normalized) {
        return state.libraryFolders[i];
      }
    }
    return null;
  }

  function setActiveLibraryFolder(folderPath) {
    var normalized = normalizePath(folderPath);
    if (!normalized || normalized === state.activeLibraryFolder) {
      return;
    }
    state.activeLibraryFolder = normalized;
    state.libraryCurrentPath = normalized;
    state.libraryAssets = [];
    state.selectedLibraryAsset = null;
    saveLibraryFolders();
    renderLibraryFolders();
    renderLibraryAssets();
    renderLibraryPreview();
    refreshLibraryAssets();
  }

  function currentLibrarySourcePinTarget() {
    var root = normalizePath(state.activeLibraryFolder);
    var current = normalizePath(state.libraryCurrentPath || root);
    if (!root || !current || state.libraryFavoritesOnly || state.libraryBrowseMode === "all") {
      return "";
    }
    if (!pathInsideLibraryRoot(current, root) || current === root) {
      return "";
    }
    if (findLibraryFolder(current)) {
      return "";
    }
    return current;
  }

  function refreshLibraryPathPinButton(forceDisabled) {
    var target = currentLibrarySourcePinTarget();
    var disabled = forceDisabled === undefined ? !!state.libraryBusy : !!forceDisabled;
    if (!els.pinLibraryCurrentPathButton) {
      return;
    }
    els.pinLibraryCurrentPathButton.disabled = disabled || !target;
    els.pinLibraryCurrentPathButton.title = target
      ? "현재 폴더를 소스 폴더에 추가: " + target
      : "소스 폴더의 하위 폴더에서 사용할 수 있습니다.";
  }

  async function pinCurrentLibraryPathAsSourceFolder() {
    var root = normalizePath(state.activeLibraryFolder);
    var current = normalizePath(state.libraryCurrentPath || root);
    var target = currentLibrarySourcePinTarget();
    if (!target) {
      if (current && root && current !== root && findLibraryFolder(current)) {
        setLibraryStatus("현재 위치는 이미 소스 폴더로 연결되어 있습니다: " + current);
      } else if (current && root && current === root) {
        setLibraryStatus("현재 위치는 이미 소스 폴더입니다.");
      } else {
        setLibraryStatus("현재 폴더를 추가할 수 없습니다.", true);
      }
      refreshLibraryPathPinButton();
      return;
    }
    if (findLibraryFolder(target)) {
      setLibraryStatus("현재 위치는 이미 소스 폴더로 연결되어 있습니다: " + target);
      refreshLibraryPathPinButton();
      return;
    }
    addLibraryFolder(target, libraryBaseName(target));
    setLibraryStatus("현재 폴더를 소스 폴더에 추가했습니다: " + target);
    await refreshLibraryAssets();
  }

  function renderLibraryFolders() {
    var list = els.libraryFolderList;
    var summary = els.libraryFolderSummary;
    var i;
    var folder;
    var button;
    var title;
    var pathLabel;
    if (summary) {
      summary.textContent = state.libraryFolders.length
        ? state.libraryFolders.length + "개 폴더 연결됨"
        : "연결된 폴더가 없습니다.";
    }
    if (!list) {
      return;
    }
    list.innerHTML = "";
    list.classList.toggle("empty", !state.libraryFolders.length);
    if (!state.libraryFolders.length) {
      list.textContent = "폴더를 연결하면 여기에 표시됩니다.";
      return;
    }
    for (i = 0; i < state.libraryFolders.length; i += 1) {
      folder = state.libraryFolders[i];
      button = document.createElement("button");
      title = document.createElement("strong");
      pathLabel = document.createElement("small");
      button.type = "button";
      button.className = "library-folder-button";
      button.classList.toggle("active", folder.path === state.activeLibraryFolder);
      title.textContent = folder.name || libraryBaseName(folder.path);
      pathLabel.textContent = folder.path;
      button.appendChild(title);
      button.appendChild(pathLabel);
      button.addEventListener("click", makeLibraryFolderHandler(folder.path));
      list.appendChild(button);
    }
  }

  function makeLibraryFolderHandler(folderPath) {
    return function () {
      setActiveLibraryFolder(folderPath);
    };
  }

  async function refreshLibraryAssets() {
    if (state.libraryBusy) {
      return;
    }
    if (!state.activeLibraryFolder) {
      setLibraryStatus("먼저 폴더를 연결하세요.", true);
      return;
    }
    if (!node.available || !node.fs || !node.path) {
      setLibraryStatus("CEP Node 연동을 사용할 수 없어 폴더를 스캔할 수 없습니다.", true);
      return;
    }
    state.libraryBusy = true;
    setLibraryBusy(true);
    state.libraryCurrentPath = resolveSavedLibraryCurrentPath(state.libraryCurrentPath || state.activeLibraryFolder);
    setLibraryStatus(state.libraryBrowseMode === "all" ? "전체 자산을 스캔하는 중입니다." : "현재 폴더를 스캔하는 중입니다.");
    try {
      state.libraryAssets = scanLibraryFolder(state.activeLibraryFolder, state.libraryCurrentPath);
      state.selectedLibraryAsset = null;
      state.libraryVideoThumbs = {};
      state.libraryThumbRunId += 1;
      saveLibraryFolders();
      renderLibraryExtensionFilter();
      renderLibraryAssets();
      renderLibraryPreview();
      setLibraryStatus(formatLibraryEntryScanStatus());
    } catch (error) {
      state.libraryAssets = [];
      state.selectedLibraryAsset = null;
      state.libraryVideoThumbs = {};
      state.libraryThumbRunId += 1;
      renderLibraryExtensionFilter();
      renderLibraryAssets();
      renderLibraryPreview();
      setLibraryStatus("폴더를 스캔하지 못했습니다: " + errorMessage(error), true);
    } finally {
      state.libraryBusy = false;
      setLibraryBusy(false);
    }
  }

  function scanLibraryFolder(rootPath, currentPath) {
    var root = normalizePath(rootPath);
    var current = normalizePath(currentPath || root);
    var result = [];
    if (!node.fs.existsSync(root)) {
      throw new Error("폴더를 찾을 수 없습니다: " + root);
    }
    if (state.libraryBrowseMode === "all") {
      walkLibraryFolder(root, root, result);
      sortLibraryEntries(result);
      return result;
    }
    if (!pathInsideLibraryRoot(current, root)) {
      current = root;
      state.libraryCurrentPath = root;
    }
    if (!node.fs.existsSync(current) || !node.fs.statSync(current).isDirectory()) {
      current = root;
      state.libraryCurrentPath = root;
    }
    pushLibraryParentEntry(root, current, result);
    scanLibraryDirectory(root, current, result);
    sortLibraryEntries(result);
    return result;
  }

  function walkLibraryFolder(rootPath, currentPath, result) {
    var names;
    var i;
    var name;
    var fullPath;
    var stat;
    if (result.length >= MAX_LIBRARY_ASSETS) {
      return;
    }
    try {
      names = node.fs.readdirSync(currentPath);
    } catch (_) {
      return;
    }
    for (i = 0; i < names.length && result.length < MAX_LIBRARY_ASSETS; i += 1) {
      name = names[i];
      if (shouldSkipLibraryName(name)) {
        continue;
      }
      fullPath = node.path.join(currentPath, name);
      try {
        stat = node.fs.statSync(fullPath);
      } catch (_) {
        continue;
      }
      if (stat.isDirectory && stat.isDirectory()) {
        walkLibraryFolder(rootPath, fullPath, result);
      } else if (stat.isFile && stat.isFile()) {
        pushLibraryAsset(rootPath, fullPath, stat, result);
      }
    }
  }

  function scanLibraryDirectory(rootPath, currentPath, result) {
    var names;
    var i;
    var name;
    var fullPath;
    var stat;
    try {
      names = node.fs.readdirSync(currentPath);
    } catch (_) {
      return;
    }
    for (i = 0; i < names.length && result.length < MAX_LIBRARY_ASSETS; i += 1) {
      name = names[i];
      if (shouldSkipLibraryName(name)) {
        continue;
      }
      fullPath = node.path.join(currentPath, name);
      try {
        stat = node.fs.statSync(fullPath);
      } catch (_) {
        continue;
      }
      if (stat.isDirectory && stat.isDirectory()) {
        pushLibraryFolderEntry(rootPath, fullPath, stat, result);
      } else if (stat.isFile && stat.isFile()) {
        pushLibraryAsset(rootPath, fullPath, stat, result);
      }
    }
  }

  function sortLibraryEntries(entries) {
    entries.sort(function (a, b) {
      var folderA = a.kind === "parent" ? -1 : (a.kind === "folder" ? 0 : 1);
      var folderB = b.kind === "parent" ? -1 : (b.kind === "folder" ? 0 : 1);
      var nameA = lowerText(a.name || a.relativePath || "");
      var nameB = lowerText(b.name || b.relativePath || "");
      if (folderA !== folderB) {
        return folderA - folderB;
      }
      return nameA < nameB ? -1 : (nameA > nameB ? 1 : 0);
    });
  }

  function shouldSkipLibraryName(name) {
    var text = String(name || "");
    return !text || text.charAt(0) === "." || text === "node_modules" || text === "$RECYCLE.BIN";
  }

  function pushLibraryAsset(rootPath, fullPath, stat, result) {
    var ext = libraryExtension(fullPath);
    var kind = libraryKindForExtension(ext);
    var relativePath;
    if (!kind) {
      return;
    }
    relativePath = node.path.relative(rootPath, fullPath).replace(/\\/g, "/");
    result.push({
      path: normalizePath(fullPath),
      name: libraryBaseName(fullPath),
      ext: ext,
      kind: kind,
      relativePath: relativePath,
      folder: normalizePath(rootPath),
      size: stat && stat.size ? Number(stat.size) : 0,
      modifiedAt: stat && stat.mtime ? stat.mtime.toISOString() : ""
    });
  }

  function pushLibraryFolderEntry(rootPath, fullPath, stat, result) {
    var relativePath = node.path.relative(rootPath, fullPath).replace(/\\/g, "/");
    result.push({
      path: normalizePath(fullPath),
      name: libraryBaseName(fullPath),
      ext: "",
      kind: "folder",
      relativePath: relativePath,
      folder: normalizePath(rootPath),
      size: 0,
      modifiedAt: stat && stat.mtime ? stat.mtime.toISOString() : ""
    });
  }

  function pushLibraryParentEntry(rootPath, currentPath, result) {
    var root = normalizePath(rootPath);
    var current = normalizePath(currentPath || root);
    var atRoot = current === root;
    var parent = atRoot || !node.available || !node.path ? root : normalizePath(node.path.dirname(current));
    if (!pathInsideLibraryRoot(parent, root)) {
      parent = root;
    }
    result.push({
      path: parent,
      name: "상위 폴더",
      ext: "",
      kind: "parent",
      relativePath: atRoot ? "연결 폴더 루트" : node.path.relative(root, parent).replace(/\\/g, "/") || "루트",
      folder: root,
      size: 0,
      modifiedAt: "",
      parentAtRoot: atRoot
    });
  }

  function pathInsideLibraryRoot(filePath, rootPath) {
    var path = normalizePath(filePath).replace(/\//g, "\\").toLowerCase();
    var root = normalizePath(rootPath).replace(/\//g, "\\").toLowerCase();
    if (!path || !root) {
      return false;
    }
    return path === root || path.indexOf(root + "\\") === 0;
  }

  function libraryCurrentRelativePath() {
    var root = normalizePath(state.activeLibraryFolder);
    var current = normalizePath(state.libraryCurrentPath || root);
    if (!root || !current || current === root || !node.available || !node.path) {
      return "";
    }
    return node.path.relative(root, current).replace(/\\/g, "/");
  }

  function libraryEntryCounts(entries) {
    var result = { folders: 0, files: 0 };
    var i;
    for (i = 0; i < entries.length; i += 1) {
      if (entries[i] && entries[i].kind === "folder") {
        result.folders += 1;
      } else if (entries[i] && entries[i].kind !== "parent") {
        result.files += 1;
      }
    }
    return result;
  }

  function formatLibraryEntryScanStatus() {
    var counts = libraryEntryCounts(state.libraryAssets);
    if (state.libraryBrowseMode === "all") {
      return state.libraryAssets.length
        ? "전체보기에서 파일 " + state.libraryAssets.length + "개를 불러왔습니다."
        : "전체보기에서 지원 파일을 찾지 못했습니다.";
    }
    if (!counts.folders && !counts.files) {
      return "현재 폴더에 표시할 하위 폴더나 지원 파일이 없습니다.";
    }
    return "현재 폴더에서 폴더 " + counts.folders + "개, 파일 " + counts.files + "개를 불러왔습니다.";
  }

  function goLibraryParentFolder() {
    var root = normalizePath(state.activeLibraryFolder);
    var current = normalizePath(state.libraryCurrentPath || root);
    var parent;
    if (!root || !current || current === root || !node.available || !node.path) {
      return;
    }
    parent = normalizePath(node.path.dirname(current));
    if (!pathInsideLibraryRoot(parent, root)) {
      parent = root;
    }
    openLibraryFolderPath(parent);
  }

  function openLibraryFolderPath(folderPath) {
    var normalized = normalizePath(folderPath);
    if (!normalized || !pathInsideLibraryRoot(normalized, state.activeLibraryFolder)) {
      normalized = state.activeLibraryFolder;
    }
    state.libraryCurrentPath = normalized;
    state.libraryPage = 1;
    state.selectedLibraryAsset = null;
    saveLibrarySessionState();
    state.libraryAssets = [];
    state.libraryVideoThumbs = {};
    state.libraryThumbRunId += 1;
    renderLibraryAssets();
    renderLibraryPreview();
    refreshLibraryAssets();
  }

  function renderLibraryPathControls() {
    var relative = libraryCurrentRelativePath();
    var atRoot = !relative;
    var label = state.libraryFavoritesOnly
      ? "즐겨찾기 / " + activeFavoriteGroup().name
      : (state.libraryBrowseMode === "all" ? "전체보기" : (relative || "루트"));
    if (els.libraryCurrentPathLabel) {
      els.libraryCurrentPathLabel.textContent = label;
      els.libraryCurrentPathLabel.title = state.libraryFavoritesOnly ? label : (state.libraryCurrentPath || state.activeLibraryFolder || "");
    }
    if (els.libraryUpFolderButton) {
      els.libraryUpFolderButton.disabled = state.libraryFavoritesOnly || state.libraryBrowseMode === "all" || atRoot || !state.activeLibraryFolder;
      els.libraryUpFolderButton.style.display = state.libraryFavoritesOnly || state.libraryBrowseMode === "all" ? "none" : "";
    }
    refreshLibraryPathPinButton();
  }

  function libraryExtension(filePath) {
    var name = String(filePath || "").replace(/\\/g, "/").split("/").pop() || "";
    var index = name.lastIndexOf(".");
    return index >= 0 ? name.slice(index + 1).toLowerCase() : "";
  }

  function libraryKindForExtension(ext) {
    var key;
    for (key in LIBRARY_EXTENSIONS) {
      if (LIBRARY_EXTENSIONS.hasOwnProperty(key) && LIBRARY_EXTENSIONS[key].indexOf(ext) >= 0) {
        return key;
      }
    }
    return "";
  }

  function renderLibraryExtensionFilter() {
    var select = els.libraryExtensionFilter;
    var current = state.libraryExtensionFilter || "all";
    var type = libraryTypeFilterValue(state.libraryTypeFilter || "all");
    var counts = {};
    var exts = [];
    var asset;
    var option;
    var i;
    if (!select) {
      return;
    }
    var source = currentLibraryAssetSource();
    for (i = 0; i < source.length; i += 1) {
      asset = source[i] || {};
      if (!asset.ext || (type !== "all" && asset.kind !== type)) {
        continue;
      }
      if (!counts[asset.ext]) {
        counts[asset.ext] = 0;
        exts.push(asset.ext);
      }
      counts[asset.ext] += 1;
    }
    exts.sort();
    select.innerHTML = "";
    option = document.createElement("option");
    option.value = "all";
    option.textContent = "확장자";
    select.appendChild(option);
    for (i = 0; i < exts.length; i += 1) {
      option = document.createElement("option");
      option.value = exts[i];
      option.textContent = "." + exts[i] + " (" + counts[exts[i]] + ")";
      select.appendChild(option);
    }
    if (current !== "all" && counts[current]) {
      select.value = current;
    } else {
      select.value = "all";
      state.libraryExtensionFilter = "all";
    }
  }

  function renderLibraryAssets() {
    var grid = els.libraryAssetGrid;
    var summary = els.libraryAssetSummary;
    var assets = filteredLibraryAssets();
    var totalPages;
    var pageStart;
    var pageAssets;
    var clearedSelection = false;
    var i;
    var button;
    state.libraryFilteredAssets = assets;
    applyLibraryViewSettings();
    renderLibraryPathControls();
    totalPages = libraryTotalPages(assets.length);
    if (state.libraryPage > totalPages) {
      state.libraryPage = totalPages;
    }
    if (state.libraryPage < 1) {
      state.libraryPage = 1;
    }
    pageStart = (state.libraryPage - 1) * state.libraryPageSize;
    pageAssets = assets.slice(pageStart, pageStart + state.libraryPageSize);
    updateLibraryPager(assets.length);
    if (summary) {
      summary.textContent = libraryAssetSummaryText(assets.length, pageStart, pageAssets.length);
    }
    if (!grid) {
      return;
    }
    grid.innerHTML = "";
    grid.classList.toggle("empty", !assets.length);
    if (!assets.length) {
      if (state.selectedLibraryAsset) {
        state.selectedLibraryAsset = null;
        renderLibraryPreview();
      } else {
        setLibraryActionAvailability(false);
      }
      grid.textContent = state.libraryFavoritesOnly
        ? "이 즐겨찾기 폴더에 표시할 자산이 없습니다."
        : (state.activeLibraryFolder ? "현재 폴더에 표시할 하위 폴더나 지원 파일이 없습니다." : "폴더를 연결하거나 선택하세요.");
      return;
    }
    if (state.selectedLibraryAsset && !assetStillVisible(state.selectedLibraryAsset, assets)) {
      state.selectedLibraryAsset = null;
      clearedSelection = true;
    }
    for (i = 0; i < pageAssets.length; i += 1) {
      button = libraryAssetButton(pageAssets[i]);
      grid.appendChild(button);
    }
    hydrateVideoThumbnails(pageAssets);
    if (clearedSelection) {
      renderLibraryPreview();
    } else {
      setLibraryActionAvailability(!!state.selectedLibraryAsset);
    }
  }

  function filteredLibraryAssets() {
    var query = lowerText(state.librarySearchQuery || "");
    var kind = libraryTypeFilterValue(state.libraryTypeFilter || "all");
    var ext = state.libraryExtensionFilter || "all";
    var source = currentLibraryAssetSource();
    var result = [];
    var asset;
    var searchable;
    var i;
    for (i = 0; i < source.length; i += 1) {
      asset = source[i];
      if (asset.kind === "parent") {
        result.push(asset);
        continue;
      }
      if (query) {
        searchable = lowerText((asset.name || "") + " " + (asset.relativePath || ""));
        if (searchable.indexOf(query) < 0) {
          continue;
        }
      }
      if (asset.kind === "folder") {
        result.push(asset);
        continue;
      }
      if (kind !== "all" && asset.kind !== kind) {
        continue;
      }
      if (ext !== "all" && asset.ext !== ext) {
        continue;
      }
      result.push(asset);
    }
    return result;
  }

  function currentLibraryAssetSource() {
    return state.libraryFavoritesOnly ? activeFavoriteAssets() : state.libraryAssets;
  }

  function libraryAssetSummaryText(total, pageStart, pageCount) {
    var group;
    var relative;
    var counts;
    var visible = total ? (pageStart + 1) + "-" + (pageStart + pageCount) + " / " + total + "개 표시" : "0개 표시";
    if (state.libraryFavoritesOnly) {
      group = activeFavoriteGroup();
      return "즐겨찾기 " + group.name + " / " + visible;
    }
    if (!state.activeLibraryFolder) {
      return "표시할 자산이 없습니다.";
    }
    if (state.libraryBrowseMode === "all") {
      return "전체보기 / " + visible + (state.libraryAssets.length >= MAX_LIBRARY_ASSETS ? " (상한 도달)" : "");
    }
    relative = libraryCurrentRelativePath();
    counts = libraryEntryCounts(state.libraryAssets);
    return (relative ? relative + " / " : "루트 / ") + visible + " / 폴더 " + counts.folders + " / 파일 " + counts.files + (state.libraryAssets.length >= MAX_LIBRARY_ASSETS ? " (상한 도달)" : "");
  }

  function libraryAssetCardMetaText(asset) {
    if (!asset) {
      return "";
    }
    if (asset.favoriteMissing) {
      return "파일 없음";
    }
    if (asset.kind === "parent") {
      return asset.parentAtRoot ? "연결 폴더 루트" : "상위로 이동";
    }
    if (asset.kind === "folder") {
      return "폴더";
    }
    return libraryKindLabel(asset.kind) + (asset.ext ? " / ." + asset.ext : "") + (asset.size ? " / " + formatBytes(asset.size) : "");
  }

  function libraryAssetLocationText(asset) {
    if (!asset) {
      return "";
    }
    return asset.relativePath || asset.path || "";
  }

  function libraryAssetButton(asset) {
    var button = document.createElement("div");
    var thumb = document.createElement("span");
    var thumbImage;
    var play;
    var kind = document.createElement("span");
    var info = document.createElement("span");
    var title = document.createElement("strong");
    var meta = document.createElement("em");
    var timelineAvailability = libraryTimelineAvailability(asset);
    var locationNode = document.createElement("small");
    var favoriteButton = document.createElement("button");
    var folderIcon;
    var isFolder = asset.kind === "folder";
    var isParent = asset.kind === "parent";
    button.className = "asset-card";
    button.setAttribute("role", "button");
    button.tabIndex = 0;
    button.setAttribute("data-kind", asset.kind || "other");
    button.setAttribute("data-timeline-state", timelineAvailability.state || "blocked");
    button.setAttribute("data-path", asset.path || "");
    button.setAttribute("aria-label", (asset.name || "자산") + (asset.relativePath ? ", " + asset.relativePath : ""));
    button.title = (asset.name || "") + (asset.path ? "\n" + asset.path : "");
    button.classList.toggle("active", sameLibraryAsset(asset, state.selectedLibraryAsset));
    button.classList.toggle("missing", !!asset.favoriteMissing);
    thumb.className = "asset-thumb";
    button.classList.toggle("disabled", !!asset.parentAtRoot);
    if (isFolder || isParent) {
      folderIcon = document.createElement("span");
      folderIcon.className = "asset-folder-icon";
      folderIcon.textContent = isParent ? "↑" : "▰";
      thumb.appendChild(folderIcon);
    } else if (asset.kind === "image" && canPreviewImage(asset.ext)) {
      thumbImage = document.createElement("img");
      thumbImage.src = localFileUrl(asset.path);
      thumbImage.alt = "";
      thumbImage.loading = "lazy";
      thumb.appendChild(thumbImage);
    } else if (asset.kind === "video") {
      if (state.libraryVideoThumbs[asset.path] && state.libraryVideoThumbs[asset.path].status === "ready") {
        thumbImage = document.createElement("img");
        thumbImage.src = state.libraryVideoThumbs[asset.path].src;
        thumbImage.alt = "";
        thumb.appendChild(thumbImage);
        thumb.classList.add("has-frame");
      }
      play = document.createElement("span");
      play.className = "asset-play";
      play.textContent = "▶";
      thumb.appendChild(play);
    }
    kind.className = "asset-kind";
    kind.textContent = shortLibraryKind(asset.kind);
    thumb.appendChild(kind);
    info.className = "asset-info";
    title.textContent = asset.name || "";
    meta.textContent = libraryAssetCardMetaText(asset);
    locationNode.textContent = libraryAssetLocationText(asset);
    info.appendChild(title);
    info.appendChild(meta);
    if (locationNode.textContent) {
      info.appendChild(locationNode);
    }
    button.appendChild(thumb);
    button.appendChild(info);
    if (!isFolder && !isParent) {
      favoriteButton.type = "button";
      favoriteButton.className = "asset-favorite-button";
      favoriteButton.classList.toggle("active", isFavoriteAsset(asset));
      favoriteButton.textContent = isFavoriteAsset(asset) ? "★" : "☆";
      favoriteButton.title = isFavoriteAsset(asset) ? "즐겨찾기에서 제거" : "즐겨찾기에 추가";
      favoriteButton.setAttribute("aria-label", favoriteButton.title);
      favoriteButton.addEventListener("click", function (event) {
        toggleLibraryFavorite(asset, event);
      });
      button.appendChild(favoriteButton);
    }
    button.addEventListener("click", function () {
      if (isParent && asset.parentAtRoot) {
        setLibraryStatus("연결된 폴더 위치보다 위로는 이동할 수 없습니다.");
      } else if (isFolder || isParent) {
        openLibraryFolderPath(asset.path);
      } else {
        selectLibraryAsset(asset);
      }
    });
    button.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (isParent && asset.parentAtRoot) {
          setLibraryStatus("연결된 폴더 위치보다 위로는 이동할 수 없습니다.");
        } else if (isFolder || isParent) {
          openLibraryFolderPath(asset.path);
        } else {
          selectLibraryAsset(asset);
        }
      }
    });
    return button;
  }

  function hydrateVideoThumbnails(assets) {
    var runId = ++state.libraryThumbRunId;
    var queue = [];
    var i;
    for (i = 0; i < assets.length; i += 1) {
      if (assets[i] && assets[i].kind === "video" && canPreviewVideo(assets[i].ext) && !state.libraryVideoThumbs[assets[i].path]) {
        queue.push(assets[i]);
      }
    }
    if (!queue.length) {
      return;
    }
    generateVideoThumbQueue(queue, runId, 0);
  }

  function generateVideoThumbQueue(queue, runId, index) {
    var asset;
    if (runId !== state.libraryThumbRunId || index >= queue.length) {
      return;
    }
    asset = queue[index];
    state.libraryVideoThumbs[asset.path] = { status: "loading" };
    captureVideoThumbnail(asset).then(function (src) {
      if (src && state.libraryVideoThumbs[asset.path]) {
        state.libraryVideoThumbs[asset.path] = { status: "ready", src: src };
        updateVideoThumbNode(asset.path, src);
      } else {
        state.libraryVideoThumbs[asset.path] = { status: "failed" };
      }
    }).catch(function () {
      state.libraryVideoThumbs[asset.path] = { status: "failed" };
    }).then(function () {
      setTimeout(function () {
        generateVideoThumbQueue(queue, runId, index + 1);
      }, 40);
    });
  }

  function captureVideoThumbnail(asset) {
    return new Promise(function (resolve, reject) {
      var video = document.createElement("video");
      var canvas = document.createElement("canvas");
      var context;
      var candidates = [];
      var best = null;
      var current = 0;
      var done = false;
      var timer;
      function finish(value) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        try {
          video.pause();
          video.removeAttribute("src");
          video.load();
        } catch (_) {}
        if (value) {
          resolve(value);
        } else {
          reject(new Error("thumbnail capture failed"));
        }
      }
      function drawCandidate() {
        var width = Math.max(160, Math.min(360, video.videoWidth || 240));
        var height = Math.max(90, Math.round(width * ((video.videoHeight || 135) / Math.max(1, video.videoWidth || 240))));
        var src;
        var score;
        try {
          canvas.width = width;
          canvas.height = height;
          context = canvas.getContext("2d");
          context.drawImage(video, 0, 0, width, height);
          score = frameBrightness(context, width, height);
          src = canvas.toDataURL("image/jpeg", 0.76);
          if (!best || score > best.score) {
            best = { score: score, src: src };
          }
          if (score > 26 || current >= candidates.length - 1) {
            finish(best && best.src);
            return;
          }
        } catch (error) {
          finish(best && best.src);
          return;
        }
        current += 1;
        seekCandidate();
      }
      function seekCandidate() {
        var target = candidates[current];
        try {
          video.currentTime = target;
        } catch (error) {
          finish(best && best.src);
        }
      }
      video.muted = true;
      video.preload = "metadata";
      video.playsInline = true;
      timer = setTimeout(function () {
        finish(best && best.src);
      }, 12000);
      video.onerror = function () {
        finish(best && best.src);
      };
      video.onloadedmetadata = function () {
        var duration = Number(video.duration || 0);
        candidates = videoThumbCandidates(duration);
        current = 0;
        seekCandidate();
      };
      video.onseeked = drawCandidate;
      video.src = localFileUrl(asset.path);
    });
  }

  function videoThumbCandidates(duration) {
    var max = isNaN(duration) || duration <= 0 ? 2 : Math.max(0.1, duration - 0.1);
    var values = [0.05, 0.25, 0.6, 1.2, 2.0];
    var result = [];
    var seen = {};
    var value;
    var i;
    for (i = 0; i < values.length; i += 1) {
      value = Math.min(max, values[i]);
      value = Math.round(value * 100) / 100;
      if (!seen[value]) {
        seen[value] = true;
        result.push(value);
      }
    }
    return result.length ? result : [0];
  }

  function frameBrightness(context, width, height) {
    var sample = context.getImageData(0, 0, width, height).data;
    var total = 0;
    var count = 0;
    var step = Math.max(4, Math.floor(sample.length / 1600 / 4) * 4);
    var i;
    for (i = 0; i < sample.length; i += step) {
      total += (sample[i] * 0.299) + (sample[i + 1] * 0.587) + (sample[i + 2] * 0.114);
      count += 1;
    }
    return count ? total / count : 0;
  }

  function updateVideoThumbNode(path, src) {
    var cards = els.libraryAssetGrid ? els.libraryAssetGrid.querySelectorAll(".asset-card") : [];
    var i;
    var card;
    var thumb;
    var img;
    for (i = 0; i < cards.length; i += 1) {
      card = cards[i];
      if (card.getAttribute("data-path") !== path) {
        continue;
      }
      thumb = card.querySelector(".asset-thumb");
      if (!thumb || thumb.querySelector("img")) {
        continue;
      }
      img = document.createElement("img");
      img.src = src;
      img.alt = "";
      thumb.insertBefore(img, thumb.firstChild);
      thumb.classList.add("has-frame");
    }
  }

  function updateLibraryAssetSelection() {
    var cards = els.libraryAssetGrid ? els.libraryAssetGrid.querySelectorAll(".asset-card") : [];
    var selectedPath = state.selectedLibraryAsset && state.selectedLibraryAsset.path ? state.selectedLibraryAsset.path : "";
    var i;
    var card;
    for (i = 0; i < cards.length; i += 1) {
      card = cards[i];
      card.classList.toggle("active", !!selectedPath && card.getAttribute("data-path") === selectedPath);
    }
  }

  function selectLibraryAsset(asset) {
    state.selectedLibraryAsset = asset || null;
    updateLibraryAssetSelection();
    renderLibraryPreview();
  }

  function assetStillVisible(asset, assets) {
    var i;
    for (i = 0; i < assets.length; i += 1) {
      if (sameLibraryAsset(asset, assets[i])) {
        return true;
      }
    }
    return false;
  }

  function sameLibraryAsset(left, right) {
    return !!(left && right && left.path === right.path);
  }

  function updateLibraryPreviewHeading(asset) {
    if (els.libraryPreviewTitle) {
      els.libraryPreviewTitle.textContent = asset && asset.name ? asset.name : "선택 없음";
      els.libraryPreviewTitle.title = asset && asset.name ? asset.name : "";
    }
    if (els.libraryPreviewMeta) {
      els.libraryPreviewMeta.textContent = libraryAssetPreviewMetaText(asset);
      els.libraryPreviewMeta.title = asset && asset.path ? asset.path : "";
    }
  }

  function libraryAssetPreviewMetaText(asset) {
    if (!asset) {
      return "목록에서 자산을 선택하세요.";
    }
    if (asset.favoriteMissing) {
      return "원본 파일 없음";
    }
    return libraryAssetCardMetaText(asset);
  }

  function renderLibraryAssetInspector(asset) {
    var inspector = els.libraryAssetInspector;
    var availability;
    if (!inspector) {
      return;
    }
    inspector.innerHTML = "";
    inspector.classList.toggle("empty", !asset);
    if (!asset) {
      appendLibraryInspectorRow(inspector, "상태", "파일을 선택하면 정보가 표시됩니다.");
      return;
    }
    appendLibraryInspectorRow(inspector, "이름", asset.name || "이름 없음", asset.name || "");
    appendLibraryInspectorRow(inspector, "유형", libraryAssetCardMetaText(asset));
    if (asset.kind !== "folder" && asset.kind !== "parent") {
      appendLibraryInspectorRow(inspector, "크기", asset.favoriteMissing ? "원본 파일 없음" : formatBytes(asset.size));
    }
    if (asset.modifiedAt) {
      appendLibraryInspectorRow(inspector, "수정일", String(asset.modifiedAt).slice(0, 10));
    }
    appendLibraryInspectorRow(inspector, asset.relativePath ? "위치" : "경로", asset.relativePath || asset.path || "", asset.path || "");
    availability = libraryTimelineAvailability(asset);
    appendLibraryInspectorRow(inspector, "타임라인", availability.label, availability.reason);
  }

  function appendLibraryInspectorRow(inspector, label, value, title) {
    var row = document.createElement("div");
    var dt = document.createElement("dt");
    var dd = document.createElement("dd");
    dt.textContent = label || "";
    dd.textContent = value || "";
    if (title) {
      dd.title = title;
    }
    row.appendChild(dt);
    row.appendChild(dd);
    inspector.appendChild(row);
  }

  function renderLibraryTimelineStatus(asset) {
    var availability = libraryTimelineAvailability(asset);
    if (!els.libraryTimelineStatus) {
      return;
    }
    els.libraryTimelineStatus.className = "library-timeline-status " + libraryTimelineAvailabilityClass(availability);
    els.libraryTimelineStatus.textContent = availability.label + " - " + availability.reason;
    els.libraryTimelineStatus.title = availability.reason;
  }

  function configureLibraryPreviewMedia(media) {
    if (!media) {
      return;
    }
    media.controls = true;
    media.preload = "metadata";
    media.muted = false;
    media.defaultMuted = false;
    try {
      media.volume = 1;
    } catch (_) {}
    media.addEventListener("play", function () {
      media.muted = false;
      media.defaultMuted = false;
      try {
        media.volume = 1;
      } catch (_) {}
    });
  }

  function renderLibraryPreview() {
    var preview = els.libraryPreview;
    var panel;
    var asset = state.selectedLibraryAsset;
    var src;
    var media;
    var info;
    var title;
    var meta;
    var pathNode;
    if (!preview) {
      return;
    }
    updateLibraryPreviewHeading(asset);
    renderLibraryAssetInspector(asset);
    renderLibraryTimelineStatus(asset);
    panel = preview.parentNode;
    if (panel && panel.classList) {
      panel.classList.toggle("empty-selection", !asset);
    }
    preview.innerHTML = "";
    preview.classList.toggle("empty", !asset);
    if (!asset) {
      preview.textContent = "자산을 선택하면 미리보기가 표시됩니다.";
      setLibraryActionAvailability(false);
      return;
    }
    preview.classList.remove("empty");
    if (asset.favoriteMissing) {
      info = document.createElement("div");
      title = document.createElement("strong");
      meta = document.createElement("span");
      pathNode = document.createElement("code");
      info.className = "library-file-preview";
      title.textContent = asset.name || "";
      meta.textContent = "파일을 찾을 수 없습니다. 원본 위치를 확인하세요.";
      pathNode.textContent = asset.path || "";
      info.appendChild(title);
      info.appendChild(meta);
      info.appendChild(pathNode);
      preview.appendChild(info);
      setLibraryActionAvailability(false);
      return;
    }
    src = localFileUrl(asset.path);
    if (renderLibrarySpecialPreview(preview, asset)) {
      renderLibraryAssetInspector(asset);
      renderLibraryTimelineStatus(asset);
      setLibraryActionAvailability(true);
      return;
    }
    if (asset.kind === "image" && canPreviewImage(asset.ext)) {
      media = document.createElement("img");
      media.src = src;
      media.alt = asset.name || "library image";
      preview.appendChild(media);
    } else if (asset.kind === "video" && canPreviewVideo(asset.ext)) {
      media = document.createElement("video");
      media.src = src;
      media.playsInline = true;
      configureLibraryPreviewMedia(media);
      preview.appendChild(media);
    } else if (asset.kind === "audio" && canPreviewAudio(asset.ext)) {
      media = document.createElement("audio");
      media.src = src;
      configureLibraryPreviewMedia(media);
      preview.appendChild(media);
    } else {
      info = document.createElement("div");
      title = document.createElement("strong");
      meta = document.createElement("span");
      pathNode = document.createElement("code");
      info.className = "library-file-preview";
      title.textContent = asset.name || "";
      meta.textContent = libraryAssetCardMetaText(asset);
      pathNode.textContent = asset.path || "";
      info.appendChild(title);
      info.appendChild(meta);
      info.appendChild(pathNode);
      preview.appendChild(info);
    }
    setLibraryActionAvailability(true);
  }

  function canPreviewImage(ext) {
    return ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "apng"].indexOf(ext) >= 0;
  }

  function canPreviewVideo(ext) {
    return ["mp4", "m4v", "mov", "webm", "ogv"].indexOf(ext) >= 0;
  }

  function canPreviewAudio(ext) {
    return ["mp3", "wav", "m4a", "aac", "ogg", "oga", "flac"].indexOf(ext) >= 0;
  }

  async function importSelectedLibraryAsset() {
    var payload;
    var raw;
    var result;
    if (!state.selectedLibraryAsset) {
      setLibraryStatus("먼저 자산을 선택하세요.", true);
      return;
    }
    if (state.selectedLibraryAsset.favoriteMissing) {
      setLibraryStatus("즐겨찾기 원본 파일을 찾을 수 없습니다.", true);
      return;
    }
    payload = libraryTimelinePayload(false);
    setLibraryBusy(true);
    setLibraryStatus("Premiere 프로젝트로 가져오는 중입니다.");
    try {
      raw = await hostJsonCall("importLibraryAsset", payload, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setLibraryStatus(formatLibraryImportResult(result.data));
        addMessage("system", "라이브러리 자산 가져오기 완료\n" + formatLibraryImportResult(result.data));
      } else {
        setLibraryStatus(result && result.error ? result.error : "가져오기에 실패했습니다.", true);
      }
    } catch (error) {
      setLibraryStatus("가져오기에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setLibraryBusy(false);
    }
  }

  async function addSelectedLibraryAssetToTimeline() {
    var payload;
    var raw;
    var result;
    if (!state.selectedLibraryAsset) {
      setLibraryStatus("먼저 자산을 선택하세요.", true);
      return;
    }
    if (state.selectedLibraryAsset.favoriteMissing) {
      setLibraryStatus("즐겨찾기 원본 파일을 찾을 수 없습니다.", true);
      return;
    }
    if (node.available && node.fs && state.selectedLibraryAsset.path && !node.fs.existsSync(state.selectedLibraryAsset.path)) {
      setLibraryStatus("원본 파일을 찾을 수 없습니다: " + state.selectedLibraryAsset.path, true);
      return;
    }
    if (state.hostPremiere === false) {
      setLibraryStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    if (!libraryTimelineSupported(state.selectedLibraryAsset)) {
      setLibraryStatus(libraryTimelineUnsupportedReason(state.selectedLibraryAsset), true);
      return;
    }
    payload = libraryTimelinePayload(true);
    if (!(await confirmLibraryTimelineAdd(state.selectedLibraryAsset, payload))) {
      setLibraryStatus("타임라인 추가를 취소했습니다.");
      return;
    }
    setLibraryBusy(true);
    setLibraryStatus("프로젝트로 가져온 뒤 활성 시퀀스에 추가하는 중입니다.");
    try {
      if (state.selectedLibraryAsset.ext === "svg") {
        setLibraryStatus("Preparing safe SVG timeline proxy.");
        payload = await librarySvgTimelinePayload(state.selectedLibraryAsset, payload);
      }
      raw = await hostJsonCall("addLibraryAssetToTimeline", payload, LIBRARY_TIMELINE_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setLibraryStatus(formatLibraryTimelineResult(result.data));
        addMessage("system", "라이브러리 자산 타임라인 추가 완료\n" + formatLibraryTimelineResult(result.data));
      } else {
        setLibraryStatus(result && result.error ? result.error : "타임라인 추가에 실패했습니다.", true);
      }
    } catch (error) {
      setLibraryStatus("타임라인 추가에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setLibraryBusy(false);
    }
  }

  function setPasteBusy(isBusy) {
    state.pasteBusy = !!isBusy;
    if (els.pasteToolButton) {
      els.pasteToolButton.disabled = state.pasteBusy;
      els.pasteToolButton.classList.toggle("paste-action-running", state.pasteBusy);
      els.pasteToolButton.setAttribute("aria-busy", state.pasteBusy ? "true" : "false");
    }
    if (els.refreshPasteImageCandidatesButton) {
      els.refreshPasteImageCandidatesButton.disabled = state.pasteBusy;
    }
    if (els.addSelectedPasteImageButton) {
      els.addSelectedPasteImageButton.disabled = state.pasteBusy || !selectedPasteImageCandidate();
    }
  }

  function setPasteStatus(message, isError) {
    if (els.pasteStatus) {
      els.pasteStatus.textContent = message || "";
    }
    if (els.pasteError) {
      els.pasteError.textContent = isError ? (message || "Unknown error") : (state.pasteLastError || "-");
    }
    if (els.pasteImageModalStatus) {
      els.pasteImageModalStatus.textContent = message || "";
      els.pasteImageModalStatus.classList.toggle("error-text", !!isError);
    }
  }

  function renderPasteStatus() {
    var result = state.pasteLastResult;
    if (els.pasteLastImageInfo) {
      if (result && result.path) {
        els.pasteLastImageInfo.textContent = [
          libraryBaseName(result.path),
          result.sequenceName ? "Sequence: " + result.sequenceName : "",
          result.videoTrackIndex !== undefined ? "V" + (Number(result.videoTrackIndex) + 1) : ""
        ].filter(Boolean).join(" · ");
      } else {
        els.pasteLastImageInfo.textContent = "아직 붙여넣은 이미지가 없습니다.";
      }
    }
    setPasteStatus(result ? "Paste 완료: " + libraryBaseName(result.path) : "클립보드 이미지를 PNG로 저장하고 현재 시퀀스의 빈 비디오 트랙에 추가합니다.", false);
    setPasteBusy(state.pasteBusy);
  }

  function pasteTimelinePayload(saved) {
    return {
      path: saved.path,
      name: libraryBaseName(saved.path),
      extension: "png",
      assetType: "image",
      targetBinName: PASTE_PROJECT_BIN_NAME,
      durationSeconds: PASTE_IMAGE_DURATION_SECONDS,
      mode: "insert",
      preferEmptyVideoTrack: true,
      preferEmptyAudioTrack: false,
      requireEmptyTimelineTrack: true,
      allowCreateVideoTrack: true,
      forceNewVideoTrack: true,
      source: "clipboard",
      clipboardMethod: saved.method || "",
      assetId: "paste:" + normalizePath(saved.path)
    };
  }

  function confirmPasteClipboardImage(inspection) {
    var method = inspection && inspection.method ? inspection.method : "clipboard";
    return showPanelConfirm({
      title: "Paste image",
      message: "클립보드 이미지를 PNG로 저장한 뒤 현재 타임라인의 빈 비디오 트랙에 삽입합니다.\n\nMethod: " + method,
      confirmText: "삽입"
    });
  }

  function pasteImageCandidateDateLabel(candidate) {
    var date;
    if (!candidate || !candidate.createdAt) {
      return "";
    }
    date = new Date(candidate.createdAt);
    if (isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleString();
  }

  function pasteImageCandidateById(candidateId) {
    var i;
    for (i = 0; i < state.pasteImageCandidates.length; i += 1) {
      if (state.pasteImageCandidates[i].id === candidateId) {
        return state.pasteImageCandidates[i];
      }
    }
    return null;
  }

  function selectedPasteImageCandidate() {
    return pasteImageCandidateById(state.pasteSelectedCandidateId);
  }

  function updatePasteImageCandidateControls() {
    if (els.addSelectedPasteImageButton) {
      els.addSelectedPasteImageButton.disabled = state.pasteBusy || !selectedPasteImageCandidate();
    }
    if (els.refreshPasteImageCandidatesButton) {
      els.refreshPasteImageCandidatesButton.disabled = state.pasteBusy;
    }
  }

  function selectPasteImageCandidate(candidateId) {
    var i;
    for (i = 0; i < state.pasteImageCandidates.length; i += 1) {
      if (state.pasteImageCandidates[i].id === candidateId) {
        state.pasteSelectedCandidateId = candidateId;
        renderPasteImageCandidateList();
        return;
      }
    }
  }

  function renderPasteImageCandidateList() {
    var list = els.pasteImageCandidateList;
    var candidate;
    var card;
    var thumb;
    var image;
    var copy;
    var title;
    var badge;
    var meta;
    var metaText;
    var previewButton;
    var selected;
    var i;
    if (!list) {
      updatePasteImageCandidateControls();
      return;
    }
    list.innerHTML = "";
    list.classList.toggle("empty", !state.pasteImageCandidates.length);
    if (!state.pasteImageCandidates.length) {
      list.textContent = "최근 스크린샷이 없습니다. Windows Pictures\\Screenshots 또는 OneDrive Screenshots 저장 위치를 확인한 뒤 새로고침하세요.";
      updatePasteImageCandidateControls();
      return;
    }
    for (i = 0; i < state.pasteImageCandidates.length; i += 1) {
      candidate = state.pasteImageCandidates[i];
      selected = candidate.id === state.pasteSelectedCandidateId;
      card = document.createElement("div");
      card.className = "paste-image-candidate-card" + (selected ? " selected" : "") + (i === 0 ? " latest" : "");
      card.tabIndex = 0;
      card.setAttribute("role", "option");
      card.setAttribute("aria-selected", selected ? "true" : "false");
      card.setAttribute("data-paste-candidate-id", candidate.id);
      thumb = document.createElement("span");
      thumb.className = "paste-image-candidate-thumb";
      image = document.createElement("img");
      image.src = localFileUrl(candidate.path);
      image.alt = candidate.name || "Screenshot";
      image.loading = "lazy";
      thumb.appendChild(image);
      copy = document.createElement("span");
      copy.className = "paste-image-candidate-copy";
      badge = document.createElement("span");
      badge.className = "paste-image-candidate-badge";
      badge.textContent = i === 0 ? "최신 캡쳐" : "스크린샷";
      title = document.createElement("strong");
      title.textContent = candidate.name || "Screenshot";
      meta = document.createElement("span");
      meta.className = "paste-image-candidate-meta";
      metaText = [
        candidate.sourceLabel,
        pasteImageCandidateDateLabel(candidate)
      ].filter(Boolean).join(" · ");
      meta.textContent = metaText || "스크린샷";
      copy.appendChild(badge);
      copy.appendChild(title);
      copy.appendChild(meta);
      previewButton = document.createElement("button");
      previewButton.type = "button";
      previewButton.className = "paste-image-candidate-preview";
      previewButton.setAttribute("data-paste-candidate-preview", candidate.id);
      previewButton.textContent = "확대보기";
      previewButton.setAttribute("aria-label", (candidate.name || "Screenshot") + " 확대보기");
      copy.appendChild(previewButton);
      card.appendChild(thumb);
      card.appendChild(copy);
      list.appendChild(card);
    }
    updatePasteImageCandidateControls();
  }

  function handlePasteCandidateListClick(event) {
    var previewButton = event && event.target && event.target.closest ? event.target.closest("[data-paste-candidate-preview]") : null;
    var card;
    if (previewButton) {
      event.preventDefault();
      event.stopPropagation();
      openPasteImagePreview(previewButton.getAttribute("data-paste-candidate-preview"));
      return;
    }
    card = event && event.target && event.target.closest ? event.target.closest("[data-paste-candidate-id]") : null;
    if (!card) {
      return;
    }
    selectPasteImageCandidate(card.getAttribute("data-paste-candidate-id"));
  }

  function handlePasteCandidateListKeydown(event) {
    var card;
    if (!event || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }
    if (event.target && event.target.closest && event.target.closest("[data-paste-candidate-preview]")) {
      return;
    }
    card = event.target && event.target.closest ? event.target.closest("[data-paste-candidate-id]") : null;
    if (!card) {
      return;
    }
    event.preventDefault();
    selectPasteImageCandidate(card.getAttribute("data-paste-candidate-id"));
  }

  function isPasteImagePreviewOpen() {
    return !!(els.pasteImagePreviewModal && !els.pasteImagePreviewModal.hidden);
  }

  function focusSelectedPasteImageCard() {
    var card = null;
    try {
      card = els.pasteImageCandidateList && els.pasteImageCandidateList.querySelector ? els.pasteImageCandidateList.querySelector(".paste-image-candidate-card.selected") : null;
      if (card && card.focus) {
        card.focus();
      } else if (els.addSelectedPasteImageButton && els.addSelectedPasteImageButton.focus) {
        els.addSelectedPasteImageButton.focus();
      }
    } catch (_) {}
  }

  function openPasteImagePreview(candidateId) {
    var candidate = pasteImageCandidateById(candidateId);
    var metaText;
    if (!candidate || !els.pasteImagePreviewModal || !els.pasteImagePreviewImage) {
      return;
    }
    metaText = [
      candidate.name,
      candidate.sourceLabel,
      pasteImageCandidateDateLabel(candidate)
    ].filter(Boolean).join(" · ");
    if (els.pasteImagePreviewTitle) {
      els.pasteImagePreviewTitle.textContent = "스크린샷 확대보기";
    }
    if (els.pasteImagePreviewMeta) {
      els.pasteImagePreviewMeta.textContent = metaText;
    }
    els.pasteImagePreviewImage.src = localFileUrl(candidate.path);
    els.pasteImagePreviewImage.alt = (candidate.name || "Screenshot") + " 확대보기";
    els.pasteImagePreviewModal.hidden = false;
    setTimeout(function () {
      try {
        if (els.closePasteImagePreviewButton) {
          els.closePasteImagePreviewButton.focus();
        }
      } catch (_) {}
    }, 0);
  }

  function closePasteImagePreview() {
    var wasOpen = isPasteImagePreviewOpen();
    if (els.pasteImagePreviewModal) {
      els.pasteImagePreviewModal.hidden = true;
    }
    if (els.pasteImagePreviewImage) {
      els.pasteImagePreviewImage.removeAttribute("src");
    }
    if (els.pasteImagePreviewMeta) {
      els.pasteImagePreviewMeta.textContent = "";
    }
    if (wasOpen && els.pasteImageModal && !els.pasteImageModal.hidden) {
      focusSelectedPasteImageCard();
    }
  }

  function handlePasteImageModalKeydown(event) {
    if (event.key === "Escape") {
      if (isPasteImagePreviewOpen()) {
        closePasteImagePreview();
        return;
      }
      closePasteImageModal();
    }
  }

  function openPasteImageModal() {
    if (!els.pasteImageModal) {
      return;
    }
    els.pasteImageModal.hidden = false;
    document.addEventListener("keydown", handlePasteImageModalKeydown);
    renderPasteImageCandidateList();
    setTimeout(function () {
      try {
        if (els.refreshPasteImageCandidatesButton) {
          els.refreshPasteImageCandidatesButton.focus();
        }
      } catch (_) {}
    }, 0);
  }

  function closePasteImageModal() {
    closePasteImagePreview();
    if (els.pasteImageModal) {
      els.pasteImageModal.hidden = true;
    }
    document.removeEventListener("keydown", handlePasteImageModalKeydown);
  }

  async function refreshPasteImageCandidates() {
    var result;
    var candidates;
    if (state.pasteBusy) {
      return;
    }
    setPasteBusy(true);
    state.pasteLastError = "";
    state.pasteImageCandidates = [];
    state.pasteSelectedCandidateId = "";
    renderPasteImageCandidateList();
    setPasteStatus("최근 스크린샷을 다시 스캔하는 중입니다.", false);
    try {
      result = await collectScreenshotImageCandidates();
      candidates = result && result.candidates ? result.candidates : [];
      state.pasteImageCandidates = sortPasteImageCandidatesByCaptureTime(candidates);
      state.pasteSelectedCandidateId = state.pasteImageCandidates.length ? state.pasteImageCandidates[0].id : "";
      renderPasteImageCandidateList();
      if (state.pasteImageCandidates.length) {
        setPasteStatus((result && result.status) || ("최근 스크린샷 " + String(state.pasteImageCandidates.length) + "개를 불러왔습니다."), false);
      } else {
        setPasteStatus("표시할 최근 스크린샷이 없습니다.", true);
      }
    } catch (error) {
      state.pasteLastError = errorMessage(error);
      state.pasteImageCandidates = [];
      state.pasteSelectedCandidateId = "";
      renderPasteImageCandidateList();
      setPasteStatus("스크린샷 후보 수집 실패: " + state.pasteLastError, true);
    } finally {
      setPasteBusy(false);
      updatePasteImageCandidateControls();
    }
  }

  async function handlePasteSidebarAction() {
    if (state.pasteBusy) {
      return;
    }
    openPasteImageModal();
    await refreshPasteImageCandidates();
  }

  async function addSelectedPasteImageToTimeline() {
    var selected;
    var success;
    if (state.pasteBusy) {
      return;
    }
    selected = selectedPasteImageCandidate();
    if (!selected) {
      setPasteStatus("추가할 스크린샷을 먼저 선택하세요.", true);
      return;
    }
    success = await pasteClipboardImage(selected);
    if (success) {
      closePasteImageModal();
    }
  }

  async function pasteClipboardImage(savedCandidate) {
    var saved;
    var payload;
    var raw;
    var result;
    if (state.pasteBusy) {
      return false;
    }
    if (state.hostPremiere === false) {
      setPasteStatus("Premiere Pro host is not available. Open the panel from Premiere Pro.", true);
      return false;
    }
    setPasteBusy(true);
    state.pasteLastError = "";
    setPasteStatus(savedCandidate ? "선택한 스크린샷을 Premiere에 추가하는 중입니다." : "클립보드 이미지를 확인하고 PNG로 저장하는 중입니다.", false);
    try {
      saved = savedCandidate || await saveClipboardImageToPng();
      payload = pasteTimelinePayload(saved);
      setPasteStatus("Premiere Project Bin으로 가져오고 빈 비디오 트랙에 삽입하는 중입니다.", false);
      raw = await hostJsonCall("addPastedImageToTimeline", payload, LIBRARY_TIMELINE_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        throw new Error(result && result.error ? result.error : "Paste timeline insert failed.");
      }
      state.pasteLastResult = Object.assign({}, saved, result.data || {});
      state.pasteLastError = "";
      renderPasteStatus();
      addMessage("system", "Paste image added\n" + formatLibraryTimelineResult(result.data || {}));
      return true;
    } catch (error) {
      state.pasteLastError = errorMessage(error);
      setPasteStatus("Paste 실패: " + state.pasteLastError, true);
      return false;
    } finally {
      setPasteBusy(false);
    }
  }

  function setUtilitySubtab(tab) {
    state.activeUtilitySubtab = tab === "chapter" ? "chapter" : (tab === "subtitleRemoval" ? "subtitleRemoval" : (tab === "audio" ? "audio" : "folder"));
    if (els.utilityFolderTabButton) {
      els.utilityFolderTabButton.classList.toggle("active", state.activeUtilitySubtab === "folder");
      els.utilityFolderTabButton.setAttribute("aria-selected", state.activeUtilitySubtab === "folder" ? "true" : "false");
    }
    if (els.utilityChapterTabButton) {
      els.utilityChapterTabButton.classList.toggle("active", state.activeUtilitySubtab === "chapter");
      els.utilityChapterTabButton.setAttribute("aria-selected", state.activeUtilitySubtab === "chapter" ? "true" : "false");
    }
    if (els.utilitySubtitleRemovalTabButton) {
      els.utilitySubtitleRemovalTabButton.classList.toggle("active", state.activeUtilitySubtab === "subtitleRemoval");
      els.utilitySubtitleRemovalTabButton.setAttribute("aria-selected", state.activeUtilitySubtab === "subtitleRemoval" ? "true" : "false");
    }
    if (els.utilityAudioTabButton) {
      els.utilityAudioTabButton.classList.toggle("active", state.activeUtilitySubtab === "audio");
      els.utilityAudioTabButton.setAttribute("aria-selected", state.activeUtilitySubtab === "audio" ? "true" : "false");
    }
    if (els.utilityFolderPanel) {
      els.utilityFolderPanel.style.display = state.activeUtilitySubtab === "folder" ? "" : "none";
    }
    if (els.utilityChapterPanel) {
      els.utilityChapterPanel.style.display = state.activeUtilitySubtab === "chapter" ? "" : "none";
    }
    if (els.utilitySubtitleRemovalPanel) {
      els.utilitySubtitleRemovalPanel.style.display = state.activeUtilitySubtab === "subtitleRemoval" ? "" : "none";
    }
    if (els.utilityAudioPanel) {
      els.utilityAudioPanel.style.display = state.activeUtilitySubtab === "audio" ? "" : "none";
    }
    if (state.activeUtilitySubtab === "chapter") {
      updateUtilityChapterStatusCards();
      renderUtilityChapterMarkers();
    } else if (state.activeUtilitySubtab === "subtitleRemoval") {
      updateUtilitySubtitleRemovalStatusCards();
      renderUtilitySubtitleRemovalClips();
      renderUtilitySubtitleRemovalResults();
    } else if (state.activeUtilitySubtab === "audio") {
      syncAudioSpeedControls("init");
      renderAudioResult(state.audioLastResult);
    }
  }

  function utilityModeLabel(value) {
    var mode = value || (els.utilityOrganizeModeInput ? els.utilityOrganizeModeInput.value : "extension");
    if (mode === "mediaType") {
      return "미디어 타입별";
    }
    if (mode === "sourceFolder") {
      return "소스 폴더별";
    }
    if (mode === "date") {
      return "날짜별";
    }
    if (mode === "offline") {
      return "오프라인 분리";
    }
    return "확장자별";
  }

  function setUtilityStatus(message, isError) {
    if (els.utilityStatus) {
      els.utilityStatus.textContent = message || "";
      els.utilityStatus.classList.toggle("error", !!isError);
    }
  }

  function setUtilityBusy(isBusy) {
    state.utilityBusy = !!isBusy;
    [
      els.scanUtilityProjectButton,
      els.previewUtilityOrganizationButton,
      els.utilityOrganizeModeInput,
      els.utilityRootBinNameInput,
      els.utilityReuseBinsCheck,
      els.utilityCreateEmptyBinsCheck,
      els.utilitySkipSequencesCheck,
      els.utilityOfflineBinCheck,
      els.scanUtilityCaptionMarkersButton,
      els.analyzeUtilityChapterMarkersButton,
      els.previewUtilityChapterMarkersButton,
      els.applyUtilityChapterMarkersButton,
      els.utilityChapterRangeInput,
      els.utilityChapterTargetCountInput,
      els.utilityChapterMinGapInput,
      els.utilityChapterMarkerColorInput,
      els.utilityChapterPrefixInput,
      els.utilityChapterDescriptionCheck,
      els.utilityChapterPreviewOnlyCheck,
      els.scanUtilitySubtitleRemovalClipsButton,
      els.analyzeUtilitySubtitleAreasButton,
      els.previewUtilitySubtitleRemovalButton,
      els.applyUtilitySubtitleRemovalButton,
      els.applyUtilitySubtitleManualAreaButton,
      els.utilitySubtitleXInput,
      els.utilitySubtitleYInput,
      els.utilitySubtitleWidthInput,
      els.utilitySubtitleHeightInput,
      els.utilitySubtitleShowAreaCheck,
      els.utilitySubtitlePreviewOnlyCheck
    ].forEach(function (element) {
      if (element) {
        element.disabled = state.utilityBusy;
      }
    });
    refreshUtilityActionAvailability();
  }

  function refreshUtilityActionAvailability() {
    if (els.applyUtilityOrganizationButton) {
      els.applyUtilityOrganizationButton.disabled = state.utilityBusy || !state.utilityPreview;
    }
    if (els.previewUtilityOrganizationButton) {
      els.previewUtilityOrganizationButton.disabled = state.utilityBusy;
    }
    if (els.analyzeUtilityChapterMarkersButton) {
      els.analyzeUtilityChapterMarkersButton.disabled = state.utilityBusy || !state.utilityChapterScan || !(state.utilityChapterScan.captions || []).length;
    }
    if (els.previewUtilityChapterMarkersButton) {
      els.previewUtilityChapterMarkersButton.disabled = state.utilityBusy || !state.utilityChapterReview.length;
    }
    if (els.applyUtilityChapterMarkersButton) {
      els.applyUtilityChapterMarkersButton.disabled = state.utilityBusy || !state.utilityChapterPreview;
    }
    if (els.scanUtilitySubtitleRemovalClipsButton) {
      els.scanUtilitySubtitleRemovalClipsButton.disabled = state.utilityBusy;
    }
    if (els.analyzeUtilitySubtitleAreasButton) {
      els.analyzeUtilitySubtitleAreasButton.disabled = state.utilityBusy || !utilitySubtitleRemovalSelectedClips().length;
    }
    if (els.previewUtilitySubtitleRemovalButton) {
      els.previewUtilitySubtitleRemovalButton.disabled = state.utilityBusy || !utilitySubtitleRemovalSelectedClips().length;
    }
    if (els.applyUtilitySubtitleRemovalButton) {
      els.applyUtilitySubtitleRemovalButton.disabled = state.utilityBusy || !utilitySubtitleRemovalSelectedClips().length;
    }
    if (els.applyUtilitySubtitleManualAreaButton) {
      els.applyUtilitySubtitleManualAreaButton.disabled = state.utilityBusy || !utilitySubtitleRemovalSelectedClips().length;
    }
  }

  function utilityOrganizationPayload(previewOnly) {
    var mode = els.utilityOrganizeModeInput ? els.utilityOrganizeModeInput.value : "extension";
    var skipSequences = els.utilitySkipSequencesCheck ? !!els.utilitySkipSequencesCheck.checked : UTILITY_SKIP_SEQUENCES_DEFAULT;
    return {
      organizeMode: mode,
      groupBy: mode,
      rootBinName: els.utilityRootBinNameInput ? els.utilityRootBinNameInput.value.trim() || "TF Organized" : "TF Organized",
      reuseExistingBins: els.utilityReuseBinsCheck ? !!els.utilityReuseBinsCheck.checked : UTILITY_REUSE_EXISTING_FOLDERS_DEFAULT,
      createEmptyBins: els.utilityCreateEmptyBinsCheck ? !!els.utilityCreateEmptyBinsCheck.checked : UTILITY_CREATE_EMPTY_FOLDERS_DEFAULT,
      skipSequences: skipSequences,
      includeSequences: !skipSequences,
      includeOffline: els.utilityOfflineBinCheck ? !!els.utilityOfflineBinCheck.checked : UTILITY_INCLUDE_OFFLINE_DEFAULT,
      previewOnly: !!previewOnly,
      dryRun: !!previewOnly,
      plannedMoves: state.utilityPreview && state.utilityPreview.plannedMoves ? state.utilityPreview.plannedMoves : [],
      projectSignature: state.utilityPreview && state.utilityPreview.projectSignature ? state.utilityPreview.projectSignature : "",
      scope: "all"
    };
  }

  function updateUtilityStatusCards() {
    var scan = state.utilityScan;
    var preview = state.utilityPreview;
    var result = state.utilityLastResult;
    if (els.utilityProjectStatus) {
      els.utilityProjectStatus.textContent = scan && scan.projectName ? scan.projectName : (scan && scan.hasProject ? "열림" : "대기 중");
    }
    if (els.utilityItemCount) {
      els.utilityItemCount.textContent = scan && scan.itemCount !== undefined ? String(scan.itemCount) : "-";
    }
    if (els.utilityModeStatus) {
      els.utilityModeStatus.textContent = utilityModeLabel();
    }
    if (els.utilityLastResult) {
      if (result) {
        els.utilityLastResult.textContent = "적용 " + String(result.moved || 0) + "개";
      } else if (preview) {
        els.utilityLastResult.textContent = "미리보기 " + String(preview.plannedMoveCount || 0) + "개";
      } else {
        els.utilityLastResult.textContent = "미리보기 필요";
      }
    }
    refreshUtilityActionAvailability();
  }

  async function scanUtilityProjectLibrary() {
    var raw;
    var result;
    if (state.utilityBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setUtilityStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    setUtilityBusy(true);
    setUtilityStatus("Project panel 항목을 스캔하는 중입니다.");
    try {
      raw = await hostJsonCall("scanUtilityProjectLibrary", {}, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        state.utilityScan = result.data || {};
        setUtilityStatus("스캔 완료: " + String(state.utilityScan.itemCount || 0) + "개 항목");
      } else {
        setUtilityStatus(result && result.error ? result.error : "프로젝트 스캔에 실패했습니다.", true);
      }
    } catch (error) {
      setUtilityStatus(error && error.message ? error.message : String(error), true);
    } finally {
      setUtilityBusy(false);
      updateUtilityStatusCards();
    }
  }

  async function previewUtilityFolderOrganization() {
    var payload;
    var raw;
    var result;
    if (state.utilityBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setUtilityStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    payload = utilityOrganizationPayload(true);
    setUtilityBusy(true);
    setUtilityStatus("정리 미리보기를 계산하는 중입니다.");
    try {
      raw = await hostJsonCall("previewUtilityFolderOrganization", payload, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        state.utilityPreview = result.data || {};
        state.utilityLastResult = null;
        setUtilityStatus("미리보기 완료: " + String(state.utilityPreview.plannedMoveCount || 0) + "개 이동 예정. 정리 적용을 누르면 확인 후 적용합니다.");
      } else {
        state.utilityPreview = null;
        setUtilityStatus(result && result.error ? result.error : "정리 미리보기에 실패했습니다.", true);
      }
    } catch (error) {
      state.utilityPreview = null;
      setUtilityStatus(error && error.message ? error.message : String(error), true);
    } finally {
      setUtilityBusy(false);
      renderUtilityOrganizationPreview();
      updateUtilityStatusCards();
    }
  }

  function utilityApplyConfirmMessage(preview) {
    var moveCount = preview && preview.plannedMoveCount !== undefined ? preview.plannedMoveCount : ((preview && preview.plannedMoves) || []).length;
    var binCount = preview && preview.targetBins ? preview.targetBins.length : 0;
    return [
      "Project panel 폴더 정리를 적용할까요?",
      "",
      "실제 파일은 이동하지 않고 Premiere Project panel의 항목만 폴더로 이동합니다.",
      "남아 있는 기존 폴더는 삭제하지 않고 정리 폴더 안의 '기존 폴더'로 모읍니다.",
      "이동 예정: " + String(moveCount || 0) + "개",
      "생성/사용 폴더: " + String(binCount || 0) + "개"
    ].join("\n");
  }

  function showUtilityApplyConfirmModal(preview) {
    return new Promise(function (resolve) {
      var overlay = document.createElement("div");
      var dialog = document.createElement("section");
      var title = document.createElement("strong");
      var body = document.createElement("p");
      var actions = document.createElement("div");
      var cancelButton = document.createElement("button");
      var applyButton = document.createElement("button");
      var resolved = false;
      var onKeydown;

      function close(value) {
        if (resolved) {
          return;
        }
        resolved = true;
        document.removeEventListener("keydown", onKeydown);
        if (overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }
        resolve(!!value);
      }

      overlay.className = "utility-confirm-overlay";
      dialog.className = "utility-confirm-dialog";
      title.textContent = "Project panel 폴더 정리를 적용할까요?";
      body.textContent = utilityApplyConfirmMessage(preview).split("\n").slice(2).join("\n");
      actions.className = "utility-confirm-actions";
      cancelButton.type = "button";
      cancelButton.textContent = "취소";
      applyButton.type = "button";
      applyButton.className = "danger-outline-action";
      applyButton.textContent = "적용";
      cancelButton.addEventListener("click", function () { close(false); });
      applyButton.addEventListener("click", function () { close(true); });
      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) {
          close(false);
        }
      });
      onKeydown = function (event) {
        if (event.key === "Escape") {
          close(false);
        }
      };
      document.addEventListener("keydown", onKeydown);
      actions.appendChild(cancelButton);
      actions.appendChild(applyButton);
      dialog.appendChild(title);
      dialog.appendChild(body);
      dialog.appendChild(actions);
      overlay.appendChild(dialog);
      document.body.appendChild(overlay);
      cancelButton.focus();
    });
  }

  async function applyUtilityFolderOrganization() {
    var payload;
    var raw;
    var result;
    if (state.utilityBusy || !state.utilityPreview) {
      return;
    }
    if (!(await showUtilityApplyConfirmModal(state.utilityPreview))) {
      setUtilityStatus("정리 적용을 취소했습니다.");
      refreshUtilityActionAvailability();
      return;
    }
    payload = utilityOrganizationPayload(false);
    setUtilityBusy(true);
    setUtilityStatus("Project panel 폴더 정리를 적용하는 중입니다.");
    try {
      raw = await hostJsonCall("applyUtilityFolderOrganization", payload, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        state.utilityLastResult = result.data || {};
        state.utilityPreview = null;
        setUtilityStatus(formatUtilityOrganizationResult(state.utilityLastResult));
      } else {
        setUtilityStatus(result && result.error ? result.error : "정리 적용에 실패했습니다.", true);
      }
    } catch (error) {
      setUtilityStatus(error && error.message ? error.message : String(error), true);
    } finally {
      setUtilityBusy(false);
      renderUtilityOrganizationPreview();
      updateUtilityStatusCards();
    }
  }

  function formatUtilityOrganizationResult(data) {
    var message;
    if (!data) {
      return "정리 결과가 없습니다.";
    }
    message = "정리 적용 완료: 이동 " + String(data.moved || 0) +
      "개, 폴더 생성 " + String(data.binsCreated || 0) +
      "개, 실패 " + String(data.failed || 0) + "개";
    if (Number(data.archivedExistingFolders || 0) > 0) {
      message += ", 기존 폴더 보관 " + String(data.archivedExistingFolders || 0) + "개";
    }
    return message;
  }

  function appendUtilityPreviewSectionHeading(list, label, count) {
    var row = document.createElement("div");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    row.className = "utility-preview-section-heading";
    title.textContent = label;
    meta.textContent = String(count || 0) + "개";
    row.appendChild(title);
    row.appendChild(meta);
    list.appendChild(row);
  }

  function renderUtilityOrganizationPreview() {
    var preview = state.utilityPreview;
    var list = els.utilityOrganizationPreviewList;
    var summary = els.utilityOrganizationSummary;
    var moves;
    var bins;
    var warnings;
    var i;
    var row;
    var title;
    var meta;
    if (summary) {
      if (preview) {
        summary.textContent = "이동 예정 " + String(preview.plannedMoveCount || 0) +
          "개 · 생성/사용 폴더 " + String((preview.targetBins || []).length) +
          "개 · 변경 없음 " + String(preview.unchangedCount || 0) +
          "개 · 분류 제한 " + String(preview.unclassifiedCount || 0) + "개";
      } else if (state.utilityLastResult) {
        summary.textContent = formatUtilityOrganizationResult(state.utilityLastResult);
      } else {
        summary.textContent = "아직 미리보기 결과가 없습니다.";
      }
    }
    if (!list) {
      return;
    }
    while (list.firstChild) {
      list.removeChild(list.firstChild);
    }
    if (!preview) {
      row = document.createElement("div");
      row.className = "utility-preview-empty";
      row.textContent = "정리 미리보기를 먼저 실행하세요. 적용 버튼은 preview 이후에만 사용할 수 있습니다.";
      list.appendChild(row);
      refreshUtilityActionAvailability();
      return;
    }
    bins = preview.targetBins || [];
    warnings = preview.warnings || [];
    appendUtilityPreviewSectionHeading(list, "생성될 폴더", bins.length);
    for (i = 0; i < bins.length; i += 1) {
      row = document.createElement("div");
      row.className = "utility-preview-bin";
      title = document.createElement("strong");
      title.textContent = bins[i].path || bins[i].name || "폴더";
      meta = document.createElement("span");
      meta.textContent = bins[i].archive ? String(bins[i].count || 0) + "개 기존 폴더" : String(bins[i].count || 0) + "개 항목";
      row.appendChild(title);
      row.appendChild(meta);
      list.appendChild(row);
    }
    moves = preview.plannedMoves || [];
    appendUtilityPreviewSectionHeading(list, "이동 예정 항목", moves.length);
    for (i = 0; i < moves.length && i < 80; i += 1) {
      row = document.createElement("button");
      row.className = "utility-preview-move";
      row.type = "button";
      title = document.createElement("strong");
      title.textContent = moves[i].name || "Project item";
      meta = document.createElement("span");
      meta.textContent = (moves[i].extension ? "." + moves[i].extension + " · " : "") + (moves[i].targetBinPath || moves[i].targetBin || "");
      row.appendChild(title);
      row.appendChild(meta);
      list.appendChild(row);
    }
    if (moves.length > 80) {
      row = document.createElement("div");
      row.className = "utility-preview-empty";
      row.textContent = "추가 " + String(moves.length - 80) + "개 이동 예정 항목은 적용 payload에 포함됩니다.";
      list.appendChild(row);
    }
    for (i = 0; i < warnings.length; i += 1) {
      row = document.createElement("div");
      row.className = "utility-preview-warning";
      row.textContent = warnings[i];
      list.appendChild(row);
    }
    refreshUtilityActionAvailability();
  }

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
    if (!result || !result.path) {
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
    if (!result || !result.path) {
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
    importButton.textContent = "Premiere 가져오기";
    importButton.addEventListener("click", function () { importUtilitySubtitleRemovalResult(result); });
    addButton.type = "button";
    addButton.textContent = "타임라인 추가";
    addButton.addEventListener("click", function () { addUtilitySubtitleRemovalResultToTimeline(result); });
    actions.appendChild(importButton);
    actions.appendChild(addButton);
    row.appendChild(actions);
    return row;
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

  async function organizeProjectLibrary() {
    var payload;
    var raw;
    var result;
    if (state.libraryBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setLibraryStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    payload = {
      groupBy: els.libraryOrganizeModeInput ? els.libraryOrganizeModeInput.value : "sourceFolder",
      rootBinName: els.libraryOrganizeRootInput ? els.libraryOrganizeRootInput.value.trim() : "",
      includeSequences: true,
      scope: "all"
    };
    if (!(await confirmProjectLibraryOrganize(payload))) {
      setLibraryStatus("프로젝트 정리를 취소했습니다.");
      return;
    }
    setLibraryBusy(true);
    setLibraryStatus("Project 패널 Bin을 정리하는 중입니다.");
    try {
      raw = await hostJsonCall("organizeProjectLibrary", payload, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setLibraryStatus(formatLibraryOrganizeResult(result.data));
        addMessage("system", "프로젝트 라이브러리 정리 완료\n" + formatLibraryOrganizeResult(result.data));
      } else {
        setLibraryStatus(result && result.error ? result.error : "프로젝트 정리에 실패했습니다.", true);
      }
    } catch (error) {
      setLibraryStatus("프로젝트 정리에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setLibraryBusy(false);
    }
  }

  function confirmProjectLibraryOrganize(payload) {
    var label = libraryOrganizeModeLabel(payload && payload.groupBy);
    var message = "Project 패널의 기존 항목을 " + label + " 기준 Bin으로 정리할까요?\n\n";
    message += "타임라인 클립 배치는 바꾸지 않고 Project 패널 안의 항목 위치만 이동합니다.";
    if (payload && payload.rootBinName) {
      message += "\n상위 Bin: " + payload.rootBinName;
    }
    return showPanelConfirm({
      title: "프로젝트 정리",
      message: message,
      confirmText: "정리 실행"
    });
  }

  function libraryOrganizeModeLabel(mode) {
    if (mode === "mediaType") {
      return "유형";
    }
    if (mode === "extension") {
      return "확장자";
    }
    return "소스 폴더명";
  }

  function confirmLibraryTimelineAdd(asset, payload) {
    var mode = payload && payload.mode === "overwrite" ? "덮어쓰기" : "삽입";
    var videoTrack = Number(payload && payload.videoTrackIndex >= 0 ? payload.videoTrackIndex : 0) + 1;
    var audioTrack = Number(payload && payload.audioTrackIndex >= 0 ? payload.audioTrackIndex : 0) + 1;
    var message = "자산: " + (asset && asset.name ? asset.name : "선택한 자산") + "\n";
    message += "위치: 현재 재생 헤드\n";
    message += "트랙: V" + videoTrack + " / A" + audioTrack + "\n";
    if (mode === "덮어쓰기") {
      message += "\n주의: 해당 위치에 기존 클립이 있으면 덮어쓸 수 있습니다.";
    } else {
      message += "\n삽입 모드는 해당 위치 뒤의 클립을 밀어낼 수 있습니다.";
    }
    return showPanelConfirm({
      title: "타임라인 " + mode,
      message: message,
      confirmText: mode === "덮어쓰기" ? "덮어쓰기" : "추가",
      danger: mode === "덮어쓰기"
    });
  }

  function showPanelConfirm(options) {
    return new Promise(function (resolve) {
      var overlay = document.createElement("div");
      var dialog = document.createElement("div");
      var title = document.createElement("strong");
      var message = document.createElement("pre");
      var actions = document.createElement("div");
      var cancel = document.createElement("button");
      var confirm = document.createElement("button");
      var done = false;
      function close(value) {
        if (done) {
          return;
        }
        done = true;
        document.removeEventListener("keydown", keyHandler);
        if (overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }
        resolve(value);
      }
      function keyHandler(event) {
        if (event.key === "Escape") {
          close(false);
        }
      }
      overlay.className = "panel-confirm-overlay";
      dialog.className = "panel-confirm-dialog";
      title.textContent = options && options.title ? options.title : "확인";
      message.textContent = options && options.message ? options.message : "";
      actions.className = "panel-confirm-actions";
      cancel.type = "button";
      cancel.textContent = "취소";
      confirm.type = "button";
      confirm.textContent = options && options.confirmText ? options.confirmText : "확인";
      confirm.className = options && options.danger ? "danger-confirm" : "primary-action";
      cancel.addEventListener("click", function () { close(false); });
      confirm.addEventListener("click", function () { close(true); });
      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) {
          close(false);
        }
      });
      actions.appendChild(cancel);
      actions.appendChild(confirm);
      dialog.appendChild(title);
      dialog.appendChild(message);
      dialog.appendChild(actions);
      overlay.appendChild(dialog);
      document.body.appendChild(overlay);
      document.addEventListener("keydown", keyHandler);
      setTimeout(function () {
        try {
          confirm.focus();
        } catch (_) {}
      }, 0);
    });
  }

  function libraryTimelinePayload(includeTimelineOptions) {
    var asset = state.selectedLibraryAsset || {};
    var payload = {
      path: asset.path || "",
      name: asset.name || "",
      assetType: asset.kind || "",
      extension: asset.ext || "",
      importAsStills: false
    };
    if (includeTimelineOptions) {
      payload.mode = "insert";
      payload.videoTrackIndex = Math.max(0, Math.round(Number(els.libraryVideoTrackInput && els.libraryVideoTrackInput.value ? els.libraryVideoTrackInput.value : 1)) - 1);
      payload.audioTrackIndex = Math.max(0, Math.round(Number(els.libraryAudioTrackInput && els.libraryAudioTrackInput.value ? els.libraryAudioTrackInput.value : 1)) - 1);
      payload.preferEmptyVideoTrack = asset.kind !== "audio";
      payload.preferEmptyAudioTrack = asset.kind === "video" || asset.kind === "audio";
      payload.requireEmptyTimelineTrack = true;
      payload.allowCreateVideoTrack = asset.kind !== "audio";
      payload.allowMoveToNextTimelineGap = true;
      payload.usePlayerPosition = true;
    }
    return payload;
  }

  function revealSelectedLibraryAsset() {
    var asset = state.selectedLibraryAsset;
    var child;
    var dir;
    if (!asset || !asset.path) {
      setLibraryStatus("먼저 자산을 선택하세요.", true);
      return;
    }
    if (asset.favoriteMissing) {
      setLibraryStatus("즐겨찾기 원본 파일을 찾을 수 없습니다.", true);
      return;
    }
    if (!node.available || !node.childProcess || !node.path) {
      setLibraryStatus("CEP Node 연동을 사용할 수 없어 위치를 열 수 없습니다.", true);
      return;
    }
    try {
      if (process.platform === "win32") {
        child = node.childProcess.spawn("explorer.exe", ["/select," + asset.path], { detached: false, stdio: "ignore", windowsHide: false });
      } else if (process.platform === "darwin") {
        child = node.childProcess.spawn("open", ["-R", asset.path], { detached: true, stdio: "ignore" });
      } else {
        dir = node.path.dirname(asset.path);
        child = node.childProcess.spawn("xdg-open", [dir], { detached: true, stdio: "ignore" });
      }
      if (child && child.unref && process.platform !== "win32") {
        child.unref();
      }
      setLibraryStatus("파일 위치를 열었습니다.");
    } catch (error) {
      setLibraryStatus("파일 위치를 열지 못했습니다: " + errorMessage(error), true);
    }
  }

  function formatLibraryImportResult(data) {
    var result = data || {};
    return [
      "자산: " + (result.name || libraryBaseName(result.path || "")),
      result.reused ? "기존 프로젝트 아이템을 사용했습니다." : "프로젝트에 가져왔습니다.",
      result.binName ? "Bin: " + result.binName : ""
    ].filter(Boolean).join("\n");
  }

  function formatLibraryTimelineResult(data) {
    var result = data || {};
    return [
      "자산: " + (result.name || libraryBaseName(result.path || "")),
      "위치: " + formatSeconds(result.time || 0) + "초 / " + (result.mode === "overwrite" ? "덮어쓰기" : "삽입"),
      result.mediaType === "audio"
        ? "트랙: A" + (Number(result.audioTrackIndex || 0) + 1)
        : "트랙: V" + (Number(result.videoTrackIndex || 0) + 1) + " / A" + (Number(result.audioTrackIndex || 0) + 1)
    ].join("\n");
  }

  function formatLibraryOrganizeResult(data) {
    var result = data || {};
    var groups = isArrayLike(result.groups) ? result.groups : [];
    var groupLabels = [];
    var limit = Math.min(groups.length, 5);
    var i;
    for (i = 0; i < limit; i += 1) {
      groupLabels.push((groups[i].name || "Other") + " " + Number(groups[i].moved || groups[i].count || 0) + "개");
    }
    if (groups.length > limit) {
      groupLabels.push("외 " + (groups.length - limit) + "개");
    }
    return [
      "정리: " + Number(result.organized || 0) + "개 이동" + (result.failed ? ", 실패 " + Number(result.failed) + "개" : ""),
      "Bin: " + Number(result.binsCreated || 0) + "개 생성 · " + Number(result.binsReused || 0) + "개 재사용",
      result.rootBinName ? "상위 Bin: " + result.rootBinName : "상위 Bin: 프로젝트 루트",
      groupLabels.length ? "그룹: " + groupLabels.join(", ") : "그룹: 없음"
    ].join("\n");
  }

  function setLibraryBusy(value) {
    var disabled = !!value;
    if (els.importLibraryAssetButton) {
      els.importLibraryAssetButton.disabled = disabled || !state.selectedLibraryAsset;
    }
    if (els.addLibraryAssetButton) {
      els.addLibraryAssetButton.disabled = disabled || !state.selectedLibraryAsset;
    }
    if (els.revealLibraryAssetButton) {
      els.revealLibraryAssetButton.disabled = disabled || !state.selectedLibraryAsset;
    }
    if (els.refreshLibraryButton) {
      els.refreshLibraryButton.disabled = disabled;
    }
    if (els.chooseLibraryFolderButton) {
      els.chooseLibraryFolderButton.disabled = disabled;
    }
    if (els.connectLibraryFolderPathButton) {
      els.connectLibraryFolderPathButton.disabled = disabled;
    }
    if (els.libraryFolderPathInput) {
      els.libraryFolderPathInput.disabled = disabled;
    }
    if (els.removeLibraryFolderButton) {
      els.removeLibraryFolderButton.disabled = disabled || !state.activeLibraryFolder;
      els.removeLibraryFolderButton.style.display = state.activeLibraryFolder ? "" : "none";
    }
    refreshLibraryPathPinButton(disabled);
  }

  function setLibraryActionAvailability(hasAsset) {
    var asset = state.selectedLibraryAsset;
    var usableAsset = !!(hasAsset && asset && !asset.favoriteMissing);
    var availability = libraryTimelineAvailability(asset);
    var timelineSupported = usableAsset && availability.supported === true;
    var importSupported = !!(usableAsset && asset.ext !== "mogrt");
    if (els.importLibraryAssetButton && !state.libraryBusy) {
      els.importLibraryAssetButton.disabled = !importSupported;
      els.importLibraryAssetButton.textContent = asset && asset.ext === "mogrt" ? "MOGRT는 타임라인 추가" : "프로젝트로 가져오기";
      els.importLibraryAssetButton.title = importSupported ? "Premiere 프로젝트 패널로 가져옵니다." : "이 항목은 프로젝트 가져오기 대신 타임라인 추가 흐름을 사용합니다.";
    }
    if (els.addLibraryAssetButton && !state.libraryBusy) {
      els.addLibraryAssetButton.disabled = !timelineSupported;
      els.addLibraryAssetButton.textContent = asset && asset.ext === "mogrt" ? "MOGRT 추가" : "타임라인에 추가";
      els.addLibraryAssetButton.title = timelineSupported ? availability.reason : libraryTimelineActionBlockedMessage(asset);
    }
    if (els.revealLibraryAssetButton && !state.libraryBusy) {
      els.revealLibraryAssetButton.disabled = !usableAsset;
    }
    if (els.removeLibraryFolderButton && !state.libraryBusy) {
      els.removeLibraryFolderButton.disabled = !state.activeLibraryFolder;
      els.removeLibraryFolderButton.style.display = state.activeLibraryFolder ? "" : "none";
    }
  }

  function setLibraryStatus(text, isError) {
    if (!els.libraryStatus) {
      return;
    }
    els.libraryStatus.textContent = text;
    els.libraryStatus.classList.toggle("error-text", !!isError);
  }

  function localFileUrl(filePath) {
    var normalized = String(filePath || "").replace(/\\/g, "/");
    var parts;
    if (/^[A-Za-z]:\//.test(normalized)) {
      parts = normalized.split("/");
      return "file:///" + parts.map(function (part, index) {
        return index === 0 ? part : encodeURIComponent(part);
      }).join("/");
    }
    return "file://" + normalized.split("/").map(encodeURIComponent).join("/");
  }

  function libraryBaseName(filePath) {
    return String(filePath || "").replace(/\\/g, "/").split("/").pop() || String(filePath || "");
  }

  function shortLibraryKind(kind) {
    if (kind === "parent") {
      return "UP";
    }
    if (kind === "folder") {
      return "DIR";
    }
    if (kind === "video") {
      return "VID";
    }
    if (kind === "image") {
      return "IMG";
    }
    if (kind === "audio") {
      return "AUD";
    }
    if (kind === "project") {
      return "PR";
    }
    return "FILE";
  }

  function libraryKindLabel(kind) {
    if (kind === "parent") {
      return "상위 폴더";
    }
    if (kind === "folder") {
      return "폴더";
    }
    if (kind === "video") {
      return "영상";
    }
    if (kind === "image") {
      return "이미지";
    }
    if (kind === "audio") {
      return "오디오";
    }
    if (kind === "project") {
      return "프로젝트";
    }
    return "기타";
  }

  function formatBytes(value) {
    var size = Number(value || 0);
    if (size >= 1024 * 1024 * 1024) {
      return Math.round((size / (1024 * 1024 * 1024)) * 10) / 10 + " GB";
    }
    if (size >= 1024 * 1024) {
      return Math.round((size / (1024 * 1024)) * 10) / 10 + " MB";
    }
    if (size >= 1024) {
      return Math.round((size / 1024) * 10) / 10 + " KB";
    }
    return size + " B";
  }

  function isArrayLike(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  }

  function revealPathInExplorer(filePath, statusFn) {
    var child;
    var dir;
    if (!node.available || !node.childProcess || !node.path) {
      statusFn("CEP Node 연동을 사용할 수 없어 위치를 열 수 없습니다.", true);
      return;
    }
    try {
      if (process.platform === "win32") {
        child = node.childProcess.spawn("explorer.exe", ["/select," + filePath], { detached: false, stdio: "ignore", windowsHide: false });
      } else if (process.platform === "darwin") {
        child = node.childProcess.spawn("open", ["-R", filePath], { detached: true, stdio: "ignore" });
      } else {
        dir = node.path.dirname(filePath);
        child = node.childProcess.spawn("xdg-open", [dir], { detached: true, stdio: "ignore" });
      }
      if (child && child.unref && process.platform !== "win32") {
        child.unref();
      }
      statusFn("파일 위치를 열었습니다.");
    } catch (error) {
      statusFn("파일 위치를 열지 못했습니다: " + errorMessage(error), true);
    }
  }

  function requireAudioAnalyzer() {
    if (!node.available || !node.childProcess) {
      throw new Error("CEP Node 연동을 사용할 수 없어 오디오 분석기를 실행할 수 없습니다.");
    }
  }

  function findFfmpegBinary() {
    var overridePath;
    var found;
    var command;
    var managed;
    requireAudioAnalyzer();
    overridePath = process.env.PREMIERE_AGENT_FFMPEG || process.env.FFMPEG_PATH || "";
    if (overridePath && node.fs.existsSync(overridePath)) {
      return overridePath;
    }
    managed = managedFfmpegBinary();
    if (managed) {
      return managed;
    }
    try {
      command = process.platform === "win32" ? "where.exe" : "which";
      found = node.childProcess.execFileSync(command, ["ffmpeg"], {
        encoding: "utf8",
        windowsHide: true
      }).split(/\r?\n/)[0];
      if (found) {
        return found.trim();
      }
    } catch (_) {}
    return process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
  }

  function managedFfmpegBinary() {
    var root;
    var ffmpegRoot;
    var matches;
    if (!node.available) {
      return "";
    }
    root = subtitleToolRoot();
    if (!root) {
      return "";
    }
    ffmpegRoot = node.path.join(root, "ffmpeg");
    if (!node.fs.existsSync(ffmpegRoot)) {
      return "";
    }
    matches = collectFilesByExtension(ffmpegRoot, process.platform === "win32" ? ".exe" : "ffmpeg", 5).filter(function (item) {
      return /(^|[\\/])ffmpeg(\.exe)?$/i.test(item.path || "");
    });
    return matches.length ? matches[0].path : "";
  }

  function parseFfmpegSilences(text) {
    var lines = String(text || "").split(/\r?\n/);
    var ranges = [];
    var activeStart = null;
    var i;
    var line;
    var startMatch;
    var endMatch;
    var end;
    var duration;
    var start;
    for (i = 0; i < lines.length; i += 1) {
      line = lines[i];
      startMatch = line.match(/silence_start:\s*([0-9.]+)/);
      if (startMatch) {
        activeStart = Number(startMatch[1]);
      }
      endMatch = line.match(/silence_end:\s*([0-9.]+)(?:\s*\|\s*silence_duration:\s*([0-9.]+))?/);
      if (endMatch) {
        end = Number(endMatch[1]);
        duration = endMatch[2] ? Number(endMatch[2]) : NaN;
        start = activeStart;
        if ((start === null || isNaN(start)) && !isNaN(duration)) {
          start = end - duration;
        }
        if (start !== null && !isNaN(start) && !isNaN(end) && end > start) {
          ranges.push({ start: start, end: end });
        }
        activeStart = null;
      }
    }
    if (activeStart !== null && !isNaN(activeStart)) {
      ranges.push({ start: activeStart, end: null });
    }
    return ranges;
  }

  function silenceDetectFilter(thresholdDb, minDuration) {
    var filters = ["asetpts=PTS-STARTPTS"];
    filters.push("silencedetect=noise=" + thresholdDb + "dB:d=" + minDuration);
    return filters.join(",");
  }

  function offsetSilenceRanges(ranges, offsetSeconds) {
    var offset = Number(offsetSeconds || 0);
    var result = [];
    var i;
    var item;
    if (isNaN(offset) || offset <= 0) {
      return ranges;
    }
    for (i = 0; i < ranges.length; i += 1) {
      item = ranges[i] || {};
      result.push({
        start: item.start === null || item.start === undefined ? item.start : item.start + offset,
        end: item.end === null || item.end === undefined ? item.end : item.end + offset
      });
    }
    return result;
  }

  function runFfmpegSilencedetect(mediaPath, thresholdDb, minDuration, sourceIn, sourceOut, cancelToken) {
    return new Promise(function (resolve, reject) {
      var ffmpeg;
      var args;
      var child;
      var stderr = "";
      var timer;
      var done = false;
      var seekStart = Number(sourceIn || 0);
      var seekEnd = Number(sourceOut || 0);
      var seekDuration = seekEnd > seekStart ? seekEnd - seekStart : 0;
      if (!mediaPath) {
        reject(new Error("분석할 미디어 경로가 없습니다."));
        return;
      }
      if (cancelToken && cancelToken.cancelled) {
        reject(new Error("무음 스캔을 취소했습니다."));
        return;
      }
      try {
        ffmpeg = findFfmpegBinary();
        if (isNaN(seekStart) || seekStart < 0) {
          seekStart = 0;
        }
        if (isNaN(seekDuration) || seekDuration < 0) {
          seekDuration = 0;
        }
        args = ["-hide_banner", "-nostdin"];
        if (seekStart > 0) {
          args.push("-ss", String(seekStart));
        }
        if (seekDuration > 0) {
          args.push("-t", String(seekDuration));
        }
        args.push(
          "-i", mediaPath,
          "-af", silenceDetectFilter(thresholdDb, minDuration),
          "-f", "null",
          "-"
        );
        child = node.childProcess.spawn(ffmpeg, args, { windowsHide: true });
        if (cancelToken) {
          cancelToken.child = child;
          if (cancelToken.cancelled) {
            try {
              child.kill();
            } catch (_) {}
          }
        }
      } catch (error) {
        reject(error);
        return;
      }
      timer = setTimeout(function () {
        if (done) {
          return;
        }
        done = true;
        try {
          child.kill();
        } catch (_) {}
        reject(new Error("ffmpeg 무음 스캔 시간이 초과되었습니다. 영상이 매우 길면 클립을 더 짧게 나눠서 다시 시도하세요."));
      }, SILENCE_SCAN_TIMEOUT_MS);
      child.stderr.on("data", function (chunk) {
        stderr += String(chunk || "");
        if (stderr.length > 2 * 1024 * 1024) {
          stderr = stderr.slice(-1024 * 1024);
        }
      });
      child.on("error", function (error) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        if (cancelToken && cancelToken.cancelled) {
          reject(new Error("무음 스캔을 취소했습니다."));
          return;
        }
        reject(new Error("ffmpeg 실행 실패: " + errorMessage(error)));
      });
      child.on("close", function (code) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        if (cancelToken) {
          cancelToken.child = null;
        }
        if (cancelToken && cancelToken.cancelled) {
          reject(new Error("무음 스캔을 취소했습니다."));
          return;
        }
        if (code !== 0 && !stderr) {
          reject(new Error("ffmpeg가 종료 코드 " + code + "로 종료되었습니다."));
          return;
        }
        resolve(offsetSilenceRanges(parseFfmpegSilences(stderr), sourceIn));
      });
    });
  }

  function silenceRangeMergeGap(options) {
    var padding = Number(options && options.padding !== undefined ? options.padding : SILENCE_DEFAULT_PADDING);
    var paddingGap;
    if (isNaN(padding) || padding < 0) {
      padding = 0;
    }
    paddingGap = padding * 2;
    return Math.max(0.15, Math.min(0.8, Math.max(SILENCE_RANGE_MERGE_GAP_SECONDS, paddingGap)));
  }

  function mergeTimelineRanges(ranges, mergeGapSeconds) {
    var sorted = ranges.slice().sort(function (a, b) { return a.timelineStart - b.timelineStart; });
    var merged = [];
    var gap = Number(mergeGapSeconds);
    var i;
    var current;
    var previous;
    if (isNaN(gap) || gap < 0) {
      gap = 0.04;
    }
    for (i = 0; i < sorted.length; i += 1) {
      current = sorted[i];
      if (!merged.length) {
        merged.push(current);
        continue;
      }
      previous = merged[merged.length - 1];
      if (current.timelineStart <= previous.timelineEnd + gap && rangeTargetKey(current) === rangeTargetKey(previous)) {
        previous.timelineEnd = Math.max(previous.timelineEnd, current.timelineEnd);
        previous.end = previous.timelineEnd;
        previous.sourceStart = Math.min(Number(previous.sourceStart || previous.timelineStart), Number(current.sourceStart || current.timelineStart));
        previous.sourceEnd = Math.max(Number(previous.sourceEnd || previous.timelineEnd), Number(current.sourceEnd || current.timelineEnd));
        previous.sourceClips = mergeUnique(previous.sourceClips, current.sourceClips || [current.sourceClip]);
        previous.targetIds = mergeUnique(previous.targetIds, current.targetIds || [current.targetId]);
        previous.touchesTimelineStart = !!(previous.touchesTimelineStart || current.touchesTimelineStart);
        previous.touchesTimelineEnd = !!(previous.touchesTimelineEnd || current.touchesTimelineEnd);
      } else {
        merged.push(current);
      }
    }
    return merged;
  }

  function rangeTargetKey(range) {
    var ids = [];
    var clips = [];
    if (!range) {
      return "";
    }
    ids = ids.concat(range.targetIds || []);
    if (range.targetId) {
      ids.push(range.targetId);
    }
    ids = mergeUnique([], ids).sort();
    if (ids.length) {
      return "ids:" + ids.join("|");
    }
    clips = clips.concat(range.sourceClips || []);
    if (range.sourceClip) {
      clips.push(range.sourceClip);
    }
    clips = mergeUnique([], clips).sort();
    return clips.length ? "clips:" + clips.join("|") : "";
  }

  function mergeUnique(left, right) {
    var result = [];
    var seen = {};
    var items = [].concat(left || [], right || []);
    var i;
    var value;
    for (i = 0; i < items.length; i += 1) {
      value = String(items[i] || "");
      if (value && !seen[value]) {
        seen[value] = true;
        result.push(value);
      }
    }
    return result;
  }

  function sourceSilencesToTimelineRanges(sourceRanges, target, options) {
    var sourceIn = Number(target.sourceIn || 0);
    var sourceOut = Number(target.sourceOut || 0);
    var timelineStart = Number(target.timelineStart || 0);
    var timelineEnd = Number(target.timelineEnd || 0);
    var sourceSpan = Math.max(0.001, sourceOut - sourceIn);
    var timelineSpan = Math.max(0.001, timelineEnd - timelineStart);
    var sourceToTimelineScale = timelineSpan / sourceSpan;
    var minDuration = Number(options.minDuration || SILENCE_DEFAULT_MIN_DURATION);
    var padding = Number(options.padding || 0);
    var ranges = [];
    var source;
    var start;
    var end;
    var rawStart;
    var rawEnd;
    var touchesStart;
    var touchesEnd;
    var mappedStart;
    var mappedEnd;
    var i;
    for (i = 0; i < sourceRanges.length; i += 1) {
      source = sourceRanges[i] || {};
      rawStart = Math.max(sourceIn, Number(source.start));
      rawEnd = source.end === null || source.end === undefined ? sourceOut : Math.min(sourceOut, Number(source.end));
      touchesStart = rawStart <= sourceIn + 0.03;
      touchesEnd = source.end === null || source.end === undefined || rawEnd >= sourceOut - 0.03;
      start = rawStart + (touchesStart ? 0 : padding);
      end = rawEnd - (touchesEnd ? 0 : padding);
      if (isNaN(start) || isNaN(end) || end <= start || end - start < Math.max(0.03, minDuration - (padding * 2))) {
        continue;
      }
      mappedStart = timelineStart + ((start - sourceIn) * sourceToTimelineScale);
      mappedEnd = timelineStart + ((end - sourceIn) * sourceToTimelineScale);
      if (mappedEnd > mappedStart && mappedStart >= timelineStart - 0.02 && mappedEnd <= timelineEnd + 0.02) {
        ranges.push({
          start: mappedStart,
          end: mappedEnd,
          timelineStart: mappedStart,
          timelineEnd: mappedEnd,
          sourceStart: start,
          sourceEnd: end,
          targetId: target.id || "",
          targetIds: [target.id || ""],
          sourceClip: target.clipName || target.fileName || "",
          sourceClips: [target.clipName || target.fileName || ""],
          touchesTimelineStart: touchesStart,
          touchesTimelineEnd: touchesEnd
        });
      }
    }
    return mergeTimelineRanges(ranges, silenceRangeMergeGap(options));
  }

  function sourceSilencesToSpeechTimelineRanges(sourceRanges, target, options) {
    var sourceIn = Number(target.sourceIn || 0);
    var sourceOut = Number(target.sourceOut || 0);
    var timelineStart = Number(target.timelineStart || target.start || 0);
    var timelineEnd = Number(target.timelineEnd || target.end || 0);
    var sourceSpan;
    var timelineSpan;
    var sourceToTimelineScale;
    var minSpeechDuration = Number(options && options.minSpeechDuration !== undefined ? options.minSpeechDuration : 0.12);
    var speechPadding = Number(options && options.speechPadding !== undefined ? options.speechPadding : 0.08);
    var mergeGap = Number(options && options.mergeGap !== undefined ? options.mergeGap : 0.16);
    var silences = [];
    var ranges = [];
    var cursor;
    var item;
    var rawStart;
    var rawEnd;
    var start;
    var end;
    var mappedStart;
    var mappedEnd;
    var i;
    if (isNaN(sourceIn) || sourceIn < 0) {
      sourceIn = 0;
    }
    if (isNaN(sourceOut) || sourceOut <= sourceIn) {
      sourceOut = sourceIn + Math.max(0.001, timelineEnd - timelineStart);
    }
    sourceSpan = Math.max(0.001, sourceOut - sourceIn);
    timelineSpan = Math.max(0.001, timelineEnd - timelineStart);
    sourceToTimelineScale = timelineSpan / sourceSpan;
    if (isNaN(minSpeechDuration) || minSpeechDuration < 0.03) {
      minSpeechDuration = 0.12;
    }
    if (isNaN(speechPadding) || speechPadding < 0) {
      speechPadding = 0;
    }
    if (isNaN(mergeGap) || mergeGap < 0) {
      mergeGap = 0.16;
    }
    for (i = 0; i < (sourceRanges || []).length; i += 1) {
      item = sourceRanges[i] || {};
      rawStart = Math.max(sourceIn, Number(item.start));
      rawEnd = item.end === null || item.end === undefined ? sourceOut : Math.min(sourceOut, Number(item.end));
      if (!isNaN(rawStart) && !isNaN(rawEnd) && rawEnd > rawStart) {
        silences.push({ start: rawStart, end: rawEnd });
      }
    }
    silences.sort(function (a, b) { return a.start - b.start; });
    cursor = sourceIn;
    function pushSpeechRange(sourceStart, sourceEnd) {
      start = Math.max(sourceIn, sourceStart - speechPadding);
      end = Math.min(sourceOut, sourceEnd + speechPadding);
      if (isNaN(start) || isNaN(end) || end <= start || end - start < minSpeechDuration) {
        return;
      }
      mappedStart = timelineStart + ((start - sourceIn) * sourceToTimelineScale);
      mappedEnd = timelineStart + ((end - sourceIn) * sourceToTimelineScale);
      if (mappedEnd <= mappedStart) {
        return;
      }
      ranges.push({
        start: mappedStart,
        end: mappedEnd,
        timelineStart: mappedStart,
        timelineEnd: mappedEnd,
        sourceStart: start,
        sourceEnd: end,
        targetId: target.id || "",
        targetIds: [target.id || ""],
        sourceClip: target.sourceClipName || target.clipName || target.fileName || "",
        sourceClips: [target.sourceClipName || target.clipName || target.fileName || ""]
      });
    }
    for (i = 0; i < silences.length; i += 1) {
      item = silences[i];
      if (item.start > cursor) {
        pushSpeechRange(cursor, item.start);
      }
      cursor = Math.max(cursor, item.end);
    }
    if (cursor < sourceOut) {
      pushSpeechRange(cursor, sourceOut);
    }
    return mergeTimelineRanges(ranges, mergeGap);
  }

  async function analyzeSilenceForTarget(target, options, cancelToken) {
    var sourceRanges = await runFfmpegSilencedetect(target.mediaPath, options.thresholdDb, options.minDuration, target.sourceIn, target.sourceOut, cancelToken);
    var timelineRanges = sourceSilencesToTimelineRanges(sourceRanges, target, options);
    return {
      sourceRanges: sourceRanges,
      ranges: timelineRanges,
      detectedRanges: timelineRanges.length,
      truncated: timelineRanges.length > SILENCE_MAX_APPLY_RANGES
    };
  }

  function markSilencePreviewStale() {
    if (!state.silencePreview) {
      return;
    }
    state.silencePreview = null;
    renderSilenceRanges([]);
    updateSilenceStepFlow(state.silenceAdvancedOpen ? "settings" : "scan");
    if (els.silencePreviewSummary) {
      els.silencePreviewSummary.textContent = "설정이 바뀌었습니다. 다시 스캔하세요.";
    }
    updateSilenceActionAvailability();
  }

  function setSilenceBusy(isBusy) {
    state.silenceBusy = !!isBusy;
    if (els.scanSilenceButton) {
      els.scanSilenceButton.disabled = !!isBusy;
    }
    if (els.refreshSilenceTargetsButton) {
      els.refreshSilenceTargetsButton.disabled = !!isBusy;
    }
    if (els.refreshSilenceSequencesButton) {
      els.refreshSilenceSequencesButton.disabled = !!isBusy || !!state.silenceSequenceListBusy;
    }
    if (els.refreshSilenceGateButton) {
      els.refreshSilenceGateButton.disabled = !!isBusy || !!state.silenceSequenceListBusy || !silenceSelectedSequenceKey();
    }
    if (els.cancelSilenceScanButton) {
      els.cancelSilenceScanButton.hidden = !state.silenceScanInProgress;
      els.cancelSilenceScanButton.disabled = !state.silenceScanInProgress ||
        !!(state.silenceScanCancelToken && state.silenceScanCancelToken.cancelled);
    }
    updateSilenceActionAvailability();
  }

  function updateSilenceActionAvailability() {
    var hasRanges = !!(state.silencePreview && state.silencePreview.ranges && state.silencePreview.ranges.length);
    var removableCount = hasRanges ? selectedSilenceRanges().length : 0;
    var canScan = silenceTargetsValidatedForSelection() && selectedSilenceTargets().length > 0;
    renderSilenceRefreshGate();
    if (els.scanSilenceButton) {
      els.scanSilenceButton.disabled = !!state.silenceBusy || !canScan;
      els.scanSilenceButton.title = silenceTargetsValidatedForSelection() ? "" : silenceSequenceGateMessage();
    }
    if (els.applySilenceButton) {
      els.applySilenceButton.disabled = !!state.silenceBusy || removableCount <= 0 || !silenceTargetsValidatedForSelection();
    }
    if (els.selectAllSilenceRangesButton) {
      els.selectAllSilenceRangesButton.disabled = !!state.silenceBusy || !hasRanges;
    }
    if (els.keepAllSilenceRangesButton) {
      els.keepAllSilenceRangesButton.disabled = !!state.silenceBusy || !hasRanges;
    }
  }

  function formatTimeLabel(seconds) {
    var total = Math.max(0, Number(seconds) || 0);
    var minutes = Math.floor(total / 60);
    var sec = Math.floor(total % 60);
    var fraction = Math.round((total - Math.floor(total)) * 10);
    return minutes + ":" + (sec < 10 ? "0" + sec : sec) + "." + fraction;
  }

  function targetTitle(target) {
    if (target && (target.mode || target.segmentCount !== undefined || target.segments)) {
      if (target.mode === "selected") {
        return target.title || (target.nestedSequence && target.selectedClipName ? "선택 중첩 클립: " + target.selectedClipName : (target.selectedClipName ? "선택 클립: " + target.selectedClipName : "선택 구간"));
      }
      if (target.mode === "inout") {
        return "인/아웃 구간";
      }
      if (target.mode === "sequence") {
        return "전체 시퀀스";
      }
      return target.title || target.modeLabel || "자막 구간";
    }
    var track = "A" + (Number(target.audioTrackIndex || 0) + 1);
    return track + " · " + (target.clipName || target.fileName || "Audio Clip");
  }

  function subtitleRangeChipLabel(target) {
    if (!target) {
      return "구간";
    }
    if (target.selected) {
      return "기본";
    }
    if (target.mode === "selected") {
      return "선택";
    }
    if (target.mode === "inout") {
      return "인/아웃";
    }
    if (target.mode === "sequence") {
      return "전체";
    }
    return "구간";
  }

  function isDefaultTarget(target, defaults) {
    var ids = defaults || [];
    var i;
    for (i = 0; i < ids.length; i += 1) {
      if (String(ids[i]) === String(target.id)) {
        return true;
      }
    }
    return false;
  }

  function silenceTrackWarningMessage(data) {
    var count = Number(data && data.secondaryAudioTargetCount ? data.secondaryAudioTargetCount : 0);
    if (count <= 0) {
      return "";
    }
    return " A2 이상 오디오 클립 " + count + "개는 강제 삭제 위험이 있어 제외했습니다. 필요한 경우 별도 시퀀스에 복제해 무음만 편집한 뒤 다시 가져오세요.";
  }

  function silenceTargetSourceKey(target) {
    var name = target && (target.fileName || target.clipName) ? String(target.fileName || target.clipName) : "";
    if (!name && target && target.mediaPath) {
      name = String(target.mediaPath || "").replace(/\\/g, "/").split("/").pop();
    }
    return name.replace(/\\/g, "/").toLowerCase();
  }

  function markSplitSilenceTargets(targets) {
    var counts = {};
    var key;
    var i;
    for (i = 0; i < (targets || []).length; i += 1) {
      key = silenceTargetSourceKey(targets[i]);
      if (key) {
        counts[key] = (counts[key] || 0) + 1;
      }
    }
    for (i = 0; i < (targets || []).length; i += 1) {
      key = silenceTargetSourceKey(targets[i]);
      targets[i].splitClip = !!(key && counts[key] > 1) || Number(targets[i].sourceIn || 0) > 0.04;
    }
    return targets || [];
  }

  function groupSilenceTargetsForReview(targets) {
    var marked = markSplitSilenceTargets(targets || []);
    if (silenceUiModel.groupSilenceTargetsBySource) {
      return silenceUiModel.groupSilenceTargetsBySource(marked);
    }
    return marked;
  }

  function flattenSilenceTargetParts(targets) {
    var result = [];
    var parts;
    var i;
    var j;
    for (i = 0; i < (targets || []).length; i += 1) {
      parts = targets[i] && targets[i].parts ? targets[i].parts : null;
      if (parts && parts.length) {
        for (j = 0; j < parts.length; j += 1) {
          result.push(parts[j]);
        }
      } else if (targets[i]) {
        result.push(targets[i]);
      }
    }
    return result;
  }

  function flattenSilenceTargetsForScan(targets) {
    var result = [];
    var parts;
    var i;
    var j;
    for (i = 0; i < (targets || []).length; i += 1) {
      if (!targets[i] || targets[i].scanSkipReason) {
        continue;
      }
      parts = targets[i].parts || null;
      if (parts && parts.length) {
        for (j = 0; j < parts.length; j += 1) {
          if (parts[j] && !parts[j].scanSkipReason) {
            result.push(parts[j]);
          }
        }
      } else {
        result.push(targets[i]);
      }
    }
    return result;
  }

  function isSilenceTargetScanDisabled(target) {
    return !!(target && target.scanSkipReason);
  }

  function targetSplitCountLabel(target) {
    if (target && Number(target.splitCount || 0) > 1) {
      return "분할 " + target.splitCount + "개";
    }
    return "";
  }

  function targetScanDisabledLabel(target) {
    if (!target) {
      return "";
    }
    if (target.scanDisabledReason === "splitGroup") {
      return "이미 분할됨";
    }
    if (target.scanDisabledMessage) {
      return target.scanDisabledMessage;
    }
    if (target.scanSkipMessage) {
      return target.scanSkipMessage;
    }
    if (target.scanSkipReason) {
      return "스캔 제외";
    }
    return "";
  }

  function configureSilenceTargetChip(chip, target) {
    if (!chip) {
      return;
    }
    chip.className = "silence-chip";
    if (target && target.scanSkipReason) {
      chip.className += " skip-chip";
      chip.textContent = "경로 없음";
    } else if (target && target.scanDisabledReason) {
      chip.className += " disabled-chip";
      chip.textContent = targetSplitCountLabel(target) || "스캔 제외";
    } else if (target && target.splitClip) {
      chip.className += " split-chip";
      chip.textContent = targetSplitCountLabel(target) || "분할";
    } else {
      chip.textContent = target && target.selected ? "선택됨" : "클립";
    }
  }

  function setSilenceScanProgress(percent, text) {
    var value = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    if (els.silenceScanProgress) {
      els.silenceScanProgress.hidden = false;
      els.silenceScanProgress.setAttribute("aria-valuenow", String(value));
    }
    if (els.silenceScanProgressBar && els.silenceScanProgressBar.style) {
      els.silenceScanProgressBar.style.width = value + "%";
    }
    if (els.silenceScanProgressText) {
      els.silenceScanProgressText.textContent = text || "무음 구간 스캔 중";
    }
  }

  function hideSilenceScanProgress() {
    if (els.silenceScanProgress) {
      els.silenceScanProgress.hidden = true;
      els.silenceScanProgress.setAttribute("aria-valuenow", "0");
    }
    if (els.silenceScanProgressBar && els.silenceScanProgressBar.style) {
      els.silenceScanProgressBar.style.width = "0%";
    }
    if (els.silenceScanProgressText) {
      els.silenceScanProgressText.textContent = "대기";
    }
  }

  function createSilenceScanProgressPump(startPercent, maxPercent, text) {
    var current = Math.max(0, Math.min(100, Number(startPercent) || 0));
    var max = Math.max(current, Math.min(100, Number(maxPercent) || 100));
    var timer;
    setSilenceScanProgress(current, text);
    timer = setInterval(function () {
      if (current >= max) {
        return;
      }
      current = Math.min(max, current + 1);
      setSilenceScanProgress(current, text);
    }, 900);
    return {
      stop: function (percent, doneText) {
        clearInterval(timer);
        if (percent !== null && percent !== undefined) {
          current = Math.max(current, Math.min(100, Math.round(Number(percent) || current)));
        }
        setSilenceScanProgress(current, doneText || text);
      }
    };
  }

  function silenceScanCancelError() {
    return new Error("무음 스캔을 취소했습니다.");
  }

  function isSilenceScanCancelError(error) {
    return errorMessage(error).indexOf("무음 스캔을 취소했습니다") >= 0;
  }

  function throwIfSilenceScanCancelled(token) {
    if (token && token.cancelled) {
      throw silenceScanCancelError();
    }
  }

  function isActiveSilenceScanRun(token) {
    return !!(token && state.silenceScanCancelToken === token && state.silenceScanRunId === token.runId);
  }

  function throwIfStaleSilenceScanRun(token) {
    if (token && !isActiveSilenceScanRun(token)) {
      throw silenceScanCancelError();
    }
  }

  function removeSilenceCancelListener(token, listener) {
    var listeners;
    var i;
    if (!token || !token.cancelListeners) {
      return;
    }
    listeners = [];
    for (i = 0; i < token.cancelListeners.length; i += 1) {
      if (token.cancelListeners[i] !== listener) {
        listeners.push(token.cancelListeners[i]);
      }
    }
    token.cancelListeners = listeners;
  }

  function notifySilenceCancelListeners(token) {
    var listeners;
    var i;
    if (!token || !token.cancelListeners || !token.cancelListeners.length) {
      return;
    }
    listeners = token.cancelListeners.slice();
    token.cancelListeners = [];
    for (i = 0; i < listeners.length; i += 1) {
      try {
        listeners[i]();
      } catch (_) {}
    }
  }

  function silenceCancelablePromise(promise, cancelToken) {
    if (!cancelToken) {
      return promise;
    }
    if (cancelToken.cancelled) {
      return Promise.reject(silenceScanCancelError());
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      var listener;
      function finish(fn, value) {
        if (settled) {
          return;
        }
        settled = true;
        removeSilenceCancelListener(cancelToken, listener);
        fn(value);
      }
      listener = function () {
        finish(reject, silenceScanCancelError());
      };
      cancelToken.cancelListeners = cancelToken.cancelListeners || [];
      cancelToken.cancelListeners.push(listener);
      promise.then(function (value) {
        finish(resolve, value);
      }, function (error) {
        finish(reject, error);
      });
    });
  }

  function cancelSilenceScan() {
    if (!state.silenceScanInProgress || !state.silenceScanCancelToken) {
      return;
    }
    state.silenceScanCancelToken.cancelled = true;
    state.silenceScanRunId += 1;
    state.silenceScanInProgress = false;
    if (els.cancelSilenceScanButton) {
      els.cancelSilenceScanButton.disabled = true;
    }
    setSilenceScanProgress(100, "스캔 취소 중");
    setSilenceStatus("무음 구간 스캔을 취소하는 중입니다. 진행 중인 스캔 작업을 중단합니다.");
    notifySilenceCancelListeners(state.silenceScanCancelToken);
    try {
      if (state.silenceScanCancelToken.child) {
        state.silenceScanCancelToken.child.kill();
      }
    } catch (_) {}
    setSilenceBusy(false);
  }

  async function fetchSilenceProjectContext() {
    var raw;
    var result;
    if (state.hostPremiere === false) {
      return {};
    }
    try {
      raw = await hostJsonCall("getContext", {}, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok && result.data) {
        return result.data;
      }
    } catch (_) {}
    return {};
  }

  function silenceSequenceKeyFromResult(data) {
    if (silenceUiModel.silenceSequenceKeyFromResult) {
      return silenceUiModel.silenceSequenceKeyFromResult(data || {});
    }
    return data && data.sequenceKey ? String(data.sequenceKey || "") : "";
  }

  function silenceSequenceKeyFromContext(context) {
    return silenceSequenceKeyFromResult(context && context.activeSequence ? context.activeSequence : {});
  }

  function silenceSequenceNameFromParts(source) {
    var data = source || {};
    return trimText(data.sequenceName || data.name || "");
  }

  function normalizeSilenceSequenceOption(source) {
    var data = source || {};
    var key = trimText(data.sequenceKey || "") || silenceSequenceKeyFromResult(data);
    return {
      sequenceKey: key,
      sequenceID: trimText(data.sequenceID || data.id || ""),
      sequenceName: silenceSequenceNameFromParts(data) || "Untitled sequence",
      sequenceTimebase: trimText(data.sequenceTimebase || data.timebase || ""),
      sequenceZeroPoint: data.sequenceZeroPoint !== undefined ? data.sequenceZeroPoint : data.zeroPoint,
      sequenceEnd: data.sequenceEnd !== undefined ? data.sequenceEnd : data.end,
      active: !!data.active,
      index: data.index !== undefined ? data.index : -1
    };
  }

  function silenceSequenceOptionByKey(key, sequenceID) {
    var list = state.silenceProjectSequences || [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      if ((key && list[i].sequenceKey === key) || (sequenceID && list[i].sequenceID === sequenceID)) {
        return list[i];
      }
    }
    return null;
  }

  function selectedSilenceSequenceOption() {
    return silenceSequenceOptionByKey(state.silenceSelectedSequenceKey, state.silenceSelectedSequenceID);
  }

  function setSilenceSelectedSequence(option) {
    var sequence = option ? normalizeSilenceSequenceOption(option) : null;
    state.silenceSelectedSequenceKey = sequence ? sequence.sequenceKey : "";
    state.silenceSelectedSequenceID = sequence ? sequence.sequenceID : "";
    state.silenceSelectedSequenceName = sequence ? sequence.sequenceName : "";
  }

  function setSilenceCurrentSequenceFromData(source) {
    var sequence = source ? normalizeSilenceSequenceOption(source) : null;
    state.silenceCurrentSequenceKey = sequence ? sequence.sequenceKey : "";
    state.silenceCurrentSequenceName = sequence ? sequence.sequenceName : "";
  }

  function setSilenceValidatedSequenceFromData(source) {
    var sequence = source ? normalizeSilenceSequenceOption(source) : null;
    state.silenceValidatedSequenceKey = sequence ? sequence.sequenceKey : "";
    state.silenceValidatedSequenceID = sequence ? sequence.sequenceID : "";
    state.silenceValidatedSequenceName = sequence ? sequence.sequenceName : "";
  }

  function silenceSelectedSequenceKey() {
    return state.silenceSelectedSequenceKey || "";
  }

  function silenceSequenceGateMessage() {
    var selectedName = state.silenceSelectedSequenceName || state.silenceCurrentSequenceName || "";
    var currentName = state.silenceCurrentSequenceName || "현재 활성 시퀀스";
    var selectedKey = silenceSelectedSequenceKey();
    if (state.hostPremiere === false) {
      return "Premiere Pro에서 패널을 다시 열어 시퀀스 목록을 확인하세요.";
    }
    if (state.silenceSequenceListBusy) {
      return "프로젝트 시퀀스 목록을 불러오는 중입니다.";
    }
    if (state.silenceBusy) {
      return "선택한 시퀀스의 A1 클립 목록을 새로고침하는 중입니다.";
    }
    if (!state.silenceProjectSequences.length) {
      return "프로젝트 시퀀스 목록을 먼저 새로고침하세요.";
    }
    if (!selectedKey) {
      return "무음 제거를 실행할 시퀀스를 선택하세요.";
    }
    if (state.silenceCurrentSequenceKey && selectedKey !== state.silenceCurrentSequenceKey) {
      return "현재 활성 시퀀스는 " + currentName + "입니다. " + selectedName + "을 적용하면 Premiere 활성 시퀀스를 전환하고 A1 클립 목록을 불러옵니다.";
    }
    if (state.silenceValidatedSequenceKey && state.silenceValidatedSequenceKey !== selectedKey) {
      return "선택한 시퀀스가 마지막 적용 시퀀스와 다릅니다. 선택 시퀀스 적용 전에는 스캔할 수 없습니다.";
    }
    if (!state.silenceValidatedSequenceKey) {
      return (selectedName ? selectedName + " 기준으로 " : "") + "선택 시퀀스를 적용해야 A1 클립 목록을 불러옵니다.";
    }
    return "시퀀스 상태를 다시 확인해야 합니다. 선택 시퀀스 적용 후 스캔할 수 있습니다.";
  }

  function renderSilenceSequenceOptions() {
    var select = els.silenceSequenceSelect;
    var list = state.silenceProjectSequences || [];
    var selectedKey = silenceSelectedSequenceKey();
    var option;
    var sequence;
    var i;
    if (!select) {
      return;
    }
    select.innerHTML = "";
    if (!list.length) {
      option = document.createElement("option");
      option.value = "";
      option.textContent = state.silenceSequenceListBusy ? "시퀀스 목록 불러오는 중" : "시퀀스 목록 없음";
      select.appendChild(option);
      select.value = "";
      select.disabled = !!state.silenceSequenceListBusy || !!state.silenceBusy || state.hostPremiere === false;
      return;
    }
    for (i = 0; i < list.length; i += 1) {
      sequence = list[i];
      option = document.createElement("option");
      option.value = sequence.sequenceKey || sequence.sequenceID || String(i);
      option.textContent = (sequence.sequenceName || "Untitled sequence") + (sequence.active ? " (현재 열림)" : "");
      option.setAttribute("data-sequence-id", sequence.sequenceID || "");
      select.appendChild(option);
    }
    if (selectedKey) {
      select.value = selectedKey;
    }
    if (!select.value && list.length) {
      setSilenceSelectedSequence(list[0]);
      select.value = list[0].sequenceKey || list[0].sequenceID || "0";
    }
    select.disabled = !!state.silenceSequenceListBusy || !!state.silenceBusy || state.hostPremiere === false;
  }

  function renderSilenceRefreshGate() {
    var needsGate = !silenceTargetsValidatedForSelection();
    var message = silenceSequenceGateMessage();
    renderSilenceSequenceOptions();
    if (els.silenceRefreshGate) {
      els.silenceRefreshGate.hidden = false;
      els.silenceRefreshGate.classList.toggle("is-verified", !needsGate);
    }
    if (els.silenceReviewLayout) {
      els.silenceReviewLayout.hidden = needsGate;
    }
    if (els.silenceActions) {
      els.silenceActions.hidden = needsGate;
    }
    if (els.silenceRefreshGateTitle) {
      els.silenceRefreshGateTitle.textContent = needsGate ? "시퀀스 선택" : "시퀀스 적용 완료";
    }
    if (els.silenceRefreshGateMessage) {
      els.silenceRefreshGateMessage.textContent = message;
    }
    if (els.refreshSilenceSequencesButton) {
      els.refreshSilenceSequencesButton.disabled = !!state.silenceSequenceListBusy || !!state.silenceBusy || state.hostPremiere === false;
    }
    if (els.refreshSilenceGateButton) {
      els.refreshSilenceGateButton.disabled = !!state.silenceBusy || !!state.silenceSequenceListBusy || !silenceSelectedSequenceKey() || state.hostPremiere === false;
      els.refreshSilenceGateButton.textContent = state.silenceBusy ? "적용 중" : "선택 시퀀스 적용";
      els.refreshSilenceGateButton.title = message;
    }
  }

  function handleSilenceSequenceSelectionChange() {
    var select = els.silenceSequenceSelect;
    var option;
    if (!select) {
      return;
    }
    option = silenceSequenceOptionByKey(select.value, select.options[select.selectedIndex] ? select.options[select.selectedIndex].getAttribute("data-sequence-id") : "");
    setSilenceSelectedSequence(option);
    if (!silenceTargetsValidatedForSelection()) {
      clearSilenceTargetsForSequenceChange({ keepSelectedSequence: true });
    }
    setSilenceStatus("선택한 시퀀스를 적용해 A1 클립 목록을 불러옵니다.");
    renderSilenceRefreshGate();
  }

  async function refreshSilenceSequences(options) {
    var settings = options || {};
    if (state.silenceSequenceListBusy) {
      if (state.silenceSequenceListPromise) {
        return state.silenceSequenceListPromise;
      }
      state.silenceSequenceListBusy = false;
    }
    if (state.hostPremiere === false) {
      setSilenceStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      renderSilenceRefreshGate();
      return [];
    }
    state.silenceSequenceListPromise = (async function () {
      var raw;
      var parsed;
      var data;
      var list = [];
      var activeSequence;
      var activeKey = "";
      var selected;
      var i;
      state.silenceSequenceListBusy = true;
      renderSilenceRefreshGate();
      if (!settings.silent) {
        setSilenceStatus("프로젝트 시퀀스 목록을 불러오는 중입니다.");
      }
      try {
        raw = await hostJsonCall("listProjectSequences", {}, HOST_SEEK_TIMEOUT_MS);
        parsed = parseHostResult(raw);
        if (!parsed || !parsed.ok) {
          throw new Error(parsed && parsed.error ? parsed.error : "프로젝트 시퀀스 목록을 불러오지 못했습니다.");
        }
        data = parsed.data || {};
        for (i = 0; i < (data.sequences || []).length; i += 1) {
          list.push(normalizeSilenceSequenceOption(data.sequences[i]));
        }
        state.silenceProjectSequences = list;
        activeSequence = data.activeSequence || null;
        activeKey = activeSequence ? (activeSequence.sequenceKey || silenceSequenceKeyFromResult(activeSequence)) : "";
        setSilenceCurrentSequenceFromData(activeSequence);
        selected = silenceSequenceOptionByKey(state.silenceSelectedSequenceKey, state.silenceSelectedSequenceID);
        if (!selected) {
          selected = silenceSequenceOptionByKey(activeKey, activeSequence && activeSequence.sequenceID) || list[0] || null;
        }
        setSilenceSelectedSequence(selected);
        if (!state.silenceSelectedSequenceKey ||
          (state.silenceValidatedSequenceKey && state.silenceValidatedSequenceKey !== state.silenceSelectedSequenceKey) ||
          (state.silenceTargetSequenceKey && state.silenceTargetSequenceKey !== state.silenceSelectedSequenceKey)) {
          clearSilenceTargetsForSequenceChange({ keepSelectedSequence: true });
        } else {
          renderSilenceRefreshGate();
        }
        if (!settings.silent) {
          setSilenceStatus(list.length ? "프로젝트 시퀀스 " + list.length + "개를 불러왔습니다. 작업할 시퀀스를 선택하고 적용하세요." : "프로젝트에서 사용할 수 있는 시퀀스를 찾지 못했습니다.", !list.length);
        }
        return list;
      } catch (error) {
        state.silenceProjectSequences = [];
        clearSilenceTargetsForSequenceChange({ keepSelectedSequence: true });
        setSilenceStatus("프로젝트 시퀀스 목록을 불러오지 못했습니다. " + errorMessage(error), true);
        return [];
      } finally {
        state.silenceSequenceListBusy = false;
        state.silenceSequenceListPromise = null;
        renderSilenceRefreshGate();
      }
    }());
    return state.silenceSequenceListPromise;
  }

  async function openSelectedSilenceSequenceForRefresh() {
    var selected = selectedSilenceSequenceOption();
    var raw;
    var parsed;
    var data;
    var opened;
    if (!selected && state.silenceSelectedSequenceKey) {
      selected = normalizeSilenceSequenceOption({
        sequenceKey: state.silenceSelectedSequenceKey,
        sequenceID: state.silenceSelectedSequenceID,
        sequenceName: state.silenceSelectedSequenceName
      });
    }
    if (!selected) {
      throw new Error("무음 제거를 실행할 시퀀스를 먼저 선택하세요.");
    }
    if (state.silenceCurrentSequenceKey && selected.sequenceKey && state.silenceCurrentSequenceKey !== selected.sequenceKey) {
      setSilenceStatus("현재 활성 시퀀스가 아닙니다. 선택 시퀀스로 전환한 뒤 A1 클립 목록을 불러옵니다.");
    }
    if (state.silenceCurrentSequenceKey && selected.sequenceKey && state.silenceCurrentSequenceKey === selected.sequenceKey) {
      return selected;
    }
    if (!selected.sequenceID) {
      throw new Error("선택한 시퀀스에 sequenceID가 없어 안전하게 열 수 없습니다. Premiere에서 해당 시퀀스를 직접 연 뒤 새로고침하세요.");
    }
    raw = await hostJsonCall("openProjectSequence", {
      sequenceID: selected.sequenceID,
      sequenceKey: selected.sequenceKey
    }, HOST_SEEK_TIMEOUT_MS);
    parsed = parseHostResult(raw);
    if (!parsed || !parsed.ok) {
      throw new Error(parsed && parsed.error ? parsed.error : "선택한 시퀀스를 열지 못했습니다.");
    }
    data = parsed.data || {};
    setSilenceCurrentSequenceFromData(data.activeSequence || data);
    setSilenceSelectedSequence(silenceSequenceOptionByKey(data.sequenceKey, data.sequenceID) || data);
    return normalizeSilenceSequenceOption(data);
  }

  function silenceTargetsValidatedForSelection() {
    var selectedKey = silenceSelectedSequenceKey();
    return !!(selectedKey &&
      state.silenceValidatedSequenceKey &&
      state.silenceTargetSequenceKey &&
      state.silenceValidatedSequenceKey === selectedKey &&
      state.silenceTargetSequenceKey === state.silenceValidatedSequenceKey);
  }

  function clearSilenceTargetsForSequenceChange(options) {
    state.silenceTargets = [];
    state.silenceDefaultTargetIds = [];
    state.silenceTargetSequenceKey = "";
    state.silenceTargetSequenceName = "";
    state.silenceValidatedSequenceKey = "";
    state.silenceValidatedSequenceID = "";
    state.silenceValidatedSequenceName = "";
    state.activeSilenceTargetId = "";
    state.activeSilenceRangeId = "";
    state.silencePreview = null;
    renderSilenceTargets([], []);
    renderSilenceRanges([]);
    updateSilenceStepFlow("select");
    renderSilenceRefreshGate();
    updateSilenceActionAvailability();
  }

  function handleSilenceSequenceChangedError(error) {
    var message = errorMessage(error);
    if (message.indexOf("Active sequence changed") < 0 && message.indexOf("Refresh silence clips") < 0) {
      return false;
    }
    clearSilenceTargetsForSequenceChange();
    setSilenceStatus("활성 시퀀스가 바뀌었습니다. 새로고침으로 현재 시퀀스의 클립을 다시 불러온 뒤 스캔하세요.", true);
    return true;
  }

  async function ensureCurrentSilenceTargets(options) {
    var settings = options || {};
    var context;
    var currentKey;
    if (!state.silenceTargets.length || settings.force) {
      await refreshSilenceTargets();
      return;
    }
    context = await fetchSilenceProjectContext();
    currentKey = silenceSequenceKeyFromContext(context);
    if (state.silenceTargetSequenceKey && currentKey && state.silenceTargetSequenceKey !== currentKey) {
      clearSilenceTargetsForSequenceChange();
      setSilenceStatus("활성 시퀀스가 바뀌어 현재 시퀀스의 클립을 다시 불러옵니다.");
      await refreshSilenceTargets();
    }
  }

  async function ensureCurrentSilencePreviewForAction() {
    var context;
    var currentKey;
    var previewKey;
    if (!state.silencePreview) {
      return;
    }
    context = await fetchSilenceProjectContext();
    currentKey = silenceSequenceKeyFromContext(context);
    previewKey = silenceSequenceKeyFromTargets(state.silencePreview.targets || []);
    if (previewKey && currentKey && previewKey !== currentKey) {
      clearSilenceTargetsForSequenceChange();
      throw new Error("Active sequence changed. Refresh silence clips and scan again.");
    }
  }

  async function refreshSilenceTargets() {
    var payload;
    var raw;
    var result;
    var sequenceKey;
    if (state.silenceBusy) {
      return;
    }
    clearSilenceTargetsForSequenceChange({ keepSelectedSequence: true });
    setSilenceBusy(true);
    hideSilenceScanProgress();
    setSilenceStatus("활성 시퀀스의 오디오 클립을 불러오는 중입니다.");
    try {
      if (!state.silenceProjectSequences.length) {
        await refreshSilenceSequences({ silent: true });
      }
      await openSelectedSilenceSequenceForRefresh();
      payload = silenceRemovalPayload();
      raw = await hostJsonCall("listSilenceTargets", payload, SILENCE_TARGET_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        setSilenceStatus(result && result.error ? result.error : "오디오 클립 목록을 불러오지 못했습니다.", true);
        return;
      }
      sequenceKey = silenceSequenceKeyFromResult(result.data);
      if (state.silenceSelectedSequenceKey && sequenceKey && state.silenceSelectedSequenceKey !== sequenceKey) {
        throw new Error("Active sequence changed. Refresh silence clips and scan again.");
      }
      state.silenceTargets = groupSilenceTargetsForReview(result.data.targets || []);
      state.silenceDefaultTargetIds = result.data.defaultTargetIds || [];
      state.silenceTargetSequenceKey = sequenceKey;
      state.silenceTargetSequenceName = result.data && result.data.sequenceName ? String(result.data.sequenceName || "") : "";
      setSilenceValidatedSequenceFromData(result.data);
      setSilenceSelectedSequence(silenceSequenceOptionByKey(sequenceKey, result.data && result.data.sequenceID) || result.data);
      state.silencePreview = null;
      renderSilenceTargets(state.silenceTargets, state.silenceDefaultTargetIds);
      renderSilenceRefreshGate();
      renderSilenceRanges([]);
      updateSilenceStepFlow(state.silenceTargets.length ? "scan" : "select");
      setSilenceStatus("A1 오디오 클립 " + state.silenceTargets.length + "개를 불러왔습니다." + silenceTrackWarningMessage(result.data));
    } catch (error) {
      setSilenceStatus("오디오 클립 목록을 불러오지 못했습니다: " + errorMessage(error), true);
      clearSilenceTargetsForSequenceChange({ keepSelectedSequence: true });
    } finally {
      setSilenceBusy(false);
    }
  }

  function renderSilenceTargets(targets, defaults) {
    var list = els.silenceTargetList;
    var summary = els.silenceTargetSummary;
    var i;
    var target;
    var row;
    var check;
    var main;
    var title;
    var meta;
    var chip;
    var activeTarget;
    if (!list) {
      return;
    }
    list.innerHTML = "";
    if (!targets || !targets.length) {
      list.className = "silence-list empty";
      list.textContent = "활성 시퀀스에서 파일 경로가 있는 오디오 클립을 찾지 못했습니다.";
      if (summary) {
        summary.textContent = "0개";
      }
      state.activeSilenceTargetId = "";
      renderActiveSilenceTargetInfo(null);
      updateSilenceActionAvailability();
      return;
    }
    if (!state.activeSilenceTargetId || !silenceTargetById(state.activeSilenceTargetId)) {
      activeTarget = firstDefaultSilenceTarget(targets, defaults) || targets[0];
      state.activeSilenceTargetId = activeTarget ? activeTarget.id : "";
    }
    list.className = "silence-list";
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      row = document.createElement("div");
      row.className = "silence-row";
      row.classList.toggle("split-clip", !!target.splitClip);
      row.classList.toggle("scan-skipped", !!target.scanSkipReason);
      row.classList.toggle("scan-disabled", !!target.scanDisabledReason);
      row.classList.toggle("active", String(target.id) === String(state.activeSilenceTargetId));
      check = document.createElement("input");
      check.type = "checkbox";
      check.setAttribute("data-silence-target-id", target.id || "");
      check.disabled = !!target.scanSkipReason;
      check.checked = !check.disabled && isDefaultTarget(target, defaults);
      check.title = target.scanSkipReason ? "로컬 미디어 경로를 찾지 못해 스캔에서 제외됩니다." : "스캔 대상";
      check.title = check.disabled ? targetScanDisabledLabel(target) : "스캔 대상";
      check.addEventListener("change", function () {
        state.silencePreview = null;
        renderSilenceRanges([]);
        updateSilenceStepFlow("scan");
        if (els.silenceTargetSummary) {
          els.silenceTargetSummary.textContent = state.silenceTargets.length + "개 중 " + selectedSilenceTargets().length + "개 선택";
        }
        if (els.silencePreviewSummary) {
          els.silencePreviewSummary.textContent = "대상이 바뀌었습니다. 다시 스캔하세요.";
        }
        updateSilenceActionAvailability();
      });
      main = document.createElement("button");
      main.type = "button";
      main.className = "silence-row-main";
      main.setAttribute("data-silence-target-info-id", target.id || "");
      main.title = "클립 정보 보기";
      main.addEventListener("click", function () {
        setActiveSilenceTarget(this.getAttribute("data-silence-target-info-id"));
      });
      title = document.createElement("strong");
      title.textContent = targetTitle(target);
      meta = document.createElement("span");
      meta.textContent = formatTimeLabel(target.timelineStart) + " - " + formatTimeLabel(target.timelineEnd) + " · " + formatSeconds(target.duration) + "초 · " + (target.fileName || "미디어 경로 없음") + (target.scanSkipMessage ? " · " + target.scanSkipMessage : "");
      meta.textContent = formatTimeLabel(target.timelineStart) + " - " + formatTimeLabel(target.timelineEnd) + " · " + formatSeconds(target.duration) + "초 · " + (target.fileName || "미디어 경로 없음") + (targetSplitCountLabel(target) ? " · " + targetSplitCountLabel(target) : "") + (targetScanDisabledLabel(target) ? " · " + targetScanDisabledLabel(target) : "");
      chip = document.createElement("span");
      chip.className = "silence-chip";
      if (target.scanSkipReason) {
        chip.className += " skip-chip";
        chip.textContent = "경로 없음";
      } else if (target.splitClip) {
        chip.className += " split-chip";
        chip.textContent = "잘림";
      } else {
        chip.textContent = target.selected ? "선택됨" : "클립";
      }
      configureSilenceTargetChip(chip, target);
      main.appendChild(title);
      main.appendChild(meta);
      row.appendChild(check);
      row.appendChild(main);
      row.appendChild(chip);
      list.appendChild(row);
    }
    if (summary) {
      summary.textContent = targets.length + "개 중 " + selectedSilenceTargets().length + "개 선택";
    }
    renderActiveSilenceTargetInfo(silenceTargetById(state.activeSilenceTargetId));
    updateSilenceActionAvailability();
  }

  function firstDefaultSilenceTarget(targets, defaults) {
    var i;
    for (i = 0; i < (targets || []).length; i += 1) {
      if (!isSilenceTargetScanDisabled(targets[i]) && isDefaultTarget(targets[i], defaults)) {
        return targets[i];
      }
    }
    return null;
  }

  function silenceTargetById(targetId) {
    var i;
    for (i = 0; i < state.silenceTargets.length; i += 1) {
      if (String(state.silenceTargets[i].id) === String(targetId)) {
        return state.silenceTargets[i];
      }
    }
    return null;
  }

  function setActiveSilenceTarget(targetId) {
    var rows;
    var i;
    state.activeSilenceTargetId = String(targetId || "");
    rows = els.silenceTargetList ? els.silenceTargetList.querySelectorAll("[data-silence-target-info-id]") : [];
    for (i = 0; i < rows.length; i += 1) {
      if (rows[i].parentNode && rows[i].parentNode.classList) {
        rows[i].parentNode.classList.toggle("active", rows[i].getAttribute("data-silence-target-info-id") === state.activeSilenceTargetId);
      }
    }
    renderActiveSilenceTargetInfo(silenceTargetById(state.activeSilenceTargetId));
    if (state.silencePreview && state.silencePreview.ranges) {
      renderSilenceRanges(state.silencePreview.ranges);
    }
  }

  function appendSilenceInfoItem(parent, label, value) {
    var item = document.createElement("div");
    var labelNode = document.createElement("small");
    var valueNode = document.createElement("strong");
    item.className = "silence-info-item";
    labelNode.textContent = label;
    valueNode.textContent = value || "-";
    item.appendChild(labelNode);
    item.appendChild(valueNode);
    parent.appendChild(item);
  }

  function renderActiveSilenceTargetInfo(target) {
    var panel = els.silenceTargetInfo;
    var title;
    var meta;
    var grid;
    if (!panel) {
      return;
    }
    panel.innerHTML = "";
    if (!target) {
      panel.className = "silence-target-info empty";
      panel.textContent = "오디오 클립 이름을 선택하면 정보가 표시됩니다.";
      return;
    }
    panel.className = "silence-target-info";
    title = document.createElement("strong");
    title.textContent = targetTitle(target);
    meta = document.createElement("span");
    meta.textContent = "클립 이름 클릭으로 정보만 확인하고, 체크박스로 스캔 대상을 선택합니다.";
    grid = document.createElement("div");
    grid.className = "silence-info-grid";
    appendSilenceInfoItem(grid, "트랙", target.audioTrackName || ("A" + (Number(target.audioTrackIndex || 0) + 1)));
    appendSilenceInfoItem(grid, "길이", formatSeconds(target.duration) + "초");
    appendSilenceInfoItem(grid, "타임라인", formatTimeLabel(target.timelineStart) + " - " + formatTimeLabel(target.timelineEnd));
    appendSilenceInfoItem(grid, "소스", target.fileName || target.mediaPath || "미디어 경로 없음");
    appendSilenceInfoItem(grid, "상태", target.scanSkipReason ? "경로 없음 / 스캔 제외" : (target.splitClip ? "잘린 조각" : "스캔 가능"));
    appendSilenceInfoItem(grid, "분할", targetSplitCountLabel(target) || "원본");
    appendSilenceInfoItem(grid, "스캔", isSilenceTargetScanDisabled(target) ? targetScanDisabledLabel(target) : "가능");
    panel.appendChild(title);
    panel.appendChild(meta);
    panel.appendChild(grid);
  }

  function selectedSilenceTargets() {
    var checks = els.silenceTargetList ? els.silenceTargetList.querySelectorAll("input[data-silence-target-id]") : [];
    var byId = {};
    var result = [];
    var i;
    for (i = 0; i < state.silenceTargets.length; i += 1) {
      byId[String(state.silenceTargets[i].id)] = state.silenceTargets[i];
    }
    for (i = 0; i < checks.length; i += 1) {
      if (checks[i].checked && !checks[i].disabled && byId[String(checks[i].getAttribute("data-silence-target-id"))]) {
        result.push(byId[String(checks[i].getAttribute("data-silence-target-id"))]);
      }
    }
    return result;
  }

  function assignRangeIds(ranges) {
    var i;
    for (i = 0; i < ranges.length; i += 1) {
      ranges[i].id = "silence-range-" + i;
      ranges[i].checked = false;
    }
    return ranges;
  }

  function rangeMatchesSilenceTarget(range, target) {
    var targetIds = range && range.targetIds ? range.targetIds : [];
    var sourceClips = range && range.sourceClips ? range.sourceClips : [];
    var i;
    if (!range || !target) {
      return false;
    }
    if (target.parts && target.parts.length) {
      for (i = 0; i < target.parts.length; i += 1) {
        if (rangeMatchesSilenceTarget(range, target.parts[i])) {
          return true;
        }
      }
    }
    if (String(range.targetId || "") === String(target.id || "")) {
      return true;
    }
    for (i = 0; i < targetIds.length; i += 1) {
      if (String(targetIds[i] || "") === String(target.id || "")) {
        return true;
      }
    }
    for (i = 0; i < sourceClips.length; i += 1) {
      if (String(sourceClips[i] || "") === String(target.clipName || "") || String(sourceClips[i] || "") === String(target.fileName || "")) {
        return true;
      }
    }
    return Number(range.timelineEnd || 0) > Number(target.timelineStart || 0) &&
      Number(range.timelineStart || 0) < Number(target.timelineEnd || 0);
  }

  function visibleSilenceRanges() {
    var ranges = state.silencePreview && state.silencePreview.ranges ? state.silencePreview.ranges : [];
    var active = silenceTargetById(state.activeSilenceTargetId);
    var visible = [];
    var range;
    var i;
    if (!active) {
      return ranges.slice();
    }
    for (i = 0; i < ranges.length; i += 1) {
      range = ranges[i];
      if (rangeMatchesSilenceTarget(range, active)) {
        visible.push(range);
      }
    }
    return visible;
  }

  function silenceTargetInList(targetId, targets) {
    var i;
    for (i = 0; i < (targets || []).length; i += 1) {
      if (String((targets[i] && targets[i].id) || "") === String(targetId || "")) {
        return true;
      }
    }
    return false;
  }

  function updateSilenceTargetsFromResolved(resolved) {
    var byId = {};
    var i;
    for (i = 0; i < (resolved || []).length; i += 1) {
      if (resolved[i] && resolved[i].id) {
        byId[String(resolved[i].id)] = resolved[i];
      }
    }
    for (i = 0; i < state.silenceTargets.length; i += 1) {
      if (byId[String(state.silenceTargets[i].id)]) {
        state.silenceTargets[i] = byId[String(state.silenceTargets[i].id)];
      }
    }
    state.silenceTargets = groupSilenceTargetsForReview(flattenSilenceTargetParts(state.silenceTargets));
    renderSilenceTargets(state.silenceTargets, state.silenceDefaultTargetIds);
  }

  function scannableSilenceTargets(targets) {
    var result = [];
    var i;
    for (i = 0; i < (targets || []).length; i += 1) {
      if (targets[i] && !isSilenceTargetScanDisabled(targets[i])) {
        result.push(targets[i]);
      }
    }
    return result;
  }

  async function resolveSilenceTargetsForScan(targets, options, cancelToken) {
    var raw;
    var result;
    var byId = {};
    var resolved = [];
    var ids = [];
    var i;
    targets = flattenSilenceTargetsForScan(targets);
    for (i = 0; i < targets.length; i += 1) {
      ids.push(targets[i].id);
    }
    raw = await silenceCancelablePromise(hostJsonCall("resolveSilenceTargets", {
      options: options,
      sequenceKey: state.silenceTargetSequenceKey || silenceSequenceKeyFromTargets(state.silenceTargets),
      scope: options.scope,
      targetIds: ids,
      targets: targets
    }, SILENCE_RESOLVE_TIMEOUT_MS), cancelToken);
    throwIfSilenceScanCancelled(cancelToken);
    result = parseHostResult(raw);
    if (!result || !result.ok) {
      throw new Error(result && result.error ? result.error : "선택한 오디오 클립의 미디어 경로를 확인하지 못했습니다.");
    }
    for (i = 0; i < (result.data.targets || []).length; i += 1) {
      byId[String(result.data.targets[i].id)] = result.data.targets[i];
    }
    for (i = 0; i < targets.length; i += 1) {
      if (!byId[String(targets[i].id)]) {
        throw new Error("선택한 오디오 클립이 현재 시퀀스에서 확인되지 않았습니다. 목록을 새로고침한 뒤 다시 스캔하세요.");
      }
      resolved.push(byId[String(targets[i].id)]);
    }
    for (i = 0; i < resolved.length; i += 1) {
      if (!resolved[i].mediaPath) {
        resolved[i].scanSkipReason = "missingMediaPath";
        resolved[i].scanSkipMessage = "이미 잘린 조각이거나 로컬 경로를 확인하지 못해 스캔 제외";
      }
    }
    updateSilenceTargetsFromResolved(resolved);
    return resolved;
  }

  async function scanSilenceRemoval() {
    var payload;
    var targets;
    var allRanges = [];
    var truncated = false;
    var i;
    var analysis;
    var merged;
    var skippedCount;
    var previewTargets;
    var progress;
    var startPercent;
    var endPercent;
    var scanCancelToken;
    if (state.silenceBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setSilenceStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    if (!silenceTargetsValidatedForSelection()) {
      renderSilenceRefreshGate();
      setSilenceStatus("무음 제거 전에 작업 시퀀스를 선택하고 적용하세요. 이전 시퀀스의 클립 목록으로는 진행하지 않습니다.", true);
      return;
    }
    payload = silenceRemovalPayload();
    await ensureCurrentSilenceTargets();
    targets = selectedSilenceTargets();
    if (!targets.length) {
      setSilenceStatus("스캔할 오디오 클립을 하나 이상 체크하세요.", true);
      return;
    }
    targets = flattenSilenceTargetsForScan(targets);
    if (!targets.length) {
      setSilenceStatus("스캔 가능한 클립이 없습니다.", true);
      return;
    }
    scanCancelToken = { cancelled: false, child: null, cancelListeners: [], runId: state.silenceScanRunId + 1 };
    state.silenceScanRunId = scanCancelToken.runId;
    state.silenceScanInProgress = true;
    state.silenceScanCancelToken = scanCancelToken;
    setSilenceBusy(true);
    updateSilenceStepFlow("scan");
    setSilenceScanProgress(4, "미디어 경로 확인 중");
    setSilenceStatus("선택한 오디오 클립 " + targets.length + "개의 미디어 경로를 확인하는 중입니다.");
    try {
      requireAudioAnalyzer();
      throwIfSilenceScanCancelled(scanCancelToken);
      targets = await resolveSilenceTargetsForScan(targets, payload, scanCancelToken);
      throwIfSilenceScanCancelled(scanCancelToken);
      throwIfStaleSilenceScanRun(scanCancelToken);
      skippedCount = targets.length - scannableSilenceTargets(targets).length;
      targets = scannableSilenceTargets(targets);
      previewTargets = groupSilenceTargetsForReview(targets);
      if (!targets.length) {
        state.silencePreview = {
          options: payload,
          targets: [],
          ranges: [],
          detectedRanges: 0,
          truncated: false
        };
        renderSilenceRanges([]);
        updateSilenceStepFlow("scan");
        setSilenceScanProgress(100, "스캔 가능한 클립 없음");
        setSilenceStatus("현재 기준에서 삭제할 무음 구간이 감지되지 않았습니다. 이미 잘린 조각이거나 로컬 미디어 경로를 확인하지 못한 항목은 목록에서 '경로 없음'으로 표시했습니다.");
        return;
      }
      setSilenceScanProgress(12, "ffmpeg 스캔 준비 완료");
      setSilenceStatus("선택한 오디오 클립 " + targets.length + "개를 앞부분부터 스캔하는 중입니다.");
      for (i = 0; i < targets.length; i += 1) {
        throwIfSilenceScanCancelled(scanCancelToken);
        startPercent = 12 + Math.round((i / targets.length) * 82);
        endPercent = 12 + Math.round(((i + 1) / targets.length) * 82);
        progress = createSilenceScanProgressPump(startPercent, Math.max(startPercent, endPercent - 2), "ffmpeg 스캔 중 " + (i + 1) + "/" + targets.length + ": " + targetTitle(targets[i]));
        setSilenceStatus("ffmpeg로 무음 구간을 감지하는 중입니다: " + targetTitle(targets[i]));
        try {
          analysis = await analyzeSilenceForTarget(targets[i], payload, scanCancelToken);
          throwIfStaleSilenceScanRun(scanCancelToken);
          progress.stop(endPercent, "스캔 완료 " + (i + 1) + "/" + targets.length + ": " + targetTitle(targets[i]));
        } catch (scanError) {
          progress.stop(null, isSilenceScanCancelError(scanError) ? "스캔 취소 중" : "스캔 실패: " + targetTitle(targets[i]));
          throw scanError;
        }
        allRanges = allRanges.concat(analysis.ranges || []);
        truncated = truncated || !!analysis.truncated;
      }
      throwIfStaleSilenceScanRun(scanCancelToken);
      merged = assignRangeIds(mergeTimelineRanges(allRanges, silenceRangeMergeGap(payload)));
      previewTargets = groupSilenceTargetsForReview(targets);
      state.silencePreview = {
        options: payload,
        targets: previewTargets,
        ranges: merged,
        detectedRanges: merged.length,
        truncated: truncated
      };
      if (!silenceTargetInList(state.activeSilenceTargetId, previewTargets) && previewTargets.length) {
        state.activeSilenceTargetId = previewTargets[0].id || "";
      }
      renderSilenceRanges(merged);
      if (!merged.length) {
        updateSilenceStepFlow("scan");
        setSilenceScanProgress(100, "삭제할 무음 구간 없음");
        setSilenceStatus("현재 기준에서 삭제할 무음 구간이 감지되지 않았습니다." + (skippedCount > 0 ? " 경로 없는 조각 " + skippedCount + "개는 제외했습니다." : ""));
      } else {
        updateSilenceStepFlow("review");
        setSilenceScanProgress(100, "무음 구간 " + merged.length + "개 감지");
        setSilenceStatus("무음 구간 " + merged.length + "개를 감지했습니다. 유지할 구간만 체크하고, 행을 누르면 Premiere 타임라인 위치로 이동합니다." + (skippedCount > 0 ? " 경로 없는 조각 " + skippedCount + "개는 제외했습니다." : ""));
      }
    } catch (error) {
      if (handleSilenceSequenceChangedError(error)) {
        setSilenceScanProgress(100, "새로고침 필요");
      } else if (isSilenceScanCancelError(error)) {
        setSilenceStatus("무음 구간 스캔을 취소했습니다.");
        setSilenceScanProgress(100, "스캔 취소됨");
      } else {
        setSilenceStatus("무음 구간 스캔에 실패했습니다: " + errorMessage(error), true);
        setSilenceScanProgress(100, "스캔 실패");
      }
    } finally {
      if (isActiveSilenceScanRun(scanCancelToken)) {
        state.silenceScanInProgress = false;
        state.silenceScanCancelToken = null;
        setSilenceBusy(false);
      }
    }
  }

  function rangeSourceLabel(range) {
    var sources = range.sourceClips || [];
    if (!sources.length && range.sourceClip) {
      sources = [range.sourceClip];
    }
    if (!sources.length) {
      return "오디오 클립";
    }
    if (sources.length === 1) {
      return sources[0];
    }
    return sources[0] + " 외 " + (sources.length - 1) + "개";
  }

  function blurActiveElementForPremiereKeys() {
    var active = document.activeElement;
    if (active && active !== document.body && active.blur) {
      try {
        active.blur();
      } catch (_) {}
    }
  }

  function silenceRangeRows() {
    return els.silenceRangeList ? els.silenceRangeList.querySelectorAll("[data-silence-range-row-id]") : [];
  }

  function selectedSilenceRangeRow() {
    var rows = silenceRangeRows();
    var active = String(state.activeSilenceRangeId || "");
    var focused = document.activeElement;
    var i;
    for (i = 0; i < rows.length; i += 1) {
      if (active && rows[i].getAttribute("data-silence-range-row-id") === active) {
        return rows[i];
      }
    }
    for (i = 0; i < rows.length; i += 1) {
      if (rows[i] === focused) {
        return rows[i];
      }
    }
    return rows.length ? rows[0] : null;
  }

  function moveSilenceRangeSelection(direction, sourceRow) {
    var rows = silenceRangeRows();
    var row = sourceRow || selectedSilenceRangeRow();
    var currentIndex = -1;
    var nextIndex;
    var next;
    var nextId;
    var i;
    if (!row || !rows.length) {
      return;
    }
    for (i = 0; i < rows.length; i += 1) {
      if (rows[i] === row) {
        currentIndex = i;
        break;
      }
    }
    if (currentIndex < 0 || !rows.length) {
      return;
    }
    nextIndex = Math.max(0, Math.min(rows.length - 1, currentIndex + direction));
    next = rows[nextIndex];
    if (!next || next === row) {
      return;
    }
    nextId = next.getAttribute("data-silence-range-row-id");
    setActiveSilenceRange(nextId);
    if (next.focus) {
      next.focus();
    }
    if (next.scrollIntoView) {
      next.scrollIntoView({ block: "nearest" });
    }
    seekSilenceRange(nextId, { keepPanelFocus: true });
  }

  function moveSilenceRangeFocus(row, direction) {
    moveSilenceRangeSelection(direction, row);
  }

  function handleSilenceRangeListKeydown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      moveSilenceRangeSelection(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      moveSilenceRangeSelection(-1);
    }
  }

  function subtitleContextEntryText(entry) {
    return String(entry && entry.text ? entry.text : "").replace(/\s+/g, " ").trim();
  }

  function silenceSubtitleContextForRange(range) {
    var result = state.subtitleResult;
    var entries = result && Array.isArray(result.processedEntries) ? result.processedEntries : [];
    var target = result && result.target ? result.target : {};
    var targetOffset = Number(target.timelineStart || 0);
    var rangeStart = Number(range && range.timelineStart ? range.timelineStart : 0);
    var rangeEnd = Number(range && range.timelineEnd ? range.timelineEnd : rangeStart);
    var previous = null;
    var next = null;
    var i;
    var entry;
    var entryStart;
    var entryEnd;
    var text;
    for (i = 0; i < entries.length; i += 1) {
      entry = entries[i] || {};
      entryStart = Number(entry.start || 0) + targetOffset;
      entryEnd = Number(entry.end || entry.start || 0) + targetOffset;
      text = subtitleContextEntryText(entry);
      if (!text) {
        continue;
      }
      if (entryEnd <= rangeStart && (!previous || entryEnd > previous.timelineEnd)) {
        previous = {
          entry: entry,
          text: text,
          timelineStart: entryStart,
          timelineEnd: entryEnd
        };
      }
      if (entryStart >= rangeEnd && (!next || entryStart < next.timelineStart)) {
        next = {
          entry: entry,
          text: text,
          timelineStart: entryStart,
          timelineEnd: entryEnd
        };
      }
    }
    return {
      hasSubtitles: entries.length > 0,
      previous: previous,
      next: next
    };
  }

  function appendSilenceSubtitleContext(parent, range) {
    var contextWrap = document.createElement("span");
    var context = silenceSubtitleContextForRange(range);
    var hasLines = false;
    contextWrap.className = "silence-row-context";
    if (!context.hasSubtitles) {
      contextWrap.classList.add("silence-context-empty");
      contextWrap.textContent = "자막 생성 후 맥락 표시 가능";
      parent.appendChild(contextWrap);
      return;
    }
    if (state.silenceSubtitleContextBefore) {
      silenceSubtitleContextLine(contextWrap, "앞", context.previous ? context.previous.text : "앞 자막 없음", context.previous);
      hasLines = true;
    }
    if (state.silenceSubtitleContextAfter) {
      silenceSubtitleContextLine(contextWrap, "뒤", context.next ? context.next.text : "뒤 자막 없음", context.next);
      hasLines = true;
    }
    if (!hasLines) {
      contextWrap.classList.add("silence-context-empty");
      contextWrap.textContent = "표시할 자막 맥락을 선택하세요.";
    }
    parent.appendChild(contextWrap);
  }

  function silenceSubtitleContextLine(parent, label, text, contextEntry) {
    var line = document.createElement("span");
    var labelNode = document.createElement("b");
    var textNode = document.createElement("span");
    var fullText = String(text || "").replace(/\s+/g, " ").trim();
    line.className = "silence-context-line";
    labelNode.textContent = label;
    textNode.className = "silence-context-text";
    textNode.textContent = fullText || "자막 없음";
    if (contextEntry && contextEntry.timelineStart !== undefined) {
      line.title = label + " " + formatTimeLabel(contextEntry.timelineStart) + " - " + formatTimeLabel(contextEntry.timelineEnd) + " · " + textNode.textContent;
    } else {
      line.title = textNode.textContent;
      line.classList.add("missing");
    }
    line.appendChild(labelNode);
    line.appendChild(textNode);
    parent.appendChild(line);
  }

  function renderSilenceRanges(ranges) {
    var list = els.silenceRangeList;
    var summary = els.silencePreviewSummary;
    var displayRanges;
    var activeTarget;
    var i;
    var j;
    var range;
    var row;
    var check;
    var main;
    var title;
    var meta;
    var chip;
    var metrics;
    var metric;
    var groups;
    var group;
    var groupNode;
    var groupTitle;
    var groupSummary;
    var overall;
    if (!list) {
      return;
    }
    displayRanges = state.silencePreview && ranges === state.silencePreview.ranges ? visibleSilenceRanges() : (ranges || []);
    activeTarget = silenceTargetById(state.activeSilenceTargetId);
    list.innerHTML = "";
    if (list.parentNode && list.parentNode.classList) {
      list.parentNode.classList.toggle("has-ranges", !!(displayRanges && displayRanges.length));
    }
    if (!displayRanges || !displayRanges.length) {
      state.activeSilenceRangeId = "";
      list.className = "silence-list range-list empty";
      list.removeAttribute("role");
      list.removeAttribute("aria-label");
      list.textContent = state.silencePreview && ranges && ranges.length
        ? "선택한 클립에서 감지된 무음 구간이 없습니다."
        : "스캔 후 유지할 구간만 체크하세요. 구간 행을 누르면 Premiere 타임라인 위치로 이동합니다.";
      if (summary) {
        summary.textContent = activeTarget ? targetTitle(activeTarget) + " · 0개" : "클립 이름을 누르면 정보가 표시됩니다.";
      }
      updateSilenceActionAvailability();
      return;
    }
    list.className = "silence-list range-list grouped-range-list";
    list.tabIndex = 0;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "무음 구간 목록");
    if (!state.activeSilenceRangeId || !silenceRangeById(state.activeSilenceRangeId)) {
      state.activeSilenceRangeId = displayRanges[0].id || "";
    }
    overall = summarizeSilenceRanges(displayRanges);
    metrics = document.createElement("div");
    metrics.className = "silence-range-metrics";
    appendRangeMetric(metrics, "총 후보", overall.detectedCount + "개");
    appendRangeMetric(metrics, "유지", overall.keepCount + "개");
    appendRangeMetric(metrics, "제거 예정", overall.removeCount + "개");
    appendRangeMetric(metrics, "예상 제거", formatSeconds(overall.removeDuration) + "초");
    list.appendChild(metrics);
    groups = groupSilenceRangesByTarget(displayRanges);
    if (!groups.length) {
      groups = [{
        target: activeTarget,
        ranges: displayRanges,
        summary: overall
      }];
    }
    for (i = 0; i < groups.length; i += 1) {
      group = groups[i];
      groupNode = document.createElement("section");
      groupNode.className = "silence-range-group";
      groupTitle = document.createElement("h4");
      groupTitle.textContent = group.target ? targetTitle(group.target) : "오디오 클립";
      groupSummary = document.createElement("span");
      groupSummary.textContent = group.summary.detectedCount + "개 후보 · " + group.summary.removeCount + "개 제거 예정";
      groupTitle.appendChild(groupSummary);
      groupNode.appendChild(groupTitle);
      for (j = 0; j < group.ranges.length; j += 1) {
        range = group.ranges[j];
        row = document.createElement("div");
        row.className = "silence-row silence-range-row";
        row.tabIndex = 0;
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.setAttribute("data-silence-range-row-id", range.id);
        row.title = "Premiere 타임라인으로 이동 · " + rangeSourceLabel(range);
        row.addEventListener("click", function () {
          if (this.focus) {
            this.focus();
          }
          seekSilenceRange(this.getAttribute("data-silence-range-row-id"));
        });
        row.addEventListener("keydown", function (event) {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            seekSilenceRange(this.getAttribute("data-silence-range-row-id"));
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            event.stopPropagation();
            moveSilenceRangeFocus(this, 1);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            event.stopPropagation();
            moveSilenceRangeFocus(this, -1);
          }
        });
        check = document.createElement("input");
        check.type = "checkbox";
        check.checked = range.checked === true;
        check.setAttribute("data-silence-range-id", range.id);
        check.title = "이 무음 구간 유지";
        check.addEventListener("click", function (event) {
          event.stopPropagation();
        });
        check.addEventListener("change", function () {
          syncSilenceRangeChecks(this);
          updateRangeCheckedFromUi();
        });
        main = document.createElement("span");
        main.className = "silence-row-main";
        title = document.createElement("strong");
        title.textContent = formatTimeLabel(range.timelineStart) + " - " + formatTimeLabel(range.timelineEnd);
        meta = document.createElement("span");
        meta.textContent = formatSeconds(range.timelineEnd - range.timelineStart) + "초" + (range.touchesTimelineEnd ? " · 끝 무음" : "") + " · 행 클릭 시 이동";
        chip = document.createElement("span");
        chip.className = "silence-chip";
        chip.textContent = check.checked ? "유지" : "제거";
        chip.classList.toggle("keep", check.checked);
        main.appendChild(title);
        main.appendChild(meta);
        appendSilenceSubtitleContext(main, range);
        row.appendChild(check);
        row.appendChild(main);
        row.appendChild(chip);
        groupNode.appendChild(row);
      }
      list.appendChild(groupNode);
    }
    updateRangeCheckedFromUi();
    setActiveSilenceRange(state.activeSilenceRangeId);
  }

  function appendRangeMetric(parent, label, value) {
    var metric = document.createElement("div");
    var labelNode = document.createElement("small");
    var valueNode = document.createElement("strong");
    metric.className = "silence-range-metric";
    labelNode.textContent = label;
    valueNode.textContent = value;
    metric.appendChild(labelNode);
    metric.appendChild(valueNode);
    parent.appendChild(metric);
  }

  function summarizeSilenceRanges(ranges) {
    if (silenceUiModel.summarizeRanges) {
      return silenceUiModel.summarizeRanges(ranges || []);
    }
    return {
      detectedCount: (ranges || []).length,
      keepCount: 0,
      removeCount: (ranges || []).length,
      removeDuration: 0
    };
  }

  function groupSilenceRangesByTarget(ranges) {
    if (silenceUiModel.groupRangesByTarget) {
      return silenceUiModel.groupRangesByTarget(ranges || [], state.silencePreview ? state.silencePreview.targets : []);
    }
    return [];
  }

  function renderSilenceRangeMetricText() {
    var metrics = els.silenceRangeList ? els.silenceRangeList.querySelectorAll(".silence-range-metric strong") : [];
    var summary = state.silencePreview ? summarizeSilenceRanges(visibleSilenceRanges()) : null;
    if (!summary || metrics.length < 4) {
      return;
    }
    metrics[0].textContent = summary.detectedCount + "개";
    metrics[1].textContent = summary.keepCount + "개";
    metrics[2].textContent = summary.removeCount + "개";
    metrics[3].textContent = formatSeconds(summary.removeDuration) + "초";
  }

  function syncSilenceRangeChecks(sourceCheck) {
    var rangeId = sourceCheck ? sourceCheck.getAttribute("data-silence-range-id") : "";
    var checks = rangeId && els.silenceRangeList ? els.silenceRangeList.querySelectorAll("input[data-silence-range-id]") : [];
    var i;
    for (i = 0; i < checks.length; i += 1) {
      if (checks[i].getAttribute("data-silence-range-id") === rangeId) {
        checks[i].checked = !!sourceCheck.checked;
      }
    }
  }

  function updateRangeCheckedFromUi() {
    var checks = els.silenceRangeList ? els.silenceRangeList.querySelectorAll("input[data-silence-range-id]") : [];
    var byId = {};
    var keepCount = 0;
    var removeCount = 0;
    var i;
    var row;
    var chip;
    if (!state.silencePreview) {
      return [];
    }
    for (i = 0; i < state.silencePreview.ranges.length; i += 1) {
      byId[state.silencePreview.ranges[i].id] = state.silencePreview.ranges[i];
    }
    for (i = 0; i < checks.length; i += 1) {
      if (byId[checks[i].getAttribute("data-silence-range-id")]) {
        byId[checks[i].getAttribute("data-silence-range-id")].checked = checks[i].checked;
      }
      row = checks[i].parentNode;
      if (row && row.classList) {
        row.classList.toggle("keep", checks[i].checked);
        chip = row.querySelector ? row.querySelector(".silence-chip") : null;
        if (chip) {
          chip.textContent = checks[i].checked ? "유지" : "제거";
          chip.classList.toggle("keep", checks[i].checked);
        }
      }
      if (checks[i].checked) {
        keepCount += 1;
      } else {
        removeCount += 1;
      }
    }
    renderSilenceRangeMetricText();
    if (els.silencePreviewSummary) {
      els.silencePreviewSummary.textContent = (checks.length || 0) + "개 표시 / " + keepCount + "개 유지 / " + removeCount + "개 제거 예정";
    }
    updateSilenceActionAvailability();
    return selectedSilenceRanges();
  }

  function selectedSilenceRanges() {
    var result = [];
    var ranges = state.silencePreview ? state.silencePreview.ranges : [];
    var i;
    for (i = 0; i < ranges.length; i += 1) {
      if (ranges[i].checked !== true) {
        result.push(ranges[i]);
      }
    }
    return result;
  }

  function silenceSequenceKeyFromTargets(targets) {
    var list = targets || [];
    var i;
    if (silenceUiModel.silenceSequenceKeyFromTargets) {
      return silenceUiModel.silenceSequenceKeyFromTargets(list);
    }
    for (i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].sequenceKey) {
        return String(list[i].sequenceKey || "");
      }
    }
    return "";
  }

  function silenceApplyOptions(options) {
    var source = options || {};
    var result = {};
    var key;
    for (key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) {
        result[key] = source[key];
      }
    }
    result.maxRanges = SILENCE_MAX_APPLY_RANGES;
    return result;
  }

  function setAllSilenceRangeChecks(checked) {
    var checks = els.silenceRangeList ? els.silenceRangeList.querySelectorAll("input[data-silence-range-id]") : [];
    var i;
    for (i = 0; i < checks.length; i += 1) {
      checks[i].checked = !!checked;
    }
    updateRangeCheckedFromUi();
  }

  function silenceRangeById(rangeId) {
    var ranges = state.silencePreview ? state.silencePreview.ranges : [];
    var i;
    for (i = 0; i < ranges.length; i += 1) {
      if (String(ranges[i].id) === String(rangeId)) {
        return ranges[i];
      }
    }
    return null;
  }

  function setActiveSilenceRange(rangeId) {
    var rows = document.querySelectorAll("[data-silence-range-row-id]");
    var activeId = String(rangeId || "");
    var active;
    var i;
    state.activeSilenceRangeId = activeId;
    for (i = 0; i < rows.length; i += 1) {
      active = rows[i].getAttribute("data-silence-range-row-id") === activeId;
      rows[i].classList.toggle("active", active);
      rows[i].setAttribute("aria-selected", active ? "true" : "false");
    }
  }

  async function seekSilenceRange(rangeId, options) {
    var range = silenceRangeById(rangeId);
    var raw;
    var result;
    var keepPanelFocus = !!(options && options.keepPanelFocus);
    if (!range || state.silenceBusy) {
      return;
    }
    setActiveSilenceRange(range.id);
    setSilenceStatus("타임라인 위치 이동 중: " + formatTimeLabel(range.timelineStart));
    try {
      raw = await hostJsonCall("seekTimeline", {
        time: range.timelineStart,
        rangeId: range.id,
        sequenceKey: silenceSequenceKeyFromTargets(state.silencePreview ? state.silencePreview.targets : [])
      }, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setSilenceStatus("타임라인 이동: " + formatTimeLabel(result.data.time));
        if (!keepPanelFocus) {
          blurActiveElementForPremiereKeys();
        }
      } else {
        if (handleSilenceSequenceChangedError(result && result.error)) {
          return;
        }
        setSilenceStatus(result && result.error ? result.error : "타임라인 위치 이동에 실패했습니다.", true);
      }
    } catch (error) {
      if (handleSilenceSequenceChangedError(error)) {
        return;
      }
      setSilenceStatus("타임라인 위치 이동에 실패했습니다: " + errorMessage(error), true);
    }
  }

  async function applySilenceRemoval() {
    var payload;
    var currentSignature;
    var previewSignature;
    var raw;
    var result;
    var applyPayload;
    var ranges;
    if (state.silenceBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setSilenceStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    if (!silenceTargetsValidatedForSelection()) {
      renderSilenceRefreshGate();
      setSilenceStatus("무음 제거 전에 작업 시퀀스를 선택하고 적용하세요. 이전 시퀀스의 스캔 결과로는 적용하지 않습니다.", true);
      return;
    }
    if (!state.silencePreview || !state.silencePreview.ranges.length) {
      setSilenceStatus("먼저 선택 클립을 스캔하고 삭제할 무음 구간을 확인하세요.", true);
      return;
    }
    try {
      await ensureCurrentSilencePreviewForAction();
    } catch (error) {
      if (!handleSilenceSequenceChangedError(error)) {
        setSilenceStatus("무음 제거 대상을 확인하지 못했습니다: " + errorMessage(error), true);
      }
      return;
    }
    ranges = updateRangeCheckedFromUi();
    if (!ranges.length) {
      setSilenceStatus("제거할 구간이 없습니다. 모든 무음 구간이 유지로 선택되어 있습니다.", true);
      return;
    }
    if (ranges.length > SILENCE_MAX_APPLY_RANGES) {
      setSilenceStatus("무음 구간이 " + ranges.length + "개라 한 번에 안전하게 처리할 수 없습니다. 최소 무음 길이를 늘리거나 dB 기준을 낮춰 다시 스캔하세요.", true);
      return;
    }
    currentSignature = silenceSettingsSignature(silenceRemovalPayload());
    previewSignature = silenceSettingsSignature(state.silencePreview.options);
    if (currentSignature !== previewSignature) {
      state.silencePreview = null;
      renderSilenceRanges([]);
      updateSilenceStepFlow("scan");
      setSilenceStatus("설정이 바뀌었습니다. 최소 무음 길이와 앞뒤 여유는 스캔 때 반영되므로 선택 클립을 다시 스캔하세요.", true);
      return;
    }
    payload = state.silencePreview.options;
    setSilenceBusy(true);
    updateSilenceStepFlow("review");
    setSilenceStatus("스캔된 A1 클립 전체에서 유지 구간 " + (state.silencePreview.detectedRanges - ranges.length) + "개를 제외하고 " + ranges.length + "개 구간을 뒤쪽부터 제거하는 중입니다.");
    try {
      applyPayload = {
        options: silenceApplyOptions(payload),
        sequenceKey: silenceSequenceKeyFromTargets(state.silencePreview.targets),
        targets: state.silencePreview.targets,
        target: state.silencePreview.targets[0] || null,
        ranges: ranges,
        detectedRanges: state.silencePreview.detectedRanges,
        keptRanges: state.silencePreview.detectedRanges - ranges.length,
        truncated: state.silencePreview.truncated
      };
      raw = await hostJsonCall("applySilenceRanges", applyPayload, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setSilenceStatus(formatSilenceResult(result.data));
        addMessage("system", "무음 구간 제거 완료\n" + formatSilenceResult(result.data));
        state.silencePreview = null;
        renderSilenceRanges([]);
        updateSilenceStepFlow("select");
      } else {
        if (handleSilenceSequenceChangedError(result && result.error)) {
          return;
        }
        setSilenceStatus(result && result.error ? result.error : "무음 구간 제거에 실패했습니다.", true);
      }
    } catch (error) {
      if (handleSilenceSequenceChangedError(error)) {
        return;
      }
      setSilenceStatus("무음 구간 제거에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setSilenceBusy(false);
    }
  }

  function silenceRemovalPayload() {
    syncSilenceDb("number");
    return {
      thresholdDb: clampNumberValue(els.silenceDbInput.value, SILENCE_DEFAULT_DB, -70, -10),
      scope: els.silenceScopeInput.value,
      minDuration: clampNumberValue(els.silenceMinDurationInput.value, SILENCE_DEFAULT_MIN_DURATION, 0.05, 10),
      padding: clampNumberValue(els.silencePaddingInput.value, SILENCE_DEFAULT_PADDING, 0, 3),
      ripple: !!els.silenceRippleCheck.checked,
      cleanupAnalysisLayer: !!els.silenceCleanupCheck.checked
    };
  }

  function silenceSettingsSignature(options) {
    var value = options || {};
    return [
      clampNumberValue(value.thresholdDb, SILENCE_DEFAULT_DB, -70, -10),
      clampNumberValue(value.minDuration, SILENCE_DEFAULT_MIN_DURATION, 0.05, 10),
      clampNumberValue(value.padding, SILENCE_DEFAULT_PADDING, 0, 3),
      String(value.scope || "selectedOrFirst"),
      value.ripple === false ? "no-ripple" : "ripple",
      value.cleanupAnalysisLayer === false ? "keep-analysis" : "cleanup-analysis"
    ].join("|");
  }

  function formatSilenceResult(data) {
    var result = data || {};
    var lines = [
      "기준 " + (result.thresholdDb || 0) + " dB / 최소 " + formatSeconds(result.minDuration || 0) + "초 / 앞뒤 " + formatSeconds(result.padding || 0) + "초 유지",
      "감지 " + (result.detectedRanges || 0) + "구간, 삭제 " + (result.removedRanges || 0) + "구간",
      "총 " + formatSeconds(result.removedDuration || 0) + "초 제거, 클립 " + (result.clipsTouched || result.layersTouched || 0) + "개 조정"
    ];
    if (result.sourceClip) {
      lines.push("분석 대상: " + result.sourceClip);
    }
    if (result.shiftedClips) {
      lines.push("뒤쪽 클립 " + result.shiftedClips + "개 이동");
    }
    if (result.keptRanges) {
      lines.push("유지 " + result.keptRanges + "구간, 처리 순서 " + (result.processingOrder || "back-to-front"));
    }
    if (result.truncated) {
      lines.push("잘라낼 구간이 많아 앞쪽 일부만 처리했습니다.");
    }
    if (result.errors && result.errors.length) {
      lines.push("주의: " + result.errors.slice(0, 3).join(" / "));
    }
    return lines.join("\n");
  }

  function setSilenceStatus(text, isError) {
    if (!els.silenceStatus) {
      return;
    }
    els.silenceStatus.textContent = text;
    els.silenceStatus.classList.toggle("error-text", !!isError);
  }

  function setSubtitleStatus(text, isError) {
    if (!els.subtitleStatus) {
      return;
    }
    els.subtitleStatus.textContent = text;
    els.subtitleStatus.classList.toggle("error-text", !!isError);
  }

  function subtitleStageDefaultLabel(stage) {
    switch (stage) {
      case "target":
        return "대상 준비 중";
      case "audio":
        return "오디오 추출 중";
      case "whisperx":
        return "WhisperX 전사 중";
      case "parse":
        return "전사 결과 정리 중";
      case "history":
        return "자막 기록 저장 중";
      case "complete":
        return "자막 생성 완료";
      case "failed":
        return "자막 생성 실패";
      default:
        return "대기";
    }
  }

  function subtitleCodexStageDefaultLabel(stage) {
    switch (stage) {
      case "correcting":
        return "문맥 보정 중";
      case "translating":
        return "번역 중";
      case "corrected":
        return "보정 완료";
      case "translated":
        return "번역 완료";
      case "failed":
        return "보정/번역 실패";
      default:
        return "";
    }
  }

  function subtitleElapsedLabel(startedAt) {
    var elapsed = startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0;
    if (elapsed <= 0) {
      return "";
    }
    if (elapsed < 60) {
      return elapsed + "초";
    }
    return Math.floor(elapsed / 60) + "분 " + (elapsed % 60) + "초";
  }

  function stopSubtitleProgressTimer() {
    if (state.subtitleProgressTimer) {
      clearInterval(state.subtitleProgressTimer);
      state.subtitleProgressTimer = null;
    }
  }

  function subtitleProgressStepDefinitions() {
    return [
      { stage: "target", label: "\uAD6C\uAC04", title: "\uC790\uB9C9 \uAD6C\uAC04 \uD655\uC778", percent: 15 },
      { stage: "audio", label: "\uC624\uB514\uC624", title: "\uC624\uB514\uC624 \uC900\uBE44", percent: 28 },
      { stage: "whisperx", label: "\uC804\uC0AC", title: "WhisperX \uC804\uC0AC", percent: 48 },
      { stage: "parse", label: "\uC815\uB9AC", title: "\uC790\uB9C9 \uACB0\uACFC \uC815\uB9AC", percent: 94 },
      { stage: "history", label: "\uC800\uC7A5", title: "\uC790\uB9C9 \uAE30\uB85D \uC800\uC7A5", percent: 97 },
      { stage: "complete", label: "\uC644\uB8CC", title: "\uC644\uB8CC", percent: 100 }
    ];
  }

  function subtitleProgressStepIndex(stage) {
    var steps = subtitleProgressStepDefinitions();
    var i;
    for (i = 0; i < steps.length; i += 1) {
      if (steps[i].stage === stage) {
        return i;
      }
    }
    return -1;
  }

  function subtitleProgressTitleForStage(stage) {
    var steps = subtitleProgressStepDefinitions();
    var i;
    if (stage === "failed") {
      return "\uC790\uB9C9 \uC0DD\uC131 \uC2E4\uD328";
    }
    for (i = 0; i < steps.length; i += 1) {
      if (steps[i].stage === stage) {
        return steps[i].title;
      }
    }
    return "\uB300\uAE30";
  }

  function subtitleProgressDetailForStage(stage) {
    switch (stage) {
      case "target":
        return "\uD65C\uC131 \uC2DC\uD000\uC2A4\uC640 \uC790\uB9C9 \uC0DD\uC131 \uAD6C\uAC04\uC744 \uD655\uC778\uD569\uB2C8\uB2E4.";
      case "audio":
        return "\uC120\uD0DD\uD55C \uAD6C\uAC04\uC758 \uC624\uB514\uC624\uB97C \uD558\uB098\uC758 WAV\uB85C \uC900\uBE44\uD569\uB2C8\uB2E4.";
      case "whisperx":
        return "WhisperX GPU\uB85C \uC790\uB9C9\uC744 \uC0DD\uC131\uD558\uB294 \uC911\uC785\uB2C8\uB2E4.";
      case "parse":
        return "SRT\uC640 \uC790\uB9C9 \uBAA9\uB85D\uC744 \uC815\uB9AC\uD569\uB2C8\uB2E4.";
      case "history":
        return "\uD504\uB85C\uC81D\uD2B8 \uC790\uB9C9 \uAE30\uB85D\uC5D0 \uC800\uC7A5\uD569\uB2C8\uB2E4.";
      case "complete":
        return "\uC790\uB9C9 \uC0DD\uC131\uC774 \uC644\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4.";
      case "failed":
        return "\uC790\uB9C9 \uC0DD\uC131\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.";
      default:
        return "\uC791\uC5C5\uC744 \uC2DC\uC791\uD558\uBA74 \uB2E8\uACC4\uAC00 \uD45C\uC2DC\uB429\uB2C8\uB2E4.";
    }
  }

  function updateSubtitleProgressSteps(stage, value, isError, isComplete) {
    var nodes;
    var currentIndex = subtitleProgressStepIndex(stage);
    if (!els.subtitleProgressSteps) {
      return;
    }
    nodes = els.subtitleProgressSteps.querySelectorAll("[data-subtitle-stage]");
    Array.prototype.forEach.call(nodes, function (node) {
      var stepStage = node.getAttribute("data-subtitle-stage");
      var stepIndex = subtitleProgressStepIndex(stepStage);
      var done = isComplete || (stepIndex >= 0 && currentIndex > stepIndex) || (stepIndex >= 0 && stepStage !== "complete" && value >= subtitleProgressStepDefinitions()[stepIndex].percent);
      var active = !isError && stepStage === stage;
      node.classList.toggle("is-done", !!done);
      node.classList.toggle("is-active", !!active);
      node.classList.toggle("is-error", !!isError && stepIndex === currentIndex);
    });
  }

  function setSubtitleStage(stage, percent, text, meta) {
    var label = text || subtitleStageDefaultLabel(stage);
    state.subtitleStage = stage || "idle";
    state.subtitleStageStartedAt = Date.now();
    stopSubtitleProgressTimer();
    setSubtitleProgress(percent, label, Object.assign({}, meta || {}, { stage: state.subtitleStage }));
  }

  function setSubtitleCodexStage(stage, text, isError) {
    state.subtitleCodexStage = stage || "idle";
    state.subtitleCodexStageStartedAt = Date.now();
    setSubtitleCodexStatus(text || subtitleCodexStageDefaultLabel(stage), isError);
  }

  function cleanupSubtitleRuntimeState() {
    stopSubtitleProgressTimer();
    if (state.subtitleProcess && typeof state.subtitleProcess.kill === "function") {
      try {
        state.subtitleProcess.kill();
      } catch (_) {}
    }
    state.subtitleProcess = null;
    state.subtitleBusy = false;
    state.subtitleStage = "idle";
    state.subtitleCodexBusy = false;
    state.subtitleCodexStage = "idle";
  }

  function setSubtitleProgress(percent, text, meta) {
    var value = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    var hasText = !!String(text || "").trim();
    var isComplete = value >= 100;
    var isError = hasText && /fail|error|\uC2E4\uD328|\uC624\uB958/i.test(String(text || ""));
    var stage = meta && meta.stage ? meta.stage : (state.subtitleStage || "idle");
    var stageTitle = subtitleProgressTitleForStage(isComplete && !isError ? "complete" : stage);
    var detail = hasText ? String(text) : subtitleProgressDetailForStage(stage);
    var ariaText = stageTitle + ": " + detail + " (" + value + "%)";
    if (els.subtitleProgress) {
      els.subtitleProgress.hidden = value <= 0 && !hasText;
      els.subtitleProgress.setAttribute("aria-valuenow", String(value));
      els.subtitleProgress.setAttribute("aria-valuetext", ariaText);
      els.subtitleProgress.classList.toggle("subtitle-progress-complete", isComplete);
      els.subtitleProgress.classList.toggle("subtitle-progress-error", isError);
      els.subtitleProgress.classList.toggle("subtitle-progress-active", !isComplete && !isError && !els.subtitleProgress.hidden);
    }
    if (els.subtitleProgressBar) {
      els.subtitleProgressBar.style.width = value + "%";
    }
    if (els.subtitleProgressStage) {
      els.subtitleProgressStage.textContent = stageTitle;
    }
    if (els.subtitleProgressText) {
      els.subtitleProgressText.textContent = detail;
    }
    if (els.subtitleProgressPercent) {
      els.subtitleProgressPercent.textContent = value + "%";
    }
    updateSubtitleProgressSteps(stage, value, isError, isComplete);
  }

  function setSubtitleEngineStatus(text, isError) {
    if (!els.subtitleEngineStatus) {
      return;
    }
    els.subtitleEngineStatus.textContent = text;
    els.subtitleEngineStatus.classList.toggle("error-text", !!isError);
  }

  function setSubtitleCodexStatus(text, isError) {
    if (!els.subtitleCodexStatus) {
      return;
    }
    els.subtitleCodexStatus.textContent = text || "";
    els.subtitleCodexStatus.classList.toggle("error-text", !!isError);
  }

  function setSubtitleBusy(isBusy) {
    state.subtitleBusy = !!isBusy;
    refreshSubtitleActionAvailability();
  }

  function setSubtitleEngineBusy(isBusy) {
    state.subtitleEngineBusy = !!isBusy;
    refreshSubtitleActionAvailability();
  }

  function setSubtitleSourceBusy(isBusy) {
    state.subtitleSourceBusy = !!isBusy;
    refreshSubtitleActionAvailability();
  }

  function setSubtitleCodexBusy(isBusy) {
    state.subtitleCodexBusy = !!isBusy;
    refreshSubtitleActionAvailability();
  }

  function subtitleGenerationDisabledReason() {
    if (state.subtitleBusy) {
      return "자막 생성이 진행 중입니다.";
    }
    if (state.hostPremiere === false) {
      return "Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.";
    }
    if (state.subtitleSequenceListBusy || state.subtitleSourceBusy) {
      return "시퀀스 새로고침이 진행 중입니다.";
    }
    if (!subtitleTargetsValidatedForSelection()) {
      return subtitleSequenceGateMessage();
    }
    return "";
  }

  function refreshSubtitleActionAvailability() {
    var subtitleBusy = !!state.subtitleBusy;
    var codexBusy = !!state.subtitleCodexBusy;
    var hasSubtitleResult = !!(state.subtitleResult && state.subtitleResult.srtPath);
    var generateDisabledReason = subtitleGenerationDisabledReason();
    var variants = ensureSubtitleVariants(state.subtitleResult);
    var hasCorrected = subtitleVariantHasEntries(variants.corrected);
    var hasTranslated = subtitleVariantHasEntries(variants.translated);
    var previewButtons;
    var i;
    renderSubtitleRefreshGate();
    if (els.generateSubtitleButton) {
      els.generateSubtitleButton.disabled = subtitleBusy || !!generateDisabledReason;
      els.generateSubtitleButton.textContent = hasSubtitleResult ? "자막 재생성" : "자막 생성";
      els.generateSubtitleButton.title = generateDisabledReason || (state.subtitleSourceBusy ? "자막 구간을 확인 중이어도 새 자막 생성을 시작할 수 있습니다." : "");
      els.generateSubtitleButton.classList.toggle("primary-action", !hasSubtitleResult);
    }
    if (els.recognizeSequenceCaptionsButton) {
      els.recognizeSequenceCaptionsButton.disabled = subtitleBusy || !!generateDisabledReason;
      els.recognizeSequenceCaptionsButton.title = generateDisabledReason || (state.hostPremiere === false
        ? "Premiere Pro에서 패널을 다시 열어 주세요."
        : "현재 타임라인 선택/구간을 확인한 뒤 캡션 트랙을 자막 결과로 가져옵니다.");
    }
    if (els.refreshSubtitleSourcesButton) {
      els.refreshSubtitleSourcesButton.disabled = subtitleBusy || !!state.subtitleSourceBusy || !!state.subtitleSequenceListBusy;
      els.refreshSubtitleSourcesButton.title = "타임라인에서 선택 클립, 중첩 시퀀스, 다른 시퀀스로 바꾼 뒤 최신 구간을 다시 읽습니다.";
    }
    if (els.refreshSubtitleStatusButton) {
      els.refreshSubtitleStatusButton.disabled = subtitleBusy || !!state.subtitleEngineBusy;
    }
    if (els.installSubtitleEngineButton) {
      els.installSubtitleEngineButton.disabled = subtitleBusy || !!state.subtitleEngineBusy;
    }
    if (els.importSubtitleButton) {
      els.importSubtitleButton.disabled = subtitleBusy || codexBusy || !hasSubtitleResult;
      els.importSubtitleButton.classList.toggle("primary-action", hasSubtitleResult);
    }
    if (els.exportSubtitleSrtButton) {
      els.exportSubtitleSrtButton.disabled = subtitleBusy || !hasSubtitleResult;
    }
    if (els.exportSubtitleBackupButton) {
      els.exportSubtitleBackupButton.disabled = subtitleBusy || !hasSubtitleResult;
    }
    if (els.createSubtitleNgMarkersButton) {
      els.createSubtitleNgMarkersButton.disabled = subtitleBusy || !state.subtitleNgCandidates.length || state.hostPremiere === false;
    }
    if (els.importSubtitleBackupButton) {
      els.importSubtitleBackupButton.disabled = subtitleBusy;
    }
    if (els.correctSubtitleButton) {
      els.correctSubtitleButton.disabled = subtitleBusy || codexBusy || !hasSubtitleResult;
    }
    if (els.translateSubtitleButton) {
      els.translateSubtitleButton.disabled = subtitleBusy || codexBusy || !hasSubtitleResult;
    }
    if (els.refreshSubtitleInsightsButton) {
      els.refreshSubtitleInsightsButton.disabled = subtitleBusy || codexBusy || state.hostPremiere === false;
    }
    if (els.analyzeSubtitleInsightsButton) {
      els.analyzeSubtitleInsightsButton.disabled = subtitleBusy || codexBusy || state.hostPremiere === false;
    }
    if (els.copySubtitleInsightTitlesButton) {
      els.copySubtitleInsightTitlesButton.disabled = !subtitleInsightHasTitles(state.subtitleInsight);
    }
    if (els.copySubtitleInsightDescriptionButton) {
      els.copySubtitleInsightDescriptionButton.disabled = !state.subtitleInsight || !state.subtitleInsight.descriptionSummary;
    }
    if (els.subtitleCorrectionLanguageInput) {
      els.subtitleCorrectionLanguageInput.disabled = subtitleBusy || codexBusy;
      els.subtitleCorrectionLanguageInput.value = subtitleCodexModel.normalizeCorrectionLanguage(state.subtitleCorrectionLanguage);
    }
    if (els.subtitleCleanupFillersCheck) {
      els.subtitleCleanupFillersCheck.disabled = subtitleBusy || codexBusy;
      els.subtitleCleanupFillersCheck.checked = !!state.subtitleCleanupFillers;
    }
    if (els.subtitleTranslationLanguageInput) {
      els.subtitleTranslationLanguageInput.disabled = subtitleBusy || codexBusy;
      els.subtitleTranslationLanguageInput.value = subtitleCodexModel.normalizeTranslationLanguage(state.subtitleTranslationLanguage);
    }
    if (els.subtitleCaptionVariantInput) {
      els.subtitleCaptionVariantInput.disabled = subtitleBusy || codexBusy || !hasSubtitleResult;
      if (els.subtitleCaptionVariantInput.options && els.subtitleCaptionVariantInput.options.length >= 2) {
        els.subtitleCaptionVariantInput.options[1].disabled = !hasCorrected;
      }
      if (state.subtitleCaptionVariant === "translated") {
        state.subtitleCaptionVariant = hasCorrected ? "corrected" : "processed";
      }
      els.subtitleCaptionVariantInput.value = subtitleCodexModel.normalizeSubtitleVariant(state.subtitleCaptionVariant);
    }
    if (els.subtitleCaptionModeInput) {
      els.subtitleCaptionModeInput.disabled = subtitleBusy || codexBusy || !hasSubtitleResult;
      if (els.subtitleCaptionModeInput.options && els.subtitleCaptionModeInput.options.length >= 4) {
        els.subtitleCaptionModeInput.options[1].disabled = !hasTranslated;
        els.subtitleCaptionModeInput.options[2].disabled = !hasTranslated;
        els.subtitleCaptionModeInput.options[3].disabled = !hasTranslated;
      }
      if (!hasTranslated && state.subtitleCaptionMode !== "korean") {
        state.subtitleCaptionMode = "korean";
      }
      els.subtitleCaptionModeInput.value = normalizeSubtitleCaptionMode(state.subtitleCaptionMode);
    }
    if (els.showSubtitleCorrectionDiffButton) {
      els.showSubtitleCorrectionDiffButton.disabled = subtitleBusy || codexBusy || !subtitleCorrectionDiffHasChanges(state.subtitleResult && state.subtitleResult.subtitleCorrectionDiff);
    }
    if (els.subtitlePreviewVariantTabs) {
      previewButtons = els.subtitlePreviewVariantTabs.querySelectorAll("[data-subtitle-preview-variant]");
      for (i = 0; i < previewButtons.length; i += 1) {
        var kind = subtitleCodexModel.normalizeSubtitleVariant(previewButtons[i].getAttribute("data-subtitle-preview-variant"));
        var available = kind === "processed" ? hasSubtitleResult : subtitleVariantHasEntries(variants[kind]);
        previewButtons[i].disabled = subtitleBusy || !available;
        previewButtons[i].classList.toggle("active", kind === state.subtitlePreviewVariant);
        previewButtons[i].setAttribute("aria-selected", kind === state.subtitlePreviewVariant ? "true" : "false");
      }
    }
  }

  function setTtsStatus(text, isError) {
    if (!els.ttsStatus) {
      return;
    }
    els.ttsStatus.textContent = text || "";
    els.ttsStatus.classList.toggle("error-text", !!isError);
  }

  function setTtsProgress(percent, text) {
    var value = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    var hasText = !!String(text || "").trim();
    if (els.ttsProgress) {
      els.ttsProgress.hidden = value <= 0 && !hasText;
      els.ttsProgress.setAttribute("aria-valuenow", String(value));
    }
    if (els.ttsProgressBar) {
      els.ttsProgressBar.style.width = value + "%";
    }
    if (els.ttsProgressText) {
      els.ttsProgressText.textContent = hasText ? String(text) : "대기";
    }
  }

  function createTtsProgressPump(startPercent, maxPercent, message) {
    var current = Math.max(0, Math.min(100, Number(startPercent) || 0));
    var max = Math.max(current, Math.min(100, Number(maxPercent) || 100));
    var timer;
    setTtsProgress(current, message);
    timer = setInterval(function () {
      if (current >= max) {
        return;
      }
      current = Math.min(max, current + 1);
      setTtsProgress(current, message);
    }, 1400);
    return {
      update: function (percent, text) {
        if (percent !== null && percent !== undefined) {
          current = Math.max(current, Math.min(max, Math.round(Number(percent) || current)));
        }
        setTtsProgress(current, text || message);
      },
      stop: function (percent, text) {
        clearInterval(timer);
        if (percent !== null && percent !== undefined) {
          current = Math.max(current, Math.min(100, Math.round(Number(percent) || current)));
        }
        setTtsProgress(current, text || message);
      }
    };
  }

  function setTtsEngineStatus(text, isError) {
    if (!els.ttsEngineStatus) {
      return;
    }
    els.ttsEngineStatus.textContent = text || "";
    els.ttsEngineStatus.classList.toggle("error-text", !!isError);
  }

  function setTtsBusy(isBusy) {
    state.ttsBusy = !!isBusy;
    if (els.refreshTtsEngineButton) {
      els.refreshTtsEngineButton.disabled = !!isBusy;
    }
    if (els.installTtsEngineButton) {
      els.installTtsEngineButton.disabled = !!isBusy;
    }
    if (els.openTtsVoiceTabButton) {
      els.openTtsVoiceTabButton.disabled = !!isBusy;
    }
    if (els.ttsVoiceInput) {
      els.ttsVoiceInput.disabled = !!isBusy;
    }
    renderTtsVoices();
    if (els.generateTtsButton) {
      els.generateTtsButton.disabled = !!isBusy;
    }
    if (els.ttsSaveSharedVoiceButton) {
      var canSaveSharedVoice = !isBusy && !!state.ttsPendingSharedSave;
      els.ttsSaveSharedVoiceButton.hidden = !canSaveSharedVoice;
      els.ttsSaveSharedVoiceButton.disabled = !canSaveSharedVoice;
      if (canSaveSharedVoice) {
        els.ttsSaveSharedVoiceButton.focus();
      }
    }
  }

  function setAudioStatus(text, isError) {
    if (!els.audioStatus) {
      return;
    }
    els.audioStatus.textContent = text || "";
    els.audioStatus.classList.toggle("error-text", !!isError);
  }

  function setAudioBusy(isBusy) {
    state.audioBusy = !!isBusy;
    if (els.refreshAudioSelectionButton) {
      els.refreshAudioSelectionButton.disabled = !!isBusy;
    }
    if (els.audioSpeedRange) {
      els.audioSpeedRange.disabled = !!isBusy;
    }
    if (els.audioSpeedInput) {
      els.audioSpeedInput.disabled = !!isBusy;
    }
  }

  function audioPitchRatioForSpeed(speedPercent) {
    return audioToolModel.pitchRatioForSpeed(speedPercent);
  }

  function buildAudioSpeedPitchPayload(options) {
    return audioToolModel.buildAudioSpeedPitchPayload(options || {});
  }

  function formatAudioPitchRatio(value) {
    return Number(value || 1).toFixed(2);
  }

  function audioPitchPointForSpeed(speedPercent) {
    var speed = audioToolModel.normalizeSpeedPercent(speedPercent);
    var ratio = audioPitchRatioForSpeed(speed);
    var minRatio = audioPitchRatioForSpeed(AUDIO_SPEED_MAX_PERCENT);
    var maxRatio = audioPitchRatioForSpeed(AUDIO_SPEED_MIN_PERCENT);
    var x = ((speed - AUDIO_SPEED_MIN_PERCENT) / (AUDIO_SPEED_MAX_PERCENT - AUDIO_SPEED_MIN_PERCENT)) * 100;
    var y = ((maxRatio - ratio) / (maxRatio - minRatio)) * 100;
    return {
      speedPercent: speed,
      pitchRatio: ratio,
      x: clampNumberValue(x, 0, 0, 100),
      y: clampNumberValue(y, 0, 0, 100)
    };
  }

  function renderAudioPitchGuide() {
    var speedPercent = audioToolModel.normalizeSpeedPercent(state.audioSpeedPercent || AUDIO_SPEED_DEFAULT_PERCENT);
    var pitchRatio = audioPitchRatioForSpeed(speedPercent);
    var guide = audioToolModel.buildAudioPitchDisplayGuide({
      speedPercent: speedPercent,
      pitchRatio: pitchRatio
    });
    var i;
    var speed;
    var ratio;
    var row;
    var speedCell;
    var ratioCell;
    var effectCell;

    if (els.audioPitchCurrentSpeed) {
      els.audioPitchCurrentSpeed.textContent = guide.speedDisplay;
    }
    if (els.audioPitchRecommendedValue) {
      els.audioPitchRecommendedValue.textContent = guide.pitchDisplay;
    }
    if (els.audioPitchSpeedNote) {
      els.audioPitchSpeedNote.textContent = speedPercent === AUDIO_SPEED_DEFAULT_PERCENT ? "변경 없음" : "표시용 값";
    }
    if (els.audioPitchEffectName) {
      els.audioPitchEffectName.textContent = guide.effectName;
    }
    if (els.audioPitchEffectPath) {
      els.audioPitchEffectPath.textContent = guide.effectPath;
    }
    if (els.audioPitchKoreanGuide) {
      els.audioPitchKoreanGuide.textContent = guide.koreanGuide;
    }
    if (els.audioPitchEnglishGuide) {
      els.audioPitchEnglishGuide.textContent = guide.englishGuide;
    }
    if (!els.audioPitchReferenceRows) {
      return;
    }
    els.audioPitchReferenceRows.innerHTML = "";
    for (i = 0; i < AUDIO_PITCH_REFERENCE_SPEEDS.length; i += 1) {
      speed = AUDIO_PITCH_REFERENCE_SPEEDS[i];
      ratio = audioPitchRatioForSpeed(speed);
      row = document.createElement("tr");
      if (Math.round(speed * 100) === Math.round(speedPercent * 100)) {
        row.className = "active";
      }
      speedCell = document.createElement("td");
      speedCell.textContent = speed + "%";
      ratioCell = document.createElement("td");
      ratioCell.textContent = formatAudioPitchRatio(ratio);
      effectCell = document.createElement("td");
      effectCell.textContent = "Pitch Shifter";
      row.appendChild(speedCell);
      row.appendChild(ratioCell);
      row.appendChild(effectCell);
      els.audioPitchReferenceRows.appendChild(row);
    }
  }

  function copyAudioPitchGuide() {
    var speedPercent = audioToolModel.normalizeSpeedPercent(state.audioSpeedPercent || AUDIO_SPEED_DEFAULT_PERCENT);
    var guide = audioToolModel.buildAudioPitchDisplayGuide({
      speedPercent: speedPercent,
      pitchRatio: audioPitchRatioForSpeed(speedPercent)
    });
    var textarea;
    function done(ok) {
      setAudioStatus(ok ? "속도/피치 값을 복사했습니다." : "복사에 실패했습니다. 표시된 값을 직접 입력하세요.", !ok);
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(guide.copyText).then(function () {
        done(true);
      }, function () {
        done(false);
      });
      return;
    }
    try {
      textarea = document.createElement("textarea");
      textarea.value = guide.copyText;
      textarea.setAttribute("readonly", "readonly");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      done(document.execCommand && document.execCommand("copy"));
    } catch (_) {
      done(false);
    } finally {
      if (textarea && textarea.parentNode) {
        textarea.parentNode.removeChild(textarea);
      }
    }
  }

  function syncAudioSpeedControls(source) {
    var raw = state.audioSpeedPercent || AUDIO_SPEED_DEFAULT_PERCENT;
    var speedPercent;
    var pitchRatio;
    if (source === "range" && els.audioSpeedRange) {
      raw = els.audioSpeedRange.value;
    } else if (source === "input" && els.audioSpeedInput) {
      raw = els.audioSpeedInput.value;
    }
    speedPercent = audioToolModel.normalizeSpeedPercent(raw);
    pitchRatio = audioPitchRatioForSpeed(speedPercent);
    state.audioSpeedPercent = speedPercent;
    state.audioPitchRatio = pitchRatio;
    if (els.audioSpeedRange) {
      els.audioSpeedRange.min = String(AUDIO_SPEED_MIN_PERCENT);
      els.audioSpeedRange.max = String(AUDIO_SPEED_MAX_PERCENT);
      els.audioSpeedRange.value = String(speedPercent);
    }
    if (els.audioSpeedInput) {
      els.audioSpeedInput.min = String(AUDIO_SPEED_MIN_PERCENT);
      els.audioSpeedInput.max = String(AUDIO_SPEED_MAX_PERCENT);
      els.audioSpeedInput.value = String(speedPercent);
    }
    if (els.audioPitchValue) {
      els.audioPitchValue.textContent = pitchRatio.toFixed(2);
    }
    renderAudioPitchGuide();
  }

  function audioApplyActionResult(parsed) {
    var data = parsed && parsed.data ? parsed.data : {};
    var firstError = data.errors && data.errors.length ? data.errors[0] : null;
    if (!parsed || !parsed.ok) {
      throw new Error(parsed && parsed.error ? parsed.error : "Adobe 호스트 응답이 올바르지 않습니다.");
    }
    if (data.failed && firstError) {
      throw new Error(firstError.error || "오디오 작업이 실패했습니다.");
    }
    return data.results && data.results.length ? data.results[0] : data;
  }

  async function refreshAudioSelection() {
    var raw;
    var parsed;
    var result;
    if (state.hostPremiere === false) {
      setAudioStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    if (state.audioBusy) {
      return;
    }
    setAudioBusy(true);
    setAudioStatus("선택된 오디오 클립을 확인하는 중입니다.");
    try {
      raw = await hostJsonCall("applyActions", { actions: [{ type: "inspectSelectedAudioClips" }] }, 30000);
      parsed = parseHostResult(raw);
      result = audioApplyActionResult(parsed);
      if (els.audioSelectionSummary) {
        els.audioSelectionSummary.textContent = result.selectedCount
          ? "선택된 오디오 클립 " + result.selectedCount + "개"
          : "선택된 오디오 클립이 없습니다.";
      }
      setAudioStatus(result.selectedCount ? "선택 확인 완료: " + result.selectedCount + "개" : "선택된 오디오 클립이 필요합니다.", !result.selectedCount);
    } catch (error) {
      setAudioStatus("선택 확인 실패: " + errorMessage(error), true);
    } finally {
      setAudioBusy(false);
    }
  }

  function renderAudioResult(result) {
    var list = els.audioResultList;
    var items = result && result.results ? result.results : [];
    var i;
    var item;
    var row;
    var title;
    var meta;
    if (!list) {
      return;
    }
    list.innerHTML = "";
    if (!items.length) {
      list.className = "audio-result-list empty";
      list.textContent = "아직 적용한 결과가 없습니다.";
      return;
    }
    list.className = "audio-result-list";
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      row = document.createElement("div");
      row.className = "audio-result-item" + (item.ok ? " ok" : " failed");
      title = document.createElement("strong");
      title.textContent = item.clipName || ("오디오 " + (i + 1));
      meta = document.createElement("span");
      meta.textContent = item.ok
        ? "적용 완료 · 속도 " + result.speedPercent + "% · 피치 " + Number(result.pitchRatio || 1).toFixed(2)
        : (item.error || "적용하지 못했습니다.");
      row.appendChild(title);
      row.appendChild(meta);
      list.appendChild(row);
    }
  }

  function setMulticamStatus(text, isError) {
    if (!els.multicamStatus) {
      return;
    }
    els.multicamStatus.textContent = text || "";
    els.multicamStatus.classList.toggle("error-text", !!isError);
  }

  function setMulticamBusy(isBusy) {
    state.multicamBusy = !!isBusy;
    [
      els.refreshMulticamTracksButton,
      els.repairMulticamEngineButton,
      els.addMulticamSpeakerButton,
      els.analyzeMulticamButton,
      els.previewMulticamButton,
      els.applyMulticamButton,
      els.multicamRangeModeInput,
      els.multicamSourceModeInput,
      els.multicamEditPolicyInput
    ].forEach(function (button) {
      if (button) {
        button.disabled = !!isBusy;
      }
    });
    refreshMulticamActionAvailability();
  }

  function multicamHostData(parsed) {
    if (!parsed || !parsed.ok) {
      throw new Error(parsed && parsed.error ? parsed.error : "Adobe 호스트 응답이 올바르지 않습니다.");
    }
    return parsed.data || {};
  }

  function multicamTrackList(context, mediaType) {
    var group = context && (mediaType === "video" ? context.videoTracks : context.audioTracks);
    return group && group.tracks ? group.tracks : [];
  }

  function multicamTrackLabel(track, mediaType) {
    var prefix = mediaType === "video" ? "V" : "A";
    return prefix + (Number(track && track.index || 0) + 1) + (track && track.name ? " · " + track.name : "");
  }

  function multicamTrackOptionLabel(track, mediaType) {
    var prefix = mediaType === "video" ? "V" : "A";
    var indexLabel = prefix + (Number(track && track.index || 0) + 1);
    var fallbackName = mediaType === "video" ? "비디오 " + (Number(track && track.index || 0) + 1) : "오디오 " + (Number(track && track.index || 0) + 1);
    return indexLabel + " · " + (track && track.name ? track.name : fallbackName);
  }

  function multicamContextForPayload() {
    var context = state.multicamContext || {};
    return {
      sequenceKey: context.sequenceKey || "",
      sequenceID: context.sequenceID || "",
      sequenceName: context.sequenceName || context.name || "",
      sequenceEnd: context.sequenceEnd || context.end || 0,
      videoTracks: context.videoTracks || { count: 0, tracks: [] },
      audioTracks: context.audioTracks || { count: 0, tracks: [] }
    };
  }

  function syncMulticamOptionState() {
    state.multicamRangeMode = els.multicamRangeModeInput ? els.multicamRangeModeInput.value || "full" : state.multicamRangeMode;
    state.multicamSourceMode = els.multicamSourceModeInput ? els.multicamSourceModeInput.value || "separateAudio" : state.multicamSourceMode;
    state.multicamEditPolicy = els.multicamEditPolicyInput ? els.multicamEditPolicyInput.value || "disableNonSpeaker" : state.multicamEditPolicy;
  }

  function ensureMulticamSpeakerMappings() {
    var context = multicamContextForPayload();
    var mappings = state.multicamSpeakerMappings || [];
    if (mappings.length) {
      state.multicamSpeakerMappings = multicamModel.reconcileSpeakerMappingsForContext(mappings, context, context);
      return;
    }
    state.multicamSpeakerMappings = multicamModel.reconcileSpeakerMappingsForContext([], null, context);
  }

  function readMulticamSpeakerMappingsFromDom() {
    var rows = els.multicamSpeakerMapList ? els.multicamSpeakerMapList.querySelectorAll("[data-multicam-speaker-row]") : [];
    var mappings = [];
    var row;
    var i;
    for (i = 0; i < rows.length; i += 1) {
      row = rows[i];
      mappings.push({
        speakerId: row.getAttribute("data-speaker-id") || "speaker-" + (i + 1),
        speakerLabel: row.querySelector("[data-multicam-speaker-field='label']") ? row.querySelector("[data-multicam-speaker-field='label']").value : "화자 " + (i + 1),
        videoTrackIndex: row.querySelector("[data-multicam-speaker-field='videoTrackIndex']") ? row.querySelector("[data-multicam-speaker-field='videoTrackIndex']").value : i,
        audioTrackIndex: row.querySelector("[data-multicam-speaker-field='audioTrackIndex']") ? row.querySelector("[data-multicam-speaker-field='audioTrackIndex']").value : i,
        enabled: row.querySelector("[data-multicam-speaker-field='enabled']") ? row.querySelector("[data-multicam-speaker-field='enabled']").checked : true
      });
    }
    state.multicamSpeakerMappings = multicamModel.normalizeSpeakerMappings(mappings, multicamContextForPayload());
    return state.multicamSpeakerMappings;
  }

  function renderMulticamTrackOptions(select, mediaType, selectedIndex) {
    var context = multicamContextForPayload();
    var tracks = multicamTrackList(context, mediaType);
    var option;
    var i;
    select.innerHTML = "";
    if (!tracks.length) {
      option = document.createElement("option");
      option.value = "0";
      option.textContent = mediaType === "video" ? "V1" : "A1";
      select.appendChild(option);
      return;
    }
    for (i = 0; i < tracks.length; i += 1) {
      option = document.createElement("option");
      option.value = String(tracks[i].index !== undefined ? tracks[i].index : i);
      option.textContent = multicamTrackOptionLabel(tracks[i], mediaType);
      option.title = multicamTrackLabel(tracks[i], mediaType);
      option.selected = Number(option.value) === Number(selectedIndex || 0);
      select.appendChild(option);
    }
  }

  function renderMulticamTracks() {
    var context = state.multicamContext;
    if (els.multicamSequenceStatus) {
      els.multicamSequenceStatus.textContent = context
        ? (context.sequenceName || context.name || "활성 시퀀스") + " · V" + ((context.videoTracks && context.videoTracks.count) || 0) + " / A" + ((context.audioTracks && context.audioTracks.count) || 0)
        : "활성 시퀀스의 트랙을 불러오세요.";
    }
    if (els.multicamTrackSummary) {
      els.multicamTrackSummary.textContent = context
        ? "오디오 " + ((context.audioTracks && context.audioTracks.count) || 0) + "개 · 비디오 " + ((context.videoTracks && context.videoTracks.count) || 0) + "개 · 화자 " + ((state.multicamSpeakerMappings && state.multicamSpeakerMappings.length) || 0) + "명"
        : "비디오와 오디오 트랙을 화자별로 연결하세요.";
    }
  }

  function multicamSpeakerSelectField(label, select) {
    var field = document.createElement("label");
    var text = document.createElement("span");
    field.className = "multicam-speaker-select-field";
    text.textContent = label;
    field.appendChild(text);
    field.appendChild(select);
    return field;
  }

  function renderMulticamSpeakerMappings() {
    var list = els.multicamSpeakerMapList;
    var mappings;
    var row;
    var checkLabel;
    var checkbox;
    var labelInput;
    var videoSelect;
    var audioSelect;
    var selectGroup;
    var i;
    if (!list) {
      return;
    }
    ensureMulticamSpeakerMappings();
    mappings = state.multicamSpeakerMappings || [];
    list.innerHTML = "";
    if (!mappings.length) {
      list.className = "multicam-speaker-map-list empty";
      list.textContent = "화자 매핑을 추가하거나 트랙을 새로고침하세요.";
      refreshMulticamActionAvailability();
      return;
    }
    list.className = "multicam-speaker-map-list";
    for (i = 0; i < mappings.length; i += 1) {
      row = document.createElement("div");
      row.className = "multicam-speaker-row";
      row.setAttribute("data-multicam-speaker-row", "true");
      row.setAttribute("data-speaker-id", mappings[i].speakerId);
      row.setAttribute("data-sequence-key", String((state.multicamContext && state.multicamContext.sequenceKey) || ""));

      checkLabel = document.createElement("label");
      checkLabel.className = "multicam-speaker-enabled";
      checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = mappings[i].enabled !== false;
      checkbox.setAttribute("data-multicam-speaker-field", "enabled");
      checkLabel.appendChild(checkbox);
      checkLabel.appendChild(document.createTextNode("사용"));

      labelInput = document.createElement("input");
      labelInput.type = "text";
      labelInput.value = mappings[i].speakerLabel;
      labelInput.setAttribute("data-multicam-speaker-field", "label");
      labelInput.setAttribute("aria-label", "화자 이름");

      videoSelect = document.createElement("select");
      videoSelect.setAttribute("data-multicam-speaker-field", "videoTrackIndex");
      videoSelect.setAttribute("aria-label", "비디오 트랙");
      renderMulticamTrackOptions(videoSelect, "video", mappings[i].videoTrackIndex);

      audioSelect = document.createElement("select");
      audioSelect.setAttribute("data-multicam-speaker-field", "audioTrackIndex");
      audioSelect.setAttribute("aria-label", "오디오 트랙");
      renderMulticamTrackOptions(audioSelect, "audio", mappings[i].audioTrackIndex);
      selectGroup = document.createElement("span");
      selectGroup.className = "multicam-speaker-select-group";
      selectGroup.appendChild(multicamSpeakerSelectField("비디오", videoSelect));
      selectGroup.appendChild(multicamSpeakerSelectField("오디오", audioSelect));

      row.appendChild(checkLabel);
      row.appendChild(labelInput);
      row.appendChild(selectGroup);
      list.appendChild(row);
    }
    refreshMulticamActionAvailability();
  }

  function renderMulticamSegments() {
    var list = els.multicamSegmentList;
    var mappings = state.multicamSpeakerMappings || [];
    var segments = state.multicamSegments || [];
    var row;
    var checkbox;
    var main;
    var title;
    var meta;
    var speakerSelect;
    var option;
    var i;
    var j;
    if (els.multicamSegmentSummary) {
      els.multicamSegmentSummary.textContent = segments.length
        ? segments.length + "개 구간 · 적용 전 리뷰"
        : "트랙별 오디오 소리 구간을 검수하고 적용할 항목만 체크하세요.";
    }
    if (!list) {
      return;
    }
    list.innerHTML = "";
    if (!segments.length) {
      list.className = "multicam-segment-list empty";
      list.textContent = "트랙별 오디오 컷 후보가 여기에 표시됩니다. 구간을 누르면 Premiere 타임라인 위치로 이동합니다.";
      refreshMulticamActionAvailability();
      return;
    }
    list.className = "multicam-segment-list";
    for (i = 0; i < segments.length; i += 1) {
      row = document.createElement("div");
      row.className = "multicam-segment-row";
      row.tabIndex = 0;
      row.setAttribute("role", "button");
      row.setAttribute("data-multicam-segment-id", segments[i].id);
      row.setAttribute("data-multicam-segment-index", String(i));

      checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = segments[i].checked !== false;
      checkbox.setAttribute("data-multicam-segment-check", "true");
      checkbox.setAttribute("aria-label", "구간 적용");

      main = document.createElement("span");
      main.className = "multicam-segment-main";
      title = document.createElement("strong");
      title.textContent = formatSeconds(segments[i].start) + " - " + formatSeconds(segments[i].end);
      meta = document.createElement("span");
      meta.textContent = (segments[i].speakerLabel || "화자") + " · V" + (Number(segments[i].videoTrackIndex || 0) + 1) + " / A" + (Number(segments[i].audioTrackIndex || 0) + 1) + " · " + Math.round(Number(segments[i].confidence || 0) * 100) + "%";
      main.appendChild(title);
      main.appendChild(meta);

      speakerSelect = document.createElement("select");
      speakerSelect.setAttribute("data-multicam-segment-speaker", "true");
      speakerSelect.setAttribute("aria-label", "감지 화자 변경");
      for (j = 0; j < mappings.length; j += 1) {
        option = document.createElement("option");
        option.value = mappings[j].speakerId;
        option.textContent = mappings[j].speakerLabel + " · V" + (Number(mappings[j].videoTrackIndex || 0) + 1) + " / A" + (Number(mappings[j].audioTrackIndex || 0) + 1);
        option.selected = mappings[j].speakerId === segments[i].speakerId;
        speakerSelect.appendChild(option);
      }

      row.appendChild(checkbox);
      row.appendChild(main);
      row.appendChild(speakerSelect);
      list.appendChild(row);
    }
    refreshMulticamActionAvailability();
  }

  function refreshMulticamActionAvailability() {
    var hasContext = !!state.multicamContext;
    var hasSegments = !!(state.multicamSegments && state.multicamSegments.length);
    var mappingCapacity = hasContext && multicamModel.speakerMappingCapacity
      ? multicamModel.speakerMappingCapacity(multicamContextForPayload())
      : 0;
    var mappingCount = state.multicamSpeakerMappings && state.multicamSpeakerMappings.length
      ? state.multicamSpeakerMappings.length
      : 0;
    if (els.analyzeMulticamButton) {
      els.analyzeMulticamButton.disabled = state.multicamBusy || !hasContext;
    }
    if (els.previewMulticamButton) {
      els.previewMulticamButton.disabled = state.multicamBusy || !hasSegments;
    }
    if (els.applyMulticamButton) {
      els.applyMulticamButton.disabled = state.multicamBusy || !hasSegments;
    }
    if (els.addMulticamSpeakerButton) {
      els.addMulticamSpeakerButton.disabled = state.multicamBusy || !hasContext || mappingCapacity <= mappingCount;
      els.addMulticamSpeakerButton.title = mappingCapacity <= mappingCount
        ? "사용 가능한 트랙이 없습니다."
        : "화자 추가";
    }
  }

  function handleMulticamOptionChange() {
    syncMulticamOptionState();
    state.multicamAnalysis = null;
    state.multicamSegments = [];
    renderMulticamSegments();
    if (els.multicamEngineStatus) {
      els.multicamEngineStatus.textContent = state.multicamSourceMode === "diarization" ? "단일 믹스 화자 분리 설정 필요" : "트랙별 오디오 대기";
    }
    setMulticamStatus("설정이 변경되었습니다. 다시 컷 후보를 생성하세요.");
  }

  function handleMulticamSpeakerMapChange() {
    readMulticamSpeakerMappingsFromDom();
    state.multicamAnalysis = null;
    state.multicamSegments = [];
    renderMulticamSegments();
    setMulticamStatus("화자 매핑이 변경되었습니다. 다시 컷 후보를 생성하세요.");
  }

  function addMulticamSpeakerMapping() {
    var context = multicamContextForPayload();
    var current = multicamModel.normalizeSpeakerMappings(state.multicamSpeakerMappings || [], context);
    var next = multicamModel.nextSpeakerMappingForContext(current, context);
    if (!next) {
      state.multicamSpeakerMappings = current;
      renderMulticamSpeakerMappings();
      renderMulticamTracks();
      renderMulticamSegments();
      setMulticamStatus("사용 가능한 트랙이 없습니다. 현재 타임라인 트랙을 새로고침하세요.", true);
      return;
    }
    state.multicamSpeakerMappings = current.concat([next]);
    state.multicamSpeakerMappings = multicamModel.normalizeSpeakerMappings(state.multicamSpeakerMappings, context);
    renderMulticamSpeakerMappings();
    renderMulticamTracks();
    renderMulticamSegments();
    setMulticamStatus(next.speakerLabel + " 매핑을 추가했습니다.");
  }

  async function refreshMulticamTracks() {
    var raw;
    var parsed;
    var data;
    var previousContext;
    var previousMappings;
    if (state.multicamBusy) {
      return;
    }
    previousContext = state.multicamContext;
    previousMappings = readMulticamSpeakerMappingsFromDom();
    setMulticamBusy(true);
    setMulticamStatus("활성 시퀀스의 멀티캠 트랙을 불러오는 중입니다.");
    try {
      raw = await hostJsonCall("listMulticamSequence", {}, HOST_SEEK_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      data = multicamHostData(parsed);
      state.multicamContext = data;
      state.multicamAnalysis = null;
      state.multicamSegments = [];
      state.multicamSpeakerMappings = multicamModel.reconcileSpeakerMappingsForContext(previousMappings, previousContext, data);
      renderMulticamTracks();
      renderMulticamSpeakerMappings();
      renderMulticamSegments();
      setMulticamStatus("트랙을 불러왔습니다. 화자 매핑을 확인한 뒤 컷 후보를 생성하세요.");
    } catch (error) {
      setMulticamStatus("멀티캠 트랙 확인 실패: " + errorMessage(error), true);
    } finally {
      setMulticamBusy(false);
    }
  }

  async function analyzeMulticamSpeakers() {
    var payload;
    var raw;
    var parsed;
    var data;
    if (state.multicamBusy) {
      return;
    }
    syncMulticamOptionState();
    readMulticamSpeakerMappingsFromDom();
    payload = multicamModel.buildAnalyzePayload({
      context: multicamContextForPayload(),
      rangeMode: state.multicamRangeMode,
      sourceMode: state.multicamSourceMode,
      speakerMappings: state.multicamSpeakerMappings
    });
    if (!payload.sequenceKey) {
      setMulticamStatus("활성 시퀀스 정보를 먼저 불러오세요.", true);
      return;
    }
    setMulticamBusy(true);
    setMulticamStatus("트랙별 오디오를 ffmpeg로 분석해 컷 후보를 만드는 중입니다. 결과는 바로 적용하지 않고 리뷰 목록에 표시됩니다.");
    try {
      raw = await hostJsonCall("analyzeMulticamSpeakers", payload, HOST_ACTION_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      data = multicamHostData(parsed);
      data = await refineMulticamSegmentsWithTrackAudio(data, payload);
      state.multicamAnalysis = data;
      state.multicamSegments = data.segments || [];
      renderMulticamSegments();
      if (els.multicamEngineStatus) {
        els.multicamEngineStatus.textContent = data.engineStatus || "컷 후보 생성 완료";
      }
      setMulticamStatus(state.multicamSegments.length ? "컷 후보 생성 완료: " + state.multicamSegments.length + "개 구간을 검수하세요." : "생성된 컷 후보가 없습니다.", !state.multicamSegments.length);
    } catch (error) {
      state.multicamSegments = [];
      renderMulticamSegments();
      setMulticamStatus("컷 후보 생성 실패: " + errorMessage(error), true);
    } finally {
      setMulticamBusy(false);
    }
  }

  function multicamTrackAudioOptions() {
    return {
      thresholdDb: SILENCE_DEFAULT_DB,
      minDuration: SILENCE_DEFAULT_MIN_DURATION,
      speechPadding: 0.08,
      minSpeechDuration: 0.12,
      mergeGap: 0.16
    };
  }

  function multicamSpeechSegmentId(candidate, speechRange, index) {
    return "mc-audio-" +
      String(candidate.speakerId || "speaker") +
      "-a" + String(candidate.audioTrackIndex || 0) +
      "-s" + Math.round(Number(speechRange.timelineStart || speechRange.start || 0) * 1000) +
      "-e" + Math.round(Number(speechRange.timelineEnd || speechRange.end || 0) * 1000) +
      "-" + index;
  }

  function markMulticamAudioConflicts(segments) {
    var tolerance = Math.max(0.02, Number((state.multicamContext && state.multicamContext.sequenceFrameDuration) || 0.04));
    var i;
    var j;
    for (i = 0; i < segments.length; i += 1) {
      segments[i].conflict = false;
      segments[i].conflictStatus = "";
    }
    for (i = 0; i < segments.length; i += 1) {
      for (j = i + 1; j < segments.length; j += 1) {
        if (segments[j].start >= segments[i].end - tolerance) {
          break;
        }
        if (segments[i].speakerId !== segments[j].speakerId && segments[j].end > segments[i].start + tolerance) {
          segments[i].conflict = true;
          segments[j].conflict = true;
          segments[i].conflictStatus = "overlap";
          segments[j].conflictStatus = "overlap";
          segments[i].confidence = Math.min(Number(segments[i].confidence || 0.85), 0.5);
          segments[j].confidence = Math.min(Number(segments[j].confidence || 0.85), 0.5);
        }
      }
    }
  }

  async function refineMulticamSegmentsWithTrackAudio(data, payload) {
    var candidates = data && data.segments ? data.segments : [];
    var options = multicamTrackAudioOptions();
    var refined = {};
    var segments = [];
    var warnings = [].concat((data && data.warnings) || []);
    var skipped = 0;
    var cancelToken = { cancelled: false, child: null };
    var candidate;
    var sourceRanges;
    var speechRanges;
    var speech;
    var key;
    var i;
    var j;
    requireAudioAnalyzer();
    for (key in data || {}) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        refined[key] = data[key];
      }
    }
    for (i = 0; i < candidates.length; i += 1) {
      candidate = candidates[i] || {};
      if (!candidate.mediaPath) {
        skipped += 1;
        continue;
      }
      setMulticamStatus("트랙별 오디오를 ffmpeg로 분석 중입니다. " + (i + 1) + "/" + candidates.length + " · " + (candidate.speakerLabel || "화자") + " A" + (Number(candidate.audioTrackIndex || 0) + 1));
      sourceRanges = await runFfmpegSilencedetect(candidate.mediaPath, options.thresholdDb, options.minDuration, candidate.sourceIn, candidate.sourceOut, cancelToken);
      speechRanges = sourceSilencesToSpeechTimelineRanges(sourceRanges, candidate, options);
      for (j = 0; j < speechRanges.length; j += 1) {
        speech = speechRanges[j] || {};
        segments.push({
          id: multicamSpeechSegmentId(candidate, speech, j),
          start: speech.timelineStart,
          end: speech.timelineEnd,
          timelineStart: speech.timelineStart,
          timelineEnd: speech.timelineEnd,
          sourceStart: speech.sourceStart,
          sourceEnd: speech.sourceEnd,
          mediaPath: candidate.mediaPath || "",
          fileName: candidate.fileName || "",
          speakerId: candidate.speakerId,
          speakerLabel: candidate.speakerLabel,
          videoTrackIndex: candidate.videoTrackIndex,
          audioTrackIndex: candidate.audioTrackIndex,
          checked: true,
          confidence: 0.86,
          source: "audioTrackSpeech",
          analysisMethod: "trackAudioActivity",
          speechDetected: true,
          sourceClipName: candidate.sourceClipName || candidate.fileName || "",
          sourceCandidateId: candidate.id || ""
        });
      }
    }
    segments.sort(function (a, b) {
      if (a.start === b.start) {
        return a.end - b.end;
      }
      return a.start - b.start;
    });
    markMulticamAudioConflicts(segments);
    if (skipped > 0) {
      warnings.push("미디어 경로를 확인하지 못한 오디오 클립 " + skipped + "개는 트랙별 오디오 분석에서 제외했습니다.");
    }
    refined.segments = segments;
    refined.analysisMethod = "trackAudioActivity";
    refined.audioAnalysis = {
      thresholdDb: options.thresholdDb,
      minSilenceDuration: options.minDuration,
      candidateCount: candidates.length,
      skippedCandidates: skipped
    };
    refined.engineStatus = segments.length
      ? "트랙별 오디오 활동 구간 분석 완료"
      : "트랙별 오디오에서 소리 구간을 찾지 못했습니다.";
    refined.warnings = warnings;
    return refined;
  }

  function updateMulticamSegmentFromMapping(segment, speakerId) {
    var mappings = state.multicamSpeakerMappings || [];
    var i;
    for (i = 0; i < mappings.length; i += 1) {
      if (mappings[i].speakerId === speakerId) {
        segment.speakerId = mappings[i].speakerId;
        segment.speakerLabel = mappings[i].speakerLabel;
        segment.videoTrackIndex = mappings[i].videoTrackIndex;
        segment.audioTrackIndex = mappings[i].audioTrackIndex;
        return;
      }
    }
  }

  async function handleMulticamSegmentClick(event) {
    var target = event && event.target ? event.target : null;
    var row = target && target.closest ? target.closest("[data-multicam-segment-index]") : null;
    var index = row ? Number(row.getAttribute("data-multicam-segment-index")) : -1;
    var segment = state.multicamSegments && state.multicamSegments[index] ? state.multicamSegments[index] : null;
    var raw;
    var parsed;
    if (!segment) {
      return;
    }
    if (target && target.getAttribute && target.getAttribute("data-multicam-segment-check")) {
      segment.checked = target.checked;
      refreshMulticamActionAvailability();
      return;
    }
    if (target && target.getAttribute && target.getAttribute("data-multicam-segment-speaker")) {
      updateMulticamSegmentFromMapping(segment, target.value);
      renderMulticamSegments();
      return;
    }
    try {
      raw = await hostJsonCall("seekTimeline", multicamModel.buildSeekPayload(segment), HOST_SEEK_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      multicamHostData(parsed);
      setMulticamStatus("Premiere 타임라인을 " + formatSeconds(segment.start) + " 위치로 이동했습니다.");
    } catch (error) {
      setMulticamStatus("타임라인 이동 실패: " + errorMessage(error), true);
    }
  }

  function handleMulticamSegmentKeydown(event) {
    var target = event && event.target ? event.target : null;
    if (!target || !target.getAttribute || !target.getAttribute("data-multicam-segment-index")) {
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    event.preventDefault();
    handleMulticamSegmentClick(event);
  }

  function previewMulticamCutPlan() {
    var payload;
    try {
      syncMulticamOptionState();
      readMulticamSpeakerMappingsFromDom();
      payload = multicamModel.buildApplyPayload({
        context: multicamContextForPayload(),
        analysis: state.multicamAnalysis || {},
        segments: state.multicamSegments || [],
        speakerMappings: state.multicamSpeakerMappings || [],
        editPolicy: state.multicamEditPolicy
      });
      setMulticamStatus("미리보기 준비 완료: " + payload.reviewedSegments.length + "개 구간이 적용 대상입니다. 아직 타임라인은 변경하지 않았습니다.", !payload.reviewedSegments.length);
    } catch (error) {
      setMulticamStatus("컷 미리보기 실패: " + errorMessage(error), true);
    }
  }

  async function applyMulticamCutPlan() {
    var payload;
    var raw;
    var parsed;
    var data;
    if (state.multicamBusy) {
      return;
    }
    try {
      syncMulticamOptionState();
      readMulticamSpeakerMappingsFromDom();
      payload = multicamModel.buildApplyPayload({
        context: multicamContextForPayload(),
        analysis: state.multicamAnalysis || {},
        segments: state.multicamSegments || [],
        speakerMappings: state.multicamSpeakerMappings || [],
        editPolicy: state.multicamEditPolicy
      });
    } catch (error) {
      setMulticamStatus("멀티캠 컷 적용 준비 실패: " + errorMessage(error), true);
      return;
    }
    if (!payload.reviewedSegments.length) {
      setMulticamStatus("적용할 리뷰 구간이 없습니다.", true);
      return;
    }
    setMulticamBusy(true);
    setMulticamStatus("멀티캠 컷을 적용하는 중입니다. 비대상 트랙은 삭제하지 않고 비활성화합니다.");
    try {
      raw = await hostJsonCall("applyMulticamCutPlan", payload, HOST_ACTION_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      data = multicamHostData(parsed);
      setMulticamStatus("멀티캠 컷 적용 완료: " + (data.appliedSegments || 0) + "개 구간, 비활성화 " + (data.disabledClips || 0) + "개");
    } catch (error) {
      setMulticamStatus("멀티캠 컷 적용 실패: " + errorMessage(error), true);
    } finally {
      setMulticamBusy(false);
    }
  }

  function normalizeSubtitleModel(model) {
    var value = String(model || "");
    var i;
    for (i = 0; i < SUBTITLE_ALLOWED_MODELS.length; i += 1) {
      if (value === SUBTITLE_ALLOWED_MODELS[i]) {
        return value;
      }
    }
    return SUBTITLE_DEFAULT_MODEL;
  }

  function subtitlePunctuationInputs() {
    return document.querySelectorAll("[data-subtitle-punctuation]");
  }

  function wireSubtitlePunctuationControls() {
    var inputs = subtitlePunctuationInputs();
    var i;
    for (i = 0; i < inputs.length; i += 1) {
      inputs[i].addEventListener("change", handleSubtitleSplitSettingChange);
    }
  }

  function updateSubtitleSplitSettingVisibility(settings) {
    var normalized = subtitleNgModel.normalizeSubtitleSplitSettings(settings || state.subtitleSplitSettings);
    var mode = normalized.mode;
    var nodes = document.querySelectorAll("[data-subtitle-setting]");
    var i;
    var key;
    var visible;
    for (i = 0; i < nodes.length; i += 1) {
      key = nodes[i].getAttribute("data-subtitle-setting");
      visible = true;
      if (key === "punctuation") {
        visible = mode === "sentence" || mode === "punctuation";
      } else if (key === "maxChars") {
        visible = mode === "semantic" || mode === "maxChars" || mode === "sentence" || mode === "punctuation";
      }
      nodes[i].hidden = !visible;
    }
  }

  function applySubtitleSplitControls(settings) {
    var normalized = subtitleNgModel.normalizeSubtitleSplitSettings(settings || state.subtitleSplitSettings);
    var inputs = subtitlePunctuationInputs();
    var i;
    var value;
    state.subtitleSplitSettings = normalized;
    if (els.subtitleSplitModeInput) {
      els.subtitleSplitModeInput.value = normalized.mode;
    }
    if (els.subtitleMaxCharsInput) {
      els.subtitleMaxCharsInput.value = String(normalized.maxChars);
    }
    if (els.subtitleFillGapsCheck) {
      els.subtitleFillGapsCheck.checked = normalized.fillGaps === true;
    }
    for (i = 0; i < inputs.length; i += 1) {
      value = inputs[i].getAttribute("data-subtitle-punctuation");
      inputs[i].checked = normalized.punctuation.indexOf(value) >= 0;
    }
    updateSubtitleSplitSettingVisibility(normalized);
  }

  function loadSubtitleSplitSettings() {
    var stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(SUBTITLE_SETTINGS_STORAGE_KEY) || "{}");
    } catch (_) {
      stored = {};
    }
    state.subtitleSplitSettings = subtitleNgModel.normalizeSubtitleSplitSettings(stored);
    state.subtitleCleanupFillers = stored.cleanupFillers === true;
    applySubtitleSplitControls(state.subtitleSplitSettings);
  }

  function persistSubtitleSplitSettings() {
    var stored = {};
    var key;
    for (key in state.subtitleSplitSettings) {
      if (Object.prototype.hasOwnProperty.call(state.subtitleSplitSettings, key)) {
        stored[key] = state.subtitleSplitSettings[key];
      }
    }
    stored.timingModeVersion = 2;
    stored.cleanupFillers = state.subtitleCleanupFillers === true;
    try {
      localStorage.setItem(SUBTITLE_SETTINGS_STORAGE_KEY, JSON.stringify(stored));
    } catch (_) {}
  }

  function subtitleSplitPayload() {
    var inputs = subtitlePunctuationInputs();
    var punctuation = [];
    var i;
    for (i = 0; i < inputs.length; i += 1) {
      if (inputs[i].checked) {
        punctuation.push(inputs[i].getAttribute("data-subtitle-punctuation"));
      }
    }
    state.subtitleSplitSettings = subtitleNgModel.normalizeSubtitleSplitSettings({
      mode: els.subtitleSplitModeInput ? els.subtitleSplitModeInput.value : state.subtitleSplitSettings.mode,
      maxChars: els.subtitleMaxCharsInput ? els.subtitleMaxCharsInput.value : state.subtitleSplitSettings.maxChars,
      punctuation: punctuation,
      fillGaps: els.subtitleFillGapsCheck ? !!els.subtitleFillGapsCheck.checked : state.subtitleSplitSettings.fillGaps
    });
    applySubtitleSplitControls(state.subtitleSplitSettings);
    return state.subtitleSplitSettings;
  }

  function subtitleMaxCharsInputReady() {
    var input = els.subtitleMaxCharsInput;
    var value = input ? trimText(input.value) : "";
    var parsed;
    var min;
    var max;
    if (!value || !/^\d+$/.test(value)) {
      return false;
    }
    parsed = Number(value);
    min = Number(input.min || 8);
    max = Number(input.max || 120);
    return isFiniteNumber(parsed) && parsed >= min && parsed <= max;
  }

  function handleSubtitleMaxCharsInput() {
    if (!subtitleMaxCharsInputReady()) {
      return;
    }
    handleSubtitleSplitSettingChange();
  }

  function handleSubtitleMaxCharsChange() {
    handleSubtitleSplitSettingChange();
  }

  function handleSubtitleSplitSettingChange() {
    subtitleSplitPayload();
    persistSubtitleSplitSettings();
    if (state.subtitleResult && state.subtitleResult.rawSrtText) {
      reflowCurrentSubtitleResult();
    }
  }

  function subtitlePayload() {
    var model = normalizeSubtitleModel(els.subtitleModelInput ? els.subtitleModelInput.value : "");
    if (els.subtitleModelInput && els.subtitleModelInput.value !== model) {
      els.subtitleModelInput.value = model;
    }
    return {
      language: els.subtitleLanguageInput ? String(els.subtitleLanguageInput.value || "ko") : "ko",
      model: model,
      split: subtitleSplitPayload()
    };
  }

  function handleSubtitleTranslationLanguageChange() {
    state.subtitleTranslationLanguage = subtitleCodexModel.normalizeTranslationLanguage(els.subtitleTranslationLanguageInput ? els.subtitleTranslationLanguageInput.value : "");
    refreshSubtitleActionAvailability();
  }

  function handleSubtitleCorrectionLanguageChange() {
    state.subtitleCorrectionLanguage = subtitleCodexModel.normalizeCorrectionLanguage(els.subtitleCorrectionLanguageInput ? els.subtitleCorrectionLanguageInput.value : "");
    refreshSubtitleActionAvailability();
  }

  function handleSubtitleCleanupFillersChange() {
    state.subtitleCleanupFillers = els.subtitleCleanupFillersCheck ? !!els.subtitleCleanupFillersCheck.checked : false;
    persistSubtitleSplitSettings();
    refreshSubtitleActionAvailability();
  }

  function normalizeSubtitleCaptionMode(value) {
    var id = String(value || "");
    return /^(korean|translated|bilingual|separate)$/.test(id) ? id : "korean";
  }

  function handleSubtitleCaptionVariantChange() {
    var next = subtitleCodexModel.normalizeSubtitleVariant(els.subtitleCaptionVariantInput ? els.subtitleCaptionVariantInput.value : "");
    var variants = ensureSubtitleVariants(state.subtitleResult);
    if (next === "translated") {
      next = "processed";
    }
    if (next !== "processed" && (!variants[next] || !variants[next].entries || !variants[next].entries.length)) {
      setSubtitleStatus("선택한 한국어 자막 버전이 아직 생성되지 않았습니다.", true);
      state.subtitleCaptionVariant = "processed";
      refreshSubtitleActionAvailability();
      return;
    }
    state.subtitleCaptionVariant = next;
    refreshSubtitleActionAvailability();
    setSubtitleStatus("한국어 캡션 기준을 " + subtitleCodexModel.subtitleVariantLabel(next, state.subtitleTranslationLanguage) + "으로 전환했습니다.");
  }

  function handleSubtitleCaptionModeChange() {
    state.subtitleCaptionMode = normalizeSubtitleCaptionMode(els.subtitleCaptionModeInput ? els.subtitleCaptionModeInput.value : "");
    refreshSubtitleActionAvailability();
    setSubtitleStatus("캡션 생성 방식을 변경했습니다.");
  }

  function handleSubtitlePreviewVariantTabClick(event) {
    var button = event && event.target && event.target.closest ? event.target.closest("[data-subtitle-preview-variant]") : null;
    if (!button || button.disabled) {
      return;
    }
    selectSubtitlePreviewVariant(button.getAttribute("data-subtitle-preview-variant"));
  }

  function subtitleInstallHint() {
    return "WhisperX가 TF agent 관리 venv에 설치되어 있지 않습니다. 자막 탭의 자동 설치/복구 버튼을 실행하세요. 전역 PREMIERE_AGENT_WHISPERX, WHISPERX_BIN, PATH의 whisperx는 자동 후보로 사용하지 않습니다.";
  }

  function commandOutput(command, args, timeoutMs) {
    return node.childProcess.execFileSync(command, args || [], {
      encoding: "utf8",
      windowsHide: true,
      timeout: timeoutMs || 5000,
      stdio: ["ignore", "pipe", "pipe"]
    });
  }

  async function commandOutputAsync(command, args, timeoutMs) {
    var result = await runProcess(command, args || [], { timeoutMs: timeoutMs || 5000 });
    return result.stdout;
  }

  function lookupCommand(commandName) {
    var lookup;
    var output;
    var result;
    var key = String(commandName || "");
    requireAudioAnalyzer();
    if (Object.prototype.hasOwnProperty.call(commandLookupCache, key)) {
      return commandLookupCache[key].slice();
    }
    try {
      lookup = process.platform === "win32" ? "where.exe" : "which";
      output = commandOutput(lookup, [commandName], 4000);
      result = String(output || "").split(/\r?\n/).map(function (line) {
        return trimText(line);
      }).filter(function (line) {
        return !!line;
      });
      commandLookupCache[key] = result.slice();
      return result;
    } catch (_) {
      commandLookupCache[key] = [];
      return [];
    }
  }

  function firstCommandPath(commandName) {
    var matches = lookupCommand(commandName);
    var i;
    if (!matches.length) {
      return "";
    }
    if (process.platform === "win32") {
      for (i = 0; i < matches.length; i += 1) {
        if (/\.(exe|cmd|bat|com)$/i.test(matches[i])) {
          return matches[i];
        }
      }
    }
    return matches[0];
  }

  function quickCommandOk(command, args, timeoutMs) {
    try {
      commandOutput(command, args || [], timeoutMs || 7000);
      return true;
    } catch (_) {
      return false;
    }
  }

  function runnerLabel(runner) {
    if (!runner) {
      return "";
    }
    return runner.label || ([runner.command].concat(runner.args || []).join(" "));
  }

  function pythonProbeForRunner(runner) {
    if (!runner || !runner.command) {
      return null;
    }
    if (runner.pythonCommand) {
      return { command: runner.pythonCommand, args: runner.pythonArgs || [] };
    }
    if (runner.kind === "managed" || runner.kind === "python") {
      return { command: runner.command, args: runner.probeArgs || [] };
    }
    return null;
  }

  function firstNvidiaSmiPath() {
    var found = firstCommandPath("nvidia-smi");
    var candidates;
    var i;
    if (found) {
      return found;
    }
    if (!node.available || process.platform !== "win32") {
      return "";
    }
    candidates = [
      "C:\\Windows\\System32\\nvidia-smi.exe",
      node.path.join(process.env.ProgramFiles || "C:\\Program Files", "NVIDIA Corporation", "NVSMI", "nvidia-smi.exe")
    ];
    for (i = 0; i < candidates.length; i += 1) {
      if (node.fs.existsSync(candidates[i])) {
        return candidates[i];
      }
    }
    return "";
  }

  function detectNvidiaGpu() {
    var nvidiaSmi = firstNvidiaSmiPath();
    var output;
    var firstLine;
    if (!nvidiaSmi) {
      return null;
    }
    try {
      output = commandOutput(nvidiaSmi, ["--query-gpu=name,driver_version,memory.total", "--format=csv,noheader"], 5000);
      firstLine = trimText(String(output || "").split(/\r?\n/)[0] || "");
      return firstLine ? { available: true, summary: firstLine, command: nvidiaSmi } : { available: true, summary: "NVIDIA GPU", command: nvidiaSmi };
    } catch (_) {
      return null;
    }
  }

  function detectWhisperxAcceleration(runner) {
    var probe = pythonProbeForRunner(runner);
    var code;
    var output;
    var info;
    var gpu;
    if (probe) {
      code = [
        "import json",
        "info={'torch':False,'cuda':False,'device':'','capability':''}",
        "try:",
        " import torch",
        " info['torch']=True",
        " info['cuda']=bool(torch.cuda.is_available())",
        " if info['cuda']:",
        "  info['device']=torch.cuda.get_device_name(0)",
        "  info['capability']='.'.join(map(str, torch.cuda.get_device_capability(0)))",
        "except Exception as exc:",
        " info['error']=str(exc)",
        "print(json.dumps(info, ensure_ascii=False))"
      ].join("\n");
      try {
        output = commandOutput(probe.command, probe.args.concat(["-c", code]), 10000);
        info = JSON.parse(trimText(output));
        if (info && info.cuda) {
          return {
            device: "cuda",
            computeType: "float16",
            label: "CUDA / float16" + (info.device ? " · " + info.device : ""),
            cudaAvailable: true,
            gpuSummary: info.device || "",
            capability: info.capability || "",
            reason: "WhisperX Python 환경의 PyTorch CUDA 사용 가능"
          };
        }
        throw new Error("WhisperX GPU 실행이 필요합니다. CUDA 사용 가능 PyTorch가 감지되지 않았습니다. 자막 탭의 자동 설치/복구를 실행하거나 NVIDIA 드라이버와 CUDA PyTorch 설치를 확인하세요.");
      } catch (error) {
        if (error && /^WhisperX GPU/.test(String(error.message || error))) {
          throw error;
        }
        throw new Error("WhisperX GPU 상태 확인에 실패했습니다. NVIDIA 드라이버와 CUDA PyTorch 설치를 확인하세요: " + errorMessage(error));
      }
    }
    gpu = detectNvidiaGpu();
    if (gpu && gpu.summary) {
      return {
        device: "cuda",
        computeType: "float16",
        label: "CUDA / float16 · " + gpu.summary,
        cudaAvailable: true,
        gpuSummary: gpu.summary,
        reason: "NVIDIA GPU 감지. WhisperX를 CUDA / float16으로 강제 실행합니다."
      };
    }
    throw new Error("WhisperX GPU 실행이 필요하지만 NVIDIA/CUDA GPU를 감지하지 못했습니다. NVIDIA 드라이버 설치와 nvidia-smi 동작을 확인하세요.");
  }

  async function detectWhisperxAccelerationAsync(runner) {
    var probe = pythonProbeForRunner(runner);
    var code;
    var output;
    var info;
    if (!probe) {
      return detectWhisperxAcceleration(runner);
    }
    code = [
      "import json",
      "info={'torch':False,'cuda':False,'device':'','capability':''}",
      "try:",
      " import torch",
      " info['torch']=True",
      " info['cuda']=bool(torch.cuda.is_available())",
      " if info['cuda']:",
      "  info['device']=torch.cuda.get_device_name(0)",
      "  info['capability']='.'.join(map(str, torch.cuda.get_device_capability(0)))",
      "except Exception as exc:",
      " info['error']=str(exc)",
      "print(json.dumps(info, ensure_ascii=False))"
    ].join("\n");
    try {
      output = await commandOutputAsync(probe.command, probe.args.concat(["-c", code]), 10000);
      info = JSON.parse(trimText(output));
      if (info && info.cuda) {
        return {
          device: "cuda",
          computeType: "float16",
          label: "CUDA / float16" + (info.device ? " - " + info.device : ""),
          cudaAvailable: true,
          gpuSummary: info.device || "",
          capability: info.capability || "",
          reason: "WhisperX Python runtime has CUDA-enabled PyTorch."
        };
      }
      throw new Error("WhisperX requires CUDA-enabled PyTorch. Run engine install/repair and check the NVIDIA driver.");
    } catch (error) {
      if (error && /^WhisperX requires CUDA/.test(String(error.message || error))) {
        throw error;
      }
      throw new Error("WhisperX GPU status check failed. Check the NVIDIA driver and CUDA PyTorch install. " + errorMessage(error));
    }
  }

  function managedWhisperxCommandPath() {
    var candidates = [];
    var managedRoot;
    var i;
    managedRoot = subtitleToolRoot();
    if (managedRoot) {
      candidates.push(process.platform === "win32" ? node.path.join(managedRoot, "whisperx.cmd") : node.path.join(managedRoot, "whisperx"));
    }
    for (i = 0; i < candidates.length; i += 1) {
      if (candidates[i] && node.fs.existsSync(candidates[i])) {
        return candidates[i];
      }
    }
    return "";
  }

  function pythonWhisperxCliPath(command, prefixArgs) {
    var code = [
      "import os, sysconfig",
      "scripts = sysconfig.get_path('scripts') or ''",
      "name = 'whisperx.exe' if os.name == 'nt' else 'whisperx'",
      "print(os.path.join(scripts, name))"
    ].join("\n");
    var output;
    try {
      output = commandOutput(command, (prefixArgs || []).concat(["-c", code]), 8000);
      output = trimText(output);
      return output && node.fs.existsSync(output) ? output : "";
    } catch (_) {
      return "";
    }
  }

  function findPythonWhisperxRunner() {
    var seen = {};
    var candidates = [];
    var pyPath = firstCommandPath("py");
    var pythonPaths = lookupCommand("python");
    var i;
    var key;
    var cliPath;
    function add(command, prefixArgs, label) {
      key = command + "\n" + (prefixArgs || []).join(" ");
      if (!seen[key]) {
        seen[key] = true;
        candidates.push({ command: command, prefixArgs: prefixArgs || [], label: label || command });
      }
    }
    if (pyPath) {
      add(pyPath, ["-3.11"], "py -3.11");
      add(pyPath, ["-3"], "py -3");
      add(pyPath, [], "py");
    }
    for (i = 0; i < pythonPaths.length; i += 1) {
      add(pythonPaths[i], [], pythonPaths[i]);
    }
    add(process.platform === "win32" ? "python.exe" : "python", [], "python");
    for (i = 0; i < candidates.length; i += 1) {
      if (quickCommandOk(candidates[i].command, candidates[i].prefixArgs.concat(["-c", "import whisperx"]), 10000)) {
        cliPath = pythonWhisperxCliPath(candidates[i].command, candidates[i].prefixArgs);
        if (cliPath) {
          return {
            kind: "python",
            command: cliPath,
            args: [],
            probeArgs: candidates[i].prefixArgs,
            pythonCommand: candidates[i].command,
            pythonArgs: candidates[i].prefixArgs,
            label: candidates[i].label + " WhisperX"
          };
        }
        return {
          kind: "python",
          command: candidates[i].command,
          args: candidates[i].prefixArgs.concat(["-m", "whisperx"]),
          probeArgs: candidates[i].prefixArgs,
          pythonCommand: candidates[i].command,
          pythonArgs: candidates[i].prefixArgs,
          label: candidates[i].label + " WhisperX"
        };
      }
    }
    return null;
  }

  function subtitleToolRoot() {
    var root;
    if (!node.available) {
      return "";
    }
    root = managedToolsRoot();
    return root ? node.path.join(root, "subtitle") : "";
  }

  function managedWhisperxPythonPath() {
    return sharedManagedPythonPath();
  }

  function managedWhisperxRunner() {
    var pythonPath = managedWhisperxPythonPath();
    var runnerPath = managedWhisperxCommandPath();
    if (!pythonPath) {
      return null;
    }
    if (!quickCommandOk(pythonPath, ["-c", "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('whisperx') else 1)"], 10000)) {
      return null;
    }
    return {
      kind: "managed",
      command: runnerPath || pythonPath,
      args: runnerPath ? [] : ["-m", "whisperx"],
      probeArgs: [],
      pythonCommand: pythonPath,
      pythonArgs: [],
      label: "TF agent managed WhisperX"
    };
  }

  function ensureManagedWhisperxRunner(runner) {
    if (runner && runner.kind === "managed") {
      return runner;
    }
    throw new Error("자막 생성은 TF agent 관리 venv의 WhisperX만 사용합니다. 전역 Python/whisperx는 CUDA Torch가 맞지 않아 실패할 수 있으니 자동 설치/복구를 실행하세요.");
  }

  function findWhisperxRunner() {
    var found;
    requireAudioAnalyzer();
    found = managedWhisperxRunner();
    if (found) {
      return found;
    }
    return null;
  }

  async function refreshSubtitleEngineStatus() {
    var runner;
    var acceleration;
    if (state.subtitleEngineBusy) {
      return;
    }
    setSubtitleEngineBusy(true);
    setSubtitleEngineStatus("WhisperX 상태를 확인하는 중입니다.");
    try {
      requireAudioAnalyzer();
      runner = findWhisperxRunner();
      acceleration = runner ? await detectWhisperxAccelerationAsync(runner) : null;
      state.subtitleEngine = {
        whisperxRunner: runner,
        acceleration: acceleration
      };
      if (runner) {
        setSubtitleEngineStatus("WhisperX 감지: " + runnerLabel(runner) + " / GPU 전용: " + (acceleration ? acceleration.label : "CUDA / float16"));
        setSubtitleStatus("전사는 WhisperX GPU 모드로만 실행합니다. " + (acceleration && acceleration.reason ? acceleration.reason : "CUDA / float16으로 고정됩니다."));
      } else {
        setSubtitleEngineStatus("WhisperX 미설치", true);
        setSubtitleStatus(subtitleInstallHint(), true);
      }
    } catch (error) {
      state.subtitleEngine = { whisperxRunner: null };
      setSubtitleEngineStatus("엔진 상태 확인 실패", true);
      setSubtitleStatus("자막 엔진 상태를 확인하지 못했습니다: " + errorMessage(error), true);
    } finally {
      setSubtitleEngineBusy(false);
    }
  }

  function subtitleInstallScriptPath() {
    var candidates = [];
    var root = state.extensionRoot || normalizePath(extensionRootPath());
    var locationPath;
    var i;
    if (root) {
      candidates.push(node.path.join(root, "install-whisperx.ps1"));
    }
    try {
      locationPath = normalizePath(window.location && window.location.pathname ? window.location.pathname : "");
      if (locationPath) {
        candidates.push(node.path.join(node.path.dirname(node.path.dirname(locationPath)), "install-whisperx.ps1"));
      }
    } catch (_) {}
    for (i = 0; i < candidates.length; i += 1) {
      if (candidates[i] && node.fs.existsSync(candidates[i])) {
        return candidates[i];
      }
    }
    return "";
  }

  function lastUsefulLine(text) {
    var lines = String(text || "").split(/\r?\n/);
    var i;
    var line;
    for (i = lines.length - 1; i >= 0; i -= 1) {
      line = trimText(lines[i]);
      if (line) {
        return line.length > 180 ? line.slice(line.length - 180) : line;
      }
    }
    return "";
  }

  function runWhisperxInstaller(scriptPath) {
    return new Promise(function (resolve, reject) {
      var powershell = process.platform === "win32" ? "powershell.exe" : "pwsh";
      var args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath];
      var child;
      var output = "";
      var timer;
      var done = false;
      try {
        child = node.childProcess.spawn(powershell, args, { windowsHide: true });
      } catch (error) {
        reject(error);
        return;
      }
      state.subtitleInstallProcess = child;
      timer = setTimeout(function () {
        if (done) {
          return;
        }
        done = true;
        try {
          child.kill();
        } catch (_) {}
        reject(new Error("WhisperX 설치 시간이 초과되었습니다."));
      }, SUBTITLE_TRANSCRIBE_TIMEOUT_MS);
      function handleChunk(chunk) {
        var line;
        output = appendLimitedText(output, chunk, 2 * 1024 * 1024);
        line = lastUsefulLine(output);
        if (line) {
          setSubtitleStatus("설치 중: " + line);
        }
      }
      if (child.stdout) {
        child.stdout.on("data", handleChunk);
      }
      if (child.stderr) {
        child.stderr.on("data", handleChunk);
      }
      child.on("error", function (error) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        reject(error);
      });
      child.on("close", function (code) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        if (code !== 0) {
          reject(new Error("WhisperX 설치 스크립트가 종료 코드 " + code + "로 종료되었습니다.\n" + tailText(output, 4000)));
          return;
        }
        resolve(output);
      });
    });
  }

  async function installWhisperxFromPanel() {
    var scriptPath;
    if (state.subtitleBusy || state.subtitleEngineBusy) {
      return;
    }
    setSubtitleBusy(true);
    setSubtitleStatus("WhisperX 자동 설치/복구 스크립트를 준비하는 중입니다.");
    try {
      requireAudioAnalyzer();
      scriptPath = subtitleInstallScriptPath();
      if (!scriptPath) {
        throw new Error("install-whisperx.ps1 파일을 찾지 못했습니다.");
      }
      setSubtitleStatus("Python 확인, venv 생성, pip 업그레이드, PyTorch, WhisperX, FFmpeg 검증 순서로 자동 세팅합니다. Python이 없으면 설치 안내가 표시됩니다.");
      await runWhisperxInstaller(scriptPath);
      state.subtitleEngine = null;
      setSubtitleStatus("WhisperX 설치 완료. 엔진 상태를 다시 확인하는 중입니다.");
      await refreshSubtitleEngineStatus();
    } catch (error) {
      setSubtitleStatus("WhisperX 자동 설치/복구에 실패했습니다: " + errorMessage(error), true);
    } finally {
      state.subtitleInstallProcess = null;
      setSubtitleBusy(false);
    }
  }

  async function ensureSubtitleEngineReadyForGeneration() {
    var scriptPath;
    var runner;
    var acceleration;
    if (!state.subtitleEngine || !state.subtitleEngine.whisperxRunner) {
      await refreshSubtitleEngineStatus();
    }
    if (state.subtitleEngine && state.subtitleEngine.whisperxRunner) {
      return state.subtitleEngine;
    }
    scriptPath = subtitleInstallScriptPath();
    if (!scriptPath) {
      throw new Error("WhisperX 설치 스크립트를 찾지 못했습니다. TF agent를 다시 설치해 주세요.");
    }
    setSubtitleStatus("첫 사용 세팅을 자동으로 진행합니다. Python, 공용 venv, PyTorch CUDA 12.6, WhisperX, FFmpeg를 확인합니다.");
    await runWhisperxInstaller(scriptPath);
    runner = findWhisperxRunner();
    acceleration = runner ? await detectWhisperxAccelerationAsync(runner) : null;
    state.subtitleEngine = {
      whisperxRunner: runner,
      acceleration: acceleration
    };
    if (!runner) {
      throw new Error("WhisperX 자동 세팅 후에도 실행 파일을 확인하지 못했습니다.");
    }
    setSubtitleEngineStatus("WhisperX 감지: " + runnerLabel(runner) + " / GPU 전용: " + (acceleration ? acceleration.label : "CUDA / float16"));
    return state.subtitleEngine;
  }

  function remoteTtsProviderClient() {
    var workerPath;
    var python;
    if (state.ttsProviderClient) {
      return state.ttsProviderClient;
    }
    if (!ttsProviderApi || typeof ttsProviderApi.createClient !== "function" || !node.available) {
      throw new Error("클라우드 TTS 런타임을 사용할 수 없습니다.");
    }
    workerPath = node.path.join(state.extensionRoot || "", "client", "tts-provider-worker", "main.py");
    if (!node.fs.existsSync(workerPath)) {
      workerPath = node.path.join(state.extensionRoot || "", "tts-provider-worker", "main.py");
    }
    python = managedTtsPythonPath();
    state.ttsProviderClient = ttsProviderApi.createClient({
      runtime: { command: python, args: [], workerPath: workerPath },
      onAudioCleanup: stopRemoteTtsAudio
    });
    return state.ttsProviderClient;
  }

  function stopRemoteTtsAudio() {
    if (els.ttsPreviewAudio) {
      try { els.ttsPreviewAudio.pause(); } catch (_) {}
      els.ttsPreviewAudio.removeAttribute("src");
    }
  }

  function cleanupRemoteTtsOperation() {
    stopRemoteTtsAudio();
    if (state.ttsProviderClient && typeof state.ttsProviderClient.cancel === "function") {
      state.ttsProviderClient.cancel();
    }
  }

  function clearTtsPendingSharedSave() {
    state.ttsPendingSharedSave = null;
    if (els.ttsSaveSharedVoiceButton) {
      els.ttsSaveSharedVoiceButton.hidden = true;
    }
  }

  function setTtsProvider(provider) {
    var cards;
    var remote = provider === "typecast" || provider === "elevenlabs";
    if (["supertonic", "typecast", "elevenlabs"].indexOf(provider) < 0 || provider === state.ttsProvider) return;
    cleanupRemoteTtsOperation();
    clearTtsPendingSharedSave();
    state.ttsProvider = provider;
    state.ttsRemoteFilters.page = 1;
    cards = els.ttsProviderCards ? els.ttsProviderCards.querySelectorAll("[data-tts-provider]") : [];
    Array.prototype.forEach.call(cards, function (card) {
      var selected = card.getAttribute("data-tts-provider") === provider;
      card.classList.toggle("active", selected);
      card.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    if (els.ttsRemoteCatalog) els.ttsRemoteCatalog.hidden = !remote;
    document.querySelectorAll("[data-tts-options-provider]").forEach(function (panel) { panel.hidden = panel.getAttribute("data-tts-options-provider") !== provider; });
    document.querySelectorAll("[data-tts-provider-panel='supertonic']").forEach(function (panel) { panel.hidden = provider !== "supertonic"; });
    if (remote) loadRemoteTtsCatalog(provider); else renderTtsVoices();
  }

  function handleTtsProviderClick(event) {
    var card = event.target && event.target.closest ? event.target.closest("[data-tts-provider]") : null;
    if (card) setTtsProvider(card.getAttribute("data-tts-provider"));
  }

  function remoteFavoriteState(provider) {
    if (!state.ttsFavoriteStates[provider]) {
      state.ttsFavoriteStates[provider] = ttsCatalogModel.loadFavoriteState(localStorage, provider);
    }
    return state.ttsFavoriteStates[provider];
  }

  function persistRemoteFavoriteState(provider, favoriteState) {
    var keys = provider === "typecast" ? ["typecast-favorites", "typecast-favorites-hidden"] : ["elevenlabs-favorites", "elevenlabs-favorites-hidden"];
    localStorage.setItem(keys[0], ttsCatalogModel.serializeIds(favoriteState.local));
    localStorage.setItem(keys[1], ttsCatalogModel.serializeIds(favoriteState.hidden));
    state.ttsFavoriteStates[provider] = favoriteState;
  }

  function handleTtsFavoriteStorage(event) {
    ["typecast", "elevenlabs"].forEach(function (provider) {
      var current = remoteFavoriteState(provider);
      var next = ttsCatalogModel.reduceStorageReload(current, event, localStorage, provider);
      if (next !== current) state.ttsFavoriteStates[provider] = next;
    });
    if (state.ttsProvider !== "supertonic") renderTtsVoices();
  }

  async function loadRemoteTtsCatalog(provider) {
    if (state.ttsRemoteCatalogs[provider].length) { renderTtsVoices(); return; }
    if (els.ttsCatalogStatus) els.ttsCatalogStatus.textContent = "음성 목록을 불러오는 중입니다.";
    if (els.ttsVoiceList) els.ttsVoiceList.textContent = "음성 목록을 불러오는 중입니다.";
    try {
      var envelope = await remoteTtsProviderClient().catalog(provider);
      if (state.ttsProvider !== provider || envelope.cancelled) return;
      state.ttsRemoteCatalogs[provider] = ttsCatalogModel.parseCatalogEnvelope({ ok: true, provider: provider, voices: envelope.result.voices }, provider);
      if (els.ttsCatalogStatus) els.ttsCatalogStatus.textContent = state.ttsRemoteCatalogs[provider].length ? "목록을 불러왔습니다." : "사용 가능한 음성이 없습니다.";
      renderTtsVoices();
    } catch (error) {
      if (state.ttsProvider !== provider || error.code === "REQUEST_CANCELLED") return;
      var messages = { API_KEY_MISSING: "API key가 설정되지 않았습니다.", RATE_LIMITED: "요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.", QUOTA_EXCEEDED: "공급자 사용량이 소진되었습니다." };
      if (els.ttsCatalogStatus) els.ttsCatalogStatus.textContent = messages[error.code] || "음성 목록을 불러오지 못했습니다.";
      if (els.ttsVoiceList) els.ttsVoiceList.textContent = messages[error.code] || "목록 요청에 실패했습니다.";
    }
  }

  function handleRemoteTtsFilterChange() {
    state.ttsRemoteFilters = {
      search: els.ttsVoiceSearchInput ? els.ttsVoiceSearchInput.value : "",
      language: els.ttsLanguageFilter ? els.ttsLanguageFilter.value : "all",
      gender: els.ttsGenderFilter ? els.ttsGenderFilter.value : "all",
      age: els.ttsAgeFilter ? els.ttsAgeFilter.value : "all",
      useCase: els.ttsUseCaseFilter ? els.ttsUseCaseFilter.value : "all",
      favoriteOnly: !!(els.ttsFavoriteOnlyInput && els.ttsFavoriteOnlyInput.checked), page: 1
    };
    renderTtsVoices();
  }

  function changeRemoteTtsPage(delta) {
    state.ttsRemoteFilters.page = Math.max(1, Number(state.ttsRemoteFilters.page || 1) + delta);
    renderTtsVoices();
  }

  function fillRemoteFacet(select, items, selected) {
    if (!select) return;
    select.innerHTML = "";
    items.forEach(function (item) { var option = document.createElement("option"); option.value = item.id; option.textContent = item.label + " " + item.count; option.selected = item.id === selected; select.appendChild(option); });
  }

  var TTS_REMOTE_GENDER_LABELS = { female: "여성", male: "남성", neutral: "중성" };
  var TTS_REMOTE_AGE_LABELS = { child: "아동", teenager: "청소년", young_adult: "청년", middle_age: "중년", elder: "시니어" };
  var TTS_REMOTE_LANGUAGE_LABELS = { korean: "한국어", english: "영어", multilingual: "다국어" };
  var TTS_REMOTE_USE_CASE_LABELS = {
    shorts: "숏폼", social: "소셜", advertisement: "광고", education: "교육",
    news: "뉴스", documentary: "다큐멘터리", conversational: "대화",
    radio: "라디오", narration: "내레이션", audiobook: "오디오북",
    character_animation: "캐릭터/애니메이션", podcast: "팟캐스트",
    voice_mail: "음성 메일", streaming: "스트리밍", general: "일반"
  };

  function remoteTtsLabel(labels, id) {
    return labels[String(id || "")] || "미분류";
  }

  function remoteTtsUseCaseLabel(id) {
    var value = String(id || "").trim();
    return value ? (TTS_REMOTE_USE_CASE_LABELS[value] || value) : "미분류";
  }

  function appendRemoteTtsMetadata(meta, labels) {
    labels.forEach(function (label) {
      var item = document.createElement("span");
      item.textContent = label;
      meta.appendChild(item);
    });
  }

  function renderRemoteTtsVoices() {
    var provider = state.ttsProvider;
    var favorites = remoteFavoriteState(provider);
    var voices = ttsCatalogModel.applyFavoriteState(state.ttsRemoteCatalogs[provider] || [], favorites.local, favorites.hidden);
    var filters = ttsCatalogModel.reconcileFilters(voices, state.ttsRemoteFilters);
    var facets = ttsCatalogModel.buildFacets(voices, filters.language);
    var filtered = ttsCatalogModel.filterVoices(voices, filters);
    var page = ttsCatalogModel.getPage(filtered, state.ttsRemoteFilters.page, ttsCatalogModel.getPageSize(window.innerWidth));
    var selectedId = state.ttsSelectedRemoteVoices[provider];
    state.ttsRemoteFilters = Object.assign({}, filters, { page: page.currentPage });
    fillRemoteFacet(els.ttsLanguageFilter, facets.languages, filters.language);
    fillRemoteFacet(els.ttsGenderFilter, facets.genders, filters.gender);
    fillRemoteFacet(els.ttsAgeFilter, facets.ages, filters.age);
    fillRemoteFacet(els.ttsUseCaseFilter, facets.useCases, filters.useCase);
    els.ttsVoiceList.innerHTML = "";
    page.items.forEach(function (voice) {
      var card = document.createElement("article");
      var heading = document.createElement("div");
      var title = document.createElement("strong");
      var genderBadge = document.createElement("span");
      var meta = document.createElement("div");
      var selectedCheck = document.createElement("span");
      var actions = document.createElement("div");
      var preview = document.createElement("button");
      var favorite = document.createElement("button");
      card.className = "tts-voice-card tts-catalog-card" + (selectedId === voice.id ? " active" : ""); card.tabIndex = 0; card.setAttribute("role", "option"); card.setAttribute("aria-selected", selectedId === voice.id ? "true" : "false");
      heading.className = "tts-catalog-card-heading";
      title.textContent = voice.label;
      genderBadge.className = "tts-gender-badge tts-gender-badge--" + (TTS_REMOTE_GENDER_LABELS[voice.gender] ? voice.gender : "unknown");
      genderBadge.textContent = remoteTtsLabel(TTS_REMOTE_GENDER_LABELS, voice.gender);
      heading.appendChild(title);
      heading.appendChild(genderBadge);
      meta.className = "tts-voice-meta";
      appendRemoteTtsMetadata(meta, [
        remoteTtsLabel(TTS_REMOTE_AGE_LABELS, voice.age),
        remoteTtsUseCaseLabel(voice.useCases[0]),
        remoteTtsLabel(TTS_REMOTE_LANGUAGE_LABELS, voice.language)
      ]);
      selectedCheck.className = "tts-selected-check"; selectedCheck.setAttribute("aria-hidden", "true"); selectedCheck.textContent = "✓";
      preview.type = "button"; preview.textContent = "미리듣기"; preview.setAttribute("aria-label", voice.label + " 샘플 재생");
      favorite.type = "button"; favorite.textContent = voice.favorite ? "★" : "☆"; favorite.setAttribute("aria-pressed", voice.favorite ? "true" : "false"); favorite.setAttribute("aria-label", voice.label + (voice.favorite ? " 즐겨찾기 해제" : " 즐겨찾기 추가"));
      card.addEventListener("click", function () {
        state.ttsSelectedRemoteVoices[provider] = voice.id;
        if (provider === "typecast" && els.ttsTypecastEmotionInput) {
          els.ttsTypecastEmotionInput.innerHTML = "";
          (voice.emotions.length ? voice.emotions : ["normal"]).forEach(function (emotion) { var option = document.createElement("option"); option.value = emotion; option.textContent = emotion; els.ttsTypecastEmotionInput.appendChild(option); });
        }
        updateTtsSelectedVoiceSummary(); renderTtsVoices();
      });
      card.addEventListener("keydown", function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); card.click(); } });
      preview.addEventListener("click", function (event) { event.preventDefault(); event.stopPropagation(); previewRemoteTtsVoice(voice); });
      favorite.addEventListener("click", function (event) { event.preventDefault(); event.stopPropagation(); persistRemoteFavoriteState(provider, ttsCatalogModel.toggleFavorite(voice, favorites.local, favorites.hidden)); renderTtsVoices(); });
      actions.className = "tts-voice-actions"; actions.appendChild(preview); actions.appendChild(favorite); card.appendChild(selectedCheck); card.appendChild(heading); card.appendChild(meta); card.appendChild(actions); els.ttsVoiceList.appendChild(card);
    });
    if (!page.items.length) els.ttsVoiceList.textContent = "필터 조건에 맞는 음성이 없습니다.";
    if (els.ttsCatalogCount) els.ttsCatalogCount.textContent = "표시 " + filtered.length + " / " + voices.length + "개";
    if (els.ttsPageStatus) els.ttsPageStatus.textContent = page.currentPage + " / " + page.totalPages;
    if (els.ttsPreviousPageButton) els.ttsPreviousPageButton.disabled = page.currentPage <= 1;
    if (els.ttsNextPageButton) els.ttsNextPageButton.disabled = page.currentPage >= page.totalPages;
  }

  async function previewRemoteTtsVoice(voice) {
    cleanupRemoteTtsOperation();
    setTtsStatus("샘플을 준비하는 중입니다: " + voice.label);
    try {
      var envelope = await remoteTtsProviderClient().preview(state.ttsProvider, { voice_id: voice.id, output_path: "preview-" + safeTtsFilePart(voice.id) + (state.ttsProvider === "typecast" ? ".wav" : ".mp3") });
      if (envelope.cancelled || !envelope.result.path) return;
      els.ttsPreviewAudio.src = localFileUrl(envelope.result.path); await els.ttsPreviewAudio.play(); setTtsStatus("미리듣기: " + voice.label);
    } catch (error) { if (error.code !== "REQUEST_CANCELLED") setTtsStatus("샘플 재생 실패: " + (errorMessage(error)), true); }
  }

  function ttsVoiceById(voiceId) {
    var value = String(voiceId || "");
    var i;
    for (i = 0; i < TTS_VOICES.length; i += 1) {
      if (TTS_VOICES[i].voiceId === value) {
        return TTS_VOICES[i];
      }
    }
    return TTS_VOICES[0];
  }

  function ttsVoiceGroupLabel(voice) {
    return voice && /^F/.test(voice.voiceId || "") ? "여자 성우" : "남자 성우";
  }

  function selectedTtsVoice() {
    return ttsVoiceById(state.selectedTtsVoiceId || (els.ttsVoiceInput ? els.ttsVoiceInput.value : ""));
  }

  function updateTtsSelectedVoiceSummary() {
    if (state.ttsProvider !== "supertonic") {
      var remoteId = state.ttsSelectedRemoteVoices[state.ttsProvider];
      var remoteVoice = (state.ttsRemoteCatalogs[state.ttsProvider] || []).find(function (item) { return item.id === remoteId; });
      var remoteSummary = remoteVoice ? remoteVoice.label + " · " + state.ttsProvider : "음성을 선택하세요";
      if (els.ttsSelectedVoiceSummary) els.ttsSelectedVoiceSummary.textContent = remoteSummary;
      if (els.ttsSelectedVoiceInline) els.ttsSelectedVoiceInline.textContent = "선택 음성: " + remoteSummary;
      return;
    }
    var voice = selectedTtsVoice();
    var summary = voice.voiceId + " · " + voice.label + " · " + ttsVoiceGroupLabel(voice);
    if (els.ttsSelectedVoiceSummary) {
      els.ttsSelectedVoiceSummary.textContent = summary;
    }
    if (els.ttsSelectedVoiceInline) {
      els.ttsSelectedVoiceInline.textContent = "선택 음성: " + summary;
    }
    if (els.ttsVoiceInput && els.ttsVoiceInput.value !== voice.voiceId) {
      els.ttsVoiceInput.value = voice.voiceId;
    }
  }

  function selectTtsVoice(voiceId) {
    var voice = ttsVoiceById(voiceId);
    state.selectedTtsVoiceId = voice.voiceId;
    updateTtsSelectedVoiceSummary();
    renderTtsVoices();
    return voice;
  }

  function ttsVoiceButton(label, action, voice, isPrimary, isDisabled) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("data-tts-voice-action", action);
    button.setAttribute("data-tts-voice-id", voice.voiceId);
    button.disabled = !!isDisabled;
    if (isPrimary) {
      button.className = "primary-action";
    }
    button.addEventListener("click", function () {
      if (action === "sample") {
        previewTtsVoiceSample(voice.voiceId);
        return;
      }
      selectTtsVoice(voice.voiceId);
    });
    return button;
  }

  function renderTtsVoices() {
    if (state.ttsProvider !== "supertonic") {
      renderRemoteTtsVoices();
      updateTtsSelectedVoiceSummary();
      return;
    }
    var list = els.ttsVoiceList;
    var selected = selectedTtsVoice();
    var i;
    var voice;
    var card;
    var copy;
    var title;
    var meta;
    var group;
    var id;
    var sample;
    var actions;
    var isSelected;
    if (!list) {
      updateTtsSelectedVoiceSummary();
      return;
    }
    list.innerHTML = "";
    for (i = 0; i < TTS_VOICES.length; i += 1) {
      voice = TTS_VOICES[i];
      isSelected = selected.voiceId === voice.voiceId;
      card = document.createElement("div");
      card.className = "tts-voice-card" + (isSelected ? " active" : "");
      card.setAttribute("role", "listitem");
      card.setAttribute("data-tts-voice-id", voice.voiceId);
      copy = document.createElement("div");
      copy.className = "tts-voice-copy";
      title = document.createElement("strong");
      title.textContent = voice.label;
      meta = document.createElement("div");
      meta.className = "tts-voice-meta";
      id = document.createElement("span");
      id.textContent = voice.voiceId;
      group = document.createElement("span");
      group.textContent = ttsVoiceGroupLabel(voice);
      sample = document.createElement("span");
      sample.textContent = "샘플 문구";
      meta.appendChild(id);
      meta.appendChild(group);
      meta.appendChild(sample);
      copy.appendChild(title);
      copy.appendChild(meta);
      actions = document.createElement("div");
      actions.className = "tts-voice-actions";
      actions.appendChild(ttsVoiceButton("샘플 듣기", "sample", voice, false, state.ttsBusy));
      actions.appendChild(ttsVoiceButton(isSelected ? "선택됨" : "선택", "select", voice, !isSelected, state.ttsBusy || isSelected));
      card.appendChild(copy);
      card.appendChild(actions);
      list.appendChild(card);
    }
    updateTtsSelectedVoiceSummary();
  }

  function isTtsAutoNormalizeEnabled() {
    return !els.ttsAutoNormalizeCheck || els.ttsAutoNormalizeCheck.checked !== false;
  }

  function normalizeTtsScriptForGeneration(text) {
    if (ttsTextModel && typeof ttsTextModel.normalizeTtsScript === "function") {
      return ttsTextModel.normalizeTtsScript(text, { enabled: isTtsAutoNormalizeEnabled() });
    }
    return String(text || "").trim();
  }

  function updateTtsNormalizedPreview() {
    var raw = trimText(els.ttsScriptInput ? els.ttsScriptInput.value : "");
    var normalized;
    if (!els.ttsNormalizedPreview) {
      return;
    }
    if (!raw) {
      els.ttsNormalizedPreview.textContent = "대사를 입력하면 생성 전에 자연스러운 호흡 단위로 정리합니다.";
      return;
    }
    if (!isTtsAutoNormalizeEnabled()) {
      els.ttsNormalizedPreview.textContent = "자동 호흡 정리 꺼짐. 입력한 대사를 그대로 생성합니다.";
      return;
    }
    normalized = normalizeTtsScriptForGeneration(raw);
    els.ttsNormalizedPreview.textContent = normalized === raw
      ? "현재 입력은 이미 자연스러운 문장 단위입니다."
      : normalized;
  }

  function updateTtsCharCount() {
    var text = els.ttsScriptInput ? String(els.ttsScriptInput.value || "") : "";
    if (els.ttsCharCount) {
      els.ttsCharCount.textContent = text.length + "자";
    }
    updateTtsNormalizedPreview();
  }

  function ttsManagedRoot() {
    return agentLocalRoot();
  }

  function ttsEngineRoot() {
    var root = managedToolsRoot();
    var dir = root ? node.path.join(root, TTS_ENGINE_DIR_NAME) : "";
    if (dir && node.fs) {
      try {
        node.fs.mkdirSync(dir, { recursive: true });
      } catch (_) {}
    }
    return dir;
  }

  function ttsOutputRoot() {
    var root = ttsManagedRoot();
    var dir;
    if (!root) {
      throw new Error("TTS 작업 폴더를 만들 수 없습니다. CEP Node 연동을 확인하세요.");
    }
    dir = node.path.join(root, TTS_OUTPUT_DIR_NAME);
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function ttsResultsFilePath() {
    return node.path.join(ttsOutputRoot(), TTS_RESULTS_FILE_NAME);
  }

  function loadTtsResults() {
    var file;
    var stored;
    if (!node.available || !node.fs || !node.path) {
      state.ttsResults = [];
      return;
    }
    try {
      file = ttsResultsFilePath();
      stored = JSON.parse(node.fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
      state.ttsResults = (stored && stored.results ? stored.results : []).filter(function (item) {
        return item && item.path && !item.sample && node.fs.existsSync(item.path);
      }).map(function (item) { return Object.assign({ provider: "supertonic" }, item); }).slice(0, 80);
    } catch (_) {
      state.ttsResults = state.ttsResults || [];
    }
  }

  function revealStoredTtsResultsOnce() {
    if (state.ttsResultsAutoRevealed || state.activeTtsSubtab !== "voice" || !(state.ttsResults || []).length) {
      return;
    }
    state.ttsResultsAutoRevealed = true;
    setTtsSubtab("results");
  }

  function saveTtsResults() {
    var file;
    if (!node.available || !node.fs || !node.path) {
      return;
    }
    try {
      file = ttsResultsFilePath();
      node.fs.writeFileSync(file, JSON.stringify({ results: state.ttsResults || [] }, null, 2) + "\n", "utf8");
    } catch (error) {
      setTtsStatus("TTS 결과 목록 저장 실패: " + errorMessage(error), true);
    }
  }

  function safeTtsFilePart(value) {
    return trimText(value).replace(/[\\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_").slice(0, 42) || "tts";
  }

  function uniqueTtsOutputPath(voiceLabel, isSample) {
    var stamp = new Date().toISOString().replace(/[:.]/g, "-");
    var label = safeTtsFilePart(voiceLabel || "voice");
    var prefix = isSample ? "sample" : "tts";
    return node.path.join(ttsOutputRoot(), prefix + "-" + label + "-" + stamp + ".wav");
  }

  function ttsSampleRoot() {
    var dir = node.path.join(ttsOutputRoot(), TTS_SAMPLE_DIR_NAME);
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function ttsSamplePath(voiceId) {
    return node.path.join(ttsSampleRoot(), "sample-" + safeTtsFilePart(voiceId) + ".wav");
  }

  function createTtsResultId() {
    try {
      if (node.available && node.crypto) {
        return "tts-" + node.crypto.randomBytes(8).toString("hex");
      }
    } catch (_) {}
    return "tts-" + String(Date.now()) + "-" + Math.floor(Math.random() * 100000);
  }

  function renderTtsResults() {
    var list = els.ttsResultList;
    var results = state.ttsResults || [];
    var i;
    var item;
    var row;
    var copy;
    var title;
    var meta;
    var badge;
    var metaGrid;
    var duration;
    var pathLine;
    var actions;
    if (!list) {
      return;
    }
    list.innerHTML = "";
    if (!results.length) {
      list.className = "tts-result-list empty";
      list.textContent = "생성된 TTS가 없습니다.";
      return;
    }
    list.className = "tts-result-list";
    for (i = 0; i < results.length; i += 1) {
      item = results[i];
      row = document.createElement("div");
      row.className = "tts-result-item" + (state.selectedTtsResultId === item.id ? " active" : "");
      row.dataset.ttsResultId = item.id || "";
      copy = document.createElement("div");
      copy.className = "tts-result-copy";
      badge = document.createElement("span");
      badge.className = "tts-result-badge";
      badge.textContent = "생성 파일";
      title = document.createElement("strong");
      title.textContent = item.name || libraryBaseName(item.path || "TTS");
      metaGrid = document.createElement("div");
      metaGrid.className = "tts-result-meta-grid";
      meta = document.createElement("span");
      meta.textContent = item.voiceLabel || "음성";
      duration = document.createElement("span");
      duration.className = "tts-result-duration";
      duration.textContent = item.duration ? formatSeconds(item.duration) : "길이 확인 전";
      metaGrid.appendChild(meta);
      metaGrid.appendChild(duration);
      if (item.createdAt) {
        meta = document.createElement("span");
        meta.textContent = item.createdAt.slice(0, 19).replace("T", " ");
        metaGrid.appendChild(meta);
      }
      if (item.bytes) {
        meta = document.createElement("span");
        meta.textContent = formatBytes(item.bytes);
        metaGrid.appendChild(meta);
      }
      pathLine = document.createElement("span");
      pathLine.className = "tts-result-path";
      pathLine.textContent = item.path || "";
      copy.appendChild(badge);
      copy.appendChild(title);
      copy.appendChild(metaGrid);
      copy.appendChild(pathLine);
      actions = document.createElement("div");
      actions.className = "tts-result-actions";
      actions.appendChild(ttsResultButton("듣기", previewTtsResult.bind(null, item)));
      actions.appendChild(ttsResultButton("시퀀스 추가", addTtsResultToSequence.bind(null, item)));
      actions.appendChild(ttsResultButton("Bin 가져오기", importTtsResultToProject.bind(null, item)));
      actions.appendChild(ttsResultButton("위치 열기", function (result) {
        return function () { revealPathInExplorer(result.path, setTtsStatus); };
      }(item)));
      actions.appendChild(ttsResultButton("삭제", deleteTtsResult.bind(null, item)));
      row.appendChild(copy);
      row.appendChild(actions);
      list.appendChild(row);
    }
  }

  function ttsResultButton(label, handler) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", handler);
    return button;
  }

  function isManagedTtsResultPath(filePath) {
    var root;
    var target;
    var relative;
    if (!node.available || !node.fs || !node.path || !filePath) {
      return false;
    }
    try {
      root = node.path.resolve(normalizePath(ttsOutputRoot()));
      target = node.path.resolve(normalizePath(filePath));
      relative = node.path.relative(root, target);
      return !!relative && relative.indexOf("..") !== 0 && !node.path.isAbsolute(relative);
    } catch (_) {
      return false;
    }
  }

  function safeDeleteManagedTtsResultFile(result) {
    var stat;
    if (!result || !result.path || !isManagedTtsResultPath(result.path)) {
      return { deleted: false, skipped: true, reason: "unmanaged" };
    }
    if (!node.available || !node.fs || !node.fs.existsSync(result.path)) {
      return { deleted: false, skipped: true, reason: "missing" };
    }
    try {
      stat = node.fs.statSync(result.path);
      if (!stat || !stat.isFile || !stat.isFile()) {
        return { deleted: false, skipped: true, reason: "not-file" };
      }
      node.fs.unlinkSync(result.path);
      return { deleted: true, skipped: false, reason: "" };
    } catch (error) {
      return { deleted: false, skipped: true, reason: errorMessage(error) };
    }
  }

  function deleteTtsResult(result) {
    var id = result && result.id ? String(result.id) : "";
    var targetPath = result && result.path ? normalizePath(result.path) : "";
    var deleteInfo;
    if (!id && !targetPath) {
      return;
    }
    deleteInfo = safeDeleteManagedTtsResultFile(result);
    state.ttsResults = (state.ttsResults || []).filter(function (item) {
      if (id) {
        return String(item && item.id ? item.id : "") !== id;
      }
      return normalizePath(item && item.path ? item.path : "") !== targetPath;
    });
    if (state.selectedTtsResultId === id) {
      state.selectedTtsResultId = "";
      if (els.ttsPreviewAudio) {
        try {
          els.ttsPreviewAudio.pause();
        } catch (_) {}
        els.ttsPreviewAudio.removeAttribute("src");
        try {
          els.ttsPreviewAudio.load();
        } catch (_) {}
      }
    }
    saveTtsResults();
    renderTtsResults();
    if (deleteInfo.deleted) {
      setTtsStatus("TTS 결과를 삭제했습니다.");
    } else {
      setTtsStatus("파일 삭제는 건너뛰고 목록에서 제거했습니다.");
    }
  }

  function managedTtsPythonPath() {
    return sharedManagedPythonPath();
  }

  function addTtsPythonRuntime(list, seen, command, args, label) {
    var key;
    if (!command) {
      return;
    }
    key = command + "\n" + (args || []).join(" ");
    if (seen[key]) {
      return;
    }
    seen[key] = true;
    list.push({ command: command, args: args || [], label: label || command });
  }

  function safeFirstCommandPath(commandName) {
    try {
      return firstCommandPath(commandName);
    } catch (_) {
      return "";
    }
  }

  function ttsPythonRuntimes() {
    var runtimes = [];
    var seen = {};
    var managed = managedTtsPythonPath();
    var pythonPaths;
    var i;
    addTtsPythonRuntime(runtimes, seen, managed, [], "TF agent managed TTS");
    pythonPaths = lookupCommand("python");
    for (i = 0; i < pythonPaths.length; i += 1) {
      addTtsPythonRuntime(runtimes, seen, pythonPaths[i], [], pythonPaths[i]);
    }
    addTtsPythonRuntime(runtimes, seen, safeFirstCommandPath("python3"), [], "python3");
    addTtsPythonRuntime(runtimes, seen, safeFirstCommandPath("python"), [], "python");
    return runtimes;
  }

  function ttsInstallScriptPath() {
    var candidates = [];
    var root = state.extensionRoot || normalizePath(extensionRootPath());
    var locationPath;
    var i;
    if (root) {
      candidates.push(node.path.join(root, "install-supertone3-tts.ps1"));
    }
    try {
      locationPath = normalizePath(window.location && window.location.pathname ? window.location.pathname : "");
      if (locationPath) {
        candidates.push(node.path.join(node.path.dirname(node.path.dirname(locationPath)), "install-supertone3-tts.ps1"));
      }
    } catch (_) {}
    for (i = 0; i < candidates.length; i += 1) {
      if (candidates[i] && node.fs.existsSync(candidates[i])) {
        return candidates[i];
      }
    }
    return "";
  }

  function detectTtsEngine() {
    var smiName = "nvidia-smi";
    var providerPackage = "onnxruntime-gpu";
    var smiPath;
    var runtimes;
    var runtime;
    var code;
    var output;
    var probe;
    var errors = [];
    var i;
    if (!node.available || !node.childProcess || !node.fs || !node.path) {
      return { ready: false, gpu: false, python: "", error: "CEP Node 연동을 사용할 수 없습니다." };
    }
    smiPath = firstNvidiaSmiPath() || safeFirstCommandPath(smiName);
    if (!smiPath) {
      return { ready: false, gpu: false, python: "", error: "NVIDIA 장치를 확인하지 못했습니다. " + smiName + " 실행 상태를 확인하세요." };
    }
    runtimes = ttsPythonRuntimes();
    if (!runtimes.length) {
      return { ready: false, gpu: true, python: "", nvidiaSmi: smiPath, error: "Python 실행 파일을 찾지 못했습니다. Python 설치 후 설치/복구를 실행하세요." };
    }
    code = [
      "import json",
      "data={'ok':False,'providers':[],'package':'" + providerPackage + "'}",
      "try:",
      " import torch",
      " if not torch.cuda.is_available():",
      "  raise RuntimeError('PyTorch CUDA runtime is not available')",
      " import supertonic",
      " import onnxruntime",
      " import contextlib, io",
      " with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):",
      "  try: onnxruntime.preload_dlls()",
      "  except Exception: pass",
      " data['providers']=onnxruntime.get_available_providers()",
      " data['ok']='CUDAExecutionProvider' in data['providers']",
      "except Exception as exc:",
      " data['error']=str(exc)",
      "print(json.dumps(data, ensure_ascii=False))"
    ].join("\n");
    for (i = 0; i < runtimes.length; i += 1) {
      runtime = runtimes[i];
      try {
        output = commandOutput(runtime.command, runtime.args.concat(["-c", code]), 12000);
        probe = parseTtsEngineProbe(output);
        if (probe && probe.ok) {
          return {
            ready: true,
            gpu: true,
            python: runtime.command,
            pythonArgs: runtime.args,
            label: runtime.label,
            nvidiaSmi: smiPath,
            providers: probe.providers || [],
            package: providerPackage
          };
        }
        errors.push(runtime.label + ": " + providerPackage + " CUDAExecutionProvider 없음" + (probe && probe.error ? " / " + probe.error : ""));
      } catch (error) {
        errors.push(runtime.label + ": " + errorMessage(error));
      }
    }
    return {
      ready: false,
      gpu: true,
      python: runtimes[0].command,
      pythonArgs: runtimes[0].args,
      nvidiaSmi: smiPath,
      error: "TTS GPU 실행 환경을 찾지 못했습니다. 설치/복구를 실행하세요. " + errors.slice(0, 3).join(" / ")
    };
  }

  async function detectTtsEngineAsync() {
    var smiName = "nvidia-smi";
    var providerPackage = "onnxruntime-gpu";
    var smiPath;
    var runtimes;
    var runtime;
    var code;
    var output;
    var probe;
    var errors = [];
    var i;
    if (!node.available || !node.childProcess || !node.fs || !node.path) {
      return { ready: false, gpu: false, python: "", error: "CEP Node integration is unavailable." };
    }
    smiPath = firstNvidiaSmiPath() || safeFirstCommandPath(smiName);
    if (!smiPath) {
      return { ready: false, gpu: false, python: "", error: "NVIDIA GPU was not detected. Check nvidia-smi and the NVIDIA driver." };
    }
    runtimes = ttsPythonRuntimes();
    if (!runtimes.length) {
      return { ready: false, gpu: true, python: "", nvidiaSmi: smiPath, error: "Python runtime was not found. Install Python, then run install/repair." };
    }
    code = [
      "import json",
      "data={'ok':False,'providers':[],'package':'" + providerPackage + "'}",
      "try:",
      " import torch",
      " if not torch.cuda.is_available():",
      "  raise RuntimeError('PyTorch CUDA runtime is not available')",
      " import supertonic",
      " import onnxruntime",
      " import contextlib, io",
      " with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):",
      "  try: onnxruntime.preload_dlls()",
      "  except Exception: pass",
      " data['providers']=onnxruntime.get_available_providers()",
      " data['ok']='CUDAExecutionProvider' in data['providers']",
      "except Exception as exc:",
      " data['error']=str(exc)",
      "print(json.dumps(data, ensure_ascii=False))"
    ].join("\n");
    for (i = 0; i < runtimes.length; i += 1) {
      runtime = runtimes[i];
      try {
        output = await commandOutputAsync(runtime.command, runtime.args.concat(["-c", code]), 12000);
        probe = parseTtsEngineProbe(output);
        if (probe && probe.ok) {
          return {
            ready: true,
            gpu: true,
            python: runtime.command,
            pythonArgs: runtime.args,
            label: runtime.label,
            nvidiaSmi: smiPath,
            providers: probe.providers || [],
            package: providerPackage
          };
        }
        errors.push(runtime.label + ": missing " + providerPackage + " CUDAExecutionProvider" + (probe && probe.error ? " / " + probe.error : ""));
      } catch (error) {
        errors.push(runtime.label + ": " + errorMessage(error));
      }
    }
    return {
      ready: false,
      gpu: true,
      python: runtimes[0].command,
      pythonArgs: runtimes[0].args,
      nvidiaSmi: smiPath,
      error: "TTS GPU runtime was not found. Run install/repair. " + errors.slice(0, 3).join(" / ")
    };
  }

  function parseTtsEngineProbe(text) {
    try {
      return JSON.parse(trimText(text));
    } catch (_) {
      return { ok: false, error: lastUsefulLine(text) || "점검 결과를 읽지 못했습니다." };
    }
  }

  async function refreshTtsEngineStatus() {
    var engine;
    if (state.ttsBusy) {
      setTtsStatus("다른 TTS 작업이 진행 중입니다. 잠시 후 다시 확인하세요.", true);
      return;
    }
    setTtsBusy(true);
    setTtsEngineStatus("TTS 엔진과 GPU 상태를 확인하는 중입니다.");
    setTtsStatus("Python, TTS 엔진, onnxruntime-gpu, NVIDIA 상태를 확인하는 중입니다.");
    try {
      await delay(30);
      engine = await detectTtsEngineAsync();
      state.ttsEngine = engine;
      if (engine && engine.ready) {
        setTtsEngineStatus("TTS 엔진 준비됨 · GPU 전용 · " + (engine.providers || []).join(", "));
        setTtsStatus("TTS 생성 준비 완료. 결과는 " + ttsOutputRoot() + " 에 저장됩니다.");
      } else {
        setTtsEngineStatus("TTS 엔진 준비 필요", true);
        setTtsStatus(engine && engine.error ? engine.error : "TTS 엔진 상태를 확인하지 못했습니다.", true);
      }
    } catch (error) {
      state.ttsEngine = { ready: false, error: errorMessage(error) };
      setTtsEngineStatus("TTS 엔진 상태 확인 실패", true);
      setTtsStatus("TTS 엔진 상태 확인 실패: " + errorMessage(error), true);
    } finally {
      setTtsBusy(false);
    }
  }

  function runTtsInstaller(scriptPath) {
    return new Promise(function (resolve, reject) {
      var powershell = process.platform === "win32" ? "powershell.exe" : "pwsh";
      var args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath];
      var child;
      var output = "";
      var timer;
      var done = false;
      try {
        child = node.childProcess.spawn(powershell, args, { windowsHide: true });
      } catch (error) {
        reject(error);
        return;
      }
      state.ttsInstallProcess = child;
      timer = setTimeout(function () {
        if (done) {
          return;
        }
        done = true;
        try {
          child.kill();
        } catch (_) {}
        reject(new Error("TTS 설치 시간이 초과되었습니다."));
      }, TTS_INSTALL_TIMEOUT_MS);
    function handleChunk(chunk) {
      var line;
      output = appendLimitedText(output, chunk, 2 * 1024 * 1024);
      line = lastUsefulLine(output);
      if (line) {
        setTtsStatus("설치 중: " + line);
        setTtsProgress(36, "자동 설치/복구 중: " + line);
      }
    }
      if (child.stdout) {
        child.stdout.on("data", handleChunk);
      }
      if (child.stderr) {
        child.stderr.on("data", handleChunk);
      }
      child.on("error", function (error) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        reject(error);
      });
      child.on("close", function (code) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        if (code !== 0) {
          reject(new Error("TTS 설치 스크립트가 종료 코드 " + code + "로 종료되었습니다.\n" + tailText(output, 4000)));
          return;
        }
        resolve(output);
      });
    });
  }

  async function installTtsEngineFromPanel() {
    var scriptPath;
    if (state.ttsBusy) {
      return;
    }
    setTtsBusy(true);
    setTtsProgress(8, "TTS 엔진 설치/복구 준비 중");
    setTtsStatus("TTS 엔진 설치/복구 스크립트를 준비하는 중입니다.");
    try {
      requireAudioAnalyzer();
      scriptPath = ttsInstallScriptPath();
      if (!scriptPath) {
        throw new Error("install-supertone3-tts.ps1 파일을 찾지 못했습니다.");
      }
      setTtsStatus("Python 확인, 공용 venv 생성, pip 업그레이드, PyTorch CUDA 12.6, TTS 엔진, onnxruntime-gpu, NVIDIA 검증 순서로 자동 세팅합니다.");
      await runTtsInstaller(scriptPath);
      state.ttsEngine = null;
      setTtsProgress(88, "설치 완료, 엔진 상태 재확인 중");
      setTtsStatus("TTS 설치 완료. 엔진 상태를 다시 확인합니다.");
      await refreshTtsEngineStatus();
      setTtsProgress(100, "TTS 엔진 설치/복구 완료");
    } catch (error) {
      setTtsProgress(100, "TTS 엔진 설치/복구 실패");
      setTtsStatus("TTS 엔진 설치/복구 실패: " + errorMessage(error) + " Python, TTS 엔진 설치 권한, NVIDIA 드라이버를 확인하세요.", true);
    } finally {
      state.ttsInstallProcess = null;
      setTtsBusy(false);
    }
  }

  async function ensureTtsEngineReadyForGeneration() {
    var engine = state.ttsEngine && state.ttsEngine.ready ? state.ttsEngine : await detectTtsEngineAsync();
    var scriptPath;
    if (engine && engine.ready) {
      state.ttsEngine = engine;
      return engine;
    }
    scriptPath = ttsInstallScriptPath();
    if (!scriptPath) {
      throw new Error("TTS 엔진 설치 스크립트를 찾지 못했습니다. TF agent를 다시 설치해 주세요.");
    }
    setTtsStatus("첫 사용 세팅을 자동으로 진행합니다. Python, 공용 venv, PyTorch CUDA 12.6, TTS 엔진, GPU 실행을 확인합니다.");
    await runTtsInstaller(scriptPath);
    engine = await detectTtsEngineAsync();
    state.ttsEngine = engine;
    if (!engine || !engine.ready) {
      throw new Error(engine && engine.error ? engine.error : "TTS 엔진 자동 세팅 후에도 GPU 실행 환경을 확인하지 못했습니다.");
    }
    setTtsEngineStatus("TTS 엔진 준비됨 · GPU 전용 · " + (engine.providers || []).join(", "));
    return engine;
  }

  function buildTtsPayload() {
    var text = trimText(els.ttsScriptInput ? els.ttsScriptInput.value : "");
    var normalizedText = normalizeTtsScriptForGeneration(text);
    var voice = selectedTtsVoice();
    return {
      text: normalizedText,
      originalText: text,
      normalizedScript: normalizedText,
      autoNormalize: isTtsAutoNormalizeEnabled(),
      voiceId: voice.voiceId,
      voiceLabel: voice.label,
      language: "ko",
      outputPath: uniqueTtsOutputPath(voice.label, false),
      settings: {
        speed: TTS_FIXED_SPEED,
        steps: TTS_FIXED_QUALITY_STEPS
      },
      gpuOnly: TTS_GPU_ONLY
    };
  }

  function buildTtsSamplePayload(voiceId) {
    var voice = ttsVoiceById(voiceId || state.selectedTtsVoiceId);
    return {
      text: voice.sampleText,
      voiceId: voice.voiceId,
      voiceLabel: voice.label,
      language: "ko",
      outputPath: ttsSamplePath(voice.voiceId),
      settings: {
        sample: true,
        speed: TTS_FIXED_SPEED,
        steps: TTS_FIXED_QUALITY_STEPS
      },
      gpuOnly: TTS_GPU_ONLY
    };
  }

  function ttsAdapterCode() {
    return [
      "import json, os, sys",
      "payload_path = sys.argv[1]",
      "payload = json.load(open(payload_path, 'r', encoding='utf-8'))",
      "out = payload.get('outputPath') or ''",
      "voice = payload.get('voiceId') or 'F1'",
      "text = payload.get('text') or ''",
      "settings = payload.get('settings') or {}",
      "speed = 1.0",
      "steps = 8",
      "is_sample = bool(settings.get('sample'))",
      "if not text.strip(): raise RuntimeError('TTS text is empty')",
      "try:",
      " import torch",
      " if not torch.cuda.is_available(): raise RuntimeError('PyTorch CUDA runtime is not available')",
      "except Exception as exc:",
      " raise RuntimeError('GPU runtime check failed: %s' % exc)",
      "try:",
      " import onnxruntime as ort",
      " import contextlib, io",
      " ort.set_default_logger_severity(3)",
      " with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):",
      "  try: ort.preload_dlls()",
      "  except Exception: pass",
      " providers = ort.get_available_providers()",
      " if 'CUDAExecutionProvider' not in providers: raise RuntimeError('CUDAExecutionProvider not available')",
      "except Exception as exc:",
      " raise RuntimeError('GPU provider check failed: %s' % exc)",
      "try:",
      " import supertonic.loader as loader",
      " loader.DEFAULT_ONNX_PROVIDERS = ['CUDAExecutionProvider']",
      " from supertonic import TTS",
      "except Exception as exc:",
      " raise RuntimeError('TTS package is not importable: %s' % exc)",
      "try:",
      " os.makedirs(os.path.dirname(out), exist_ok=True)",
      " tts = TTS(model='supertonic-3')",
      " sessions = [tts.model.dp_ort, tts.model.text_enc_ort, tts.model.vector_est_ort, tts.model.vocoder_ort]",
      " session_providers = [sess.get_providers() for sess in sessions]",
      " if not all('CUDAExecutionProvider' in item for item in session_providers):",
      "  raise RuntimeError('TTS model did not bind every session to CUDAExecutionProvider: %s' % session_providers)",
      " style = tts.get_voice_style(voice)",
      " wav, duration = tts.synthesize(text, voice_style=style, total_steps=steps, speed=speed, lang='ko')",
      " duration_value = float(duration[0]) if hasattr(duration, '__len__') else float(duration)",
      " if is_sample:",
      "  import numpy as np",
      "  audio = np.asarray(wav).squeeze()",
      "  if audio.shape[0] > 0:",
      "   limit = max(float(np.max(np.abs(audio))) * 0.01, 0.006)",
      "   active = np.where(np.abs(audio) > limit)[0]",
      "   if active.size:",
      "    end = min(audio.shape[0], int(active[-1]) + int(tts.sample_rate * 0.12))",
      "    audio = audio[:end]",
      "  wav = audio",
      "  duration_value = float(audio.shape[0]) / float(tts.sample_rate) if getattr(audio, 'shape', [0])[0] else 0.0",
      " tts.save_audio(wav, out)",
      " print(json.dumps({'ok': True, 'path': out, 'bytes': os.path.getsize(out), 'duration': duration_value, 'providers': session_providers}, ensure_ascii=False))",
      "except Exception as exc:",
      " raise RuntimeError('TTS 음성 생성 실패: %s' % exc)"
    ].join("\n");
  }

  function isUsableTtsOutputFile(filePath) {
    var fd = null;
    var buffer;
    var header;
    if (!filePath || !node.available || !node.fs || !node.fs.existsSync(filePath)) {
      return false;
    }
    try {
      if (node.fs.statSync(filePath).size <= 44) {
        return false;
      }
      if (!node.Buffer || !node.Buffer.alloc) {
        return true;
      }
      buffer = node.Buffer.alloc(12);
      fd = node.fs.openSync(filePath, "r");
      node.fs.readSync(fd, buffer, 0, 12, 0);
      node.fs.closeSync(fd);
      fd = null;
      header = buffer.toString("ascii");
      return header.slice(0, 4) === "RIFF" && header.slice(8, 12) === "WAVE";
    } catch (_) {
      if (fd !== null) {
        try {
          node.fs.closeSync(fd);
        } catch (__) {}
      }
      return false;
    }
  }

  async function runGpuTts(payload) {
    var engine;
    var payloadPath;
    var result;
    var parsed;
    engine = await ensureTtsEngineReadyForGeneration();
    node.fs.mkdirSync(node.path.dirname(payload.outputPath), { recursive: true });
    payloadPath = node.path.join(node.path.dirname(payload.outputPath), "payload-" + createTtsResultId() + ".json");
    node.fs.writeFileSync(payloadPath, JSON.stringify(payload, null, 2), "utf8");
    try {
      try {
        result = await runProcess(engine.python, (engine.pythonArgs || []).concat(["-c", ttsAdapterCode(), payloadPath]), {
          cwd: ttsEngineRoot() || undefined,
          softTimeoutMs: TTS_GENERATE_TIMEOUT_MS,
          timeoutMs: TTS_GENERATE_HARD_TIMEOUT_MS,
          env: { PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" },
          onSoftTimeout: function () {
            setTtsProgress(88, "GPU 음성 생성이 오래 걸립니다");
            setTtsStatus("TTS 생성이 예상보다 오래 걸리고 있습니다. PC 성능과 대사 길이에 따라 프로세스를 유지한 채 결과 wav를 기다립니다.");
          }
        });
      } catch (error) {
        if (!isUsableTtsOutputFile(payload.outputPath)) {
          throw error;
        }
        result = { stdout: "", stderr: errorMessage(error), code: null, outputRecoveredAfterTimeout: true };
        setTtsStatus("TTS 프로세스 응답은 늦었지만 생성된 wav 파일을 확인해 결과로 복구했습니다.");
      }
    } finally {
      try {
        node.fs.unlinkSync(payloadPath);
      } catch (_) {}
    }
    if (!isUsableTtsOutputFile(payload.outputPath)) {
      throw new Error("TTS 실행 후 출력 wav 파일을 확인하지 못했습니다. " + tailText(result.stderr || result.stdout, 1200));
    }
    try {
      parsed = JSON.parse(trimText(result.stdout));
    } catch (_) {
      parsed = {};
    }
    return parsed;
  }

  function ttsResultFromPayload(payload, adapterResult, isSample) {
    var stat = node.fs.statSync(payload.outputPath);
    return {
      id: createTtsResultId(),
      name: libraryBaseName(payload.outputPath),
      path: payload.outputPath,
      voiceId: payload.voiceId,
      voiceLabel: payload.voiceLabel,
      language: payload.language,
      bytes: stat.size || (adapterResult && adapterResult.bytes) || 0,
      duration: Number((adapterResult && adapterResult.duration) || 0),
      createdAt: new Date().toISOString(),
      sample: !!isSample,
      status: "ready"
    };
  }

  async function generateTtsWithPayload(payload, isSample) {
    var adapterResult;
    var result;
    if (!payload || !trimText(payload.text)) {
      throw new Error("대사를 입력하세요.");
    }
    if (!payload.gpuOnly) {
      throw new Error("TTS는 GPU 전용으로만 실행됩니다.");
    }
    adapterResult = await runGpuTts(payload);
    result = ttsResultFromPayload(payload, adapterResult, isSample);
    if (!isSample) {
      state.ttsResults = [result].concat(state.ttsResults || []).slice(0, 80);
      state.selectedTtsResultId = result.id;
      saveTtsResults();
      renderTtsResults();
      previewTtsResult(result);
    } else {
      previewFixedTtsVoiceSample(ttsVoiceById(payload.voiceId), result.path);
    }
    return result;
  }

  async function generateRemoteTtsFromInput(retryContext) {
    var provider = state.ttsProvider;
    var voiceId = retryContext ? retryContext.voice.id : state.ttsSelectedRemoteVoices[provider];
    var voice = retryContext ? retryContext.voice : (state.ttsRemoteCatalogs[provider] || []).find(function (item) { return item.id === voiceId; });
    var text = retryContext ? retryContext.payload.text : normalizeTtsScriptForGeneration(trimText(els.ttsScriptInput ? els.ttsScriptInput.value : ""));
    var payload;
    var envelope;
    var result;
    if (state.ttsBusy) return;
    if (!voice) { setTtsStatus("먼저 음성을 선택하세요.", true); return; }
    if (!text) { setTtsStatus("대사를 입력하세요.", true); return; }
    payload = retryContext ? retryContext.payload : buildRemoteTtsGenerationPayload(provider, voice, text);
    if (!retryContext) payload.output_path = "tts-" + safeTtsFilePart(voice.label) + "-" + Date.now() + (provider === "typecast" ? ".wav" : ".mp3");
    setTtsBusy(true); setTtsSubtab("generate"); setTtsStatus("TTS를 생성하는 중입니다: " + voice.label); setTtsProgress(20, "클라우드 TTS 생성 중");
    try {
      envelope = await generateRemoteProviderWithExplicitSave(remoteTtsProviderClient(), provider, voice, payload);
      if (!envelope || envelope.cancelled) return;
      validateRemoteTtsGenerationResult(provider, envelope);
      result = { id: createTtsResultId(), name: libraryBaseName(envelope.result.path), path: envelope.result.path, provider: provider, voiceId: voice.id, voiceLabel: voice.label, language: voice.language, bytes: Number(envelope.result.bytes || 0), duration: 0, createdAt: new Date().toISOString(), sample: false, status: "ready", extension: provider === "typecast" ? "wav" : "mp3", mime: provider === "typecast" ? "audio/wav" : "audio/mpeg", options: payload };
      state.ttsResults = [result].concat(state.ttsResults || []).slice(0, 80); state.selectedTtsResultId = result.id; saveTtsResults(); renderTtsResults(); previewTtsResult(result); setTtsSubtab("results"); setTtsProgress(100, "TTS 생성 완료"); setTtsStatus("TTS 생성 완료: " + result.name);
    } catch (error) {
      if (error.code !== "REQUEST_CANCELLED") setTtsStatus("TTS 생성 실패: " + errorMessage(error), true);
      setTtsProgress(100, error.code === "REQUEST_CANCELLED" ? "요청 취소" : "TTS 생성 실패");
    } finally {
      setTtsBusy(false);
    }
  }

  function buildRemoteTtsGenerationPayload(provider, voice, text) {
    var payload = {};
    payload.voice_id = voice.id;
    payload.voice_name = voice.label;
    payload.source = voice.source || provider;
    payload.public_owner_id = voice.publicOwnerId || null;
    payload.text = text;
    if (provider === "typecast") {
      payload.speed = Number(els.ttsTypecastSpeedInput && els.ttsTypecastSpeedInput.value || 1);
      payload.pitch = Number(els.ttsTypecastPitchInput && els.ttsTypecastPitchInput.value || 0);
      payload.emotion_preset = String(els.ttsTypecastEmotionInput && els.ttsTypecastEmotionInput.value || "normal");
      payload.emotion_type = String(els.ttsTypecastEmotionTypeInput && els.ttsTypecastEmotionTypeInput.value || "preset");
      payload.emotion_intensity = Number(els.ttsTypecastEmotionIntensityInput && els.ttsTypecastEmotionIntensityInput.value || 1);
      payload.output_format = "wav"; payload.split_max_chars = Number(els.ttsTypecastSplitCharsInput && els.ttsTypecastSplitCharsInput.value || 400);
      payload.model = voice.models && voice.models.length ? voice.models[0] : "ssfm-v21";
    } else {
      payload.speed = Number(els.ttsElevenSpeedInput && els.ttsElevenSpeedInput.value || 1); payload.stability = Number(els.ttsElevenStabilityInput && els.ttsElevenStabilityInput.value || .5); payload.similarity = Number(els.ttsElevenSimilarityInput && els.ttsElevenSimilarityInput.value || .75);
      payload.style = Number(els.ttsElevenStyleInput && els.ttsElevenStyleInput.value || 0); payload.speaker_boost = !els.ttsElevenSpeakerBoostInput || els.ttsElevenSpeakerBoostInput.checked; payload.normalization = String(els.ttsElevenNormalizationInput && els.ttsElevenNormalizationInput.value || "auto"); payload.model = String(els.ttsElevenModelInput && els.ttsElevenModelInput.value || "eleven_multilingual_v2"); payload.output_format = String(els.ttsElevenOutputFormatInput && els.ttsElevenOutputFormatInput.value || "mp3_44100_128");
    }
    return payload;
  }

  async function generateRemoteProviderWithExplicitSave(client, provider, voice, payload) {
    try {
      return await client.generate(provider, payload);
    } catch (error) {
      if (provider !== "elevenlabs" || voice.source !== "shared" || error.code !== "SHARED_VOICE_SAVE_REQUIRED") throw error;
      state.ttsPendingSharedSave = { voice: voice, payload: payload };
      setTtsSubtab("generate");
      setTtsStatus("이 공유 음성은 ElevenLabs 내 음성에 저장한 뒤 생성할 수 있습니다.");
      return null;
    }
  }

  function buildSavedSharedVoiceRetry(pending, savedVoiceId) {
    return {
      voice: Object.assign({}, pending.voice, {
        id: savedVoiceId,
        source: "saved",
        publicOwnerId: null
      }),
      payload: Object.assign({}, pending.payload, {
        voice_id: savedVoiceId,
        source: "saved",
        public_owner_id: null
      })
    };
  }

  async function resumeTtsAfterExplicitSharedSave() {
    var pending = state.ttsPendingSharedSave;
    var saved;
    var retry;
    if (!pending || state.ttsBusy) return;
    clearTtsPendingSharedSave();
    setTtsBusy(true);
    try {
      saved = await remoteTtsProviderClient().saveShared("elevenlabs", { voice_id: pending.voice.id, public_owner_id: pending.voice.publicOwnerId, new_name: pending.voice.label });
      if (!saved || saved.cancelled || !saved.result || !saved.result.voice_id) throw new Error("공유 음성 저장 결과가 올바르지 않습니다.");
      retry = buildSavedSharedVoiceRetry(pending, saved.result.voice_id);
      state.ttsSelectedRemoteVoices.elevenlabs = saved.result.voice_id;
      setTtsBusy(false);
      await generateRemoteTtsFromInput(retry);
    } catch (error) {
      clearTtsPendingSharedSave();
      setTtsStatus("공유 음성 저장 실패: " + errorMessage(error), true);
    } finally {
      setTtsBusy(false);
    }
  }

  function isUsableRemoteTtsOutputFile(provider, filePath) {
    var buffer;
    if (!filePath || !node.available || !node.fs || !node.fs.existsSync(filePath)) return false;
    try {
      if (!node.fs.statSync(filePath).isFile() || node.fs.statSync(filePath).size < 16) return false;
      buffer = node.fs.readFileSync(filePath, { encoding: null, flag: "r" }).slice(0, 12);
      if (provider === "typecast") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE";
      return buffer.toString("ascii", 0, 3) === "ID3" || (buffer[0] === 255 && (buffer[1] & 224) === 224);
    } catch (_) { return false; }
  }

  function validateRemoteTtsGenerationResult(provider, envelope) {
    if (!envelope || !envelope.result || envelope.result.provider !== provider || !isUsableRemoteTtsOutputFile(provider, envelope.result.path)) {
      throw new Error("공급자가 올바른 오디오 결과를 반환하지 않았습니다.");
    }
  }

  async function generateTtsFromInput() {
    var payload;
    var result;
    var progress;
    if (state.ttsBusy) {
      return;
    }
    if (state.ttsProvider !== "supertonic") {
      await generateRemoteTtsFromInput();
      return;
    }
    setTtsBusy(true);
    setTtsSubtab("generate");
    setTtsProgress(8, "대사 호흡 정리 중");
    setTtsStatus("TTS 생성 준비 중입니다.");
    try {
      payload = buildTtsPayload();
      updateTtsNormalizedPreview();
      setTtsProgress(18, "GPU TTS 엔진 확인 중");
      setTtsStatus("TTS를 생성하는 중입니다: " + payload.voiceLabel);
      progress = createTtsProgressPump(24, 88, "GPU 음성 생성 중: " + payload.voiceLabel);
      result = await generateTtsWithPayload(payload, false);
      progress.stop(94, "결과 파일 저장 및 목록 갱신 중");
      setTtsSubtab("results");
      state.ttsResultsAutoRevealed = true;
      setTtsProgress(100, "TTS 생성 완료");
      setTtsStatus("TTS 생성 완료: " + result.name);
    } catch (error) {
      if (progress) {
        progress.stop(null, "TTS 생성 실패");
      } else {
        setTtsProgress(100, "TTS 생성 실패");
      }
      setTtsStatus("TTS 생성 실패: " + errorMessage(error), true);
    } finally {
      setTtsBusy(false);
    }
  }

  async function previewTtsVoiceSample(voiceId) {
    var payload;
    var voice;
    var samplePath;
    var result;
    var progress;
    if (state.ttsBusy) {
      return;
    }
    setTtsBusy(true);
    setTtsSubtab("voice");
    setTtsProgress(10, "샘플 음성 준비 중");
    setTtsStatus("샘플 음성을 준비하는 중입니다.");
    try {
      voice = ttsVoiceById(voiceId);
      samplePath = ttsSamplePath(voice.voiceId);
      if (node.fs.existsSync(samplePath) && node.fs.statSync(samplePath).size > 44) {
        previewFixedTtsVoiceSample(voice, samplePath);
        setTtsProgress(100, "샘플 재생 준비 완료");
        return;
      }
      payload = buildTtsSamplePayload(voice.voiceId);
      payload.outputPath = samplePath;
      progress = createTtsProgressPump(24, 88, "GPU 샘플 생성 중: " + voice.label);
      result = await generateTtsWithPayload(payload, true);
      progress.stop(100, "샘플 생성 완료");
      setTtsStatus("샘플 생성 완료: " + result.voiceLabel);
    } catch (error) {
      if (progress) {
        progress.stop(null, "샘플 생성 실패");
      } else {
        setTtsProgress(100, "샘플 생성 실패");
      }
      setTtsStatus("샘플 음성 생성 실패: " + errorMessage(error), true);
    } finally {
      setTtsBusy(false);
    }
  }

  function previewFixedTtsVoiceSample(voice, samplePath) {
    state.selectedTtsResultId = "";
    if (els.ttsPreviewAudio) {
      els.ttsPreviewAudio.src = localFileUrl(samplePath);
      try {
        els.ttsPreviewAudio.play();
      } catch (_) {}
    }
    renderTtsResults();
    setTtsStatus("샘플 미리듣기: " + (voice && voice.label ? voice.label : "음성"));
  }

  function previewTtsResult(result) {
    if (!result || !result.path) {
      return;
    }
    state.selectedTtsResultId = result.id || "";
    if (els.ttsPreviewAudio) {
      els.ttsPreviewAudio.src = localFileUrl(result.path);
      try {
        els.ttsPreviewAudio.play();
      } catch (_) {}
    }
    renderTtsResults();
    setTtsStatus("미리듣기: " + (result.name || libraryBaseName(result.path)));
  }

  function ttsPremierePayload(result) {
    return {
      path: result.path,
      name: result.name || libraryBaseName(result.path),
      assetType: "audio",
      extension: result.extension || (/\.mp3$/i.test(result.path || "") ? "mp3" : "wav"),
      binName: TTS_BIN_NAME,
      importAsStills: false,
      mode: "insert",
      preferEmptyAudioTrack: true,
      requireEmptyAudioTrack: true,
      avoidOverwrite: true,
      durationSeconds: Number(result.duration || 0),
      videoTrackIndex: 0
    };
  }

  async function importTtsResultToProject(result) {
    var raw;
    var parsed;
    if (!result || !result.path) {
      return;
    }
    if (state.hostPremiere === false) {
      setTtsStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    setTtsStatus("TTS 파일을 프로젝트 Bin으로 가져오는 중입니다.");
    try {
      raw = await hostJsonCall("importTtsAsset", ttsPremierePayload(result), HOST_ACTION_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      if (!parsed || !parsed.ok) {
        throw new Error(parsed && parsed.error ? parsed.error : "프로젝트 가져오기에 실패했습니다.");
      }
      setTtsStatus("프로젝트 Bin 가져오기 완료: " + (parsed.data.binName || TTS_BIN_NAME));
    } catch (error) {
      setTtsStatus("프로젝트 가져오기 실패: " + errorMessage(error), true);
    }
  }

  async function addTtsResultToSequence(result) {
    var raw;
    var parsed;
    if (!result || !result.path) {
      return;
    }
    if (state.hostPremiere === false) {
      setTtsStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    setTtsStatus("TTS 파일을 활성 시퀀스에 추가하는 중입니다.");
    try {
      raw = await hostJsonCall("addTtsAssetToTimeline", ttsPremierePayload(result), LIBRARY_TIMELINE_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      if (!parsed || !parsed.ok) {
        throw new Error(parsed && parsed.error ? parsed.error : "시퀀스 추가에 실패했습니다.");
      }
      setTtsStatus("시퀀스 추가 완료: " + (parsed.data.sequenceName || "활성 시퀀스"));
    } catch (error) {
      setTtsStatus("시퀀스 추가 실패: " + errorMessage(error), true);
    }
  }

  function subtitleSequenceKeyFromParts(source) {
    var data = source || {};
    var sequenceID = trimText(data.sequenceID || data.id || "");
    var name = trimText(data.sequenceName || data.name || "");
    var timebase = trimText(data.sequenceTimebase || data.timebase || "");
    var zeroPoint = trimText(data.sequenceZeroPoint !== undefined ? data.sequenceZeroPoint : data.zeroPoint);
    var end = trimText(data.sequenceEnd !== undefined ? data.sequenceEnd : data.end);
    if (sequenceID) {
      return "id:" + sequenceID;
    }
    if (!name && !timebase && !zeroPoint && !end) {
      return "";
    }
    return "seq:" + name + "|timebase:" + timebase + "|zero:" + zeroPoint + "|end:" + end;
  }

  function subtitleSequenceKeyFromContext(context) {
    var sequence = context && context.activeSequence ? context.activeSequence : null;
    return sequence ? subtitleSequenceKeyFromParts(sequence) : "";
  }

  function subtitleSequenceKeyFromTarget(target) {
    return trimText(target && target.sequenceKey ? target.sequenceKey : "") || subtitleSequenceKeyFromParts(target || {});
  }

  function subtitleSequenceKeyFromRangeResult(data) {
    var source = data || {};
    if (source.sequenceKey) {
      return trimText(source.sequenceKey);
    }
    if (source.targets && source.targets.length) {
      return subtitleSequenceKeyFromTarget(source.targets[0]);
    }
    return subtitleSequenceKeyFromParts(source);
  }

  function applySubtitleSequenceIdentityToTargets(targets, sequenceData) {
    var list = targets || [];
    var key = subtitleSequenceKeyFromRangeResult(sequenceData || {});
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (!list[i].sequenceKey && key) {
        list[i].sequenceKey = key;
      }
      if (!list[i].sequenceID && sequenceData && sequenceData.sequenceID) {
        list[i].sequenceID = sequenceData.sequenceID;
      }
      if (!list[i].sequenceName && sequenceData && sequenceData.sequenceName) {
        list[i].sequenceName = sequenceData.sequenceName;
      }
      if (!list[i].sequenceTimebase && sequenceData && sequenceData.sequenceTimebase) {
        list[i].sequenceTimebase = sequenceData.sequenceTimebase;
      }
      if (list[i].sequenceZeroPoint === undefined && sequenceData && sequenceData.sequenceZeroPoint !== undefined) {
        list[i].sequenceZeroPoint = sequenceData.sequenceZeroPoint;
      }
      if (list[i].sequenceEnd === undefined && sequenceData && sequenceData.sequenceEnd !== undefined) {
        list[i].sequenceEnd = sequenceData.sequenceEnd;
      }
    }
    return list;
  }

  function subtitleTargetMatchesCurrentSequence(target, context) {
    var targetKey = subtitleSequenceKeyFromTarget(target);
    var currentKey = subtitleSequenceKeyFromContext(context);
    return !targetKey || !currentKey || targetKey === currentKey;
  }

  function legacyClearSubtitleTargetsForSequenceChange() {
    state.subtitleTargets = [];
    state.subtitleDefaultTargetIds = [];
    state.subtitleTargetSequenceKey = "";
    renderSubtitleSources([], []);
  }

  async function legacyEnsureCurrentSubtitleTargets(options) {
    var settings = options || {};
    var context = await fetchSubtitleProjectContext();
    var currentKey = subtitleSequenceKeyFromContext(context);
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    if (state.subtitleTargets.length && state.subtitleTargetSequenceKey && currentKey && state.subtitleTargetSequenceKey !== currentKey) {
      clearSubtitleTargetsForSequenceChange();
      setSubtitleStatus("활성 시퀀스가 바뀌어 자막 구간을 다시 불러옵니다.");
      await refreshSubtitleSources(settings);
    } else if (!state.subtitleTargets.length) {
      await refreshSubtitleSources(settings);
    }
    return context;
  }

  async function legacyEnsureFreshSubtitleTargetsForAction(actionLabel) {
    var label = trimText(actionLabel || "자막 작업");
    var targets;
    var context;
    var target;
    setSubtitleStage("target", 10, label + " 대상 구간 새로고침 중", { indeterminate: true });
    setSubtitleStatus("현재 타임라인 선택/중첩 구간을 다시 확인하는 중입니다.");
    targets = await refreshSubtitleSources({
      allowDuringSubtitleBusy: true,
      force: true,
      actionLabel: label
    });
    if (!targets || !targets.length) {
      throw new Error(label + " 전에 최신 타임라인 구간을 확인하지 못했습니다. 이전 구간으로 진행하지 않았습니다. 타임라인에서 선택 클립, 중첩 시퀀스 또는 시퀀스를 확인한 뒤 다시 실행하세요.");
    }
    context = await fetchSubtitleProjectContext();
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    target = selectedSubtitleTarget();
    if (!target) {
      throw new Error(label + " 대상 구간을 선택하지 못했습니다. 이전 구간으로 진행하지 않았습니다. 타임라인 구간 새로고침 후 대상 구간을 선택하세요.");
    }
    if (!subtitleTargetMatchesCurrentSequence(target, context)) {
      clearSubtitleTargetsForSequenceChange();
      throw new Error("현재 활성 시퀀스가 자막 구간을 새로고침한 시퀀스와 다릅니다. 이전 구간으로 진행하지 않았습니다. 타임라인 선택을 확인하고 다시 실행하세요.");
    }
    setSubtitleStatus("최신 구간 확인 완료. " + label + " 대상: " + targetTitle(target));
    return {
      target: target,
      context: context
    };
  }

  function subtitleSequenceNameFromParts(source) {
    var data = source || {};
    return trimText(data.sequenceName || data.name || "");
  }

  function normalizeSubtitleSequenceOption(source) {
    var data = source || {};
    var key = trimText(data.sequenceKey || "") || subtitleSequenceKeyFromParts(data);
    return {
      sequenceKey: key,
      sequenceID: trimText(data.sequenceID || data.id || ""),
      sequenceName: subtitleSequenceNameFromParts(data) || "Untitled sequence",
      sequenceTimebase: trimText(data.sequenceTimebase || data.timebase || ""),
      sequenceZeroPoint: data.sequenceZeroPoint !== undefined ? data.sequenceZeroPoint : data.zeroPoint,
      sequenceEnd: data.sequenceEnd !== undefined ? data.sequenceEnd : data.end,
      active: !!data.active,
      index: data.index !== undefined ? data.index : -1
    };
  }

  function subtitleSequenceOptionByKey(key, sequenceID) {
    var list = state.subtitleProjectSequences || [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      if ((key && list[i].sequenceKey === key) || (sequenceID && list[i].sequenceID === sequenceID)) {
        return list[i];
      }
    }
    return null;
  }

  function selectedSubtitleSequenceOption() {
    return subtitleSequenceOptionByKey(state.subtitleSelectedSequenceKey, state.subtitleSelectedSequenceID);
  }

  function setSubtitleSelectedSequence(option) {
    var sequence = option ? normalizeSubtitleSequenceOption(option) : null;
    state.subtitleSelectedSequenceKey = sequence ? sequence.sequenceKey : "";
    state.subtitleSelectedSequenceID = sequence ? sequence.sequenceID : "";
    state.subtitleSelectedSequenceName = sequence ? sequence.sequenceName : "";
  }

  function setSubtitleCurrentSequenceFromData(source) {
    var sequence = source ? normalizeSubtitleSequenceOption(source) : null;
    state.subtitleCurrentSequenceKey = sequence ? sequence.sequenceKey : "";
    state.subtitleCurrentSequenceName = sequence ? sequence.sequenceName : "";
  }

  function setSubtitleValidatedSequenceFromData(source) {
    var sequence = source ? normalizeSubtitleSequenceOption(source) : null;
    state.subtitleValidatedSequenceKey = sequence ? sequence.sequenceKey : "";
    state.subtitleValidatedSequenceID = sequence ? sequence.sequenceID : "";
    state.subtitleValidatedSequenceName = sequence ? sequence.sequenceName : "";
  }

  function subtitleSelectedSequenceKey() {
    return state.subtitleSelectedSequenceKey || state.subtitleCurrentSequenceKey || state.subtitleTargetSequenceKey || "";
  }

  function subtitleTargetsValidatedForSelection() {
    var selectedKey = subtitleSelectedSequenceKey();
    return !!(selectedKey &&
      state.subtitleValidatedSequenceKey &&
      state.subtitleTargetSequenceKey &&
      state.subtitleTargets.length &&
      state.subtitleValidatedSequenceKey === selectedKey &&
      state.subtitleTargetSequenceKey === state.subtitleValidatedSequenceKey);
  }

  function subtitleSequenceGateMessage() {
    var selectedName = state.subtitleSelectedSequenceName || state.subtitleCurrentSequenceName || "";
    if (state.hostPremiere === false) {
      return "Premiere Pro에서 패널을 다시 열어 시퀀스 목록을 확인하세요.";
    }
    if (state.subtitleSequenceListBusy) {
      return "프로젝트 시퀀스 목록을 불러오는 중입니다.";
    }
    if (state.subtitleSourceBusy) {
      return "선택한 시퀀스를 열고 자막 생성 구간을 새로고침하는 중입니다.";
    }
    if (!state.subtitleProjectSequences.length) {
      return "프로젝트 시퀀스 목록을 먼저 새로고침하세요.";
    }
    if (!subtitleSelectedSequenceKey()) {
      return "작업할 시퀀스를 선택하세요.";
    }
    if (state.subtitleValidatedSequenceKey && state.subtitleValidatedSequenceKey !== subtitleSelectedSequenceKey()) {
      return "선택한 시퀀스가 마지막 적용된 시퀀스와 다릅니다. 선택 시퀀스 적용 후 생성할 수 있습니다.";
    }
    if (!state.subtitleValidatedSequenceKey) {
      return (selectedName ? selectedName + " 기준으로 " : "") + "선택 시퀀스를 적용해야 자막 생성 옵션이 열립니다.";
    }
    return "시퀀스 상태를 다시 확인해야 합니다. 선택 시퀀스 적용 후 생성할 수 있습니다.";
  }

  function renderSubtitleSequenceOptions() {
    var select = els.subtitleSequenceSelect;
    var list = state.subtitleProjectSequences || [];
    var selectedKey = subtitleSelectedSequenceKey();
    var option;
    var sequence;
    var i;
    if (!select) {
      return;
    }
    select.innerHTML = "";
    if (!list.length) {
      option = document.createElement("option");
      option.value = "";
      option.textContent = state.subtitleSequenceListBusy ? "시퀀스 목록 불러오는 중" : "시퀀스 목록 없음";
      select.appendChild(option);
      select.value = "";
      select.disabled = !!state.subtitleSequenceListBusy || state.hostPremiere === false;
      return;
    }
    for (i = 0; i < list.length; i += 1) {
      sequence = list[i];
      option = document.createElement("option");
      option.value = sequence.sequenceKey || sequence.sequenceID || String(i);
      option.textContent = (sequence.sequenceName || "Untitled sequence") + (sequence.active ? " (현재 열림)" : "");
      option.setAttribute("data-sequence-id", sequence.sequenceID || "");
      select.appendChild(option);
    }
    if (selectedKey) {
      select.value = selectedKey;
    }
    if (!select.value && list.length) {
      setSubtitleSelectedSequence(list[0]);
      select.value = list[0].sequenceKey || list[0].sequenceID || "0";
    }
    select.disabled = !!state.subtitleSequenceListBusy || !!state.subtitleSourceBusy || state.hostPremiere === false;
  }

  function renderSubtitleRefreshGate() {
    var needsGate = !subtitleTargetsValidatedForSelection();
    var message = subtitleSequenceGateMessage();
    renderSubtitleSequenceOptions();
    if (els.subtitleRefreshGate) {
      els.subtitleRefreshGate.hidden = false;
      els.subtitleRefreshGate.classList.toggle("is-verified", !needsGate);
    }
    if (els.subtitleSetupGrid) {
      els.subtitleSetupGrid.hidden = needsGate;
    }
    if (els.subtitleGenerateActions) {
      els.subtitleGenerateActions.hidden = needsGate;
    }
    if (els.subtitleRefreshGateTitle) {
      els.subtitleRefreshGateTitle.textContent = needsGate ? "시퀀스 선택" : "시퀀스 적용 완료";
    }
    if (els.subtitleRefreshGateMessage) {
      els.subtitleRefreshGateMessage.textContent = message;
    }
    if (els.refreshSubtitleSequencesButton) {
      els.refreshSubtitleSequencesButton.disabled = !!state.subtitleSequenceListBusy || !!state.subtitleSourceBusy || state.hostPremiere === false;
    }
    if (els.refreshSubtitleGateButton) {
      els.refreshSubtitleGateButton.disabled = !!state.subtitleSourceBusy || !!state.subtitleSequenceListBusy || !subtitleSelectedSequenceKey() || state.hostPremiere === false;
      els.refreshSubtitleGateButton.textContent = state.subtitleSourceBusy ? "적용 중" : "선택 시퀀스 적용";
      els.refreshSubtitleGateButton.title = message;
    }
  }

  function clearLoadedSubtitleForSequenceChange() {
    state.subtitleResult = null;
    state.activeSubtitleHistoryId = "";
    state.activeSubtitlePreviewIndex = -1;
    state.subtitleInsight = null;
    state.subtitleNgCandidates = [];
    renderSubtitlePreview("");
    renderSubtitleWordList();
    renderSubtitleInsightResult();
    renderSubtitleNgCandidates();
    renderSubtitleHistoryRecords();
    setSubtitleStagePanel("create");
    refreshSubtitleActionAvailability();
  }

  function handleSubtitleSequenceSelectionChange() {
    var select = els.subtitleSequenceSelect;
    var option;
    if (!select) {
      return;
    }
    option = subtitleSequenceOptionByKey(select.value, select.options[select.selectedIndex] ? select.options[select.selectedIndex].getAttribute("data-sequence-id") : "");
    setSubtitleSelectedSequence(option);
    clearLoadedSubtitleForSequenceChange();
    if (!subtitleTargetsValidatedForSelection()) {
      clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
    }
    setSubtitleStatus("선택한 시퀀스를 적용해야 자막 생성을 시작할 수 있습니다.");
    renderSubtitleRefreshGate();
  }

  function subtitleSequenceChangedError(message) {
    var error = new Error(message || "Active sequence changed. Refresh subtitle ranges and try again.");
    error.subtitleSequenceChanged = true;
    return error;
  }

  function isSubtitleSequenceChangedError(error) {
    var message = errorMessage(error);
    return !!(error && error.subtitleSequenceChanged) || /Active sequence changed|sequence changed|시퀀스/.test(message);
  }

  async function refreshSubtitleSequences(options) {
    var settings = options && options.preventDefault ? {} : (options || {});
    if (state.subtitleSequenceListBusy) {
      if (state.subtitleSequenceListPromise) {
        return state.subtitleSequenceListPromise;
      }
      state.subtitleSequenceListBusy = false;
    }
    if (state.hostPremiere === false) {
      setSubtitleStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      renderSubtitleRefreshGate();
      return [];
    }
    state.subtitleSequenceListPromise = (async function () {
      var raw;
      var parsed;
      var data;
      var list = [];
      var activeSequence;
      var activeKey = "";
      var selected;
      var i;
      state.subtitleSequenceListBusy = true;
      renderSubtitleRefreshGate();
      if (!settings.silent) {
        setSubtitleStatus("프로젝트 시퀀스 목록을 불러오는 중입니다.");
      }
      try {
        raw = await hostJsonCall("listProjectSequences", {}, HOST_SEEK_TIMEOUT_MS);
        parsed = parseHostResult(raw);
        if (!parsed || !parsed.ok) {
          throw new Error(parsed && parsed.error ? parsed.error : "프로젝트 시퀀스 목록을 불러오지 못했습니다.");
        }
        data = parsed.data || {};
        for (i = 0; i < (data.sequences || []).length; i += 1) {
          list.push(normalizeSubtitleSequenceOption(data.sequences[i]));
        }
        state.subtitleProjectSequences = list;
        renderSubtitleHistoryRecords();
        activeSequence = data.activeSequence || null;
        activeKey = activeSequence ? (activeSequence.sequenceKey || subtitleSequenceKeyFromParts(activeSequence)) : "";
        setSubtitleCurrentSequenceFromData(activeSequence);
        selected = subtitleSequenceOptionByKey(state.subtitleSelectedSequenceKey, state.subtitleSelectedSequenceID);
        if (!selected) {
          selected = subtitleSequenceOptionByKey(activeKey, activeSequence && activeSequence.sequenceID) || list[0] || null;
        }
        setSubtitleSelectedSequence(selected);
        if (state.subtitleValidatedSequenceKey && state.subtitleSelectedSequenceKey && state.subtitleValidatedSequenceKey !== state.subtitleSelectedSequenceKey) {
          clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
        } else {
          renderSubtitleRefreshGate();
        }
        if (!settings.silent) {
          setSubtitleStatus(list.length ? "프로젝트 시퀀스 " + list.length + "개를 불러왔습니다. 작업할 시퀀스를 선택해 적용하세요." : "프로젝트에서 사용할 수 있는 시퀀스를 찾지 못했습니다.", !list.length);
        }
        return list;
      } catch (error) {
        state.subtitleProjectSequences = [];
        clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
        setSubtitleStatus("프로젝트 시퀀스 목록을 불러오지 못했습니다: " + errorMessage(error), true);
        return [];
      } finally {
        state.subtitleSequenceListBusy = false;
        state.subtitleSequenceListPromise = null;
        renderSubtitleRefreshGate();
      }
    }());
    return state.subtitleSequenceListPromise;
  }

  async function openSelectedSubtitleSequenceForRefresh() {
    var selected = selectedSubtitleSequenceOption();
    var raw;
    var parsed;
    var data;
    var opened;
    var openedFromInactive = false;
    if (!selected && state.subtitleSelectedSequenceKey) {
      selected = normalizeSubtitleSequenceOption({
        sequenceKey: state.subtitleSelectedSequenceKey,
        sequenceID: state.subtitleSelectedSequenceID,
        sequenceName: state.subtitleSelectedSequenceName
      });
    }
    if (!selected) {
      throw new Error("작업할 시퀀스를 먼저 선택하세요.");
    }
    if (state.subtitleCurrentSequenceKey && selected.sequenceKey && state.subtitleCurrentSequenceKey === selected.sequenceKey) {
      return selected;
    }
    if (!selected.sequenceID) {
      throw new Error("선택한 시퀀스에 sequenceID가 없어 안전하게 열 수 없습니다. Premiere에서 해당 시퀀스를 직접 연 뒤 새로고침하세요.");
    }
    openedFromInactive = !!(state.subtitleCurrentSequenceKey && selected.sequenceKey && state.subtitleCurrentSequenceKey !== selected.sequenceKey);
    if (openedFromInactive) {
      setSubtitleStatus("선택한 시퀀스가 현재 활성 시퀀스가 아닙니다. Premiere에서 해당 시퀀스로 전환한 뒤 적용합니다.");
    }
    raw = await hostJsonCall("openProjectSequence", {
      sequenceID: selected.sequenceID,
      sequenceKey: selected.sequenceKey
    }, HOST_SEEK_TIMEOUT_MS);
    parsed = parseHostResult(raw);
    if (!parsed || !parsed.ok) {
      throw new Error(parsed && parsed.error ? parsed.error : "선택한 시퀀스를 열지 못했습니다.");
    }
    data = parsed.data || {};
    setSubtitleCurrentSequenceFromData(data.activeSequence || data);
    setSubtitleSelectedSequence(subtitleSequenceOptionByKey(data.sequenceKey, data.sequenceID) || data);
    opened = normalizeSubtitleSequenceOption(data);
    opened.openedFromInactive = openedFromInactive;
    return opened;
  }

  async function applySelectedSubtitleSequence(options) {
    var settings = options && options.preventDefault ? {} : (options || {});
    if (state.subtitleSequenceListBusy || state.subtitleSourceBusy) {
      return state.subtitleSourceRefreshPromise || null;
    }
    if (!subtitleSelectedSequenceKey()) {
      setSubtitleStatus("작업할 시퀀스를 먼저 선택하세요.", true);
      renderSubtitleRefreshGate();
      return null;
    }
    if (subtitleTargetsValidatedForSelection() && !settings.force) {
      return state.subtitleTargets;
    }
    setSubtitleStatus("선택 시퀀스를 적용하는 중입니다.");
    return refreshSubtitleSources(settings);
  }

  async function ensureSubtitleTargetMatchesActiveSequence(target, actionLabel) {
    var context = await fetchSubtitleProjectContext();
    var label = trimText(actionLabel || "자막 작업");
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    setSubtitleCurrentSequenceFromData(context && context.activeSequence ? context.activeSequence : null);
    if (!subtitleTargetMatchesCurrentSequence(target, context)) {
      clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
      throw subtitleSequenceChangedError(label + " 중 활성 시퀀스가 바뀌었습니다. 선택한 시퀀스를 다시 새로고침하세요.");
    }
    return context;
  }

  function clearSubtitleTargetsForSequenceChange(options) {
    state.subtitleTargets = [];
    state.subtitleDefaultTargetIds = [];
    state.subtitleTargetSequenceKey = "";
    state.subtitleValidatedSequenceKey = "";
    state.subtitleValidatedSequenceID = "";
    state.subtitleValidatedSequenceName = "";
    renderSubtitleSources([], []);
    renderSubtitleRefreshGate();
  }

  async function ensureCurrentSubtitleTargets(options) {
    var context = await fetchSubtitleProjectContext();
    var currentKey = subtitleSequenceKeyFromContext(context);
    var currentSequence = context && context.activeSequence ? context.activeSequence : null;
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    setSubtitleCurrentSequenceFromData(currentSequence);
    if (!state.subtitleSelectedSequenceKey && currentKey) {
      setSubtitleSelectedSequence(subtitleSequenceOptionByKey(currentKey, currentSequence && currentSequence.sequenceID) || currentSequence);
    }
    if (state.subtitleTargets.length && state.subtitleTargetSequenceKey && currentKey && state.subtitleTargetSequenceKey !== currentKey) {
      clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
      setSubtitleStatus("활성 시퀀스가 바뀌었습니다. 선택한 시퀀스를 다시 새로고침하세요.");
    }
    renderSubtitleRefreshGate();
    return context;
  }

  async function ensureFreshSubtitleTargetsForAction(actionLabel) {
    var label = trimText(actionLabel || "자막 작업");
    var context;
    var target;
    setSubtitleStage("target", 10, label + " 대상 시퀀스 확인 중", { indeterminate: true });
    if (state.subtitleSourceBusy || state.subtitleSequenceListBusy) {
      throw new Error("시퀀스 새로고침이 끝난 뒤 다시 실행하세요.");
    }
    if (!subtitleTargetsValidatedForSelection()) {
      renderSubtitleRefreshGate();
      throw new Error(label + " 전에 작업 시퀀스를 선택하고 적용해야 합니다. 이전 시퀀스 구간으로는 진행하지 않습니다.");
    }
    context = await fetchSubtitleProjectContext();
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    setSubtitleCurrentSequenceFromData(context && context.activeSequence ? context.activeSequence : null);
    target = selectedSubtitleTarget();
    if (!target) {
      throw new Error(label + " 대상 구간을 선택하지 못했습니다. 선택한 시퀀스를 다시 새로고침하세요.");
    }
    if (!subtitleTargetMatchesCurrentSequence(target, context)) {
      clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
      throw subtitleSequenceChangedError("활성 시퀀스가 새로고침된 시퀀스와 다릅니다. 이전 구간으로는 진행하지 않습니다. 선택한 시퀀스를 다시 새로고침하세요.");
    }
    setSubtitleStatus("최신 구간 확인 완료. " + label + " 대상: " + targetTitle(target));
    return {
      target: target,
      context: context
    };
  }

  async function refreshSubtitleSources(options) {
    var settings = options || {};
    if (state.subtitleSourceBusy) {
      if (state.subtitleSourceRefreshPromise) {
        return state.subtitleSourceRefreshPromise;
      }
      setSubtitleSourceBusy(false);
    }
    if (state.subtitleBusy && !settings.allowDuringSubtitleBusy) {
      return null;
    }
    if (state.hostPremiere === false) {
      setSubtitleStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return null;
    }
    state.subtitleSourceRefreshPromise = (async function () {
      var raw;
      var result;
      var sequenceKey;
      var appliedSequence;
      setSubtitleSourceBusy(true);
      setSubtitleStatus("현재 타임라인 선택/중첩 구간을 다시 확인하는 중입니다.");
      try {
        if (!state.subtitleProjectSequences.length) {
          await refreshSubtitleSequences({ silent: true });
        }
        appliedSequence = await openSelectedSubtitleSequenceForRefresh();
        raw = await hostJsonCall("listSubtitleRanges", {}, SILENCE_TARGET_TIMEOUT_MS);
        result = parseHostResult(raw);
        if (!result || !result.ok) {
          setSubtitleStatus((result && result.error ? result.error : "자막 구간을 불러오지 못했습니다.") + " 이전 구간으로 진행하지 않았습니다.", true);
          return null;
        }
        sequenceKey = subtitleSequenceKeyFromRangeResult(result.data);
        if (state.subtitleSelectedSequenceKey && sequenceKey && state.subtitleSelectedSequenceKey !== sequenceKey) {
          throw subtitleSequenceChangedError("새로고침 결과가 선택한 시퀀스와 다릅니다. 시퀀스 목록을 다시 불러온 뒤 선택하세요.");
        }
        state.subtitleTargetSequenceKey = sequenceKey;
        setSubtitleValidatedSequenceFromData(result.data);
        setSubtitleSelectedSequence(subtitleSequenceOptionByKey(sequenceKey, result.data && result.data.sequenceID) || result.data);
        state.subtitleTargets = applySubtitleSequenceIdentityToTargets(result.data.targets || [], result.data);
        state.subtitleDefaultTargetIds = result.data.defaultTargetIds || [];
        renderSubtitleSources(state.subtitleTargets, state.subtitleDefaultTargetIds);
        renderSubtitleRefreshGate();
        setSubtitleStatus("최신 구간 확인 완료. 자막 구간 " + state.subtitleTargets.length + "개를 불러왔습니다.");
        if (appliedSequence && appliedSequence.openedFromInactive) {
          setSubtitleStatus("\uC120\uD0DD \uC2DC\uD000\uC2A4\uAC00 \uD604\uC7AC \uD65C\uC131 \uC2DC\uD000\uC2A4\uAC00 \uC544\uB2C8\uC5B4\uC11C \uD574\uB2F9 \uC2DC\uD000\uC2A4\uB85C \uC804\uD658 \uD6C4 \uC801\uC6A9\uD588\uC2B5\uB2C8\uB2E4. " + "\uCD5C\uC2E0 \uAD6C\uAC04 \uD655\uC778 \uC644\uB8CC. \uC790\uB9C9 \uAD6C\uAC04 " + state.subtitleTargets.length + "\uAC1C\uB97C \uBD88\uB7EC\uC654\uC2B5\uB2C8\uB2E4.");
        }
        return state.subtitleTargets;
      } catch (error) {
        clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
        setSubtitleStatus("자막 구간을 불러오지 못했습니다: " + errorMessage(error) + " 이전 구간으로 진행하지 않았습니다.", true);
        return null;
      } finally {
        setSubtitleSourceBusy(false);
        state.subtitleSourceRefreshPromise = null;
      }
    }());
    return state.subtitleSourceRefreshPromise;
  }

  function renderSubtitleSources(targets, defaults) {
    var list = els.subtitleSourceList;
    var summary = els.subtitleSourceSummary;
    var i;
    var target;
    var row;
    var radio;
    var main;
    var title;
    var meta;
    var chip;
    var preferredId;
    if (!list) {
      return;
    }
    list.innerHTML = "";
    if (!targets || !targets.length) {
      list.className = "silence-list empty";
      list.textContent = "현재 타임라인에서 자막을 만들 선택 클립/구간을 찾지 못했습니다.";
      if (summary) {
        summary.textContent = "0개";
      }
      refreshSubtitleActionAvailability();
      return;
    }
    list.className = "silence-list";
    preferredId = defaults && defaults.length ? String(defaults[0]) : String(targets[0].id || "");
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      row = document.createElement("label");
      row.className = "silence-row";
      row.setAttribute("data-subtitle-target-row-id", target.id || "");
      radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "subtitle-source";
      radio.setAttribute("data-subtitle-target-id", target.id || "");
      radio.checked = String(target.id || "") === preferredId;
      radio.addEventListener("change", function () {
        state.subtitleResult = null;
        renderSubtitlePreview("");
        renderSubtitleWordList();
        refreshSubtitleNgCandidates();
        updateSubtitleSourceSummary();
        seekSubtitleTarget(this.getAttribute("data-subtitle-target-id"));
      });
      main = document.createElement("span");
      main.className = "silence-row-main";
      title = document.createElement("strong");
      title.textContent = targetTitle(target);
      meta = document.createElement("span");
      meta.textContent = formatTimeLabel(target.timelineStart) + " - " + formatTimeLabel(target.timelineEnd) + " · " + formatSeconds(target.duration) + "초 · 오디오 조각 " + Number(target.segmentCount || (target.segments ? target.segments.length : 0)) + "개" + (target.nestedSequence ? " · 중첩 클립 범위" : "");
      chip = document.createElement("span");
      chip.className = "silence-chip";
      chip.textContent = subtitleRangeChipLabel(target);
      main.appendChild(title);
      main.appendChild(meta);
      row.appendChild(radio);
      row.appendChild(main);
      row.appendChild(chip);
      list.appendChild(row);
    }
    updateSubtitleSourceSummary();
    refreshSubtitleActionAvailability();
  }

  function subtitleTargetById(targetId) {
    var i;
    for (i = 0; i < state.subtitleTargets.length; i += 1) {
      if (String(state.subtitleTargets[i].id) === String(targetId)) {
        return state.subtitleTargets[i];
      }
    }
    return null;
  }

  function selectedSubtitleTarget() {
    var checked = els.subtitleSourceList ? els.subtitleSourceList.querySelector("input[data-subtitle-target-id]:checked") : null;
    if (!checked) {
      return null;
    }
    return subtitleTargetById(checked.getAttribute("data-subtitle-target-id"));
  }

  function updateSubtitleSourceSummary() {
    var selected = selectedSubtitleTarget();
    var rows = document.querySelectorAll("[data-subtitle-target-row-id]");
    var i;
    for (i = 0; i < rows.length; i += 1) {
      rows[i].classList.toggle("active", !!selected && rows[i].getAttribute("data-subtitle-target-row-id") === String(selected.id));
    }
    if (els.subtitleSourceSummary) {
      els.subtitleSourceSummary.textContent = state.subtitleTargets.length + "개 구간 중 " + (selected ? targetTitle(selected) : "선택 없음");
    }
    refreshSubtitleActionAvailability();
  }

  async function seekSubtitleTarget(targetId) {
    var target = subtitleTargetById(targetId);
    var raw;
    var result;
    if (!target || state.subtitleBusy || state.subtitleSourceBusy) {
      return;
    }
    setSubtitleStatus("타임라인 위치 이동 중: " + formatTimeLabel(target.timelineStart));
    try {
      raw = await hostJsonCall("seekTimeline", {
        time: target.timelineStart,
        targetId: target.id
      }, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setSubtitleStatus("타임라인 이동: " + formatTimeLabel(result.data.time));
      } else {
        setSubtitleStatus(result && result.error ? result.error : "타임라인 위치 이동에 실패했습니다.", true);
      }
    } catch (error) {
      setSubtitleStatus("타임라인 위치 이동에 실패했습니다: " + errorMessage(error), true);
    }
  }

  async function resolveSubtitleTarget(target) {
    var raw = await hostJsonCall("resolveSubtitleRange", {
      targetId: target && target.id ? target.id : "",
      sequenceKey: subtitleSequenceKeyFromTarget(target),
      target: target || {}
    }, SUBTITLE_RESOLVE_TIMEOUT_MS);
    var result = parseHostResult(raw);
    if (!result || !result.ok) {
      throw new Error(result && result.error ? result.error : "자막 구간을 해석하지 못했습니다.");
    }
    return result.data.target;
  }

  function subtitleRunRoot() {
    var root = dataRoot();
    if (!root) {
      throw new Error("자막 작업 폴더를 만들 수 없습니다. CEP Node 연동을 확인하세요.");
    }
    return node.path.join(root, "subtitles");
  }

  function createSubtitleRunDir() {
    var stamp = new Date().toISOString().replace(/[:.]/g, "-");
    var runDir = node.path.join(subtitleRunRoot(), "run-" + stamp + "-" + Math.floor(Math.random() * 100000));
    node.fs.mkdirSync(runDir, { recursive: true });
    return runDir;
  }

  function normalizeProjectPathForKey(projectPath) {
    var normalized = normalizePath(projectPath || "").replace(/\\/g, "/");
    if (typeof process !== "undefined" && process.platform === "win32") {
      normalized = normalized.toLowerCase();
    }
    return normalized;
  }

  function subtitleProjectKeyFromContext(context) {
    var rawProjectPath = normalizePath(context && context.projectPath ? context.projectPath : "");
    var projectPath = normalizeProjectPathForKey(rawProjectPath);
    if (!projectPath) {
      return "";
    }
    if (node.available && node.crypto && typeof node.crypto.createHash === "function") {
      return "project-" + node.crypto.createHash("sha1").update(projectPath, "utf8").digest("hex").slice(0, 24);
    }
    return "project-" + sanitizeFilePart(projectPath).slice(0, 96);
  }

  function subtitleProjectHistoryDir(context) {
    var key = subtitleProjectKeyFromContext(context);
    var root;
    var dir;
    if (!key || !node.available || !node.fs || !node.path) {
      return "";
    }
    root = agentLocalRoot();
    if (!root) {
      return "";
    }
    dir = node.path.join(root, "projects", key, "subtitles");
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function uniqueSubtitleHistoryRunDir(context) {
    var historyDir = subtitleProjectHistoryDir(context);
    var stamp = new Date().toISOString().replace(/[:.]/g, "-");
    var suffix = node.available && node.crypto && node.crypto.randomBytes
      ? node.crypto.randomBytes(4).toString("hex")
      : Math.floor(Math.random() * 1000000).toString(36);
    var base = "run-" + stamp + "-" + suffix;
    var runDir;
    var index = 2;
    if (!historyDir) {
      return "";
    }
    runDir = node.path.join(historyDir, base);
    while (node.fs.existsSync(runDir)) {
      runDir = node.path.join(historyDir, base + "-" + index);
      index += 1;
    }
    node.fs.mkdirSync(runDir, { recursive: true });
    return runDir;
  }

  function subtitleHistoryIndexPath(context) {
    var dir = subtitleProjectHistoryDir(context);
    return dir ? node.path.join(dir, "index.json") : "";
  }

  function subtitleProjectUnsavedMessage() {
    return "프로젝트 저장 후 자막 기록을 프로젝트별로 자동 복원할 수 있습니다.";
  }

  async function fetchSubtitleProjectContext() {
    var raw;
    var result;
    if (state.hostPremiere === false) {
      return {};
    }
    try {
      raw = await hostJsonCall("getContext", {}, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok && result.data) {
        return result.data;
      }
    } catch (_) {}
    return {};
  }

  function subtitleHistoryRecordPath(record) {
    var runDir = record && (record.historyRunDir || record.runDir) ? String(record.historyRunDir || record.runDir) : "";
    if (record && record.recordPath) {
      return record.recordPath;
    }
    return runDir ? node.path.join(runDir, "record.json") : "";
  }

  function readSubtitleHistoryText(filePath) {
    if (!filePath || !node.available || !node.fs) {
      return "";
    }
    try {
      if (node.fs.existsSync(filePath)) {
        return node.fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
      }
    } catch (_) {}
    return "";
  }

  function readSubtitleCorrectionDiff(filePath, fallback) {
    var text;
    if (fallback && typeof fallback === "object") {
      return fallback;
    }
    if (!filePath || !node.available || !node.fs) {
      return null;
    }
    try {
      if (node.fs.existsSync(filePath)) {
        text = node.fs.readFileSync(filePath, "utf8");
        return JSON.parse(text || "null");
      }
    } catch (_) {}
    return null;
  }

  function writeSubtitleHistoryFile(runDir, fileName, text, sourcePath) {
    var targetPath;
    var source;
    if (!runDir || !node.available || !node.fs || !node.path) {
      return "";
    }
    targetPath = node.path.join(runDir, fileName);
    if (String(text || "")) {
      node.fs.writeFileSync(targetPath, String(text || ""), "utf8");
      return targetPath;
    }
    source = sourcePath ? normalizePath(sourcePath) : "";
    if (source && node.fs.existsSync(source)) {
      if (normalizePath(targetPath) !== source) {
        node.fs.copyFileSync(source, targetPath);
      }
      return targetPath;
    }
    return node.fs.existsSync(targetPath) ? targetPath : "";
  }

  function writeSubtitleHistoryVariantFiles(record) {
    var runDir = record && (record.historyRunDir || record.runDir) ? String(record.historyRunDir || record.runDir) : "";
    var variants = record && record.subtitleVariants && typeof record.subtitleVariants === "object" ? record.subtitleVariants : {};
    var corrected = variants.corrected || null;
    var translated = variants.translated || null;
    if (!runDir || !record) {
      return record;
    }
    record.files = record.files || {};
    if (corrected && subtitleVariantHasEntries(corrected)) {
      record.files.correctedSrtPath = writeSubtitleHistoryFile(runDir, "corrected.srt", corrected.srt || "", corrected.path || "");
      corrected.path = record.files.correctedSrtPath || corrected.path || "";
    }
    if (translated && subtitleVariantHasEntries(translated)) {
      record.files.translatedSrtPath = writeSubtitleHistoryFile(runDir, "translated.srt", translated.srt || "", translated.path || "");
      translated.path = record.files.translatedSrtPath || translated.path || "";
    }
    if (record.subtitleCorrectionDiff) {
      record.files.correctionDiffPath = writeSubtitleHistoryFile(runDir, "correction-diff.json", JSON.stringify(record.subtitleCorrectionDiff, null, 2), "");
    }
    return record;
  }

  function normalizeSubtitleHistoryVariants(record, files, processedEntries, processedSrt) {
    var variants = record && record.subtitleVariants && typeof record.subtitleVariants === "object" ? record.subtitleVariants : {};
    var result = {};
    var correctedText;
    var translatedText;
    result.processed = variants.processed || {
      kind: "processed",
      label: "원본",
      entries: cloneSubtitleEntries(processedEntries || []),
      srt: processedSrt || subtitleNgModel.formatSrtEntries(processedEntries || []),
      path: files.processedSrtPath || record.processedSrtPath || record.srtPath || "",
      updatedAt: record.updatedAt || record.createdAt || ""
    };
    if (variants.corrected || files.correctedSrtPath) {
      correctedText = variants.corrected && variants.corrected.srt ? variants.corrected.srt : readSubtitleHistoryText(files.correctedSrtPath || (variants.corrected && variants.corrected.path));
      result.corrected = variants.corrected || {};
      result.corrected.kind = "corrected";
      result.corrected.label = result.corrected.label || subtitleCodexModel.subtitleVariantLabel("corrected");
      result.corrected.srt = correctedText || result.corrected.srt || "";
      result.corrected.entries = result.corrected.entries && result.corrected.entries.length ? result.corrected.entries : subtitleNgModel.parseSrtEntries(result.corrected.srt);
      result.corrected.path = files.correctedSrtPath || result.corrected.path || "";
    }
    if (variants.translated || files.translatedSrtPath) {
      translatedText = variants.translated && variants.translated.srt ? variants.translated.srt : readSubtitleHistoryText(files.translatedSrtPath || (variants.translated && variants.translated.path));
      result.translated = variants.translated || {};
      result.translated.kind = "translated";
      result.translated.label = result.translated.label || subtitleCodexModel.subtitleVariantLabel("translated", result.translated.language || record.subtitleTranslationLanguage);
      result.translated.srt = translatedText || result.translated.srt || "";
      result.translated.entries = result.translated.entries && result.translated.entries.length ? result.translated.entries : subtitleNgModel.parseSrtEntries(result.translated.srt);
      result.translated.path = files.translatedSrtPath || result.translated.path || "";
    }
    return result;
  }

  function subtitleHistoryDisplayTitle(result, context) {
    var target = result && result.target ? result.target : {};
    return target.title || target.sequenceName || target.modeLabel || target.name ||
      (context && context.activeSequence && context.activeSequence.name ? context.activeSequence.name : "") ||
      (context && context.projectName ? context.projectName : "자막 결과");
  }

  function subtitleHistorySummaryRecord(record) {
    return {
      id: record.id,
      projectKey: record.projectKey,
      sequenceID: record.sequenceID || "",
      sequenceKey: record.sequenceKey || "",
      sequenceOwnerKey: record.sequenceOwnerKey || subtitleHistoryModel.recordSequenceOwnerKey(record),
      displayTitle: record.displayTitle || "",
      sequenceName: subtitleHistorySequenceName(record),
      duration: subtitleHistoryDuration(record),
      createdAt: record.createdAt || "",
      updatedAt: record.updatedAt || "",
      captionCount: record.captionCount || 0,
      model: record.model || "",
      language: record.language || "",
      runDir: record.historyRunDir || record.runDir || ""
    };
  }

  function readSubtitleHistoryIndex(context) {
    var indexPath = subtitleHistoryIndexPath(context);
    var text;
    if (!indexPath || !node.fs.existsSync(indexPath)) {
      return { version: 2, recordsBySequence: {}, missing: true };
    }
    try {
      text = node.fs.readFileSync(indexPath, "utf8");
      return JSON.parse(text || "{}");
    } catch (_) {
      return { version: 2, recordsBySequence: {}, corrupt: true };
    }
  }

  function writeSubtitleHistoryIndex(context, records) {
    var indexPath = subtitleHistoryIndexPath(context);
    var projectKey = subtitleProjectKeyFromContext(context);
    var payload;
    var suffix;
    var tempPath;
    if (!indexPath || !projectKey) {
      return "";
    }
    payload = subtitleHistoryModel.buildIndex(projectKey, records || [], new Date().toISOString());
    suffix = node.crypto && typeof node.crypto.randomBytes === "function"
      ? node.crypto.randomBytes(5).toString("hex")
      : String(Date.now()) + "-" + String(Math.floor(Math.random() * 100000));
    tempPath = indexPath + ".tmp-" + suffix;
    try {
      node.fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), "utf8");
      node.fs.renameSync(tempPath, indexPath);
    } catch (error) {
      try {
        if (node.fs.existsSync(tempPath) && node.path.dirname(tempPath) === node.path.dirname(indexPath)) {
          node.fs.unlinkSync(tempPath);
        }
      } catch (_) {}
      throw error;
    }
    return indexPath;
  }

  function normalizeSubtitleHistoryRecord(record, context, recordPath) {
    var projectKey = subtitleProjectKeyFromContext(context);
    var files;
    var runDir;
    var processedSrt;
    var rawSrtText;
    var processedEntries;
    var subtitleVariants;
    var correctionDiff;
    var sequenceIdentity;
    if (!record || typeof record !== "object" || record.removedAt) {
      return null;
    }
    if (record.projectKey !== projectKey) {
      return null;
    }
    sequenceIdentity = subtitleHistoryModel.recordSequenceIdentity(record);
    if (!sequenceIdentity.ownerKey) {
      return null;
    }
    files = record.files && typeof record.files === "object" ? record.files : {};
    runDir = record.historyRunDir || record.runDir || (recordPath ? node.path.dirname(recordPath) : "");
    processedSrt = String(record.processedSrt || readSubtitleHistoryText(files.processedSrtPath || record.processedSrtPath || record.srtPath));
    rawSrtText = String(record.rawSrtText || readSubtitleHistoryText(files.rawSrtPath || record.sourceSrtPath) || processedSrt);
    processedEntries = Array.isArray(record.processedEntries) && record.processedEntries.length
      ? record.processedEntries
      : subtitleNgModel.parseSrtEntries(processedSrt || rawSrtText);
    if (!processedSrt && !processedEntries.length) {
      return null;
    }
    subtitleVariants = normalizeSubtitleHistoryVariants(record, files, processedEntries, processedSrt);
    correctionDiff = readSubtitleCorrectionDiff(files.correctionDiffPath || record.correctionDiffPath, record.subtitleCorrectionDiff);
    return {
      version: record.version || 1,
      id: String(record.id || record.resultId || (runDir ? node.path.basename(runDir) : "")),
      resultId: String(record.resultId || record.id || ""),
      projectKey: record.projectKey,
      sequenceID: sequenceIdentity.sequenceID,
      sequenceKey: sequenceIdentity.sequenceKey,
      sequenceOwnerKey: sequenceIdentity.ownerKey,
      projectPath: record.projectPath || (context && context.projectPath ? context.projectPath : ""),
      projectName: record.projectName || (context && context.projectName ? context.projectName : ""),
      activeSequence: record.activeSequence || (context && context.activeSequence ? context.activeSequence : null),
      displayTitle: record.displayTitle || record.sourceName || subtitleHistoryDisplayTitle(record, context),
      createdAt: record.createdAt || "",
      updatedAt: record.updatedAt || "",
      model: record.model || (record.options && record.options.model ? record.options.model : ""),
      language: record.language || (record.options && record.options.language ? record.options.language : ""),
      captionCount: record.captionCount || processedEntries.length,
      sourceName: record.sourceName || "",
      target: record.target && typeof record.target === "object" ? record.target : {},
      options: record.options && typeof record.options === "object" ? record.options : {},
      splitSettings: subtitleNgModel.normalizeSubtitleSplitSettings(record.splitSettings || {}),
      rawSrtText: rawSrtText,
      rawJsonText: String(record.rawJsonText || readSubtitleHistoryText(files.rawJsonPath || record.sourceJsonPath)),
      processedSrt: processedSrt || subtitleNgModel.formatSrtEntries(processedEntries),
      sourceEntries: Array.isArray(record.sourceEntries) ? record.sourceEntries : subtitleNgModel.parseSrtEntries(rawSrtText || processedSrt),
      processedEntries: processedEntries,
      subtitleVariants: subtitleVariants,
      subtitleCorrectionDiff: correctionDiff,
      subtitleCaptionVariant: subtitleCodexModel.normalizeSubtitleVariant(record.subtitleCaptionVariant || "processed"),
      subtitlePreviewVariant: subtitleCodexModel.normalizeSubtitleVariant(record.subtitlePreviewVariant || record.subtitleCaptionVariant || "processed"),
      subtitleCaptionMode: normalizeSubtitleCaptionMode(record.subtitleCaptionMode || "korean"),
      subtitleCorrectionLanguage: subtitleCodexModel.normalizeCorrectionLanguage(record.subtitleCorrectionLanguage || "ko"),
      subtitleTranslationLanguage: subtitleCodexModel.normalizeTranslationLanguage(record.subtitleTranslationLanguage || "en"),
      sourceSrtPath: files.rawSrtPath || record.sourceSrtPath || "",
      sourceJsonPath: files.rawJsonPath || record.sourceJsonPath || "",
      processedSrtPath: files.processedSrtPath || record.processedSrtPath || record.srtPath || "",
      srtPath: files.processedSrtPath || record.processedSrtPath || record.srtPath || "",
      wavPath: record.wavPath || "",
      runDir: runDir,
      historyRunDir: runDir,
      recordPath: recordPath || subtitleHistoryRecordPath(record),
      files: files
    };
  }

  function createSubtitleHistoryRecord(result, context) {
    var projectKey = subtitleProjectKeyFromContext(context);
    var runDir = result && result.runDir ? result.runDir : "";
    var payload;
    var now = new Date().toISOString();
    var id;
    var sequence = context && context.activeSequence ? context.activeSequence : null;
    var sequenceIdentity;
    var sequenceName;
    var duration;
    if (!projectKey || !runDir || !result) {
      return null;
    }
    payload = subtitleBackupPayload(result);
    sequenceIdentity = subtitleHistoryModel.recordSequenceIdentity({
      target: payload.target || {},
      activeSequence: sequence
    });
    if (!sequenceIdentity.ownerKey) {
      return null;
    }
    id = result.resultId || node.path.basename(runDir);
    result.resultId = id;
    sequenceName = payload.target && payload.target.sequenceName ? payload.target.sequenceName : (sequence && sequence.name ? sequence.name : subtitleHistoryDisplayTitle(result, context));
    duration = subtitleHistoryDuration({
      target: payload.target || {},
      processedEntries: payload.processedEntries || []
    });
    return {
      version: 2,
      schema: "tf-agent-subtitle-history",
      id: id,
      resultId: id,
      projectKey: projectKey,
      sequenceID: sequenceIdentity.sequenceID,
      sequenceKey: sequenceIdentity.sequenceKey,
      sequenceOwnerKey: sequenceIdentity.ownerKey,
      projectPath: normalizePath(context && context.projectPath ? context.projectPath : ""),
      projectName: context && context.projectName ? String(context.projectName || "") : "",
      activeSequence: sequence,
      sequenceName: sequenceName,
      duration: duration,
      createdAt: result.createdAt || now,
      updatedAt: now,
      displayTitle: subtitleHistoryDisplayTitle(result, context),
      sourceName: payload.sourceName || "",
      model: result.options && result.options.model ? result.options.model : "",
      language: result.options && result.options.language ? result.options.language : "",
      captionCount: (payload.processedEntries || []).length,
      target: payload.target || {},
      options: payload.options || {},
      rawSrtText: payload.rawSrtText || "",
      rawJsonText: payload.rawJsonText || "",
      processedSrt: payload.processedSrt || "",
      sourceEntries: payload.sourceEntries || [],
      processedEntries: payload.processedEntries || [],
      subtitleVariants: payload.subtitleVariants || {},
      subtitleCorrectionDiff: payload.subtitleCorrectionDiff || null,
      subtitlePreviewVariant: payload.subtitlePreviewVariant || "processed",
      subtitleCaptionVariant: payload.subtitleCaptionVariant || "processed",
      subtitleCaptionMode: payload.subtitleCaptionMode || "korean",
      subtitleCorrectionLanguage: payload.subtitleCorrectionLanguage || "ko",
      subtitleTranslationLanguage: payload.subtitleTranslationLanguage || "en",
      splitSettings: payload.splitSettings || {},
      sourceSrtPath: result.sourceSrtPath || "",
      sourceJsonPath: result.sourceJsonPath || "",
      processedSrtPath: result.processedSrtPath || result.srtPath || "",
      srtPath: result.srtPath || "",
      wavPath: result.wavPath || "",
      runDir: runDir,
      historyRunDir: runDir,
      files: {}
    };
  }

  function saveSubtitleHistoryRecord(record) {
    var context = state.subtitleProjectContext || {};
    var existing;
    var records;
    var runDir;
    var saved;
    var previousRecord;
    if (!record || !record.projectKey || !node.available || !node.fs || !node.path) {
      return null;
    }
    runDir = record.historyRunDir || record.runDir;
    if (!runDir) {
      return null;
    }
    node.fs.mkdirSync(runDir, { recursive: true });
    record.files = record.files || {};
    record.files.rawSrtPath = writeSubtitleHistoryFile(runDir, "raw.srt", record.rawSrtText, record.sourceSrtPath);
    record.files.rawJsonPath = writeSubtitleHistoryFile(runDir, "raw.json", record.rawJsonText, record.sourceJsonPath);
    record.files.processedSrtPath = writeSubtitleHistoryFile(runDir, "processed.srt", record.processedSrt, record.processedSrtPath || record.srtPath);
    writeSubtitleHistoryVariantFiles(record);
    record.sourceSrtPath = record.files.rawSrtPath || record.sourceSrtPath || "";
    record.sourceJsonPath = record.files.rawJsonPath || record.sourceJsonPath || "";
    record.processedSrtPath = record.files.processedSrtPath || record.processedSrtPath || record.srtPath || "";
    record.srtPath = record.processedSrtPath || record.srtPath || "";
    record.recordPath = subtitleHistoryRecordPath(record);
    record.updatedAt = new Date().toISOString();
    node.fs.writeFileSync(record.recordPath, JSON.stringify(record, null, 2), "utf8");
    existing = loadSubtitleHistoryRecords(context);
    saved = normalizeSubtitleHistoryRecord(record, context, record.recordPath) || record;
    if (!subtitleHistoryModel.recordSequenceOwnerKey(saved)) {
      throw new Error("자막 기록에 시퀀스 식별자가 없어 저장하지 않았습니다.");
    }
    previousRecord = subtitleHistoryModel.recordForSequence(existing.records || [], saved);
    records = subtitleHistoryModel.replaceRecordForSequence(existing.records || [], saved);
    writeSubtitleHistoryIndex(context, records);
    state.subtitleHistoryRecords = records;
    state.activeSubtitleHistoryId = record.id;
    state.subtitleHistorySkipped = existing.subtitleHistorySkipped || 0;
    saved.previousSequenceRecord = previousRecord && previousRecord.id !== saved.id ? previousRecord : null;
    return saved;
  }

  function removeReplacedSubtitleHistoryRun(savedRecord, context) {
    var previous = savedRecord && savedRecord.previousSequenceRecord ? savedRecord.previousSequenceRecord : null;
    var historyDir;
    var previousDir;
    var nextDir;
    var relative;
    var records = state.subtitleHistoryRecords || [];
    var candidateDir;
    var i;
    if (!previous || !node.available || !node.fs || !node.path || typeof node.fs.rmSync !== "function") {
      return "";
    }
    historyDir = node.path.resolve(subtitleProjectHistoryDir(context));
    previousDir = node.path.resolve(String(previous.historyRunDir || previous.runDir || ""));
    nextDir = node.path.resolve(String(savedRecord.historyRunDir || savedRecord.runDir || ""));
    relative = node.path.relative(historyDir, previousDir);
    if (!relative || relative.indexOf("..") === 0 || node.path.isAbsolute(relative) || previousDir === nextDir) {
      return " 이전 자막 작업 폴더는 안전 경계를 확인하지 못해 보존했습니다.";
    }
    for (i = 0; i < records.length; i += 1) {
      candidateDir = node.path.resolve(String(records[i].historyRunDir || records[i].runDir || ""));
      if (candidateDir === previousDir) {
        return " 이전 자막 작업 폴더가 아직 참조되어 보존했습니다.";
      }
    }
    try {
      if (node.fs.existsSync(previousDir)) {
        node.fs.rmSync(previousDir, { recursive: true, force: true });
      }
      return "";
    } catch (error) {
      return " 새 자막은 저장됐지만 이전 작업 폴더 정리는 실패했습니다: " + errorMessage(error);
    }
  }

  function persistCurrentSubtitleHistoryRecord() {
    var record;
    var saved;
    if (!state.subtitleResult || !state.subtitleProjectContext) {
      return null;
    }
    try {
      record = createSubtitleHistoryRecord(state.subtitleResult, state.subtitleProjectContext);
      saved = saveSubtitleHistoryRecord(record);
      if (saved) {
        state.subtitleResult.resultId = saved.id;
        state.subtitleResult.historyRunDir = saved.historyRunDir || saved.runDir || "";
        state.subtitleResult.historyRecordId = saved.id;
        refreshSubtitleProjectHistory({ restoreActive: false });
      }
      return saved;
    } catch (_) {
      return null;
    }
  }

  function loadSubtitleHistoryRecords(context) {
    var projectKey = subtitleProjectKeyFromContext(context);
    var dir;
    var index;
    var idSet = {};
    var slotOwnerByPath = {};
    var recordPaths = [];
    var records = [];
    var subtitleHistorySkipped = 0;
    var collapsed;
    var useSequenceSlots = false;
    var slotKeys;
    var slotKey;
    var i;
    var entry;
    var recordPath;
    var text;
    var record;
    function addRecordPath(pathValue, expectedOwnerKey) {
      var normalized = normalizePath(pathValue || "");
      if (normalized && !idSet[normalized]) {
        idSet[normalized] = true;
        recordPaths.push(pathValue);
      }
      if (normalized && expectedOwnerKey) {
        slotOwnerByPath[normalized] = String(expectedOwnerKey || "");
      }
    }
    if (!projectKey || !node.available || !node.fs || !node.path) {
      return { projectKey: projectKey, records: [], subtitleHistorySkipped: 0 };
    }
    dir = subtitleProjectHistoryDir(context);
    index = readSubtitleHistoryIndex(context);
    if (index && index.corrupt) {
      subtitleHistorySkipped += 1;
    }
    useSequenceSlots = !!(index && index.version === 2 && !index.corrupt && !index.missing && index.recordsBySequence && typeof index.recordsBySequence === "object");
    if (useSequenceSlots) {
      slotKeys = Object.keys(index.recordsBySequence);
      for (i = 0; i < slotKeys.length; i += 1) {
        slotKey = slotKeys[i];
        entry = index.recordsBySequence[slotKey];
        if (entry && entry.runDir) {
          addRecordPath(node.path.join(entry.runDir, "record.json"), slotKey);
        } else {
          subtitleHistorySkipped += 1;
        }
      }
    } else if (index && Array.isArray(index.records)) {
      for (i = 0; i < index.records.length; i += 1) {
        entry = index.records[i];
        if (entry && entry.runDir) {
          addRecordPath(node.path.join(entry.runDir, "record.json"));
        }
      }
    }
    if (!useSequenceSlots) {
      try {
        node.fs.readdirSync(dir).forEach(function (name) {
          var candidateDir = node.path.join(dir, name);
          var stat;
          try {
            stat = node.fs.statSync(candidateDir);
            if (stat && stat.isDirectory && stat.isDirectory()) {
              addRecordPath(node.path.join(candidateDir, "record.json"));
            }
          } catch (_) {}
        });
      } catch (_) {}
    }
    for (i = 0; i < recordPaths.length; i += 1) {
      recordPath = recordPaths[i];
      try {
        if (!node.fs.existsSync(recordPath)) {
          subtitleHistorySkipped += 1;
          continue;
        }
        text = node.fs.readFileSync(recordPath, "utf8");
        record = normalizeSubtitleHistoryRecord(JSON.parse(text || "{}"), context, recordPath);
        if (record && record.projectKey === projectKey) {
          if (useSequenceSlots && subtitleHistoryModel.recordSequenceOwnerKey(record) !== slotOwnerByPath[normalizePath(recordPath)]) {
            subtitleHistorySkipped += 1;
          } else {
            records.push(record);
          }
        } else {
          subtitleHistorySkipped += 1;
        }
      } catch (_) {
        subtitleHistorySkipped += 1;
      }
    }
    collapsed = subtitleHistoryModel.collapseRecordsBySequence(records);
    records = collapsed.records || [];
    subtitleHistorySkipped += collapsed.skipped || 0;
    return {
      projectKey: projectKey,
      records: records,
      subtitleHistorySkipped: subtitleHistorySkipped
    };
  }

  function restoreSubtitleHistoryRecord(record) {
    var restored = normalizeSubtitleHistoryRecord(record, state.subtitleProjectContext || {}, record && record.recordPath ? record.recordPath : "");
    if (!restored) {
      setSubtitleStatus("자막 기록을 불러오지 못했습니다. 파일이 없거나 형식이 올바르지 않습니다.", true);
      return null;
    }
    if (restored.target && state.subtitleProjectContext && !subtitleTargetMatchesCurrentSequence(restored.target, state.subtitleProjectContext)) {
      setSubtitleStatus("현재 활성 시퀀스와 다른 자막 기록입니다. 해당 시퀀스를 선택하고 새로고침한 뒤 사용하세요.", true);
      return null;
    }
    if (!restored.srtPath) {
      restored.srtPath = writeRestoredSubtitleSrt(restored);
      restored.processedSrtPath = restored.srtPath;
    }
    state.subtitleResult = restored;
    state.subtitleSplitSettings = restored.splitSettings;
    state.subtitleCaptionVariant = restored.subtitleCaptionVariant || "processed";
    state.subtitlePreviewVariant = restored.subtitlePreviewVariant || restored.subtitleCaptionVariant || "processed";
    state.subtitleCaptionMode = normalizeSubtitleCaptionMode(restored.subtitleCaptionMode || "korean");
    state.subtitleCorrectionLanguage = restored.subtitleCorrectionLanguage || state.subtitleCorrectionLanguage;
    state.subtitleTranslationLanguage = restored.subtitleTranslationLanguage || state.subtitleTranslationLanguage;
    state.activeSubtitleHistoryId = record.id;
    applySubtitleSplitControls(state.subtitleSplitSettings);
    ensureSubtitleVariants(restored);
    applySubtitleVariantToCurrentResult(state.subtitlePreviewVariant);
    setSubtitleStagePanel("review");
    if (els.subtitleResultSummary) {
      els.subtitleResultSummary.textContent = "기록 불러옴 · " + subtitleSplitSummary(restored.splitSettings, (restored.processedEntries || []).length);
    }
    refreshSubtitleActionAvailability();
    renderSubtitleHistoryRecords();
    setSubtitleStatus("프로젝트 자막 기록을 불러왔습니다. 캡션 트랙 생성과 SRT 내보내기를 바로 사용할 수 있습니다.");
    return restored;
  }

  function refreshSubtitleProjectHistoryOnTabOpen() {
    var now = Date.now();
    if (state.subtitleHistoryRefreshPromise) {
      return state.subtitleHistoryRefreshPromise;
    }
    if (state.subtitleHistoryLastRefreshAt && now - state.subtitleHistoryLastRefreshAt < SUBTITLE_HISTORY_TAB_REFRESH_TTL_MS) {
      return Promise.resolve();
    }
    state.subtitleHistoryRefreshPromise = refreshSubtitleProjectHistory({ restoreActive: false });
    state.subtitleHistoryRefreshPromise.then(function () {
      state.subtitleHistoryRefreshPromise = null;
    }, function () {
      state.subtitleHistoryRefreshPromise = null;
    });
    return state.subtitleHistoryRefreshPromise;
  }

  async function refreshSubtitleProjectHistory(options) {
    var settings = options || {};
    var context = await fetchSubtitleProjectContext();
    var previousKey = state.subtitleProjectKey;
    var loaded;
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    if (!state.subtitleProjectKey) {
      if (previousKey) {
        state.subtitleResult = null;
        state.activeSubtitleHistoryId = "";
        renderSubtitlePreview("");
        renderSubtitleWordList();
        refreshSubtitleNgCandidates();
      }
      state.subtitleHistoryRecords = [];
      state.subtitleHistorySkipped = 0;
      state.subtitleHistoryLastRefreshAt = Date.now();
      renderSubtitleHistoryRecords();
      return;
    }
    if (previousKey && previousKey !== state.subtitleProjectKey) {
      state.subtitleResult = null;
      state.activeSubtitleHistoryId = "";
      renderSubtitlePreview("");
      renderSubtitleWordList();
      refreshSubtitleNgCandidates();
    }
    loaded = loadSubtitleHistoryRecords(context);
    state.subtitleHistoryRecords = loaded.records || [];
    state.subtitleHistorySkipped = loaded.subtitleHistorySkipped || 0;
    state.subtitleHistoryLastRefreshAt = Date.now();
    renderSubtitleHistoryRecords();
  }


  function appendLimitedText(current, chunk, maxLength) {
    var next = String(current || "") + String(chunk || "");
    var max = maxLength || 1024 * 1024;
    if (next.length > max) {
      return next.slice(next.length - max);
    }
    return next;
  }

  function tailText(text, maxLength) {
    var value = String(text || "");
    var max = maxLength || 3000;
    return value.length > max ? value.slice(value.length - max) : value;
  }

  function runProcess(command, args, options) {
    return new Promise(function (resolve, reject) {
      var child;
      var stdout = "";
      var stderr = "";
      var done = false;
      var timeoutMs = options && options.timeoutMs ? options.timeoutMs : HOST_ACTION_TIMEOUT_MS;
      var softTimeoutMs = options && options.softTimeoutMs ? options.softTimeoutMs : 0;
      var spawnEnv = null;
      var timer;
      var softTimer;
      var softTimedOut = false;
      var key;
      function completeProcess() {
        clearTimeout(timer);
        clearTimeout(softTimer);
        if (options && typeof options.onDone === "function") {
          try {
            options.onDone(child);
          } catch (_) {}
        }
      }
      if (options && options.env && typeof process !== "undefined" && process.env) {
        spawnEnv = {};
        for (key in process.env) {
          if (Object.prototype.hasOwnProperty.call(process.env, key)) {
            spawnEnv[key] = process.env[key];
          }
        }
        for (key in options.env) {
          if (Object.prototype.hasOwnProperty.call(options.env, key)) {
            spawnEnv[key] = options.env[key];
          }
        }
      }
      try {
        child = node.childProcess.spawn(command, args || [], {
          cwd: options && options.cwd ? options.cwd : undefined,
          env: spawnEnv || undefined,
          windowsHide: true
        });
      } catch (error) {
        reject(error);
        return;
      }
      if (options && typeof options.onChild === "function") {
        try {
          options.onChild(child);
        } catch (_) {}
      }
      if (softTimeoutMs > 0 && softTimeoutMs < timeoutMs) {
        softTimer = setTimeout(function () {
          if (done) {
            return;
          }
          softTimedOut = true;
          if (options && typeof options.onSoftTimeout === "function") {
            try {
              options.onSoftTimeout({
                stdout: stdout,
                stderr: stderr,
                command: command,
                args: args || []
              });
            } catch (_) {}
          }
        }, softTimeoutMs);
      }
      timer = setTimeout(function () {
        if (done) {
          return;
        }
        done = true;
        completeProcess();
        try {
          child.kill();
        } catch (_) {}
        reject(new Error("프로세스 응답 시간이 초과되었습니다: " + command));
      }, timeoutMs);
      if (child.stdout) {
        child.stdout.on("data", function (chunk) {
          stdout = appendLimitedText(stdout, chunk, 2 * 1024 * 1024);
          if (options && typeof options.onStdout === "function") {
            options.onStdout(String(chunk || ""));
          }
        });
      }
      if (child.stderr) {
        child.stderr.on("data", function (chunk) {
          stderr = appendLimitedText(stderr, chunk, 2 * 1024 * 1024);
          if (options && typeof options.onStderr === "function") {
            options.onStderr(String(chunk || ""));
          }
        });
      }
      child.on("error", function (error) {
        if (done) {
          return;
        }
        done = true;
        completeProcess();
        reject(error);
      });
      child.on("close", function (code) {
        if (done) {
          return;
        }
        done = true;
        completeProcess();
        if (code !== 0) {
          reject(new Error(command + " 종료 코드 " + code + "\n" + tailText(stderr || stdout, 4000)));
          return;
        }
        resolve({ stdout: stdout, stderr: stderr, code: code, softTimedOut: softTimedOut });
      });
    });
  }

  function quoteWindowsBatchFileArg(value) {
    var text = String(value || "");
    if (/["\r\n]/.test(text)) {
      throw new Error("Unsafe Codex CLI command argument.");
    }
    return "\"" + text.replace(/%/g, "%%") + "\"";
  }

  function writeWindowsBatchWrapper(command, args, cwd) {
    var env = typeof process !== "undefined" && process.env ? process.env : {};
    var tempRoot = env.TEMP || env.TMP || cwd || ".";
    var prefix;
    var wrapperDir;
    var wrapperPath;
    var line;

    if (!node.available || !node.fs || !node.path || !node.fs.writeFileSync) {
      throw new Error("Codex CLI batch runner needs filesystem access.");
    }
    if (/["\r\n]/.test(String(command || ""))) {
      throw new Error("Unsafe Codex CLI command path.");
    }

    prefix = node.path.join(tempRoot, "tf-agent-codex-");
    if (node.fs.mkdtempSync) {
      wrapperDir = node.fs.mkdtempSync(prefix);
      wrapperPath = node.path.join(wrapperDir, "run.cmd");
    } else {
      wrapperPath = node.path.join(tempRoot, "tf-agent-codex-" + Date.now() + ".cmd");
    }
    line = [command].concat(args || []).map(quoteWindowsBatchFileArg).join(" ");
    node.fs.writeFileSync(wrapperPath, "@echo off\r\nsetlocal DisableDelayedExpansion\r\ncall " + line + "\r\nexit /b %ERRORLEVEL%\r\n", "utf8");
    return { path: wrapperPath, dir: wrapperDir || "" };
  }

  function cleanupWindowsBatchWrapper(wrapper) {
    if (!wrapper || !node.available || !node.fs) {
      return;
    }
    try {
      if (wrapper.path && node.fs.unlinkSync) {
        node.fs.unlinkSync(wrapper.path);
      }
    } catch (_) {}
    try {
      if (wrapper.dir && node.fs.rmdirSync) {
        node.fs.rmdirSync(wrapper.dir);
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

  function killCodexProcessTree(child) {
    var killed = false;
    if (child && child.pid && typeof process !== "undefined" && process.platform === "win32" && node.available && node.childProcess && typeof node.childProcess.spawnSync === "function") {
      try {
        node.childProcess.spawnSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"], {
          windowsHide: true,
          stdio: "ignore"
        });
        killed = true;
      } catch (_) {}
    }
    try {
      if (child && typeof child.kill === "function") {
        child.kill();
        killed = true;
      }
    } catch (_) {}
    return killed;
  }

  function isCodexVersionText(text) {
    return /\bcodex(?:-cli)?\b/i.test(String(text || ""));
  }

  function spawnCodexVersionProbe(command) {
    var batchWrapper = null;
    var result;
    if (!node.available || !node.childProcess || typeof node.childProcess.spawnSync !== "function") {
      return null;
    }
    try {
      if (typeof process !== "undefined" && process.platform === "win32" && isWindowsBatchCommand(command)) {
        batchWrapper = writeWindowsBatchWrapper(command, ["--version"], undefined);
        result = node.childProcess.spawnSync("cmd.exe", ["/d", "/s", "/c", batchWrapper.path], {
          encoding: "utf8",
          windowsHide: true,
          windowsVerbatimArguments: false,
          timeout: 15000
        });
      } else if (typeof process !== "undefined" && process.platform === "win32" && isWindowsPowerShellScript(command)) {
        result = node.childProcess.spawnSync("powershell.exe", windowsPowerShellArgs(command, ["--version"]), {
          encoding: "utf8",
          windowsHide: true,
          timeout: 15000
        });
      } else {
        result = node.childProcess.spawnSync(command, ["--version"], {
          encoding: "utf8",
          windowsHide: true,
          timeout: 15000
        });
      }
      return result;
    } catch (_) {
      return { status: 1, stdout: "", stderr: "" };
    } finally {
      cleanupWindowsBatchWrapper(batchWrapper);
    }
  }

  function isValidCodexRunner(command) {
    var result = spawnCodexVersionProbe(command);
    var text;
    if (!result) {
      return true;
    }
    if (result.error) {
      return false;
    }
    text = String(result.stdout || "") + "\n" + String(result.stderr || "");
    return result.status === 0 && isCodexVersionText(text);
  }

  function readConfiguredCodexPath() {
    var configPaths = [];
    var fields = ["codexPath", "codexBin", "codexBinary", "codexCliPath"];
    var env = typeof process !== "undefined" && process.env ? process.env : {};
    var i;
    var j;
    var filePath;
    var parsed;
    var value;

    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    if (env.TFAGENT_CODEX_CONFIG) {
      configPaths.push(env.TFAGENT_CODEX_CONFIG);
    }
    if (env.APPDATA) {
      configPaths.push(node.path.join(env.APPDATA, "TFAgent", "settings.json"));
      configPaths.push(node.path.join(env.APPDATA, "PremiereAgent", "settings.json"));
    }
    if (env.LOCALAPPDATA) {
      configPaths.push(node.path.join(env.LOCALAPPDATA, "TFAgent", "settings.json"));
    }
    if (env.XDG_CONFIG_HOME) {
      configPaths.push(node.path.join(env.XDG_CONFIG_HOME, "TFAgent", "settings.json"));
      configPaths.push(node.path.join(env.XDG_CONFIG_HOME, "PremiereAgent", "settings.json"));
    }
    if (env.HOME) {
      configPaths.push(node.path.join(env.HOME, "Library", "Application Support", "TFAgent", "settings.json"));
      configPaths.push(node.path.join(env.HOME, "Library", "Application Support", "PremiereAgent", "settings.json"));
      configPaths.push(node.path.join(env.HOME, ".config", "TFAgent", "settings.json"));
      configPaths.push(node.path.join(env.HOME, ".config", "PremiereAgent", "settings.json"));
    }
    for (i = 0; i < configPaths.length; i += 1) {
      filePath = configPaths[i];
      if (!filePath || !node.fs.existsSync(filePath)) {
        continue;
      }
      try {
        parsed = JSON.parse(node.fs.readFileSync(filePath, "utf8"));
      } catch (_) {
        parsed = null;
      }
      for (j = 0; j < fields.length; j += 1) {
        value = parsed && parsed[fields[j]];
        if (typeof value === "string" && value.trim()) {
          return value.trim();
        }
      }
    }
    return "";
  }

  function pushCodexRunnerCandidate(candidates, candidate) {
    var text = String(candidate || "").trim();
    var hasExtension = false;
    var extensions = [".cmd", ".exe", ".bat", ".ps1"];
    var i;
    if (!text) {
      return;
    }
    if (node.available && node.path && node.path.extname) {
      hasExtension = !!node.path.extname(text);
    } else {
      hasExtension = /\.[^\\/]+$/.test(text);
    }
    if (typeof process !== "undefined" && process.platform === "win32" && !hasExtension) {
      for (i = 0; i < extensions.length; i += 1) {
        candidates.push(text + extensions[i]);
      }
    }
    candidates.push(text);
  }

  function codexRunnerCandidatePaths() {
    var candidates = [];
    var found = "";
    var appData;
    var localAppData;
    var home;
    var npmPrefix;
    var configured;
    var installDir;
    var localRoots;
    var i;
    if (typeof process !== "undefined" && process.env) {
      if (process.env.CODEX_BIN) {
        pushCodexRunnerCandidate(candidates, process.env.CODEX_BIN);
      }
    }
    configured = readConfiguredCodexPath();
    if (configured) {
      pushCodexRunnerCandidate(candidates, configured);
    }
    found = firstCommandPath("codex");
    if (found) {
      pushCodexRunnerCandidate(candidates, found);
    }
    if (typeof process !== "undefined" && process.env) {
      if (process.env.CODEX_INSTALL_DIR && node.available && node.path) {
        installDir = process.env.CODEX_INSTALL_DIR;
        pushCodexRunnerCandidate(candidates, node.path.join(installDir, "codex"));
        if (process.platform === "win32") {
          candidates.push(node.path.join(installDir, "codex.exe"));
          candidates.push(node.path.join(installDir, "codex.cmd"));
          candidates.push(node.path.join(installDir, "codex.bat"));
          candidates.push(node.path.join(installDir, "codex.ps1"));
        }
      }
      appData = process.env.APPDATA || "";
      if (appData && node.available && node.path) {
        candidates.push(node.path.join(appData, "npm", "codex.cmd"));
        candidates.push(node.path.join(appData, "npm", "codex.CMD"));
        candidates.push(node.path.join(appData, "npm", "codex.bat"));
        candidates.push(node.path.join(appData, "npm", "codex.ps1"));
      }
      npmPrefix = process.env.npm_config_prefix || process.env.NPM_CONFIG_PREFIX || "";
      if (npmPrefix && node.available && node.path) {
        pushCodexRunnerCandidate(candidates, node.path.join(npmPrefix, "bin", "codex"));
      }
      home = process.env.HOME || "";
      if (home && node.available && node.path) {
        pushCodexRunnerCandidate(candidates, node.path.join(home, ".npm-global", "bin", "codex"));
        pushCodexRunnerCandidate(candidates, node.path.join(home, ".local", "bin", "codex"));
      }
      localAppData = process.env.LOCALAPPDATA || "";
      if (localAppData && node.available && node.path) {
        localRoots = [
          node.path.join(localAppData, "Programs", "OpenAI", "Codex", "bin"),
          node.path.join(localAppData, "Programs", "Codex", "bin"),
          node.path.join(localAppData, "Programs", "codex")
        ];
        for (i = 0; i < localRoots.length; i += 1) {
          candidates.push(node.path.join(localRoots[i], "codex.exe"));
          candidates.push(node.path.join(localRoots[i], "codex.cmd"));
          candidates.push(node.path.join(localRoots[i], "codex.bat"));
          candidates.push(node.path.join(localRoots[i], "codex.ps1"));
        }
      }
      if (process.env.ProgramFiles && node.available && node.path) {
        candidates.push(node.path.join(process.env.ProgramFiles, "nodejs", "codex.cmd"));
        candidates.push(node.path.join(process.env.ProgramFiles, "OpenAI", "Codex", "bin", "codex.exe"));
        candidates.push(node.path.join(process.env.ProgramFiles, "OpenAI", "Codex", "bin", "codex.cmd"));
        candidates.push(node.path.join(process.env.ProgramFiles, "OpenAI", "Codex", "bin", "codex.bat"));
        candidates.push(node.path.join(process.env.ProgramFiles, "Codex", "bin", "codex.exe"));
        candidates.push(node.path.join(process.env.ProgramFiles, "Codex", "bin", "codex.cmd"));
        candidates.push(node.path.join(process.env.ProgramFiles, "Codex", "bin", "codex.bat"));
      }
    }
    candidates.push("/opt/homebrew/bin/codex");
    candidates.push("/usr/local/bin/codex");
    pushCodexRunnerCandidate(candidates, "codex");
    return candidates.filter(function (item, index) {
      return item && candidates.indexOf(item) === index;
    });
  }

  function findCodexRunner() {
    var candidates;
    var command;
    var i;
    if (!node.available || !node.childProcess) {
      return null;
    }
    candidates = codexRunnerCandidatePaths();
    if (state.subtitleCodexRunner && state.subtitleCodexRunner.command) {
      return state.subtitleCodexRunner;
    }
    for (i = 0; i < candidates.length; i += 1) {
      command = candidates[i];
      if (node.path && /[\\/]/.test(command) && node.fs && !node.fs.existsSync(command)) {
        continue;
      }
      if (!isValidCodexRunner(command)) {
        continue;
      }
      state.subtitleCodexRunner = {
        command: command,
        label: /\.(cmd|bat|ps1)$/i.test(command) ? command.replace(/^.*[\\/]/, "") : "codex"
      };
      return state.subtitleCodexRunner;
    }
    return null;
  }

  function codexFailureMessage(error, stderr, stdout) {
    var text = [errorMessage(error), stderr || "", stdout || ""].join("\n");
    if (/unexpected argument.*ask-for-approval|--ask-for-approval/i.test(text)) {
      return "Codex CLI 실행 옵션 오류";
    }
    if (/ENOENT|not recognized|not found|cannot find|찾을 수/i.test(text)) {
      return "Codex CLI 확인 필요";
    }
    if (/login|auth|credential|unauthori[sz]ed|not authenticated|API key|로그인/i.test(text)) {
      return "Codex CLI 로그인 필요";
    }
    if (/timeout|시간/i.test(text)) {
      return "Codex CLI 실행 시간이 초과되었습니다";
    }
    return "Codex CLI 실행 실패";
  }

  function subtitleCodexLastMessagePath() {
    var root;
    var dir;
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    root = agentLocalRoot();
    if (!root) {
      return "";
    }
    dir = node.path.join(root, "subtitles", "codex");
    node.fs.mkdirSync(dir, { recursive: true });
    return node.path.join(dir, "codex-last-message-" + Date.now() + ".txt");
  }

  function readCompletedOutputFile(outputFile) {
    var stat;
    if (!outputFile || !node.available || !node.fs || !node.fs.existsSync(outputFile)) {
      return "";
    }
    try {
      stat = node.fs.statSync(outputFile);
      if (!stat || !stat.size) {
        return "";
      }
    } catch (_) {
      return "";
    }
    try {
      return node.fs.readFileSync(outputFile, "utf8") || "";
    } catch (_) {
      return "";
    }
  }

  function runCodexCli(runner, prompt, options) {
    return new Promise(function (resolve, reject) {
      var command = runner && runner.command ? runner.command : "";
      var args = [
        "--ask-for-approval",
        "never",
        "exec",
        "--skip-git-repo-check",
        "--ephemeral",
        "--ignore-rules",
        "--sandbox",
        "read-only",
        "--color",
        "never"
      ];
      var cwd = options && options.cwd ? options.cwd : state.extensionRoot;
      var timeoutMs = options && options.timeoutMs ? options.timeoutMs : SUBTITLE_CODEX_TIMEOUT_MS;
      var softTimeoutMs = options && options.softTimeoutMs ? options.softTimeoutMs : 0;
      var outputFile = options && options.outputFile ? options.outputFile : "";
      var outputSchema = options && options.outputSchema ? options.outputSchema : "";
      var child;
      var stdout = "";
      var stderr = "";
      var done = false;
      var timer;
      var softTimer;
      var softTimedOut = false;
      var batchWrapper = null;
      function finish(error, result) {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        clearTimeout(softTimer);
        cleanupWindowsBatchWrapper(batchWrapper);
        if (error) {
          reject(error);
          return;
        }
        resolve(result);
      }
      if (cwd) {
        args.push("-C", cwd);
      }
      if (options && options.ignoreUserConfig) {
        args.push("--ignore-user-config");
      }
      if (outputSchema) {
        args.push("--output-schema", outputSchema);
      }
      if (outputFile) {
        args.push("--output-last-message", outputFile);
      }
      args.push("-");
      if (!command) {
        reject(new Error("Codex CLI 확인 필요"));
        return;
      }
      try {
        if (typeof process !== "undefined" && process.platform === "win32" && isWindowsBatchCommand(command)) {
          batchWrapper = writeWindowsBatchWrapper(command, args, cwd || undefined);
          child = node.childProcess.spawn("cmd.exe", ["/d", "/s", "/c", batchWrapper.path], {
            cwd: cwd || undefined,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true,
            windowsVerbatimArguments: false
          });
        } else if (typeof process !== "undefined" && process.platform === "win32" && isWindowsPowerShellScript(command)) {
          child = node.childProcess.spawn("powershell.exe", windowsPowerShellArgs(command, args), {
            cwd: cwd || undefined,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true
          });
        } else {
          child = node.childProcess.spawn(command, args, {
            cwd: cwd || undefined,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true
          });
        }
      } catch (error) {
        cleanupWindowsBatchWrapper(batchWrapper);
        reject(new Error(codexFailureMessage(error, "", "")));
        return;
      }
      if (softTimeoutMs > 0 && softTimeoutMs < timeoutMs) {
        softTimer = setTimeout(function () {
          if (done) {
            return;
          }
          softTimedOut = true;
          if (options && typeof options.onSoftTimeout === "function") {
            try {
              options.onSoftTimeout({
                stdout: stdout,
                stderr: stderr,
                outputFile: outputFile,
                args: args
              });
            } catch (_) {}
          }
        }, softTimeoutMs);
      }
      timer = setTimeout(function () {
        var recoveredOutput = readCompletedOutputFile(outputFile);
        killCodexProcessTree(child);
        if (recoveredOutput) {
          finish(null, {
            stdout: recoveredOutput,
            stderr: stderr,
            code: null,
            outputFile: outputFile,
            softTimedOut: softTimedOut,
            outputRecoveredAfterTimeout: true
          });
          return;
        }
        finish(new Error("Codex CLI 실행 시간이 초과되었습니다"));
      }, timeoutMs);
      if (child.stdout) {
        child.stdout.on("data", function (chunk) {
          stdout += String(chunk || "");
        });
      }
      if (child.stderr) {
        child.stderr.on("data", function (chunk) {
          stderr = appendLimitedText(stderr, chunk, 256 * 1024);
        });
      }
      child.on("error", function (error) {
        finish(new Error(codexFailureMessage(error, stderr, stdout)));
      });
      child.on("close", function (code) {
        if (code !== 0) {
          finish(new Error(codexFailureMessage(new Error("exit " + code), stderr, stdout)));
          return;
        }
        stdout = readCompletedOutputFile(outputFile) || stdout;
        finish(null, { stdout: stdout, stderr: stderr, code: code, outputFile: outputFile, softTimedOut: softTimedOut });
      });
      if (child.stdin) {
        child.stdin.end(prompt, "utf8");
      }
    });
  }

  function subtitleCodexPromptEntries(preferCorrected) {
    var result = state.subtitleResult;
    var variants;
    if (!result) {
      return [];
    }
    variants = ensureSubtitleVariants(result);
    if (preferCorrected && variants.corrected && variants.corrected.entries && variants.corrected.entries.length) {
      return cloneSubtitleEntries(variants.corrected.entries);
    }
    if (variants.processed && variants.processed.entries && variants.processed.entries.length) {
      return cloneSubtitleEntries(variants.processed.entries);
    }
    return result.processedEntries ? cloneSubtitleEntries(result.processedEntries) : [];
  }

  async function runSubtitleCodexTask(prompt, label) {
    var runner = findCodexRunner();
    var result;
    var outputFile;
    if (!runner) {
      throw new Error("Codex CLI 확인 필요");
    }
    setSubtitleCodexStatus(label || "Codex CLI 실행 중");
    outputFile = subtitleCodexLastMessagePath();
    result = await runCodexCli(runner, prompt, {
      cwd: state.extensionRoot,
      softTimeoutMs: SUBTITLE_CODEX_TIMEOUT_MS,
      timeoutMs: SUBTITLE_CODEX_HARD_TIMEOUT_MS,
      outputFile: outputFile,
      onSoftTimeout: function () {
        setSubtitleCodexStage(state.subtitleCodexStage || "running", (label || "Codex CLI 실행") + " 시간이 오래 걸립니다. PC 성능과 자막 길이에 따라 계속 기다립니다.");
        setSubtitleStatus((label || "Codex CLI 실행") + "이 예상보다 오래 걸리고 있습니다. 프로세스를 유지한 채 완료된 output을 기다립니다.");
      }
    });
    state.subtitleCodexRunner = runner;
    return String(result.stdout || "");
  }

  function currentSubtitleResultForAnalysis(context) {
    var result = state.subtitleResult;
    var count;
    if (!result) {
      return null;
    }
    if (result.target && context && !subtitleTargetMatchesCurrentSequence(result.target, context)) {
      return null;
    }
    count = currentSubtitleResultCaptionCount();
    return count ? result : null;
  }

  function fallbackSubtitleResultForAnalysis(context, reason) {
    var result = currentSubtitleResultForAnalysis(context);
    var count;
    var reasonText = trimText(reason || "");
    if (!result) {
      return null;
    }
    count = currentSubtitleResultCaptionCount();
    renderSubtitlePreviewForSelectedVariant();
    renderSubtitleWordList();
    refreshSubtitleNgCandidates();
    if (context) {
      state.subtitleProjectContext = context;
      state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    }
    if (els.subtitleResultSummary) {
      els.subtitleResultSummary.textContent = "현재 자막 결과 사용 · " + subtitleSplitSummary(result.splitSettings, count);
    }
    setSubtitleStatus("Premiere CEP API로 활성 캡션 트랙을 직접 읽을 수 없어 현재 자막 결과 " + String(count) + "개를 사용합니다." + (reasonText ? " 원인: " + reasonText : ""));
    return result;
  }

  async function refreshActiveSubtitleResultForAnalysis(actionLabel) {
    var freshTarget = await ensureFreshSubtitleTargetsForAction(actionLabel || "자막 분석");
    var target = freshTarget.target;
    var context = freshTarget.context;
    var raw;
    var parsed;
    var data;
    var runDir;
    var fallback;
    raw = await hostJsonCall("readSequenceCaptions", {
      target: target || {}
    }, SUBTITLE_RESOLVE_TIMEOUT_MS);
    parsed = parseHostResult(raw);
    if (!parsed || !parsed.ok) {
      fallback = fallbackSubtitleResultForAnalysis(context, parsed && parsed.error ? parsed.error : "활성 시퀀스 캡션을 읽지 못했습니다.");
      if (fallback) {
        return fallback;
      }
      throw new Error(parsed && parsed.error ? parsed.error : "활성 시퀀스 캡션을 읽지 못했습니다.");
    }
    data = parsed.data || {};
    if (data.supported === false) {
      fallback = fallbackSubtitleResultForAnalysis(context, data.errors && data.errors.length ? data.errors.join(" / ") : "현재 Premiere CEP API에서 시퀀스 캡션 읽기를 지원하지 않습니다.");
      if (fallback) {
        return fallback;
      }
      throw new Error((data.errors && data.errors.length ? data.errors.join(" / ") : "") || "현재 Premiere CEP API에서 시퀀스 캡션 읽기를 지원하지 않습니다.");
    }
    if (!(data.captions && data.captions.length)) {
      fallback = fallbackSubtitleResultForAnalysis(context, "활성 시퀀스에서 읽을 수 있는 캡션이 없습니다.");
      if (fallback) {
        return fallback;
      }
      throw new Error("활성 시퀀스에서 읽을 수 있는 캡션이 없습니다.");
    }
    context = context || await fetchSubtitleProjectContext();
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    runDir = createSubtitleRunDir();
    state.subtitleResult = captionResultFromSequence(data, context, runDir);
    applySubtitleReflowToResult(state.subtitleResult, subtitleSplitPayload());
    assertGeneratedSubtitleResult(state.subtitleResult);
    state.subtitlePreviewVariant = "processed";
    state.subtitleCaptionVariant = "processed";
    state.subtitleCaptionMode = "korean";
    renderSubtitlePreviewForSelectedVariant();
    renderSubtitleWordList();
    refreshSubtitleNgCandidates();
    if (els.subtitleResultSummary) {
      els.subtitleResultSummary.textContent = "활성 자막 최신 반영 · " + subtitleSplitSummary(state.subtitleResult.splitSettings, (state.subtitleResult.processedEntries || []).length);
    }
    return state.subtitleResult;
  }

  function subtitleInsightEntries() {
    var result = state.subtitleResult;
    if (!result) {
      return [];
    }
    return subtitleEntriesForVariant(result, state.subtitlePreviewVariant || state.subtitleCaptionVariant || "processed");
  }

  async function analyzeCurrentSubtitleInsights() {
    var result;
    var entries;
    var prompt;
    var output;
    if (state.subtitleBusy || state.subtitleCodexBusy) {
      return;
    }
    setSubtitleBusy(true);
    setSubtitleCodexBusy(true);
    setSubtitleCodexStage("correcting", "제목/설명 분석 중");
    setSubtitleInsightStatus("현재 활성 자막을 최신으로 읽는 중입니다.");
    try {
      result = await refreshActiveSubtitleResultForAnalysis("제목/설명 분석");
      entries = subtitleInsightEntries();
      if (!entries.length) {
        throw new Error("분석할 자막 내용이 없습니다.");
      }
      prompt = subtitleCodexModel.buildSubtitleInsightPrompt(entries, {
        sequenceName: result && result.target ? result.target.sequenceName : "",
        sourceLabel: "active sequence captions"
      });
      setSubtitleInsightStatus("Codex CLI로 제목/설명 핵심을 분석하는 중입니다.");
      output = await runSubtitleCodexTask(prompt, "제목/설명 분석 중");
      state.subtitleInsight = subtitleCodexModel.validateSubtitleInsightAnalysis(output);
      state.frameAiThumbnailSubtitleInsight = state.subtitleInsight;
      renderSubtitleInsightResult();
      renderFrameAiThumbnailSummary();
      setSubtitleCodexStage("corrected", "제목/설명 분석 완료");
      setSubtitleInsightStatus("제목/설명 분석 완료: 활성 자막 " + String(entries.length) + "개 반영");
    } catch (error) {
      state.subtitleInsight = null;
      renderSubtitleInsightResult();
      setSubtitleCodexStage("failed", "제목/설명 분석 실패 · " + subtitleCodexErrorMessage(error), true);
      setSubtitleInsightStatus("제목/설명 분석 실패: " + subtitleCodexErrorMessage(error), true);
    } finally {
      setSubtitleCodexBusy(false);
      setSubtitleBusy(false);
    }
  }

  function subtitleInsightPlatformMeta(platform) {
    var map = {
      all: { id: "all", label: "전체", copyLabel: "전체 플랫폼" },
      youtube: { id: "youtube", label: "YouTube", titleLabel: "긴 영상 제목", bodyLabel: "설명" },
      shorts: { id: "shorts", label: "Shorts", titleLabel: "Shorts 제목", bodyLabel: "설명" },
      instagram: { id: "instagram", label: "Instagram", titleLabel: "Reels", bodyLabel: "캡션" },
      tiktok: { id: "tiktok", label: "TikTok", titleLabel: "TikTok", bodyLabel: "캡션" }
    };
    return map[platform] || map.all;
  }

  function subtitleInsightPlatformIds() {
    return ["youtube", "shorts", "instagram", "tiktok"];
  }

  function subtitleInsightTitleIntentLabel(key) {
    var map = {
      informational: "정보형",
      curiosity: "호기심형",
      problemSolving: "문제 해결형",
      strongHook: "강한 훅형",
      searchKeyword: "검색 키워드형"
    };
    return map[key] || "제목";
  }

  function wireSubtitleInsightPlatformTabs() {
    setSubtitleInsightPlatform(state.activeSubtitleInsightPlatform || "all", { silent: true });
  }

  function setSubtitleInsightPlatform(platform, options) {
    var target = subtitleInsightPlatformMeta(platform).id;
    var buttons = els.subtitleInsightPlatformTabs ? els.subtitleInsightPlatformTabs.querySelectorAll("[data-subtitle-insight-platform]") : [];
    var i;
    var active;
    state.activeSubtitleInsightPlatform = target;
    for (i = 0; i < buttons.length; i += 1) {
      active = buttons[i].getAttribute("data-subtitle-insight-platform") === target;
      buttons[i].classList.toggle("active", active);
      buttons[i].setAttribute("aria-selected", active ? "true" : "false");
    }
    if (!options || !options.silent) {
      renderSubtitleInsightPlatformOutput();
    }
  }

  function handleSubtitleInsightPlatformTabClick(event) {
    var button = event && event.target && event.target.closest ? event.target.closest("[data-subtitle-insight-platform]") : null;
    if (!button || !els.subtitleInsightPlatformTabs || !els.subtitleInsightPlatformTabs.contains(button)) {
      return;
    }
    setSubtitleInsightPlatform(button.getAttribute("data-subtitle-insight-platform") || "all");
  }

  function subtitleInsightPlatformHasContent(output) {
    return !!(output && (output.title || output.description || output.caption || output.hook || output.cta ||
      output.formatGuide || (output.hashtags || []).length || (output.chapters || []).length || (output.searchKeywords || []).length));
  }

  function appendSubtitleInsightLine(parent, label, value) {
    var row;
    var labelNode;
    var valueNode;
    var text = Array.isArray(value) ? value.filter(Boolean).join(" ") : trimText(value || "");
    if (!text) {
      return;
    }
    row = document.createElement("div");
    row.className = "subtitle-insight-platform-line";
    labelNode = document.createElement("span");
    labelNode.textContent = label;
    valueNode = document.createElement("p");
    valueNode.textContent = text;
    row.appendChild(labelNode);
    row.appendChild(valueNode);
    parent.appendChild(row);
  }

  function appendSubtitleInsightTags(parent, label, values) {
    var list = Array.isArray(values) ? values.filter(Boolean) : [];
    var wrap;
    var labelNode;
    var chipWrap;
    var i;
    var chip;
    if (!list.length) {
      return;
    }
    wrap = document.createElement("div");
    wrap.className = "subtitle-insight-platform-tags";
    labelNode = document.createElement("span");
    labelNode.textContent = label;
    chipWrap = document.createElement("div");
    for (i = 0; i < list.length; i += 1) {
      chip = document.createElement("em");
      chip.textContent = list[i];
      chipWrap.appendChild(chip);
    }
    wrap.appendChild(labelNode);
    wrap.appendChild(chipWrap);
    parent.appendChild(wrap);
  }

  function formatSubtitleInsightPlatformCopy(platform, output) {
    var meta = subtitleInsightPlatformMeta(platform);
    var lines = [];
    if (!output) {
      return "";
    }
    lines.push("[" + meta.label + "]");
    if (output.title) {
      lines.push("제목: " + output.title);
    }
    if (output.hook) {
      lines.push("훅: " + output.hook);
    }
    if (output.description) {
      lines.push("설명:\n" + output.description);
    } else if (output.caption) {
      lines.push("캡션:\n" + output.caption);
    }
    if (output.hashtags && output.hashtags.length) {
      lines.push("해시태그: " + output.hashtags.join(" "));
    }
    if (output.searchKeywords && output.searchKeywords.length) {
      lines.push("검색 키워드: " + output.searchKeywords.join(", "));
    }
    if (output.chapters && output.chapters.length) {
      lines.push("챕터:\n" + output.chapters.join("\n"));
    }
    if (output.cta) {
      lines.push("CTA: " + output.cta);
    }
    if (output.formatGuide) {
      lines.push("포맷: " + output.formatGuide);
    }
    return lines.filter(Boolean).join("\n\n");
  }

  function renderSubtitleInsightPlatformCard(platform, output) {
    var meta = subtitleInsightPlatformMeta(platform);
    var card = document.createElement("article");
    var head = document.createElement("div");
    var title = document.createElement("strong");
    var copyButton = document.createElement("button");
    var body = document.createElement("div");
    card.className = "subtitle-insight-platform-card";
    head.className = "subtitle-insight-platform-card-head";
    title.textContent = meta.label;
    copyButton.type = "button";
    copyButton.textContent = "복사";
    copyButton.setAttribute("data-copy-subtitle-platform", platform);
    copyButton.disabled = !subtitleInsightPlatformHasContent(output);
    head.appendChild(title);
    head.appendChild(copyButton);
    body.className = "subtitle-insight-copy-block";
    if (!subtitleInsightPlatformHasContent(output)) {
      body.classList.add("empty");
      body.textContent = meta.label + " 결과가 없습니다.";
    } else {
      appendSubtitleInsightLine(body, meta.titleLabel || "제목", output.title || output.hook);
      appendSubtitleInsightLine(body, meta.bodyLabel || "본문", output.description || output.caption);
      appendSubtitleInsightTags(body, "해시태그", output.hashtags);
      appendSubtitleInsightTags(body, "검색 키워드", output.searchKeywords);
      appendSubtitleInsightTags(body, "챕터", output.chapters);
      appendSubtitleInsightLine(body, "CTA", output.cta);
      appendSubtitleInsightLine(body, "포맷", output.formatGuide);
    }
    card.appendChild(head);
    card.appendChild(body);
    return card;
  }

  function renderSubtitleInsightPlatformOutput() {
    var insight = state.subtitleInsight || null;
    var outputs = insight && insight.platformOutputs ? insight.platformOutputs : {};
    var target = state.activeSubtitleInsightPlatform || "all";
    var ids = target === "all" ? subtitleInsightPlatformIds() : [target];
    var hasAny = false;
    var i;
    var platform;
    if (!els.subtitleInsightPlatformOutput) {
      return;
    }
    els.subtitleInsightPlatformOutput.innerHTML = "";
    for (i = 0; i < ids.length; i += 1) {
      platform = ids[i];
      hasAny = subtitleInsightPlatformHasContent(outputs[platform]) || hasAny;
      els.subtitleInsightPlatformOutput.appendChild(renderSubtitleInsightPlatformCard(platform, outputs[platform] || {}));
    }
    els.subtitleInsightPlatformOutput.classList.toggle("empty", !hasAny);
  }

  function handleSubtitleInsightPlatformAction(event) {
    var button = event && event.target && event.target.closest ? event.target.closest("[data-copy-subtitle-platform]") : null;
    var platform;
    var output;
    if (!button || !els.subtitleInsightPlatformOutput || !els.subtitleInsightPlatformOutput.contains(button)) {
      return;
    }
    platform = button.getAttribute("data-copy-subtitle-platform") || "";
    output = state.subtitleInsight && state.subtitleInsight.platformOutputs ? state.subtitleInsight.platformOutputs[platform] : null;
    copyTextToClipboard(formatSubtitleInsightPlatformCopy(platform, output), function (ok) {
      setSubtitleInsightStatus(ok ? subtitleInsightPlatformMeta(platform).label + " 문안을 복사했습니다." : "플랫폼 문안 복사에 실패했습니다.", !ok);
    });
  }

  function renderSubtitleInsightResult() {
    var insight = state.subtitleInsight || null;
    var titles = insight && insight.recommendedTitles ? insight.recommendedTitles : [];
    var titleGroups = insight && insight.titleCandidatesByIntent ? insight.titleCandidatesByIntent : {};
    var platformOutputs = insight && insight.platformOutputs ? insight.platformOutputs : {};
    var groupKeys = ["informational", "curiosity", "problemSolving", "strongHook", "searchKeyword"];
    var commonMessage = insight && insight.commonMessage ? insight.commonMessage : "";
    var description = insight && insight.descriptionSummary ? insight.descriptionSummary : "";
    var keywords = insight && insight.keywords ? insight.keywords : [];
    var keyPoints = insight && insight.keyPoints ? insight.keyPoints : [];
    var i;
    var li;
    var chip;
    var groupIndex;
    var titleIndex;
    var hasTitleGroups = false;
    for (groupIndex = 0; groupIndex < groupKeys.length; groupIndex += 1) {
      hasTitleGroups = hasTitleGroups || !!(titleGroups[groupKeys[groupIndex]] && titleGroups[groupKeys[groupIndex]].length);
    }
    if (els.subtitleInsightCommonMessage) {
      els.subtitleInsightCommonMessage.classList.toggle("empty", !commonMessage);
      els.subtitleInsightCommonMessage.textContent = commonMessage || "분석 후 공통 핵심 메시지가 표시됩니다.";
    }
    if (els.subtitleInsightTitleList) {
      els.subtitleInsightTitleList.innerHTML = "";
      els.subtitleInsightTitleList.classList.toggle("empty", !titles.length && !hasTitleGroups);
      if (!titles.length && !hasTitleGroups) {
        els.subtitleInsightTitleList.textContent = "분석 결과가 없습니다.";
      } else {
        for (groupIndex = 0; groupIndex < groupKeys.length; groupIndex += 1) {
          if (!titleGroups[groupKeys[groupIndex]] || !titleGroups[groupKeys[groupIndex]].length) {
            continue;
          }
          for (titleIndex = 0; titleIndex < titleGroups[groupKeys[groupIndex]].length; titleIndex += 1) {
            li = document.createElement("li");
            chip = document.createElement("span");
            chip.className = "subtitle-insight-title-intent";
            chip.textContent = subtitleInsightTitleIntentLabel(groupKeys[groupIndex]);
            li.appendChild(chip);
            li.appendChild(document.createTextNode(titleGroups[groupKeys[groupIndex]][titleIndex]));
            els.subtitleInsightTitleList.appendChild(li);
          }
        }
        for (i = 0; i < titles.length; i += 1) {
          li = document.createElement("li");
          li.textContent = titles[i];
          els.subtitleInsightTitleList.appendChild(li);
        }
      }
    }
    if (els.subtitleInsightDescription) {
      els.subtitleInsightDescription.classList.toggle("empty", !description);
      els.subtitleInsightDescription.textContent = description || "설명 핵심이 여기에 표시됩니다.";
    }
    if (els.subtitleInsightKeywordList) {
      els.subtitleInsightKeywordList.innerHTML = "";
      els.subtitleInsightKeywordList.classList.toggle("empty", !keywords.length && !keyPoints.length);
      if (!keywords.length && !keyPoints.length) {
        els.subtitleInsightKeywordList.textContent = "키워드가 여기에 표시됩니다.";
      } else {
        for (i = 0; i < keywords.length; i += 1) {
          chip = document.createElement("span");
          chip.textContent = keywords[i];
          els.subtitleInsightKeywordList.appendChild(chip);
        }
        for (i = 0; i < keyPoints.length; i += 1) {
          chip = document.createElement("em");
          chip.textContent = keyPoints[i];
          els.subtitleInsightKeywordList.appendChild(chip);
        }
      }
    }
    if (platformOutputs) {
      renderSubtitleInsightPlatformOutput();
    }
    refreshSubtitleActionAvailability();
  }

  function setSubtitleInsightStatus(text, isError) {
    if (els.subtitleInsightStatus) {
      els.subtitleInsightStatus.textContent = text || "";
      els.subtitleInsightStatus.classList.toggle("error-text", !!isError);
    }
  }

  async function refreshSubtitleInsightsFromActiveCaptions() {
    var result;
    var entries;
    if (state.subtitleBusy || state.subtitleCodexBusy) {
      return;
    }
    setSubtitleBusy(true);
    setSubtitleInsightStatus("현재 활성 자막을 최신으로 읽는 중입니다.");
    try {
      result = await refreshActiveSubtitleResultForAnalysis("자막 분석");
      entries = subtitleInsightEntries();
      if (!entries.length) {
        throw new Error("활성 시퀀스에서 분석할 자막이 없습니다.");
      }
      state.subtitleInsight = subtitleInsightFromEntries(entries, {
        sequenceName: result && result.target ? result.target.sequenceName : ""
      });
      state.frameAiThumbnailSubtitleInsight = state.subtitleInsight;
      renderSubtitleInsightResult();
      renderFrameAiThumbnailSummary();
      setSubtitleInsightStatus("활성 자막 " + String(entries.length) + "개를 반영했습니다. 더 정교한 결과는 분석을 실행하세요.");
    } catch (error) {
      state.subtitleInsight = null;
      renderSubtitleInsightResult();
      setSubtitleInsightStatus("자막 새로고침 실패: " + errorMessage(error), true);
    } finally {
      setSubtitleBusy(false);
    }
  }

  function copyTextToClipboard(text, done) {
    var textarea;
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        done(true);
      }, function () {
        done(false);
      });
      return;
    }
    try {
      textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "readonly");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      done(document.execCommand && document.execCommand("copy"));
    } catch (_) {
      done(false);
    } finally {
      if (textarea && textarea.parentNode) {
        textarea.parentNode.removeChild(textarea);
      }
    }
  }

  function subtitleInsightHasTitles(insight) {
    var groups = insight && insight.titleCandidatesByIntent ? insight.titleCandidatesByIntent : {};
    var titles = insight && Array.isArray(insight.recommendedTitles) ? insight.recommendedTitles : [];
    var ids = ["informational", "curiosity", "problemSolving", "strongHook", "searchKeyword"];
    var i;
    if (titles.length) {
      return true;
    }
    for (i = 0; i < ids.length; i += 1) {
      if (Array.isArray(groups[ids[i]]) && groups[ids[i]].length) {
        return true;
      }
    }
    return false;
  }

  function formatSubtitleInsightTitlesCopy(insight) {
    var groups = insight && insight.titleCandidatesByIntent ? insight.titleCandidatesByIntent : {};
    var titles = insight && Array.isArray(insight.recommendedTitles) ? insight.recommendedTitles : [];
    var ids = ["informational", "curiosity", "problemSolving", "strongHook", "searchKeyword"];
    var hasGroups = false;
    var lines = [];
    var i;
    var groupTitles;
    var titleIndex;
    for (i = 0; i < ids.length; i += 1) {
      groupTitles = Array.isArray(groups[ids[i]]) ? groups[ids[i]] : [];
      if (!groupTitles.length) {
        continue;
      }
      hasGroups = true;
      if (lines.length) {
        lines.push("");
      }
      lines.push("[" + subtitleInsightTitleIntentLabel(ids[i]) + "]");
      for (titleIndex = 0; titleIndex < groupTitles.length; titleIndex += 1) {
        lines.push("- " + groupTitles[titleIndex]);
      }
    }
    if (!hasGroups && titles.length) {
      for (i = 0; i < titles.length; i += 1) {
        lines.push(titles[i]);
      }
    }
    return lines.join("\n").trim();
  }

  function copySubtitleInsightTitles() {
    var titleText = formatSubtitleInsightTitlesCopy(state.subtitleInsight);
    if (!titleText) {
      setSubtitleInsightStatus("복사할 제목 리스트가 없습니다.", true);
      return;
    }
    copyTextToClipboard(titleText, function (ok) {
      setSubtitleInsightStatus(ok ? "제목 리스트를 복사했습니다." : "제목 리스트 복사에 실패했습니다.", !ok);
    });
  }

  function copySubtitleInsightDescription() {
    var description = state.subtitleInsight && state.subtitleInsight.descriptionSummary ? state.subtitleInsight.descriptionSummary : "";
    if (!description) {
      setSubtitleInsightStatus("복사할 설명 핵심이 없습니다.", true);
      return;
    }
    copyTextToClipboard(description, function (ok) {
      setSubtitleInsightStatus(ok ? "설명 핵심을 복사했습니다." : "설명 핵심 복사에 실패했습니다.", !ok);
    });
  }

  function atempoFilterChain(ratio) {
    var value = Number(ratio || 1);
    var filters = [];
    if (!isFinite(value) || value <= 0) {
      return "";
    }
    if (Math.abs(value - 1) < 0.015) {
      return "";
    }
    while (value > 2) {
      filters.push("atempo=2");
      value = value / 2;
    }
    while (value < 0.5) {
      filters.push("atempo=0.5");
      value = value / 0.5;
    }
    filters.push("atempo=" + value.toFixed(4).replace(/0+$/, "").replace(/\.$/, ""));
    return filters.length ? "," + filters.join(",") : "";
  }

  function premierePresetSearchRoots() {
    var roots = [];
    var adobeRoots = [];
    var entries;
    var root;
    var fullPath;
    var i;
    if (!node.available || !node.fs || !node.path || typeof process === "undefined") {
      return roots;
    }
    if (process.platform === "win32") {
      if (process.env.ProgramFiles) {
        adobeRoots.push(node.path.join(process.env.ProgramFiles, "Adobe"));
      }
      if (process.env.ProgramW6432) {
        adobeRoots.push(node.path.join(process.env.ProgramW6432, "Adobe"));
      }
      if (process.env["ProgramFiles(x86)"]) {
        adobeRoots.push(node.path.join(process.env["ProgramFiles(x86)"], "Adobe"));
      }
    } else if (process.platform === "darwin") {
      adobeRoots.push("/Applications");
    }
    for (i = 0; i < adobeRoots.length; i += 1) {
      root = adobeRoots[i];
      try {
        entries = node.fs.readdirSync(root);
      } catch (_) {
        continue;
      }
      entries.forEach(function (entry) {
        fullPath = node.path.join(root, entry);
        if (/Adobe Premiere Pro/i.test(entry) && node.fs.existsSync(fullPath)) {
          roots.push(node.path.join(fullPath, "MediaIO", "systempresets"));
        }
      });
    }
    return roots.filter(function (item, index) {
      return item && roots.indexOf(item) === index;
    });
  }

  function findPremiereWavExportPreset() {
    var roots = premierePresetSearchRoots();
    var files;
    var i;
    var j;
    var preferred;
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    for (i = 0; i < roots.length; i += 1) {
      preferred = node.path.join(roots[i], "3F3F3F3F_57415645", "Waveform Audio 48kHz 16-bit.epr");
      if (node.fs.existsSync(preferred)) {
        return preferred;
      }
      files = collectFilesByExtension(roots[i], ".epr", 4);
      for (j = 0; j < files.length; j += 1) {
        if (/Waveform Audio 48kHz 16-bit\.epr$/i.test(files[j].path || "")) {
          return files[j].path;
        }
      }
    }
    return "";
  }

  async function exportSubtitleTimelineAudio(target, wavPath) {
    var presetPath = findPremiereWavExportPreset();
    var raw;
    var result;
    if (!presetPath) {
      return "";
    }
    raw = await hostJsonCall("exportSubtitleTimelineAudio", {
      target: target || {},
      outputPath: wavPath,
      presetPath: presetPath
    }, HOST_ACTION_TIMEOUT_MS);
    result = parseHostResult(raw);
    if (!result || !result.ok) {
      throw new Error(result && result.error ? result.error : "Premiere 타임라인 오디오 내보내기에 실패했습니다.");
    }
    return result.data && result.data.path ? result.data.path : wavPath;
  }

  async function extractSubtitleRangeAudio(target, runDir) {
    var segments = target && target.segments ? target.segments : [];
    var wavPath = node.path.join(runDir, "source.wav");
    var ffmpeg;
    var args;
    var filters = [];
    var mixInputs = [];
    var segment;
    var sourceIn;
    var duration;
    var delayMs;
    var ratio;
    var i;
    var inputIndex = 0;
    var timelineExportError = null;
    var exportedPath;
    try {
      exportedPath = await exportSubtitleTimelineAudio(target, wavPath);
      if (exportedPath) {
        return exportedPath;
      }
    } catch (error) {
      timelineExportError = error;
    }
    if (!segments.length && target && target.mediaPath) {
      segments = [{
        mediaPath: target.mediaPath,
        sourceIn: target.sourceIn,
        sourceDuration: Number(target.sourceOut || 0) > Number(target.sourceIn || 0) ? Number(target.sourceOut) - Number(target.sourceIn) : target.duration,
        duration: target.duration,
        relativeStart: 0,
        speedRatio: 1
      }];
    }
    if (!segments.length) {
      throw new Error("선택한 타임라인 구간에 전사할 오디오 조각이 없습니다.");
    }
    ffmpeg = findFfmpegBinary();
    args = [
      "-hide_banner",
      "-nostdin",
      "-y"
    ];
    for (i = 0; i < segments.length; i += 1) {
      segment = segments[i] || {};
      if (!segment.mediaPath) {
        throw new Error("Premiere 타임라인 오디오 내보내기에 실패했고, 이 구간에는 파일 경로가 없는 중첩/시퀀스 오디오가 포함되어 있습니다: " + (timelineExportError ? errorMessage(timelineExportError) : "WAV export preset을 찾지 못했습니다."));
      }
      if (!segment.mediaPath) {
        throw new Error("자막 구간 안의 오디오 조각에 미디어 경로가 없습니다.");
      }
      sourceIn = Math.max(0, Number(segment.sourceIn || 0));
      duration = Number(segment.sourceDuration || segment.duration || 0);
      if (!duration || duration <= 0) {
        continue;
      }
      args.push("-ss", String(sourceIn));
      args.push("-t", String(duration));
      args.push("-i", segment.mediaPath);
      delayMs = Math.max(0, Math.round(Number(segment.relativeStart || 0) * 1000));
      ratio = Number(segment.speedRatio || 1);
      filters.push("[" + inputIndex + ":a]aresample=16000,aformat=sample_fmts=s16:channel_layouts=mono" + atempoFilterChain(ratio) + ",adelay=" + delayMs + "|" + delayMs + "[a" + inputIndex + "]");
      mixInputs.push("[a" + inputIndex + "]");
      inputIndex += 1;
    }
    if (!mixInputs.length) {
      throw new Error("자막 구간의 오디오 길이를 확인하지 못했습니다.");
    }
    filters.push(mixInputs.join("") + "amix=inputs=" + mixInputs.length + ":duration=longest:normalize=0,aresample=16000,aformat=sample_fmts=s16:channel_layouts=mono[out]");
    args.push("-filter_complex", filters.join(";"));
    args.push("-map", "[out]");
    args.push("-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wavPath);
    await runProcess(ffmpeg, args, {
      softTimeoutMs: HOST_ACTION_TIMEOUT_MS,
      timeoutMs: SUBTITLE_AUDIO_EXTRACT_HARD_TIMEOUT_MS,
      onSoftTimeout: function () {
        setSubtitleStatus("자막용 오디오 믹스가 예상보다 오래 걸리고 있습니다. 긴 구간이나 느린 저장장치에서는 계속 처리될 수 있습니다.");
      }
    });
    if (!node.fs.existsSync(wavPath) || node.fs.statSync(wavPath).size <= 44) {
      throw new Error("ffmpeg 오디오 믹스는 끝났지만 WhisperX 입력 WAV 파일을 확인하지 못했습니다.");
    }
    return wavPath;
  }

  function collectFilesByExtension(directory, extension, depth) {
    var result = [];
    var entries;
    var i;
    var fullPath;
    var stat;
    try {
      entries = node.fs.readdirSync(directory);
    } catch (_) {
      return result;
    }
    for (i = 0; i < entries.length; i += 1) {
      fullPath = node.path.join(directory, entries[i]);
      try {
        stat = node.fs.statSync(fullPath);
      } catch (_) {
        continue;
      }
      if (stat.isDirectory && stat.isDirectory() && depth > 0) {
        result = result.concat(collectFilesByExtension(fullPath, extension, depth - 1));
      } else if (stat.isFile && stat.isFile() && lowerText(fullPath).slice(-extension.length) === extension) {
        result.push({ path: fullPath, mtime: stat.mtime ? stat.mtime.getTime() : 0 });
      }
    }
    return result;
  }

  function newestGeneratedSrt(runDir) {
    var files = collectFilesByExtension(runDir, ".srt", 2).sort(function (a, b) {
      return b.mtime - a.mtime;
    });
    return files.length ? files[0].path : "";
  }

  function newestGeneratedJson(runDir) {
    var files = collectFilesByExtension(runDir, ".json", 2).sort(function (a, b) {
      return b.mtime - a.mtime;
    });
    return files.length ? files[0].path : "";
  }

  function progressPercentFromChunk(chunk) {
    var text = String(chunk || "");
    var match = text.match(/(\d{1,3})\s*%/);
    var value;
    if (!match) {
      return null;
    }
    value = Math.max(0, Math.min(100, Number(match[1]) || 0));
    return Math.round(45 + value * 0.45);
  }

  function subtitleProgressTextFromChunk(chunk) {
    var text = String(chunk || "").replace(/\r/g, "\n");
    var lines = text.split(/\n+/).map(function (line) {
      return trimText(line.replace(/\x1b\[[0-9;]*m/g, ""));
    }).filter(Boolean);
    var line = lines.length ? lines[lines.length - 1] : "";
    if (!line) {
      return "";
    }
    if (/align/i.test(line)) {
      return "WhisperX 정렬 단계 진행 중";
    }
    if (/vad|voice activity/i.test(line)) {
      return "음성 구간 분석 중";
    }
    if (/transcrib|decode|segment/i.test(line)) {
      return "WhisperX 전사 진행 중";
    }
    if (line.length > 90) {
      line = line.slice(0, 90) + "...";
    }
    return line;
  }

  function createSubtitleProgressPump(startPercent, maxPercent, message) {
    var current = Math.max(0, Math.min(100, Number(startPercent) || 0));
    var max = Math.max(current, Math.min(100, Number(maxPercent) || 100));
    var timer;
    setSubtitleProgress(current, message);
    timer = setInterval(function () {
      if (current >= max) {
        return;
      }
      current = Math.min(max, current + 1);
      setSubtitleProgress(current, message);
    }, 1800);
    return {
      update: function (percent, text) {
        if (percent !== null && percent !== undefined) {
          current = Math.max(current, Math.min(max, Math.round(Number(percent) || current)));
        }
        setSubtitleProgress(current, text || message);
      },
      stop: function (percent, text) {
        clearInterval(timer);
        if (percent !== null && percent !== undefined) {
          current = Math.max(current, Math.min(100, Math.round(Number(percent) || current)));
        }
        setSubtitleProgress(current, text || message);
      }
    };
  }

  async function runWhisperx(wavPath, options, runDir) {
    var engine = state.subtitleEngine || {};
    var runner = engine.whisperxRunner && engine.whisperxRunner.kind === "managed" ? engine.whisperxRunner : findWhisperxRunner();
    var acceleration;
    var args;
    var srtPath;
    var progress;
    function handleWhisperxProgressChunk(chunk) {
      var percent = progressPercentFromChunk(chunk);
      if (progress) {
        progress.update(percent, "WhisperX \uC804\uC0AC \uC9C4\uD589 \uC911");
      }
    }
    if (!runner) {
      throw new Error(subtitleInstallHint());
    }
    runner = ensureManagedWhisperxRunner(runner);
    acceleration = engine.acceleration || await detectWhisperxAccelerationAsync(runner);
    args = (runner.args || []).slice();
    args.push(wavPath);
    args.push("--output_dir", runDir);
    args.push("--output_format", "all");
    args.push("--model", normalizeSubtitleModel(options.model));
    args.push("--device", "cuda");
    args.push("--compute_type", "float16");
    if (options.language && options.language !== "auto") {
      args.push("--language", options.language);
    }
    progress = createSubtitleProgressPump(48, 92, "WhisperX GPU 전사 실행 중");
    try {
      await runProcess(runner.command, args, {
        cwd: runDir,
        softTimeoutMs: SUBTITLE_TRANSCRIBE_TIMEOUT_MS,
        timeoutMs: SUBTITLE_TRANSCRIBE_HARD_TIMEOUT_MS,
        env: { PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" },
        onChild: function (child) {
          state.subtitleProcess = child;
        },
        onDone: function () {
          state.subtitleProcess = null;
        },
        onStdout: handleWhisperxProgressChunk,
        onStderr: handleWhisperxProgressChunk,
        onSoftTimeout: function () {
          if (progress) {
            progress.update(null, "WhisperX 전사가 오래 걸립니다. GPU 성능과 영상 길이에 따라 계속 처리 중입니다.");
          }
          setSubtitleStatus("WhisperX 전사가 예상보다 오래 걸리고 있습니다. 프로세스를 유지한 채 SRT 결과를 기다립니다.");
        }
      });
    } catch (error) {
      srtPath = newestGeneratedSrt(runDir);
      if (srtPath) {
        if (progress) {
          progress.stop(94, "SRT 파일 확인 중");
        }
        setSubtitleStatus("WhisperX 응답은 늦었지만 생성된 SRT 파일을 확인해 결과로 복구했습니다.");
        state.subtitleEngine = {
          whisperxRunner: runner,
          acceleration: acceleration
        };
        return {
          srtPath: srtPath,
          jsonPath: newestGeneratedJson(runDir),
          outputRecoveredAfterTimeout: true
        };
      }
      if (progress) {
        progress.stop(null, "WhisperX 전사 실패");
      }
      throw error;
    }
    progress.stop(94, "SRT 파일 확인 중");
    srtPath = newestGeneratedSrt(runDir);
    if (!srtPath) {
      throw new Error("WhisperX 실행은 끝났지만 SRT 파일을 찾지 못했습니다.");
    }
    state.subtitleEngine = {
      whisperxRunner: runner,
      acceleration: acceleration
    };
    return {
      srtPath: srtPath,
      jsonPath: newestGeneratedJson(runDir)
    };
  }

  function readSubtitlePreview(srtPath) {
    var text = "";
    try {
      text = node.fs.readFileSync(srtPath, "utf8");
    } catch (error) {
      return "SRT 미리보기를 읽지 못했습니다: " + errorMessage(error);
    }
    text = text.replace(/\r\n/g, "\n");
    if (text.length > 5000) {
      return text.slice(0, 5000) + "\n\n...";
    }
    return text || "SRT 파일이 비어 있습니다.";
  }

  function readSubtitleText(srtPath) {
    try {
      return node.fs.readFileSync(srtPath, "utf8").replace(/\r\n/g, "\n");
    } catch (_) {
      return "";
    }
  }

  function subtitlePreviewFromText(text) {
    var value = String(text || "").replace(/\r\n/g, "\n");
    if (value.length > 5000) {
      return value.slice(0, 5000) + "\n\n...";
    }
    return value || "SRT 파일이 비어 있습니다.";
  }

  function processedSubtitlePath(result) {
    var runDir = result && result.runDir ? result.runDir : "";
    if (!runDir || !node.available) {
      return result && result.srtPath ? result.srtPath : "";
    }
    return node.path.join(runDir, "tf-agent-reflowed.srt");
  }

  function writeProcessedSubtitleSrt(result, srtText) {
    var outputPath = processedSubtitlePath(result);
    if (!outputPath) {
      return "";
    }
    node.fs.writeFileSync(outputPath, String(srtText || ""), "utf8");
    return outputPath;
  }

  function subtitleSplitSummary(settings, count) {
    var mode = settings && settings.mode ? settings.mode : "semantic";
    var label = {
      semantic: "의미 단위",
      sentence: "문장 단위",
      punctuation: "문장부호 기준",
      maxChars: "최대 글자수"
    }[mode] || "의미 단위";
    return label + " · 최대 " + Number(settings && settings.maxChars ? settings.maxChars : 42) + "자 · " + count + "개";
  }

  function subtitleDisplayTimingBounds(result) {
    var target = result && result.target ? result.target : {};
    var start = Number(target.timelineStart || 0);
    var end = Number(target.timelineEnd || 0);
    var duration = Number(target.duration || 0);
    if (!duration && end > start) {
      duration = end - start;
    }
    return {
      start: 0,
      end: duration > 0 ? duration : Infinity
    };
  }

  function applySubtitleReflowToResult(result, settings) {
    var rawText;
    var rawJsonText;
    var splitSettings;
    var reflow;
    var displayEntries;
    var displaySrt;
    var outputPath;
    if (!result) {
      return null;
    }
    rawText = result.rawSrtText || readSubtitleText(result.sourceSrtPath || result.srtPath);
    rawJsonText = result.rawJsonText || readSubtitleText(result.sourceJsonPath);
    splitSettings = settings ? subtitleNgModel.normalizeSubtitleSplitSettings(settings) : subtitleSplitPayload();
    if (rawJsonText && typeof subtitleNgModel.reflowWhisperxJsonText === "function") {
      reflow = subtitleNgModel.reflowWhisperxJsonText(rawJsonText, splitSettings);
    }
    if (!reflow || !reflow.entries || !reflow.entries.length) {
      reflow = subtitleNgModel.reflowSrtText(rawText, splitSettings);
    }
    if (!reflow || !reflow.srt) {
      reflow = subtitleNgModel.reflowSrtText(rawText, subtitleSplitPayload());
    }
    displayEntries = subtitleNgModel.applySubtitleDisplayTiming(reflow.entries || [], splitSettings, subtitleDisplayTimingBounds(result));
    displaySrt = subtitleNgModel.formatSrtEntries(displayEntries);
    outputPath = writeProcessedSubtitleSrt(result, displaySrt);
    result.rawSrtText = rawText;
    result.rawJsonText = rawJsonText;
    result.sourceEntries = reflow.sourceEntries || [];
    result.processedEntries = displayEntries;
    result.processedSrt = displaySrt || reflow.srt || rawText;
    result.processedSrtPath = outputPath;
    result.srtPath = outputPath || result.sourceSrtPath || result.srtPath;
    result.splitSettings = reflow.settings || splitSettings;
    result.subtitleVariants = {
      processed: {
        kind: "processed",
        label: "원본",
        entries: cloneSubtitleEntries(displayEntries),
        srt: result.processedSrt,
        path: result.processedSrtPath || result.srtPath || "",
        updatedAt: new Date().toISOString()
      }
    };
    result.subtitleCorrectionDiff = null;
    state.subtitlePreviewVariant = "processed";
    state.subtitleCaptionVariant = "processed";
    state.subtitleCaptionMode = "korean";
    return result;
  }

  function assertGeneratedSubtitleResult(result) {
    if (!result || !result.srtPath) {
      throw new Error("자막 결과 파일을 찾지 못했습니다");
    }
    if (node.available && node.fs && result.srtPath && !node.fs.existsSync(result.srtPath)) {
      throw new Error("자막 결과 파일을 찾지 못했습니다");
    }
    if (!result.processedEntries || !result.processedEntries.length || !trimText(result.processedSrt)) {
      throw new Error("자막 결과를 해석하지 못했습니다");
    }
    return true;
  }

  function subtitleGenerationErrorMessage(error) {
    var text = errorMessage(error);
    if (/timeout|초과|응답 시간/i.test(text)) {
      return "WhisperX 처리 시간이 초과되었습니다. 다시 실행할 수 있습니다.";
    }
    if (/result file|SRT|srt|결과 파일|찾지 못/i.test(text)) {
      return "자막 결과 파일을 찾지 못했습니다. 다시 실행할 수 있습니다.";
    }
    if (/parse|parsing|해석|entries|empty|비어/i.test(text)) {
      return "자막 결과를 해석하지 못했습니다. 다시 실행할 수 있습니다.";
    }
    if (/exit code|종료 코드|CUDA|torch|WhisperX/i.test(text)) {
      return "WhisperX 전사 실패. 다시 실행할 수 있습니다.";
    }
    return tailText(text.replace(/\s+/g, " "), 180);
  }

  function subtitleCodexErrorMessage(error) {
    var text = errorMessage(error);
    if (/timeout|초과|응답 시간/i.test(text)) {
      return "Codex CLI 처리 시간이 초과되었습니다. 다시 실행할 수 있습니다.";
    }
    if (/옵션|argument|ask-for-approval/i.test(text)) {
      return "Codex CLI 실행 옵션을 확인해야 합니다. TF agent 설치본을 새로 반영하세요.";
    }
    if (/codex/i.test(text)) {
      return "Codex CLI 확인이 필요합니다.";
    }
    return tailText(text.replace(/\s+/g, " "), 160);
  }

  function reflowCurrentSubtitleResult() {
    if (!state.subtitleResult || !state.subtitleResult.rawSrtText) {
      return;
    }
    applySubtitleReflowToResult(state.subtitleResult, subtitleSplitPayload());
    renderSubtitlePreviewForSelectedVariant();
    if (els.subtitleResultSummary) {
      els.subtitleResultSummary.textContent = subtitleSplitSummary(state.subtitleResult.splitSettings, (state.subtitleResult.processedEntries || []).length) + " · 재정리됨";
    }
    setSubtitleStatus("자막 분리 설정이 변경되어 결과를 재정리했습니다.");
  }

  function renderSubtitlePreview(text) {
    var entries;
    if (!els.subtitlePreview) {
      return;
    }
    entries = subtitlePreviewEntriesFromInput(text);
    if (!entries.length) {
      state.activeSubtitlePreviewIndex = -1;
      els.subtitlePreview.classList.add("empty");
      els.subtitlePreview.innerHTML = "";
      els.subtitlePreview.textContent = "아직 생성된 자막이 없습니다.";
      if (els.subtitleResultSummary) {
        els.subtitleResultSummary.textContent = "생성된 자막이 여기에 표시됩니다.";
      }
      return;
    }
    els.subtitlePreview.classList.remove("empty");
    renderSubtitlePreviewEntries(entries);
  }

  function subtitlePreviewEntriesFromInput(input) {
    var text = String(input || "");
    var parsed;
    if (Array.isArray(input)) {
      return input;
    }
    if (input && input.entries && input.entries.length) {
      return input.entries;
    }
    if (state.subtitleResult && state.subtitleResult.processedEntries && state.subtitleResult.processedEntries.length && trimText(text)) {
      return state.subtitleResult.processedEntries;
    }
    if (typeof subtitleNgModel.parseSrtEntries === "function") {
      parsed = subtitleNgModel.parseSrtEntries(text);
      if (parsed && parsed.length) {
        return parsed;
      }
    }
    text = trimText(text);
    return text ? [{ index: 1, start: null, end: null, text: text }] : [];
  }

  function normalizeSubtitlePreviewEntries(entries) {
    var result = [];
    var i;
    var entry;
    var next;
    var key;
    for (i = 0; i < (entries || []).length; i += 1) {
      entry = entries[i] || {};
      next = {};
      for (key in entry) {
        if (Object.prototype.hasOwnProperty.call(entry, key)) {
          next[key] = entry[key];
        }
      }
      next.index = result.length + 1;
      next.start = entry.start;
      next.end = entry.end;
      next.text = trimText(entry.text || "");
      result.push(next);
    }
    return result;
  }

  function commitSubtitlePreviewEntries(entries, options) {
    var srt;
    var outputPath = "";
    var previewVariant = subtitleCodexModel.normalizeSubtitleVariant(state.subtitlePreviewVariant || "processed");
    options = options || {};
    if (!state.subtitleResult) {
      return false;
    }
    entries = normalizeSubtitlePreviewEntries(entries);
    srt = subtitleNgModel.formatSrtEntries(entries);
    try {
      outputPath = previewVariant === "processed"
        ? writeProcessedSubtitleSrt(state.subtitleResult, srt)
        : writeSubtitleCodexVariantSrt(state.subtitleResult, previewVariant, srt, { language: state.subtitleTranslationLanguage });
      syncSubtitlePreviewVariantFromEntries(state.subtitleResult, entries, srt, outputPath);
    } catch (error) {
      setSubtitleStatus("편집한 자막 SRT 파일 저장에 실패했습니다: " + errorMessage(error), true);
    }
    if (els.subtitleResultSummary) {
      els.subtitleResultSummary.textContent = subtitleSplitSummary(state.subtitleResult.splitSettings, entries.length) + " · 편집됨";
    }
    renderSubtitleWordList();
    refreshSubtitleNgCandidates();
    if (options.render !== false) {
      renderSubtitlePreviewForSelectedVariant();
    } else {
      updateSubtitlePreviewActiveRow();
    }
    if (options.status !== false) {
      setSubtitleStatus("자막 편집 결과를 미리보기와 SRT에 반영했습니다.");
    }
    return true;
  }

  function handleSubtitlePreviewClick(event) {
    var element = subtitlePreviewTextElementFromEvent(event);
    var row = subtitlePreviewRowElementFromEvent(event);
    if (element) {
      setActiveSubtitlePreviewIndex(subtitlePreviewIndexFromElement(element));
    }
    if (event && event.type === "click" && row) {
      seekSubtitlePreviewEntry(subtitlePreviewIndexFromRow(row));
    }
  }

  function handleSubtitlePreviewFocusOut(event) {
    var element = subtitlePreviewTextElementFromEvent(event);
    if (!element) {
      return;
    }
    syncSubtitlePreviewEditFromElement(element, { status: false });
  }

  function handleSubtitlePreviewInput(event) {
    var element = subtitlePreviewTextElementFromEvent(event);
    if (!element) {
      return;
    }
    syncSubtitlePreviewEditFromElement(element, { status: false });
  }

  function handleSubtitlePreviewKeydown(event) {
    var element;
    var index;
    if (!event || event.isComposing) {
      return;
    }
    if (event.key !== "Enter" && event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    element = subtitlePreviewTextElementFromEvent(event);
    if (!element) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveSubtitlePreviewFocusByKeyboard(element, 1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveSubtitlePreviewFocusByKeyboard(element, -1);
      return;
    }
    event.preventDefault();
    index = subtitlePreviewIndexFromElement(element);
    setActiveSubtitlePreviewIndex(index);
    syncSubtitlePreviewEditFromElement(element, { status: false });
    if (event.shiftKey) {
      mergeSubtitlePreviewWithNext(index);
      return;
    }
    splitSubtitlePreviewAtCaret(index, subtitlePreviewCaretOffset(element));
  }

  function moveSubtitlePreviewFocusByKeyboard(element, direction) {
    var index = subtitlePreviewIndexFromElement(element);
    var entries = subtitlePreviewCurrentEntries();
    var step = Number(direction || 0) >= 0 ? 1 : -1;
    var targetIndex;
    var caretOffset;
    if (index < 0 || !entries.length) {
      return false;
    }
    caretOffset = subtitlePreviewCaretOffset(element);
    syncSubtitlePreviewEditFromElement(element, { status: false });
    targetIndex = Math.max(0, Math.min(entries.length - 1, index + step));
    setActiveSubtitlePreviewIndex(targetIndex);
    focusSubtitlePreviewRow(targetIndex, caretOffset);
    return true;
  }

  function subtitlePreviewEntryTimelineTime(entry) {
    var target = state.subtitleResult && state.subtitleResult.target ? state.subtitleResult.target : {};
    if (target.mode === "sequenceCaptions") {
      return Math.max(0, Number(entry && entry.start || 0));
    }
    return Math.max(0, Number(target.timelineStart || 0) + Number(entry && entry.start || 0));
  }

  async function seekSubtitlePreviewEntry(index) {
    var entries = subtitlePreviewCurrentEntries();
    var entry = index >= 0 && index < entries.length ? entries[index] : null;
    var raw;
    var result;
    if (!entry || state.subtitleBusy) {
      return;
    }
    setSubtitleStatus("자막 위치로 이동 중: " + subtitlePreviewTimecode(entry));
    try {
      raw = await hostJsonCall("seekTimeline", {
        time: subtitlePreviewEntryTimelineTime(entry),
        targetId: String(entry.id || entry.index || index + 1)
      }, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setSubtitleStatus("자막 위치로 이동했습니다: " + formatTimeLabel(result.data.time));
        blurActiveElementForPremiereKeys();
      } else {
        setSubtitleStatus(result && result.error ? result.error : "자막 위치 이동에 실패했습니다.", true);
      }
    } catch (error) {
      setSubtitleStatus("자막 위치 이동에 실패했습니다: " + errorMessage(error), true);
    }
  }

  function subtitlePreviewTextElementFromEvent(event) {
    var target = event && event.target ? event.target : null;
    if (target && target.nodeType === 3) {
      target = target.parentNode;
    }
    if (!target || !target.closest) {
      return null;
    }
    return target.closest("[data-subtitle-preview-text]");
  }

  function subtitlePreviewRowElementFromEvent(event) {
    var target = event && event.target ? event.target : null;
    if (target && target.nodeType === 3) {
      target = target.parentNode;
    }
    if (!target || !target.closest) {
      return null;
    }
    return target.closest("[data-subtitle-preview-row]");
  }

  function subtitlePreviewIndexFromRow(row) {
    var value = row ? Number(row.getAttribute("data-subtitle-preview-index")) : -1;
    return isFiniteNumber(value) && value >= 0 ? Math.round(value) : -1;
  }

  function subtitlePreviewIndexFromElement(element) {
    var value = element ? Number(element.getAttribute("data-subtitle-preview-text")) : -1;
    return isFiniteNumber(value) && value >= 0 ? Math.round(value) : -1;
  }

  function subtitlePreviewCurrentEntries() {
    var result = state.subtitleResult;
    if (!result) {
      return [];
    }
    return normalizeSubtitlePreviewEntries(subtitleEntriesForVariant(result, state.subtitlePreviewVariant || "processed"));
  }

  function syncSubtitlePreviewEditFromElement(element, options) {
    var index = subtitlePreviewIndexFromElement(element);
    var entries = subtitlePreviewCurrentEntries();
    if (index < 0 || index >= entries.length) {
      return false;
    }
    entries[index].text = trimText(element.textContent || "");
    state.activeSubtitlePreviewIndex = index;
    return commitSubtitlePreviewEntries(entries, {
      render: false,
      status: options && options.status !== undefined ? options.status : false
    });
  }

  function subtitlePreviewCaretOffset(element) {
    var selection;
    var range;
    if (!element || typeof window.getSelection !== "function") {
      return 0;
    }
    selection = window.getSelection();
    if (!selection || !selection.rangeCount) {
      return trimText(element.textContent || "").length;
    }
    range = selection.getRangeAt(0).cloneRange();
    try {
      range.selectNodeContents(element);
      range.setEnd(selection.anchorNode, selection.anchorOffset);
      return range.toString().length;
    } catch (_) {
      return trimText(element.textContent || "").length;
    }
  }

  function splitSubtitlePreviewAtCaret(index, offset) {
    var result = subtitleNgModel.splitSubtitleEntryAtOffset(subtitlePreviewCurrentEntries(), index, offset, { minDuration: 0.2 });
    var targetIndex;
    if (!result || !result.ok) {
      setSubtitleStatus((result && result.error) || "커서 위치에서 자막을 분할할 수 없습니다.", true);
      return;
    }
    targetIndex = Math.min(index + 1, result.entries.length - 1);
    state.activeSubtitlePreviewIndex = targetIndex;
    commitSubtitlePreviewEntries(result.entries, { render: true });
    focusSubtitlePreviewRow(targetIndex, 0);
  }

  function mergeSubtitlePreviewWithNext(index) {
    var result = subtitleNgModel.mergeSubtitleEntryWithNext(subtitlePreviewCurrentEntries(), index);
    if (!result || !result.ok) {
      setSubtitleStatus((result && result.error) || "다음 자막과 병합할 수 없습니다.", true);
      return;
    }
    state.activeSubtitlePreviewIndex = Math.max(0, Math.min(index, result.entries.length - 1));
    commitSubtitlePreviewEntries(result.entries, { render: true });
    focusSubtitlePreviewRow(state.activeSubtitlePreviewIndex, 99999);
  }

  function setActiveSubtitlePreviewIndex(index) {
    state.activeSubtitlePreviewIndex = index;
    updateSubtitlePreviewActiveRow();
  }

  function updateSubtitlePreviewActiveRow() {
    var rows;
    var i;
    if (!els.subtitlePreview || !els.subtitlePreview.querySelectorAll) {
      return;
    }
    rows = els.subtitlePreview.querySelectorAll("[data-subtitle-preview-row]");
    for (i = 0; i < rows.length; i += 1) {
      rows[i].classList.toggle("active", i === state.activeSubtitlePreviewIndex);
    }
  }

  function focusSubtitlePreviewRow(index, caretOffset) {
    setTimeout(function () {
      var element;
      if (!els.subtitlePreview || !els.subtitlePreview.querySelector) {
        return;
      }
      element = els.subtitlePreview.querySelector('[data-subtitle-preview-text="' + index + '"]');
      if (!element) {
        return;
      }
      if (element.scrollIntoView) {
        try {
          element.scrollIntoView({ block: "nearest", inline: "nearest" });
        } catch (_) {}
      }
      element.focus();
      subtitlePreviewSetCaretOffset(element, caretOffset);
      updateSubtitlePreviewActiveRow();
    }, 0);
  }

  function subtitlePreviewSetCaretOffset(element, offset) {
    var selection;
    var range;
    var node;
    var value;
    if (!element || typeof document.createRange !== "function" || typeof window.getSelection !== "function") {
      return;
    }
    value = String(element.textContent || "");
    if (!element.firstChild) {
      element.appendChild(document.createTextNode(value));
    }
    node = element.firstChild;
    if (!node || node.nodeType !== 3) {
      return;
    }
    range = document.createRange();
    range.setStart(node, Math.max(0, Math.min(value.length, Number(offset) || 0)));
    range.collapse(true);
    selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function renderSubtitlePreviewEntries(entries) {
    var row;
    var timecode;
    var caption;
    var entry;
    var i;
    if (!els.subtitlePreview) {
      return;
    }
    els.subtitlePreview.innerHTML = "";
    for (i = 0; i < entries.length; i += 1) {
      entry = entries[i] || {};
      row = document.createElement("div");
      row.className = "subtitle-preview-row";
      if (i === state.activeSubtitlePreviewIndex) {
        row.className += " active";
      }
      row.setAttribute("role", "listitem");
      row.setAttribute("data-subtitle-preview-row", String(entry.index || i + 1));
      row.setAttribute("data-subtitle-preview-index", String(i));
      row.title = "Premiere 타임라인 위치로 이동";
      timecode = document.createElement("span");
      timecode.className = "subtitle-preview-timecode";
      timecode.textContent = subtitlePreviewTimecode(entry);
      caption = document.createElement("span");
      caption.className = "subtitle-preview-text";
      caption.setAttribute("contenteditable", "true");
      caption.setAttribute("role", "textbox");
      caption.setAttribute("aria-label", "자막 텍스트 편집");
      caption.setAttribute("spellcheck", "false");
      caption.setAttribute("tabindex", "0");
      caption.setAttribute("data-subtitle-preview-text", String(i));
      caption.textContent = trimText(entry.text || "");
      row.appendChild(timecode);
      row.appendChild(caption);
      els.subtitlePreview.appendChild(row);
    }
  }

  function subtitlePreviewTimecode(entry) {
    if (!entry || entry.start === null || entry.start === undefined || entry.end === null || entry.end === undefined) {
      return "시간 정보 없음";
    }
    return subtitlePreviewTime(entry.start) + " - " + subtitlePreviewTime(entry.end);
  }

  function subtitlePreviewTime(value) {
    if (subtitleNgModel && typeof subtitleNgModel.secondsToSrtTime === "function") {
      return subtitleNgModel.secondsToSrtTime(value);
    }
    return formatTimeLabel(value);
  }

  function subtitleWordSource() {
    if (!state.subtitleResult) {
      return null;
    }
    return subtitlePreviewCurrentEntries();
  }

  function subtitleWordMinCount() {
    var input = els.subtitleWordCountFilterInput;
    var value = input ? Number(input.value || 1) : 1;
    if (!isFiniteNumber(value) || value < 1) {
      return 1;
    }
    return Math.max(1, Math.round(value));
  }

  function renderSubtitleWordList() {
    var list = els.subtitleWordList;
    var summary = els.subtitleWordSummary;
    var source = subtitleWordSource();
    var query = els.subtitleWordSearchInput ? String(els.subtitleWordSearchInput.value || "") : "";
    var minCount = subtitleWordMinCount();
    var allWords;
    var queryWords;
    var words;
    var totalCount;
    var chip;
    var i;
    if (!list) {
      return;
    }
    list.innerHTML = "";
    if (!source) {
      list.className = "subtitle-word-list empty";
      list.textContent = "자막 생성 후 단어 목록이 표시됩니다.";
      if (summary) {
        summary.textContent = "자막 생성 후 단어 목록이 표시됩니다.";
      }
      return;
    }
    allWords = subtitleNgModel.buildSubtitleWordList(source);
    queryWords = subtitleNgModel.buildSubtitleWordList(source, query);
    words = queryWords.filter(function (item) {
      return Number(item.count || 0) >= minCount;
    });
    totalCount = allWords.reduce(function (sum, item) {
      return sum + Number(item.count || 0);
    }, 0);
    if (summary) {
      summary.textContent = "총 " + totalCount + "개 단어 · 고유 단어 " + allWords.length + "개" +
        (query ? " · 검색 " + queryWords.length + "개" : "") +
        (minCount > 1 ? " · " + minCount + "회 이상 " + words.length + "개" : "");
    }
    if (!words.length) {
      list.className = "subtitle-word-list empty";
      list.textContent = minCount > 1 ? "횟수 필터에 맞는 단어가 없습니다." : (query ? "검색 결과가 없습니다." : "표시할 단어가 없습니다.");
      return;
    }
    list.className = "subtitle-word-list";
    for (i = 0; i < words.length; i += 1) {
      chip = document.createElement("span");
      chip.className = "subtitle-word-chip";
      chip.textContent = words[i].word + "(" + words[i].count + ")";
      chip.title = words[i].word + " · " + words[i].count + "회";
      list.appendChild(chip);
    }
  }

  function refreshSubtitleNgCandidates() {
    var entries;
    if (!state.subtitleResult) {
      state.subtitleNgCandidates = [];
      renderSubtitleNgCandidates();
      refreshSubtitleActionAvailability();
      return [];
    }
    entries = subtitlePreviewCurrentEntries();
    state.subtitleNgCandidates = subtitleNgModel && typeof subtitleNgModel.detectNgCandidates === "function"
      ? subtitleNgModel.detectNgCandidates(entries)
      : [];
    renderSubtitleNgCandidates();
    refreshSubtitleActionAvailability();
    return state.subtitleNgCandidates;
  }

  function subtitleNgCandidateById(candidateId) {
    var id = String(candidateId || "");
    var candidates = state.subtitleNgCandidates || [];
    var i;
    for (i = 0; i < candidates.length; i += 1) {
      if (String(candidates[i].id || "") === id) {
        return candidates[i];
      }
    }
    return null;
  }

  function subtitleNgCandidateTimelineTime(candidate) {
    var target = state.subtitleResult && state.subtitleResult.target ? state.subtitleResult.target : {};
    return Math.max(0, Number(target.timelineStart || 0) + Number(candidate && candidate.start || 0));
  }

  function subtitleNgSeverityLabel(candidate) {
    var severity = candidate && candidate.severity ? String(candidate.severity) : "";
    if (severity === "high") {
      return "높음";
    }
    if (severity === "medium") {
      return "보통";
    }
    return "낮음";
  }

  function renderSubtitleNgCandidates() {
    var list = els.subtitleNgCandidateList;
    var summary = els.subtitleNgSummary;
    var candidates = state.subtitleNgCandidates || [];
    var item;
    var meta;
    var title;
    var text;
    var context;
    var contextBefore;
    var contextAfter;
    var contextLine;
    var keyword;
    var i;
    if (!list) {
      return;
    }
    list.innerHTML = "";
    if (!state.subtitleResult) {
      list.className = "subtitle-ng-list empty";
      list.textContent = "자막 생성 후 자동 분석됩니다.";
      if (summary) {
        summary.textContent = "자막 생성 후 반복/NG 후보가 표시됩니다.";
      }
      return;
    }
    if (!candidates.length) {
      list.className = "subtitle-ng-list empty";
      list.textContent = "감지된 NG 후보가 없습니다.";
      if (summary) {
        summary.textContent = "감지된 NG 후보가 없습니다.";
      }
      return;
    }
    list.className = "subtitle-ng-list";
    if (summary) {
      summary.textContent = candidates.length + "개 후보 · 항목을 누르면 타임라인으로 이동합니다.";
    }
    for (i = 0; i < candidates.length; i += 1) {
      item = document.createElement("button");
      item.type = "button";
      item.className = "subtitle-ng-item severity-" + (candidates[i].severity || "low");
      item.setAttribute("data-subtitle-ng-candidate-id", candidates[i].id || "");
      meta = document.createElement("span");
      meta.className = "subtitle-ng-meta";
      meta.textContent = subtitlePreviewTimecode(candidates[i]) + " · " + subtitleNgSeverityLabel(candidates[i]);
      title = document.createElement("strong");
      title.textContent = candidates[i].reason || "NG 후보";
      keyword = document.createElement("span");
      keyword.className = "subtitle-ng-keyword";
      keyword.textContent = candidates[i].keyword ? "감지: " + candidates[i].keyword : "감지 단어 없음";
      text = document.createElement("span");
      text.className = "subtitle-ng-text";
      text.textContent = candidates[i].text || "";
      context = document.createElement("div");
      context.className = "subtitle-ng-context subtitle-ng-context-list";
      contextBefore = candidates[i].contextBefore || [];
      contextAfter = candidates[i].contextAfter || [];
      if (contextBefore.length) {
        contextLine = document.createElement("span");
        contextLine.className = "subtitle-ng-context-line before";
        contextLine.textContent = "앞 문맥: " + contextBefore.map(function (entry) {
          return trimText(entry && (entry.text || entry.caption || entry.label) ? (entry.text || entry.caption || entry.label) : entry);
        }).filter(Boolean).join(" / ");
        context.appendChild(contextLine);
      }
      if (contextAfter.length) {
        contextLine = document.createElement("span");
        contextLine.className = "subtitle-ng-context-line after";
        contextLine.textContent = "뒤 문맥: " + contextAfter.map(function (entry) {
          return trimText(entry && (entry.text || entry.caption || entry.label) ? (entry.text || entry.caption || entry.label) : entry);
        }).filter(Boolean).join(" / ");
        context.appendChild(contextLine);
      }
      if (!context.childNodes.length) {
        contextLine = document.createElement("span");
        contextLine.className = "subtitle-ng-context-line empty";
        contextLine.textContent = "앞뒤 문맥 없음";
        context.appendChild(contextLine);
      }
      item.appendChild(meta);
      item.appendChild(title);
      item.appendChild(keyword);
      item.appendChild(text);
      item.appendChild(context);
      list.appendChild(item);
    }
  }

  function handleSubtitleNgCandidateListClick(event) {
    var target = event && event.target ? event.target : null;
    var row;
    if (!target || !target.closest) {
      return;
    }
    row = target.closest("[data-subtitle-ng-candidate-id]");
    if (!row) {
      return;
    }
    seekSubtitleNgCandidate(row.getAttribute("data-subtitle-ng-candidate-id"));
  }

  async function seekSubtitleNgCandidate(candidateId) {
    var candidate = subtitleNgCandidateById(candidateId);
    var raw;
    var result;
    if (!candidate || state.subtitleBusy) {
      return;
    }
    setSubtitleStatus("NG 후보 위치로 이동 중: " + subtitlePreviewTimecode(candidate));
    try {
      raw = await hostJsonCall("seekTimeline", {
        time: subtitleNgCandidateTimelineTime(candidate),
        targetId: candidate.id
      }, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setSubtitleStatus("NG 후보 위치로 이동했습니다: " + formatTimeLabel(result.data.time));
      } else {
        setSubtitleStatus(result && result.error ? result.error : "NG 후보 위치 이동에 실패했습니다.", true);
      }
    } catch (error) {
      setSubtitleStatus("NG 후보 위치 이동에 실패했습니다: " + errorMessage(error), true);
    }
  }

  async function createSubtitleNgMarkers() {
    var target = state.subtitleResult && state.subtitleResult.target ? state.subtitleResult.target : {};
    var candidates = (state.subtitleNgCandidates || []).map(function (candidate) {
      return {
        id: candidate.id,
        captionIndex: candidate.captionIndex,
        start: subtitleNgCandidateTimelineTime(candidate),
        duration: Math.max(0.05, Number(candidate.end || 0) - Number(candidate.start || 0)),
        reason: candidate.reason || "",
        keyword: candidate.keyword || "",
        text: candidate.text || "",
        severity: candidate.severity || "low"
      };
    });
    var raw;
    var result;
    if (state.subtitleBusy || !candidates.length) {
      return;
    }
    if (state.hostPremiere === false) {
      setSubtitleStatus("Premiere Pro 호스트가 감지되지 않아 NG 마커를 만들 수 없습니다.", true);
      return;
    }
    setSubtitleBusy(true);
    setSubtitleStatus("NG 후보 마커를 생성하는 중입니다.");
    try {
      await ensureSubtitleResultMatchesCurrentSequence(state.subtitleResult);
      raw = await hostJsonCall("createSubtitleNgMarkers", {
        sequenceKey: subtitleSequenceKeyFromTarget(target),
        candidates: candidates
      }, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result || !result.ok) {
        throw new Error(result && result.error ? result.error : "NG 후보 마커 생성에 실패했습니다.");
      }
      setSubtitleStatus("NG 후보 마커 생성 완료: " + (result.data.created || 0) + "개" + (result.data.skipped ? " · 중복 " + result.data.skipped + "개 건너뜀" : ""));
    } catch (error) {
      setSubtitleStatus("NG 후보 마커 생성에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setSubtitleBusy(false);
    }
  }

  function subtitleHistoryRecordById(recordId) {
    var id = String(recordId || "");
    var i;
    for (i = 0; i < state.subtitleHistoryRecords.length; i += 1) {
      if (String(state.subtitleHistoryRecords[i].id || "") === id) {
        return state.subtitleHistoryRecords[i];
      }
    }
    return null;
  }

  function formatSubtitleHistoryDate(value) {
    var date = new Date(value || "");
    if (isNaN(date.getTime())) {
      return "시간 정보 없음";
    }
    try {
      return date.toLocaleString("ko-KR", {
        year: "2-digit",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (_) {
      return date.toISOString();
    }
  }

  function subtitleHistorySequenceName(record) {
    var target = record && record.target && typeof record.target === "object" ? record.target : {};
    var activeSequence = record && record.activeSequence && typeof record.activeSequence === "object" ? record.activeSequence : {};
    return trimText(target.sequenceName || activeSequence.name || (record && record.sequenceName) || (record && record.displayTitle) || (record && record.sourceName) || "");
  }

  function subtitleHistoryEntriesDuration(entries) {
    var start = null;
    var end = null;
    var i;
    var entryStart;
    var entryEnd;
    if (!Array.isArray(entries) || !entries.length) {
      return 0;
    }
    for (i = 0; i < entries.length; i += 1) {
      entryStart = Number(entries[i] && entries[i].start);
      entryEnd = Number(entries[i] && entries[i].end);
      if (isFiniteNumber(entryStart)) {
        start = start === null ? entryStart : Math.min(start, entryStart);
      }
      if (isFiniteNumber(entryEnd)) {
        end = end === null ? entryEnd : Math.max(end, entryEnd);
      }
    }
    return start !== null && end !== null && end > start ? end - start : 0;
  }

  function subtitleHistoryDuration(record) {
    var target = record && record.target && typeof record.target === "object" ? record.target : {};
    var duration = Number(target.duration);
    var timelineStart;
    var timelineEnd;
    var entries;
    if (isFiniteNumber(duration) && duration > 0) {
      return duration;
    }
    duration = Number(record && record.duration);
    if (isFiniteNumber(duration) && duration > 0) {
      return duration;
    }
    timelineStart = Number(target.timelineStart);
    timelineEnd = Number(target.timelineEnd);
    if (isFiniteNumber(timelineStart) && isFiniteNumber(timelineEnd) && timelineEnd > timelineStart) {
      return timelineEnd - timelineStart;
    }
    timelineStart = Number(record && record.timelineStart);
    timelineEnd = Number(record && record.timelineEnd);
    if (isFiniteNumber(timelineStart) && isFiniteNumber(timelineEnd) && timelineEnd > timelineStart) {
      return timelineEnd - timelineStart;
    }
    entries = record && record.processedEntries && record.processedEntries.length
      ? record.processedEntries
      : (record && record.sourceEntries ? record.sourceEntries : []);
    return subtitleHistoryEntriesDuration(entries);
  }

  function subtitleHistoryCaptionCount(record) {
    if (record && record.captionCount) {
      return Number(record.captionCount) || 0;
    }
    if (record && record.processedEntries && record.processedEntries.length) {
      return record.processedEntries.length;
    }
    if (record && record.sourceEntries && record.sourceEntries.length) {
      return record.sourceEntries.length;
    }
    return 0;
  }

  function subtitleHistoryMeta(record) {
    var parts = [];
    var target = record && record.target ? record.target : {};
    var rangeLabel = target.rangeLabel || target.modeLabel || "";
    var duration = subtitleHistoryDuration(record);
    parts.push(formatSubtitleHistoryDate(record && record.createdAt));
    if (rangeLabel) {
      parts.push(rangeLabel);
    }
    if (duration) {
      parts.push("길이 " + formatSeconds(duration) + "초");
    }
    parts.push(subtitleHistoryCaptionCount(record) + "개");
    if (record && record.model) {
      parts.push(record.model);
    }
    if (record && record.language) {
      parts.push(record.language);
    }
    return parts.join(" · ");
  }

  function subtitleHistoryPreviewAvailableVariants(record) {
    var variants = ensureSubtitleVariants(record);
    var order = ["processed", "corrected", "translated"];
    var available = [];
    var i;
    var key;
    var variant;
    for (i = 0; i < order.length; i += 1) {
      key = order[i];
      variant = variants && variants[key] ? variants[key] : null;
      if (variant && ((variant.entries && variant.entries.length) || variant.srt || variant.path)) {
        available.push({
          id: key,
          label: variant.label || subtitleCodexModel.subtitleVariantLabel(key, variant.language || record.subtitleTranslationLanguage)
        });
      }
    }
    return available.length ? available : [{ id: "processed", label: subtitleCodexModel.subtitleVariantLabel("processed") }];
  }

  function subtitleHistoryPreviewDefaultVariant(record) {
    var variants = ensureSubtitleVariants(record);
    var selected = subtitleCodexModel.normalizeSubtitleVariant((record && record.subtitleCaptionVariant) || state.subtitleCaptionVariant || "processed");
    if (selected === "translated" && variants.translated) {
      return "translated";
    }
    if (selected !== "processed" && variants[selected]) {
      return selected;
    }
    if (variants.corrected) {
      return "corrected";
    }
    if (variants[selected]) {
      return selected;
    }
    return variants.processed ? "processed" : subtitleHistoryPreviewAvailableVariants(record)[0].id;
  }

  function subtitleHistoryPreviewEntriesForVariant(record, variantId) {
    var variants = ensureSubtitleVariants(record);
    var key = subtitleCodexModel.normalizeSubtitleVariant(variantId || "processed");
    var variant = variants[key] || variants.processed || {};
    var srt;
    if (variant.entries && variant.entries.length) {
      return cloneSubtitleEntries(variant.entries);
    }
    srt = variant.srt || readSubtitleHistoryText(variant.path);
    if (srt) {
      return subtitleNgModel.parseSrtEntries(srt);
    }
    if (record && record.processedEntries && record.processedEntries.length) {
      return cloneSubtitleEntries(record.processedEntries);
    }
    return record && record.sourceEntries && record.sourceEntries.length ? cloneSubtitleEntries(record.sourceEntries) : [];
  }

  function subtitleHistoryPreviewSrtForVariant(record, variantId) {
    var variants = ensureSubtitleVariants(record);
    var key = subtitleCodexModel.normalizeSubtitleVariant(variantId || "processed");
    var variant = variants[key] || variants.processed || {};
    var srt = variant.srt || readSubtitleHistoryText(variant.path);
    var entries;
    if (srt) {
      return String(srt || "");
    }
    entries = subtitleHistoryPreviewEntriesForVariant(record, key);
    return entries.length ? subtitleNgModel.formatSrtEntries(entries) : "";
  }

  function showSubtitleHistoryPreviewModal(record) {
    var normalized = normalizeSubtitleHistoryRecord(record, state.subtitleProjectContext || {}, record && record.recordPath ? record.recordPath : "") || record;
    var options = subtitleHistoryPreviewAvailableVariants(normalized);
    var activeVariant = subtitleHistoryPreviewDefaultVariant(normalized);
    var overlay = document.createElement("div");
    var dialog = document.createElement("div");
    var header = document.createElement("div");
    var heading = document.createElement("div");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var closeButton = document.createElement("button");
    var versionRow = document.createElement("label");
    var versionLabel = document.createElement("span");
    var select = document.createElement("select");
    var body = document.createElement("div");
    var done = false;
    var i;

    function close() {
      if (done) {
        return;
      }
      done = true;
      document.removeEventListener("keydown", keyHandler);
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
    }

    function keyHandler(event) {
      if (event.key === "Escape") {
        close();
      }
    }

    function renderPreview(nextVariant) {
      var entries = subtitleHistoryPreviewEntriesForVariant(normalized, nextVariant);
      var srtText = subtitleHistoryPreviewSrtForVariant(record, nextVariant);
      var row;
      var time;
      var text;
      var pre;
      var j;
      activeVariant = nextVariant;
      body.innerHTML = "";
      meta.textContent = subtitleHistoryMeta(normalized);
      if (!entries.length && srtText) {
        pre = document.createElement("pre");
        pre.textContent = srtText;
        body.appendChild(pre);
        return;
      }
      if (!entries.length) {
        body.textContent = "표시할 자막 내용이 없습니다.";
        return;
      }
      for (j = 0; j < entries.length; j += 1) {
        row = document.createElement("div");
        row.className = "subtitle-history-preview-row";
        time = document.createElement("span");
        time.className = "subtitle-history-preview-time";
        time.textContent = subtitlePreviewTimecode(entries[j]);
        text = document.createElement("span");
        text.className = "subtitle-history-preview-text";
        text.textContent = entries[j].text || "";
        row.appendChild(time);
        row.appendChild(text);
        body.appendChild(row);
      }
    }

    overlay.className = "subtitle-history-preview-overlay";
    overlay.setAttribute("data-subtitle-history-preview-overlay", "true");
    dialog.className = "subtitle-history-preview-dialog";
    header.className = "subtitle-history-preview-header";
    heading.className = "subtitle-history-preview-heading";
    title.textContent = subtitleHistorySequenceName(normalized) || normalized.displayTitle || "자막 기록";
    meta.className = "subtitle-history-preview-meta";
    closeButton.type = "button";
    closeButton.className = "subtitle-history-preview-close";
    closeButton.textContent = "닫기";
    closeButton.setAttribute("aria-label", "자막 보기 닫기");
    closeButton.addEventListener("click", close);
    versionRow.className = "subtitle-history-preview-version";
    versionLabel.textContent = "버전";
    select.setAttribute("aria-label", "자막 버전 선택");
    for (i = 0; i < options.length; i += 1) {
      var option = document.createElement("option");
      option.value = options[i].id;
      option.textContent = options[i].label;
      if (options[i].id === activeVariant) {
        option.selected = true;
      }
      select.appendChild(option);
    }
    select.addEventListener("change", function () {
      renderPreview(select.value);
    });
    versionRow.appendChild(versionLabel);
    versionRow.appendChild(select);
    body.className = "subtitle-history-preview-body";
    heading.appendChild(title);
    heading.appendChild(meta);
    header.appendChild(heading);
    header.appendChild(closeButton);
    dialog.appendChild(header);
    dialog.appendChild(versionRow);
    dialog.appendChild(body);
    overlay.appendChild(dialog);
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) {
        close();
      }
    });
    document.body.appendChild(overlay);
    document.addEventListener("keydown", keyHandler);
    renderPreview(activeVariant);
    setTimeout(function () {
      try {
        closeButton.focus();
      } catch (_) {}
    }, 0);
  }

  function renderSubtitleHistoryRecords() {
    var list = els.subtitleHistoryList;
    var summary = els.subtitleHistorySummary;
    var records = state.subtitleHistoryRecords || [];
    var sequences = state.subtitleProjectSequences || [];
    var selectedOwnerKey = subtitleHistoryModel.sequenceOwnerKey({
      sequenceID: state.subtitleSelectedSequenceID,
      sequenceKey: state.subtitleSelectedSequenceKey
    });
    var i;
    var record;
    var sequence;
    var sequenceOwnerKey;
    var item;
    var main;
    var title;
    var subtitle;
    var meta;
    var metaDate;
    var metaDuration;
    var metaCount;
    var metaModel;
    var actions;
    var sequenceName;
    var displayTitle;
    var duration;
    var loadButton;
    var viewButton;
    var openButton;
    if (!sequences.length && records.length) {
      sequences = records.map(function (storedRecord) {
        return normalizeSubtitleSequenceOption({
          sequenceID: storedRecord.sequenceID || "",
          sequenceKey: storedRecord.sequenceKey || "",
          sequenceName: subtitleHistorySequenceName(storedRecord)
        });
      });
    }
    if (summary) {
      if (!state.subtitleProjectKey) {
        summary.textContent = subtitleProjectUnsavedMessage();
      } else if (!sequences.length) {
        summary.textContent = state.subtitleHistorySkipped
          ? "읽을 수 없는 기록 " + state.subtitleHistorySkipped + "개를 건너뛰었습니다."
          : "프로젝트 시퀀스 목록을 불러오면 자막 상태를 확인할 수 있습니다.";
      } else {
        summary.textContent = sequences.length + "개 시퀀스 · 저장된 자막 " + records.length + "개" + (state.subtitleHistorySkipped ? " · 오류 " + state.subtitleHistorySkipped + "개 건너뜀" : "");
      }
    }
    if (!list) {
      return;
    }
    list.innerHTML = "";
    list.classList.toggle("empty", !sequences.length);
    if (!state.subtitleProjectKey) {
      list.textContent = subtitleProjectUnsavedMessage();
      return;
    }
    if (!sequences.length) {
      list.textContent = "시퀀스 목록을 불러오면 시퀀스별 자막이 표시됩니다.";
      return;
    }
    for (i = 0; i < sequences.length; i += 1) {
      sequence = normalizeSubtitleSequenceOption(sequences[i]);
      sequenceOwnerKey = subtitleHistoryModel.sequenceOwnerKey(sequence);
      record = subtitleHistoryModel.recordForSequence(records, sequence);
      item = document.createElement("div");
      item.className = "subtitle-history-item" +
        (record ? " has-subtitle" : " is-empty-sequence") +
        (sequenceOwnerKey && sequenceOwnerKey === selectedOwnerKey ? " is-selected-sequence" : "") +
        (record && record.id === state.activeSubtitleHistoryId ? " active" : "");
      item.setAttribute("data-subtitle-sequence-owner", sequenceOwnerKey || "");
      if (record) {
        item.setAttribute("data-subtitle-history-id", record.id);
      }
      main = document.createElement("div");
      main.className = "subtitle-history-main";
      sequenceName = sequence.sequenceName || (record ? subtitleHistorySequenceName(record) : "");
      displayTitle = record ? (record.displayTitle || record.sourceName || "") : "";
      duration = record ? subtitleHistoryDuration(record) : 0;
      title = document.createElement("strong");
      title.className = "subtitle-history-title";
      title.textContent = sequenceName || displayTitle || "이름 없는 시퀀스";
      subtitle = document.createElement("span");
      subtitle.className = "subtitle-history-subtitle";
      subtitle.textContent = record
        ? (displayTitle && displayTitle !== title.textContent ? displayTitle : "저장된 자막을 직접 불러와 사용하세요.")
        : "자막 없음 · 이 시퀀스에서 새 자막을 생성하세요.";
      meta = document.createElement("span");
      meta.className = "subtitle-history-meta";
      if (record) {
        meta.title = subtitleHistoryMeta(record);
        metaDate = document.createElement("span");
        metaDate.textContent = formatSubtitleHistoryDate(record.updatedAt || record.createdAt);
        metaDuration = document.createElement("span");
        metaDuration.className = "subtitle-history-duration";
        metaDuration.textContent = duration ? "길이 " + formatSeconds(duration) + "초" : "길이 정보 없음";
        metaCount = document.createElement("span");
        metaCount.textContent = subtitleHistoryCaptionCount(record) + "개 자막";
        meta.appendChild(metaDate);
        meta.appendChild(metaDuration);
        meta.appendChild(metaCount);
        if (record.model || record.language) {
          metaModel = document.createElement("span");
          metaModel.textContent = [record.model, record.language].filter(Boolean).join(" / ");
          meta.appendChild(metaModel);
        }
      }
      main.appendChild(title);
      main.appendChild(subtitle);
      if (record) {
        main.appendChild(meta);
      }
      item.appendChild(main);
      if (record) {
        actions = document.createElement("div");
        actions.className = "subtitle-history-actions";
        loadButton = document.createElement("button");
        loadButton.type = "button";
        loadButton.textContent = record.id === state.activeSubtitleHistoryId ? "불러옴" : "불러오기";
        loadButton.disabled = state.subtitleHistoryLoadBusy || record.id === state.activeSubtitleHistoryId;
        loadButton.setAttribute("data-subtitle-history-action", "load");
        loadButton.setAttribute("data-subtitle-history-id", record.id);
        viewButton = document.createElement("button");
        viewButton.type = "button";
        viewButton.textContent = "자막 보기";
        viewButton.setAttribute("data-subtitle-history-action", "view");
        viewButton.setAttribute("data-subtitle-history-id", record.id);
        openButton = document.createElement("button");
        openButton.type = "button";
        openButton.textContent = "위치 열기";
        openButton.setAttribute("data-subtitle-history-action", "open");
        openButton.setAttribute("data-subtitle-history-id", record.id);
        actions.appendChild(loadButton);
        actions.appendChild(viewButton);
        actions.appendChild(openButton);
        item.appendChild(actions);
      }
      list.appendChild(item);
    }
  }

  function markSubtitleHistoryActive(record) {
    if (!record) {
      return;
    }
    state.activeSubtitleHistoryId = record.id;
    renderSubtitleHistoryRecords();
  }

  function subtitleSequenceOptionForHistoryRecord(record) {
    var sequences = state.subtitleProjectSequences || [];
    var i;
    for (i = 0; i < sequences.length; i += 1) {
      if (subtitleHistoryModel.recordMatchesSequence(record, sequences[i])) {
        return normalizeSubtitleSequenceOption(sequences[i]);
      }
    }
    return null;
  }

  async function loadSubtitleHistoryRecordForSequence(record) {
    var selected;
    var previousSelectedOwner;
    var selectedOwner;
    var context;
    var activeSequence;
    var restored;
    if (!record || state.subtitleHistoryLoadBusy) {
      return null;
    }
    selected = subtitleSequenceOptionForHistoryRecord(record);
    if (!selected) {
      setSubtitleStatus("이 자막이 속한 시퀀스를 프로젝트 목록에서 찾지 못했습니다. 시퀀스 목록을 새로고침하세요.", true);
      return null;
    }
    previousSelectedOwner = subtitleHistoryModel.sequenceOwnerKey({
      sequenceID: state.subtitleSelectedSequenceID,
      sequenceKey: state.subtitleSelectedSequenceKey
    });
    selectedOwner = subtitleHistoryModel.sequenceOwnerKey(selected);
    state.subtitleHistoryLoadBusy = true;
    try {
      setSubtitleSelectedSequence(selected);
      if (previousSelectedOwner !== selectedOwner) {
        clearLoadedSubtitleForSequenceChange();
        clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
      }
      renderSubtitleRefreshGate();
      renderSubtitleHistoryRecords();
      context = await fetchSubtitleProjectContext();
      activeSequence = context && context.activeSequence ? normalizeSubtitleSequenceOption(context.activeSequence) : null;
      state.subtitleProjectContext = context;
      state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
      setSubtitleCurrentSequenceFromData(activeSequence);
      if (!subtitleHistoryModel.recordMatchesSequence(record, selected) || !subtitleHistoryModel.recordMatchesSequence(record, activeSequence)) {
        throw new Error("현재 Premiere 시퀀스와 자막 시퀀스가 다릅니다. 선택 시퀀스 적용 후 다시 불러오세요.");
      }
      restored = restoreSubtitleHistoryRecord(record);
      if (!restored) {
        return null;
      }
      markSubtitleHistoryActive(record);
      return restored;
    } catch (error) {
      setSubtitleStatus("자막을 불러오지 못했습니다: " + errorMessage(error), true);
      return null;
    } finally {
      state.subtitleHistoryLoadBusy = false;
      renderSubtitleHistoryRecords();
    }
  }

  function openSubtitleHistoryLocation(record) {
    var targetPath = record && (record.historyRunDir || record.runDir || record.recordPath || record.srtPath) ? String(record.historyRunDir || record.runDir || record.recordPath || record.srtPath) : "";
    var dir;
    var child;
    if (!targetPath || !node.available || !node.childProcess || !node.path) {
      setSubtitleStatus("자막 기록 위치를 열 수 없습니다.", true);
      return;
    }
    try {
      dir = targetPath;
      if (node.fs.existsSync(targetPath) && node.fs.statSync(targetPath).isFile()) {
        dir = node.path.dirname(targetPath);
      }
      if (typeof process !== "undefined" && process.platform === "win32") {
        child = node.childProcess.spawn("explorer.exe", [dir], { detached: true, stdio: "ignore", windowsHide: false });
      } else if (typeof process !== "undefined" && process.platform === "darwin") {
        child = node.childProcess.spawn("open", [dir], { detached: true, stdio: "ignore" });
      } else {
        child = node.childProcess.spawn("xdg-open", [dir], { detached: true, stdio: "ignore" });
      }
      if (child && child.unref) {
        child.unref();
      }
      setSubtitleStatus("자막 기록 폴더를 열었습니다.");
    } catch (error) {
      setSubtitleStatus("자막 기록 위치를 열지 못했습니다: " + errorMessage(error), true);
    }
  }

  function removeSubtitleHistoryRecord(record) {
    var kept;
    if (!record) {
      return;
    }
    if (!window.confirm("이 자막 기록을 목록에서 제거할까요? 실제 파일은 삭제하지 않습니다.")) {
      return;
    }
    record.removedAt = new Date().toISOString();
    try {
      if (record.recordPath) {
        node.fs.writeFileSync(record.recordPath, JSON.stringify(record, null, 2), "utf8");
      }
    } catch (_) {}
    kept = state.subtitleHistoryRecords.filter(function (item) {
      return item.id !== record.id;
    });
    state.subtitleHistoryRecords = kept;
    if (state.activeSubtitleHistoryId === record.id) {
      state.activeSubtitleHistoryId = "";
    }
    writeSubtitleHistoryIndex(state.subtitleProjectContext || {}, kept, state.activeSubtitleHistoryId);
    renderSubtitleHistoryRecords();
    refreshSubtitleActionAvailability();
    setSubtitleStatus("자막 기록을 목록에서 제거했습니다. run 폴더 파일은 보존됩니다.");
  }

  function handleSubtitleHistoryListClick(event) {
    var target = event && event.target ? event.target : null;
    var action;
    var id;
    var record;
    while (target && target !== els.subtitleHistoryList) {
      if (target.getAttribute && target.getAttribute("data-subtitle-history-action")) {
        action = target.getAttribute("data-subtitle-history-action");
        id = target.getAttribute("data-subtitle-history-id");
        break;
      }
      target = target.parentNode;
    }
    if (!action || !id) {
      return;
    }
    record = subtitleHistoryRecordById(id);
    if (action === "load") {
      loadSubtitleHistoryRecordForSequence(record);
    } else if (action === "view") {
      showSubtitleHistoryPreviewModal(record);
    } else if (action === "open") {
      openSubtitleHistoryLocation(record);
    }
  }

  function subtitleBackupDir() {
    var root;
    var dir;
    if (!node.available || !node.fs || !node.path) {
      throw new Error("자막 백업은 CEP Node 파일 접근이 필요합니다.");
    }
    root = agentLocalRoot();
    if (!root) {
      throw new Error("자막 백업 폴더를 확인하지 못했습니다.");
    }
    dir = node.path.join(root, "subtitles", "backups");
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function subtitleImportDir() {
    var root;
    var dir;
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    root = agentLocalRoot();
    if (!root) {
      return "";
    }
    dir = node.path.join(root, "subtitles", "imports");
    node.fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function subtitleBackupBaseName(result) {
    var target = result && result.target ? result.target : {};
    var source = target.title || target.sequenceName || target.modeLabel || "subtitle";
    var stamp = new Date().toISOString().replace(/[:.]/g, "-");
    return sanitizeFilePart("tf-agent-subtitle-" + source + "-" + stamp) + ".json";
  }

  function uniqueSubtitleFilePath(directory, fileName) {
    var uniqueName = fallbackUniqueMediaFileName(fileName, function (candidate) {
      return node.fs.existsSync(node.path.join(directory, candidate));
    });
    return node.path.join(directory, uniqueName);
  }

  function subtitleBackupPayload(result) {
    if (!result || !result.srtPath) {
      throw new Error("내보낼 자막 결과가 없습니다.");
    }
    return {
      version: 1,
      createdAt: new Date().toISOString(),
      sourceName: result.target && (result.target.title || result.target.sequenceName || result.target.modeLabel) ? String(result.target.title || result.target.sequenceName || result.target.modeLabel) : "",
      target: result.target || {},
      options: result.options || {},
      rawSrtText: result.rawSrtText || readSubtitleText(result.sourceSrtPath || result.srtPath),
      rawJsonText: result.rawJsonText || readSubtitleText(result.sourceJsonPath),
      processedSrt: result.processedSrt || readSubtitleText(result.processedSrtPath || result.srtPath),
      sourceEntries: result.sourceEntries || [],
      processedEntries: result.processedEntries || [],
      subtitleVariants: result.subtitleVariants || {},
      subtitleCorrectionDiff: result.subtitleCorrectionDiff || null,
      subtitlePreviewVariant: state.subtitlePreviewVariant || "processed",
      subtitleCaptionVariant: state.subtitleCaptionVariant || "processed",
      subtitleCaptionMode: state.subtitleCaptionMode || "korean",
      subtitleCorrectionLanguage: state.subtitleCorrectionLanguage || "ko",
      subtitleTranslationLanguage: state.subtitleTranslationLanguage || "en",
      splitSettings: result.splitSettings || state.subtitleSplitSettings
    };
  }

  function writeSubtitleBackupFile(backup) {
    var dir = subtitleBackupDir();
    var targetPath = uniqueSubtitleFilePath(dir, subtitleBackupBaseName(state.subtitleResult));
    node.fs.writeFileSync(targetPath, JSON.stringify(backup, null, 2), "utf8");
    return targetPath;
  }

  function writeRestoredSubtitleSrt(restored) {
    var dir = subtitleImportDir();
    var targetPath;
    if (!dir || !restored) {
      return "";
    }
    targetPath = uniqueSubtitleFilePath(dir, "tf-agent-subtitle-backup.srt");
    node.fs.writeFileSync(targetPath, String(restored.processedSrt || restored.rawSrtText || ""), "utf8");
    return targetPath;
  }

  function normalizeSubtitleBackup(backup) {
    var processedEntries;
    var rawSrtText;
    var processedSrt;
    var splitSettings;
    var restored;
    if (!backup || typeof backup !== "object") {
      throw new Error("자막 백업 파일 형식이 올바르지 않습니다.");
    }
    rawSrtText = String(backup.rawSrtText || backup.processedSrt || "");
    processedSrt = String(backup.processedSrt || rawSrtText || "");
    processedEntries = Array.isArray(backup.processedEntries) && backup.processedEntries.length
      ? backup.processedEntries
      : subtitleNgModel.parseSrtEntries(processedSrt || rawSrtText);
    if (!processedSrt && !processedEntries.length) {
      throw new Error("자막 백업 파일 형식이 올바르지 않습니다.");
    }
    splitSettings = subtitleNgModel.normalizeSubtitleSplitSettings(backup.splitSettings || {});
    restored = {
      sourceSrtPath: "",
      sourceJsonPath: "",
      rawSrtText: rawSrtText || processedSrt,
      rawJsonText: String(backup.rawJsonText || ""),
      srtPath: "",
      wavPath: "",
      runDir: "",
      target: backup.target && typeof backup.target === "object" ? backup.target : {},
      options: backup.options && typeof backup.options === "object" ? backup.options : {},
      splitSettings: splitSettings,
      sourceEntries: Array.isArray(backup.sourceEntries) ? backup.sourceEntries : subtitleNgModel.parseSrtEntries(rawSrtText || processedSrt),
      processedEntries: processedEntries,
      processedSrt: processedSrt || subtitleNgModel.formatSrtEntries(processedEntries),
      subtitleVariants: backup.subtitleVariants && typeof backup.subtitleVariants === "object" ? backup.subtitleVariants : {},
      subtitleCorrectionDiff: backup.subtitleCorrectionDiff && typeof backup.subtitleCorrectionDiff === "object" ? backup.subtitleCorrectionDiff : null,
      subtitlePreviewVariant: subtitleCodexModel.normalizeSubtitleVariant(backup.subtitlePreviewVariant || backup.subtitleCaptionVariant || "processed"),
      subtitleCaptionVariant: subtitleCodexModel.normalizeSubtitleVariant(backup.subtitleCaptionVariant || "processed"),
      subtitleCaptionMode: normalizeSubtitleCaptionMode(backup.subtitleCaptionMode || "korean"),
      subtitleCorrectionLanguage: subtitleCodexModel.normalizeCorrectionLanguage(backup.subtitleCorrectionLanguage || "ko"),
      subtitleTranslationLanguage: subtitleCodexModel.normalizeTranslationLanguage(backup.subtitleTranslationLanguage || "en")
    };
    restored.srtPath = writeRestoredSubtitleSrt(restored);
    restored.processedSrtPath = restored.srtPath;
    ensureSubtitleVariants(restored);
    return restored;
  }

  function restoreSubtitleBackup(backup) {
    var restored = normalizeSubtitleBackup(backup);
    state.subtitleResult = restored;
    state.subtitleSplitSettings = restored.splitSettings;
    state.subtitleCaptionVariant = restored.subtitleCaptionVariant || "processed";
    state.subtitlePreviewVariant = restored.subtitlePreviewVariant || restored.subtitleCaptionVariant || "processed";
    state.subtitleCaptionMode = normalizeSubtitleCaptionMode(restored.subtitleCaptionMode || "korean");
    state.subtitleCorrectionLanguage = restored.subtitleCorrectionLanguage || state.subtitleCorrectionLanguage;
    state.subtitleTranslationLanguage = restored.subtitleTranslationLanguage || state.subtitleTranslationLanguage;
    applySubtitleSplitControls(state.subtitleSplitSettings);
    applySubtitleVariantToCurrentResult(state.subtitlePreviewVariant);
    setSubtitleStagePanel("review");
    if (els.subtitleResultSummary) {
      els.subtitleResultSummary.textContent = "백업 가져옴 · " + subtitleSplitSummary(restored.splitSettings, (restored.processedEntries || []).length);
    }
    refreshSubtitleActionAvailability();
    setSubtitleStatus("자막 백업을 가져왔습니다. 캡션 트랙 생성과 SRT 내보내기를 사용할 수 있습니다.");
    return restored;
  }

  async function defaultSubtitleExportDirectory() {
    var raw;
    var result;
    var projectPath;
    var fallbackDir;
    if (!node.available || !node.path || !node.fs) {
      return "";
    }
    try {
      raw = await hostJsonCall("getContext", {}, HOST_SEEK_TIMEOUT_MS);
      result = parseHostResult(raw);
      projectPath = result && result.ok && result.data ? normalizePath(result.data.projectPath || "") : "";
      if (projectPath) {
        return node.path.dirname(projectPath);
      }
    } catch (_) {}
    fallbackDir = node.path.join(agentLocalRoot(), "subtitles", "exports");
    try {
      node.fs.mkdirSync(fallbackDir, { recursive: true });
    } catch (_) {}
    return fallbackDir;
  }

  function defaultSubtitleExportFileName(result) {
    var target = result && result.target ? result.target : {};
    var label = target.title || target.sequenceName || target.name || "subtitle";
    return sanitizeFilePart("tf-agent-subtitle-" + label) + ".srt";
  }

  function ensureSrtExtension(filePath) {
    var value = String(filePath || "");
    if (!value) {
      return "";
    }
    if (/\.srt$/i.test(value)) {
      return value;
    }
    if (/\.[^\\/\.]+$/.test(value)) {
      return value.replace(/\.[^\\/\.]+$/, ".srt");
    }
    return value + ".srt";
  }

  function subtitleDialogPath(result) {
    if (!result) {
      return "";
    }
    if (typeof result === "string") {
      return result;
    }
    if (Array.isArray(result.data)) {
      return String(result.data[0] || "");
    }
    if (typeof result.data === "string") {
      return result.data;
    }
    if (result.data && typeof result.data === "object" && result.data.path) {
      return String(result.data.path || "");
    }
    if (result.path) {
      return String(result.path || "");
    }
    return "";
  }

  function powerShellSingleQuote(value) {
    return "'" + String(value || "").replace(/'/g, "''") + "'";
  }

  function showNativeSubtitleSrtSaveDialog(defaultPath) {
    var dir;
    var name;
    var command;
    var output;
    if (!node.available || !node.path || !node.childProcess || !defaultPath) {
      return "";
    }
    dir = node.path.dirname(defaultPath);
    name = node.path.basename(defaultPath);
    try {
      if (typeof process !== "undefined" && process.platform === "win32") {
        command = [
          "Add-Type -AssemblyName System.Windows.Forms",
          "$dialog = New-Object System.Windows.Forms.SaveFileDialog",
          "$dialog.Title = '자막 SRT 저장'",
          "$dialog.InitialDirectory = " + powerShellSingleQuote(dir),
          "$dialog.FileName = " + powerShellSingleQuote(name),
          "$dialog.Filter = 'SRT 자막 (*.srt)|*.srt|모든 파일 (*.*)|*.*'",
          "if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Write($dialog.FileName) }"
        ].join("; ");
        output = node.childProcess.execFileSync("powershell.exe", [
          "-NoProfile",
          "-STA",
          "-ExecutionPolicy",
          "Bypass",
          "-Command",
          command
        ], { encoding: "utf8", windowsHide: false });
        return ensureSrtExtension(trimText(output));
      }
      if (typeof process !== "undefined" && process.platform === "darwin") {
        command = "set targetFile to choose file name with prompt \"자막 SRT 저장\" default name " +
          JSON.stringify(name) + " default location POSIX file " + JSON.stringify(dir) +
          "\nPOSIX path of targetFile";
        output = node.childProcess.execFileSync("osascript", ["-e", command], { encoding: "utf8" });
        return ensureSrtExtension(trimText(output));
      }
    } catch (_) {}
    return "";
  }

  function showSubtitleSrtSaveDialog(defaultPath) {
    var cepFs = window.cep && window.cep.fs ? window.cep.fs : null;
    var dir = node.available && node.path && defaultPath ? node.path.dirname(defaultPath) : "";
    var name = node.available && node.path && defaultPath ? node.path.basename(defaultPath) : "tf-agent-subtitle.srt";
    var result;
    var targetPath;
    if (cepFs && typeof cepFs.showSaveDialogEx === "function") {
      try {
        result = cepFs.showSaveDialogEx("자막 SRT 저장", dir, name, ["srt"], "SRT 자막");
        targetPath = subtitleDialogPath(result);
        if (targetPath) {
          return ensureSrtExtension(targetPath);
        }
        if (result) {
          return "";
        }
      } catch (_) {}
    }
    if (cepFs && typeof cepFs.showSaveDialog === "function") {
      try {
        result = cepFs.showSaveDialog("자막 SRT 저장", defaultPath, ["srt"], "SRT 자막");
        targetPath = subtitleDialogPath(result);
        if (targetPath) {
          return ensureSrtExtension(targetPath);
        }
        if (result) {
          return "";
        }
      } catch (_) {}
    }
    return showNativeSubtitleSrtSaveDialog(defaultPath);
  }

  async function exportSubtitleSrt() {
    var result = state.subtitleResult;
    var srtText;
    var defaultDir;
    var defaultPath;
    var targetPath;
    if (state.subtitleBusy) {
      return;
    }
    if (!node.available || !node.fs || !node.path) {
      setSubtitleStatus("자막 SRT 내보내기는 CEP Node 파일 접근이 필요합니다.", true);
      return;
    }
    if (!result || !result.srtPath) {
      setSubtitleStatus("내보낼 자막 결과가 없습니다. 먼저 자막을 생성하세요.", true);
      return;
    }
    setSubtitleBusy(true);
    try {
      await ensureLoadedSubtitleMatchesCurrentSequence("SRT 내보내기", result);
      srtText = String(subtitleSrtForVariant(result, state.subtitlePreviewVariant || "processed") || result.processedSrt || readSubtitleText(result.processedSrtPath || result.srtPath) || "");
      if (!trimText(srtText)) {
        throw new Error("내보낼 SRT 내용이 비어 있습니다.");
      }
      defaultDir = await defaultSubtitleExportDirectory();
      defaultPath = node.path.join(defaultDir || agentLocalRoot(), defaultSubtitleExportFileName(result));
      targetPath = showSubtitleSrtSaveDialog(defaultPath);
      if (!targetPath) {
        setSubtitleStatus("자막 SRT 내보내기를 취소했습니다.");
        return;
      }
      targetPath = ensureSrtExtension(targetPath);
      node.fs.mkdirSync(node.path.dirname(targetPath), { recursive: true });
      node.fs.writeFileSync(targetPath, srtText, "utf8");
      setSubtitleStatus("자막 SRT를 저장했습니다: " + targetPath);
    } catch (error) {
      setSubtitleStatus("자막 SRT 내보내기에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setSubtitleBusy(false);
    }
  }

  function importSubtitleBackupText(text) {
    restoreSubtitleBackup(JSON.parse(String(text || "")));
  }

  function handleSubtitleBackupFileSelected(event) {
    var input = event && event.target ? event.target : els.subtitleBackupFileInput;
    var file = input && input.files && input.files.length ? input.files[0] : null;
    var reader;
    if (!file) {
      return;
    }
    setSubtitleBusy(true);
    try {
      if (file.path && node.available && node.fs) {
        importSubtitleBackupText(node.fs.readFileSync(file.path, "utf8"));
        return;
      }
      if (typeof FileReader !== "function") {
        throw new Error("파일을 읽을 수 없습니다. CEP Node 파일 접근을 확인하세요.");
      }
      reader = new FileReader();
      reader.onload = function () {
        try {
          importSubtitleBackupText(reader.result || "");
        } catch (error) {
          setSubtitleStatus("자막 백업 가져오기에 실패했습니다: " + errorMessage(error), true);
        } finally {
          setSubtitleBusy(false);
          if (input) {
            input.value = "";
          }
        }
      };
      reader.onerror = function () {
        setSubtitleStatus("자막 백업 가져오기에 실패했습니다: 파일을 읽지 못했습니다.", true);
        setSubtitleBusy(false);
        if (input) {
          input.value = "";
        }
      };
      reader.readAsText(file, "utf-8");
      return;
    } catch (error) {
      setSubtitleStatus("자막 백업 가져오기에 실패했습니다: " + errorMessage(error), true);
    } finally {
      if (!reader) {
        setSubtitleBusy(false);
        if (input) {
          input.value = "";
        }
      }
    }
  }

  function importSubtitleBackupFromFile() {
    if (state.subtitleBusy) {
      return;
    }
    if (!els.subtitleBackupFileInput || !els.subtitleBackupFileInput.click) {
      setSubtitleStatus("자막 백업 가져오기에 실패했습니다: 파일 선택 UI를 찾지 못했습니다.", true);
      return;
    }
    els.subtitleBackupFileInput.click();
  }

  function exportSubtitleBackup() {
    var backup;
    var path;
    if (state.subtitleBusy) {
      return;
    }
    setSubtitleBusy(true);
    try {
      backup = subtitleBackupPayload(state.subtitleResult);
      path = writeSubtitleBackupFile(backup);
      setSubtitleStatus("자막 백업을 내보냈습니다: " + path);
    } catch (error) {
      setSubtitleStatus("자막 백업 내보내기에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setSubtitleBusy(false);
    }
  }

  function parseSrtEntries(text) {
    var blocks = String(text || "").replace(/\r\n/g, "\n").split(/\n\s*\n/);
    var entries = [];
    var i;
    var lines;
    var timeLine;
    var match;
    var body;
    for (i = 0; i < blocks.length; i += 1) {
      lines = blocks[i].split("\n").filter(function (line) { return trimText(line); });
      if (lines.length < 2) {
        continue;
      }
      timeLine = lines[0].indexOf("-->") >= 0 ? lines[0] : lines[1];
      match = timeLine.match(/(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/);
      if (!match) {
        continue;
      }
      body = lines.slice(lines[0].indexOf("-->") >= 0 ? 1 : 2).join(" ");
      entries.push({
        index: entries.length + 1,
        start: srtTimeToSeconds(match[1]),
        end: srtTimeToSeconds(match[2]),
        text: trimText(body)
      });
    }
    return entries;
  }

  function srtTimeToSeconds(value) {
    var match = String(value || "").match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
    if (!match) {
      return 0;
    }
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
  }

  function comparableSpeechText(text) {
    return trimText(String(text || "").toLowerCase().replace(/[^\w가-힣]+/g, " "));
  }

  function speechSimilarity(a, b) {
    var left = comparableSpeechText(a);
    var right = comparableSpeechText(b);
    var shorter;
    if (!left || !right) {
      return 0;
    }
    if (left === right) {
      return 1;
    }
    shorter = left.length < right.length ? left : right;
    if (left.indexOf(shorter) >= 0 || right.indexOf(shorter) >= 0) {
      return shorter.length / Math.max(left.length, right.length);
    }
    return 0;
  }

  async function generateSubtitleFromSelection() {
    var options;
    var target;
    var runDir;
    var wavPath;
    var srtPath;
    var whisperxResult;
    var rawSrtText;
    var rawJsonText;
    var previousSubtitleResult;
    var previousSubtitleHistoryId;
    var freshTarget;
    var projectContext;
    var generatedSubtitleResult;
    var historyRecord;
    var savedHistoryRecord;
    var historyStatusSuffix = "";
    if (state.subtitleBusy) {
      return;
    }
    previousSubtitleResult = state.subtitleResult;
    previousSubtitleHistoryId = state.activeSubtitleHistoryId;
    setSubtitleBusy(true);
    try {
      setSubtitleStage("target", 5, "자막 구간 확인 중", { indeterminate: true });
      if (state.subtitleSourceBusy) {
        setSubtitleStage("target", 10, "자막 구간 새로고침 완료 대기 중", { indeterminate: true });
        setSubtitleStatus("자막 구간을 확인 중입니다. 완료 후 다시 실행하세요.");
        throw new Error("시퀀스 새로고침이 끝난 뒤 다시 실행하세요.");
      }
      if (state.subtitleEngineBusy) {
        throw new Error("자막 엔진 상태 확인이 끝난 뒤 다시 실행하세요.");
      }
      if (state.hostPremiere === false) {
        throw new Error("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.");
      }
      freshTarget = await ensureFreshSubtitleTargetsForAction("자막 생성");
      target = freshTarget.target;
      projectContext = freshTarget.context;
      if (!target) {
        throw new Error("자막을 만들 타임라인 구간을 선택하세요.");
      }
      if (!subtitleTargetMatchesCurrentSequence(target, projectContext)) {
        clearSubtitleTargetsForSequenceChange({ keepSelectedSequence: true });
        setSubtitleStatus("타임라인 대상이 바뀌어 자막 구간을 다시 불러옵니다. 이전 구간으로 진행하지 않습니다.", true);
        throw new Error("시퀀스 새로고침이 끝난 뒤 다시 실행하세요.");
      }
      options = subtitlePayload();
      setSubtitleStage("target", 15, "자막 엔진 확인 중", { indeterminate: true });
      await ensureSubtitleEngineReadyForGeneration();
      requireAudioAnalyzer();
      setSubtitleStage("target", 15, "타임라인 구간 확인 중", { indeterminate: true });
      setSubtitleStatus("선택한 타임라인 구간의 오디오 조각을 확인하는 중입니다.");
      target = await resolveSubtitleTarget(target);
      projectContext = await ensureSubtitleTargetMatchesActiveSequence(target, "자막 생성");
      state.subtitleProjectContext = projectContext;
      state.subtitleProjectKey = subtitleProjectKeyFromContext(projectContext);
      renderSubtitleHistoryRecords();
      runDir = uniqueSubtitleHistoryRunDir(projectContext) || createSubtitleRunDir();
      if (!state.subtitleProjectKey) {
        historyStatusSuffix = " 프로젝트가 저장되지 않아 프로젝트 자막 기록은 저장되지 않았습니다.";
      }
      setSubtitleStage("audio", 28, "구간 오디오 믹스 준비 중", { indeterminate: true });
      setSubtitleStatus("ffmpeg로 구간 오디오를 하나의 WhisperX 입력 WAV로 믹스하는 중입니다: " + targetTitle(target));
      wavPath = await extractSubtitleRangeAudio(target, runDir);
      setSubtitleStage("whisperx", 42, "WhisperX GPU 실행 준비 중", { indeterminate: true });
      if (state.subtitleEngine && state.subtitleEngine.whisperxRunner && !state.subtitleEngine.acceleration) {
        state.subtitleEngine.acceleration = await detectWhisperxAccelerationAsync(state.subtitleEngine.whisperxRunner);
      }
      setSubtitleStatus("WhisperX GPU 전사 실행 중입니다. 설정: " + (state.subtitleEngine && state.subtitleEngine.acceleration ? state.subtitleEngine.acceleration.label : "CUDA / float16") + ". 긴 구간은 시간이 걸릴 수 있습니다.");
      setSubtitleStage("whisperx", 48, "WhisperX 전사 진행 중", { indeterminate: true });
      whisperxResult = await runWhisperx(wavPath, options, runDir);
      setSubtitleStage("parse", 94, "전사 결과 정리 중", { indeterminate: true });
      srtPath = whisperxResult.srtPath;
      rawSrtText = readSubtitleText(srtPath);
      rawJsonText = readSubtitleText(whisperxResult.jsonPath);
      projectContext = await ensureSubtitleTargetMatchesActiveSequence(target, "자막 생성");
      generatedSubtitleResult = {
        sourceSrtPath: srtPath,
        sourceJsonPath: whisperxResult.jsonPath,
        rawSrtText: rawSrtText,
        rawJsonText: rawJsonText,
        srtPath: srtPath,
        wavPath: wavPath,
        runDir: runDir,
        target: target,
        options: options,
        splitSettings: options.split,
        processedEntries: [],
        processedSrt: ""
      };
      applySubtitleReflowToResult(generatedSubtitleResult, options.split);
      assertGeneratedSubtitleResult(generatedSubtitleResult);
      setSubtitleStage("history", 97, "자막 기록 저장 중", { indeterminate: true });
      if (state.subtitleProjectKey) {
        historyRecord = createSubtitleHistoryRecord(generatedSubtitleResult, state.subtitleProjectContext);
        if (!historyRecord) {
          throw new Error("자막 기록을 저장하지 못했습니다. 프로젝트와 시퀀스 식별자를 확인하세요.");
        }
        savedHistoryRecord = saveSubtitleHistoryRecord(historyRecord);
        if (!savedHistoryRecord) {
          throw new Error("자막 기록을 저장하지 못했습니다. 기존 자막은 유지됩니다.");
        }
        generatedSubtitleResult.resultId = savedHistoryRecord.id;
        generatedSubtitleResult.historyRunDir = savedHistoryRecord.historyRunDir || savedHistoryRecord.runDir || "";
        generatedSubtitleResult.historyRecordId = savedHistoryRecord.id;
        historyStatusSuffix = removeReplacedSubtitleHistoryRun(savedHistoryRecord, state.subtitleProjectContext);
      }
      state.subtitleResult = generatedSubtitleResult;
      state.subtitlePreviewVariant = "processed";
      state.subtitleCaptionVariant = "processed";
      state.subtitleCaptionMode = "korean";
      renderSubtitlePreviewForSelectedVariant();
      setSubtitleStagePanel("review");
      renderSubtitleWordList();
      refreshSubtitleNgCandidates();
      if (els.subtitleResultSummary) {
        els.subtitleResultSummary.textContent = node.path.basename(state.subtitleResult.srtPath) + " · " + subtitleSplitSummary(state.subtitleResult.splitSettings, (state.subtitleResult.processedEntries || []).length);
      }
      refreshSubtitleProjectHistory({ restoreActive: false });
      setSubtitleStage("complete", 100, "SRT 생성 완료");
      setSubtitleStatus("SRT 생성 완료. 확인 후 캡션 트랙 생성 또는 SRT 내보내기를 실행하세요." + historyStatusSuffix);
      addMessage("system", "자막 SRT 생성 완료\n" + srtPath);
    } catch (error) {
      if (isSubtitleSequenceChangedError(error)) {
        state.subtitleResult = null;
        state.activeSubtitleHistoryId = "";
      } else {
        state.subtitleResult = previousSubtitleResult || null;
        state.activeSubtitleHistoryId = previousSubtitleHistoryId || "";
      }
      renderSubtitleHistoryRecords();
      setSubtitleStage("failed", 0, "자막 생성 실패");
      setSubtitleStatus("자막 생성에 실패했습니다: " + subtitleGenerationErrorMessage(error), true);
    } finally {
      state.subtitleProcess = null;
      setSubtitleBusy(false);
    }
  }
  function formatSubtitleImportResult(data) {
    var result = data || {};
    var first = result.results && result.results.length ? result.results[0] : null;
    if (result.failed) {
      return "캡션 트랙 생성 실패: " + (result.errors && result.errors.length ? result.errors[0].error : "알 수 없는 오류");
    }
    if (first) {
      return "캡션 트랙 생성 완료: " + (first.projectItem || node.path.basename(first.path || "")) + " / 적용 " + (result.applied || 0) + "건";
    }
    return "캡션 트랙 생성 완료";
  }

  function cloneSubtitleEntries(entries) {
    return (entries || []).map(function (entry, index) {
      return {
        index: index + 1,
        start: Number(entry && entry.start ? entry.start : 0),
        end: Number(entry && entry.end ? entry.end : 0),
        text: trimText(entry && (entry.text || entry.caption || entry.label) ? (entry.text || entry.caption || entry.label) : "")
      };
    });
  }

  function ensureSubtitleVariants(result) {
    var entries;
    var srt;
    if (!result) {
      return {};
    }
    if (!result.subtitleVariants || typeof result.subtitleVariants !== "object") {
      result.subtitleVariants = {};
    }
    if (!result.subtitleVariants.processed || !result.subtitleVariants.processed.entries || !result.subtitleVariants.processed.entries.length) {
      entries = result.processedEntries && result.processedEntries.length
        ? cloneSubtitleEntries(result.processedEntries)
        : subtitleNgModel.parseSrtEntries(result.processedSrt || readSubtitleText(result.processedSrtPath || result.srtPath));
      srt = result.processedSrt || subtitleNgModel.formatSrtEntries(entries);
      result.subtitleVariants.processed = {
        kind: "processed",
        label: "원본",
        entries: cloneSubtitleEntries(entries),
        srt: srt,
        path: result.processedSrtPath || result.srtPath || "",
        updatedAt: new Date().toISOString()
      };
    }
    return result.subtitleVariants;
  }

  function subtitleCodexOutputPath(result, kind, meta) {
    var runDir = result && result.runDir ? result.runDir : "";
    var suffix = kind === "translated" && meta && meta.language ? "-" + String(meta.language).replace(/[^A-Za-z0-9_-]+/g, "-") : "";
    var fileName = kind === "corrected" ? "tf-agent-codex-corrected.srt" : "tf-agent-codex-translated" + suffix + ".srt";
    if (!node.available || !node.fs || !node.path) {
      return "";
    }
    if (!runDir) {
      runDir = subtitleImportDir();
    }
    if (!runDir) {
      return "";
    }
    node.fs.mkdirSync(runDir, { recursive: true });
    return node.path.join(runDir, fileName);
  }

  function writeSubtitleCodexVariantSrt(result, kind, srtText, meta) {
    var outputPath = subtitleCodexOutputPath(result, kind, meta || {});
    if (!outputPath) {
      return "";
    }
    node.fs.writeFileSync(outputPath, String(srtText || ""), "utf8");
    return outputPath;
  }

  function subtitleVariantHasEntries(variant) {
    return !!(variant && ((variant.entries && variant.entries.length) || trimText(variant.srt || "") || variant.path));
  }

  function syncSubtitlePreviewVariantFromEntries(result, entries, srtText, outputPath) {
    var selected = subtitleCodexModel.normalizeSubtitleVariant(state.subtitlePreviewVariant);
    var variants;
    if (!result) {
      return;
    }
    variants = ensureSubtitleVariants(result);
    if (selected === "processed") {
      result.processedEntries = cloneSubtitleEntries(entries);
      result.processedSrt = String(srtText || "");
      result.processedSrtPath = outputPath || result.processedSrtPath || result.srtPath || "";
      result.srtPath = outputPath || result.srtPath;
    }
    variants[selected] = {
      kind: selected,
      label: subtitleCodexModel.subtitleVariantLabel(selected, state.subtitleTranslationLanguage),
      language: selected === "translated" ? state.subtitleTranslationLanguage : "",
      entries: cloneSubtitleEntries(entries),
      srt: String(srtText || ""),
      path: outputPath || result.processedSrtPath || result.srtPath || "",
      updatedAt: new Date().toISOString()
    };
  }

  function subtitleEntriesForVariant(result, kind) {
    var variants = ensureSubtitleVariants(result);
    var id = subtitleCodexModel.normalizeSubtitleVariant(kind || "processed");
    var variant = variants[id] || variants.processed || {};
    var srt;
    if (variant.entries && variant.entries.length) {
      return cloneSubtitleEntries(variant.entries);
    }
    srt = variant.srt || readSubtitleText(variant.path);
    if (srt) {
      return subtitleNgModel.parseSrtEntries(srt);
    }
    return result && result.processedEntries && result.processedEntries.length
      ? cloneSubtitleEntries(result.processedEntries)
      : subtitleNgModel.parseSrtEntries(readSubtitleText(result && result.srtPath));
  }

  function subtitleSrtForVariant(result, kind) {
    var variants = ensureSubtitleVariants(result);
    var id = subtitleCodexModel.normalizeSubtitleVariant(kind || "processed");
    var variant = variants[id] || variants.processed || {};
    var entries;
    if (variant.srt) {
      return String(variant.srt || "");
    }
    if (variant.path) {
      return readSubtitleText(variant.path);
    }
    entries = subtitleEntriesForVariant(result, id);
    return entries.length ? subtitleNgModel.formatSrtEntries(entries) : "";
  }

  function subtitlePreferredKoreanVariant(result) {
    var variants = ensureSubtitleVariants(result);
    var selected = subtitleCodexModel.normalizeSubtitleVariant(state.subtitleCaptionVariant || "processed");
    if (selected !== "translated" && subtitleVariantHasEntries(variants[selected])) {
      return selected;
    }
    return subtitleVariantHasEntries(variants.corrected) ? "corrected" : "processed";
  }

  function renderSubtitlePreviewForSelectedVariant() {
    var result = state.subtitleResult;
    var kind = subtitleCodexModel.normalizeSubtitleVariant(state.subtitlePreviewVariant || "processed");
    var variants = ensureSubtitleVariants(result);
    var variant = variants[kind] || variants.processed || null;
    var entries;
    if (!result || !variant || !subtitleVariantHasEntries(variant)) {
      state.subtitlePreviewVariant = "processed";
      variant = variants.processed || null;
    }
    entries = subtitleEntriesForVariant(result, state.subtitlePreviewVariant);
    renderSubtitlePreview(entries);
    renderSubtitleWordList();
    refreshSubtitleNgCandidates();
    if (els.subtitleResultSummary && result) {
      els.subtitleResultSummary.textContent = subtitleCodexModel.subtitleVariantLabel(state.subtitlePreviewVariant, variant && variant.language) + " · " + subtitleSplitSummary(result.splitSettings, entries.length);
    }
    refreshSubtitleActionAvailability();
  }

  function selectSubtitlePreviewVariant(kind) {
    var result = state.subtitleResult;
    var variants = ensureSubtitleVariants(result);
    var id = subtitleCodexModel.normalizeSubtitleVariant(kind || "processed");
    if (!result || !subtitleVariantHasEntries(variants[id])) {
      setSubtitleStatus("선택한 미리보기 버전이 아직 생성되지 않았습니다.", true);
      return false;
    }
    state.subtitlePreviewVariant = id;
    if (id === "translated") {
      state.subtitleCaptionMode = "translated";
    } else {
      state.subtitleCaptionVariant = id;
      if (state.subtitleCaptionMode === "translated") {
        state.subtitleCaptionMode = "korean";
      }
    }
    renderSubtitlePreviewForSelectedVariant();
    setSubtitleStatus("미리보기 버전을 " + subtitleCodexModel.subtitleVariantLabel(id, variants[id] && variants[id].language) + "으로 전환했습니다.");
    return true;
  }

  function subtitleLanguageMeta(languageId) {
    var list = subtitleCodexModel.TRANSLATION_LANGUAGES || [];
    var id = subtitleCodexModel.normalizeTranslationLanguage(languageId || state.subtitleTranslationLanguage);
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return { id: id, label: id, trackSuffix: String(id || "").toUpperCase() };
  }

  function subtitleCorrectionLanguageMeta(languageId) {
    var list = subtitleCodexModel.CORRECTION_LANGUAGES || [];
    var id = subtitleCodexModel.normalizeCorrectionLanguage(languageId || state.subtitleCorrectionLanguage);
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return { id: id, label: id, trackSuffix: String(id || "").toUpperCase() };
  }

  function applySubtitleVariantToCurrentResult(kind) {
    var result = state.subtitleResult;
    var variants = ensureSubtitleVariants(result);
    var id = subtitleCodexModel.normalizeSubtitleVariant(kind);
    var variant = variants[id] || variants.processed;
    if (!result || !variant || !variant.entries || !variant.entries.length) {
      return false;
    }
    state.subtitlePreviewVariant = variant.kind || id;
    renderSubtitlePreviewForSelectedVariant();
    return true;
  }

  function applySubtitleCodexVariant(kind, entries, meta) {
    var result = state.subtitleResult;
    var variants = ensureSubtitleVariants(result);
    var normalizedEntries = cloneSubtitleEntries(entries);
    var srt = meta && meta.srt ? String(meta.srt || "") : subtitleNgModel.formatSrtEntries(normalizedEntries);
    var outputPath;
    if (!result || !normalizedEntries.length) {
      throw new Error("적용할 자막 결과가 없습니다.");
    }
    outputPath = writeSubtitleCodexVariantSrt(result, kind, srt, meta || {});
    result.subtitleVariants = variants;
    result.subtitleVariants[kind] = {
      kind: kind,
      label: subtitleCodexModel.subtitleVariantLabel(kind, meta && meta.language),
      language: meta && meta.language ? meta.language : "",
      languageLabel: meta && meta.languageLabel ? meta.languageLabel : "",
      entries: normalizedEntries,
      srt: srt,
      path: outputPath,
      updatedAt: new Date().toISOString()
    };
    if (kind === "corrected") {
      state.subtitleCaptionVariant = "corrected";
      result.subtitleCorrectionDiff = meta && meta.correctionDiff ? meta.correctionDiff : result.subtitleCorrectionDiff;
    }
    if (kind === "translated") {
      state.subtitleCaptionMode = "translated";
    }
    state.subtitlePreviewVariant = kind;
    renderSubtitlePreviewForSelectedVariant();
    return result.subtitleVariants[kind];
  }

  function buildSubtitleCorrectionDiff(sourceEntries, correctedEntries) {
    var source = cloneSubtitleEntries(sourceEntries);
    var corrected = cloneSubtitleEntries(correctedEntries);
    var rows = [];
    var changes = [];
    var max = Math.max(source.length, corrected.length);
    var i;
    var beforeText;
    var afterText;
    var row;
    for (i = 0; i < max; i += 1) {
      beforeText = trimText(source[i] && source[i].text);
      afterText = trimText(corrected[i] && corrected[i].text);
      row = {
        index: i + 1,
        start: source[i] && source[i].start !== undefined ? source[i].start : (corrected[i] ? corrected[i].start : 0),
        end: source[i] && source[i].end !== undefined ? source[i].end : (corrected[i] ? corrected[i].end : 0),
        before: beforeText,
        after: afterText,
        changed: beforeText !== afterText
      };
      rows.push(row);
      if (row.changed) {
        changes.push(row);
      }
    }
    return {
      version: 1,
      createdAt: new Date().toISOString(),
      sourceVariant: "processed",
      targetVariant: "corrected",
      total: rows.length,
      changedCount: changes.length,
      rows: rows,
      changes: changes
    };
  }

  function subtitleCorrectionDiffHasChanges(diff) {
    return !!(diff && diff.changes && diff.changes.length);
  }

  function subtitleCorrectionDiffRows(diff, includeAll) {
    if (!diff) {
      return [];
    }
    return includeAll ? (diff.rows || diff.changes || []) : (diff.changes || []);
  }

  function showSubtitleCorrectionDiffModal() {
    if (typeof document === "undefined" || !document.body) {
      return;
    }
    var diff = state.subtitleResult && state.subtitleResult.subtitleCorrectionDiff ? state.subtitleResult.subtitleCorrectionDiff : null;
    var overlay = document.createElement("div");
    var dialog = document.createElement("div");
    var header = document.createElement("div");
    var heading = document.createElement("div");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var closeButton = document.createElement("button");
    var body = document.createElement("div");
    var rows = subtitleCorrectionDiffRows(diff, false);
    var row;
    var time;
    var before;
    var after;
    var i;
    overlay.className = "subtitle-correction-diff-overlay";
    overlay.setAttribute("data-subtitle-correction-diff-overlay", "true");
    dialog.className = "subtitle-correction-diff-dialog";
    header.className = "subtitle-correction-diff-header";
    heading.className = "subtitle-correction-diff-heading";
    title.textContent = "문맥 보정 내용";
    meta.textContent = diff ? ("변경 " + Number(diff.changedCount || rows.length || 0) + "개 / 전체 " + Number(diff.total || 0) + "개") : "보정 결과 없음";
    closeButton.type = "button";
    closeButton.textContent = "닫기";
    closeButton.className = "subtitle-correction-diff-close";
    closeButton.addEventListener("click", function () {
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
    });
    body.className = "subtitle-correction-diff-body";
    if (!diff) {
      body.textContent = "아직 저장된 문맥 보정 결과가 없습니다.";
    } else if (!rows.length) {
      body.textContent = "변경된 자막이 없습니다. 보정본은 원본과 동일합니다.";
    } else {
      for (i = 0; i < rows.length; i += 1) {
        row = document.createElement("div");
        row.className = "subtitle-correction-diff-row";
        time = document.createElement("span");
        time.className = "subtitle-correction-diff-time";
        time.textContent = subtitlePreviewTimecode(rows[i]);
        before = document.createElement("span");
        before.className = "subtitle-correction-diff-before";
        before.textContent = rows[i].before || "";
        after = document.createElement("span");
        after.className = "subtitle-correction-diff-after";
        after.textContent = rows[i].after || "";
        row.appendChild(time);
        row.appendChild(before);
        row.appendChild(after);
        body.appendChild(row);
      }
    }
    heading.appendChild(title);
    heading.appendChild(meta);
    header.appendChild(heading);
    header.appendChild(closeButton);
    dialog.appendChild(header);
    dialog.appendChild(body);
    overlay.appendChild(dialog);
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay && overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
    });
    document.body.appendChild(overlay);
    setTimeout(function () {
      try {
        closeButton.focus();
      } catch (_) {}
    }, 0);
  }

  async function correctCurrentSubtitleWithCodex() {
    var language = subtitleCorrectionLanguageMeta(state.subtitleCorrectionLanguage);
    var cleanupFillers = !!state.subtitleCleanupFillers;
    var entries;
    var prompt;
    var output;
    var validation;
    var userMessage;
    var correctionDiff;
    if (state.subtitleBusy || state.subtitleCodexBusy) {
      return;
    }
    if (!state.subtitleResult || !state.subtitleResult.srtPath) {
      setSubtitleStatus("먼저 WhisperX 자막을 생성하세요.", true);
      return;
    }
    entries = subtitleCodexPromptEntries(false);
    if (!entries.length) {
      setSubtitleStatus("보정할 자막 내용이 없습니다.", true);
      return;
    }
    prompt = subtitleCodexModel.buildSubtitleCorrectionPrompt(entries, { language: language.id, cleanupFillers: cleanupFillers });
    setSubtitleCodexBusy(true);
    setSubtitleCodexStage("correcting", "문맥 보정 중");
    setSubtitleStatus("Codex CLI로 " + language.label + " 자막 문맥 보정을 진행 중입니다.");
    try {
      output = await runSubtitleCodexTask(prompt, "문맥 보정 중");
      validation = subtitleCodexModel.validateSubtitleCodexOutput(entries, output, {
        parseSrtEntries: subtitleNgModel.parseSrtEntries,
        formatSrtEntries: subtitleNgModel.formatSrtEntries
      });
      if (!validation.ok) {
        throw new Error(validation.error || "Codex 보정 결과를 적용하지 못했습니다.");
      }
      correctionDiff = buildSubtitleCorrectionDiff(entries, validation.entries);
      applySubtitleCodexVariant("corrected", validation.entries, {
        srt: validation.srt,
        source: "codex",
        language: language.id,
        languageLabel: language.label,
        cleanupFillers: cleanupFillers,
        correctionDiff: correctionDiff
      });
      persistCurrentSubtitleHistoryRecord();
      showSubtitleCorrectionDiffModal();
      setSubtitleCodexStage("corrected", "보정 완료");
      setSubtitleStatus("문맥 보정 완료. 보정본 탭과 보정 내용 보기를 사용할 수 있습니다.");
    } catch (error) {
      userMessage = subtitleCodexErrorMessage(error);
      setSubtitleCodexStage("failed", "문맥 보정 실패 · " + userMessage, true);
      setSubtitleStatus("문맥 보정 실패: " + userMessage, true);
    } finally {
      setSubtitleCodexBusy(false);
    }
  }

  async function translateCurrentSubtitleWithCodex() {
    var language = subtitleLanguageMeta(state.subtitleTranslationLanguage);
    var entries;
    var prompt;
    var output;
    var validation;
    var userMessage;
    if (state.subtitleBusy || state.subtitleCodexBusy) {
      return;
    }
    if (!state.subtitleResult || !state.subtitleResult.srtPath) {
      setSubtitleStatus("먼저 WhisperX 자막을 생성하세요.", true);
      return;
    }
    entries = subtitleCodexPromptEntries(true);
    if (!entries.length) {
      setSubtitleStatus("번역할 자막 내용이 없습니다.", true);
      return;
    }
    prompt = subtitleCodexModel.buildSubtitleTranslationPrompt(entries, language.id);
    setSubtitleCodexBusy(true);
    setSubtitleCodexStage("translating", "번역 중");
    setSubtitleStatus("Codex CLI로 " + language.label + " 번역을 진행 중입니다.");
    try {
      output = await runSubtitleCodexTask(prompt, "번역 중");
      validation = subtitleCodexModel.validateSubtitleCodexOutput(entries, output, {
        parseSrtEntries: subtitleNgModel.parseSrtEntries,
        formatSrtEntries: subtitleNgModel.formatSrtEntries
      });
      if (!validation.ok) {
        throw new Error(validation.error || "Codex 번역 결과를 적용하지 못했습니다.");
      }
      applySubtitleCodexVariant("translated", validation.entries, {
        srt: validation.srt,
        source: "codex",
        language: language.id,
        languageLabel: language.label
      });
      persistCurrentSubtitleHistoryRecord();
      setSubtitleCodexStage("translated", "번역 완료");
      setSubtitleStatus(language.label + " 번역 완료. 원본/보정본은 유지되고 번역본 탭에서 확인할 수 있습니다.");
    } catch (error) {
      userMessage = subtitleCodexErrorMessage(error);
      setSubtitleCodexStage("failed", "번역 실패 · " + userMessage, true);
      setSubtitleStatus("번역 실패: " + userMessage, true);
    } finally {
      setSubtitleCodexBusy(false);
    }
  }

  function syncFocusedSubtitlePreviewEdit() {
    var active = typeof document !== "undefined" ? document.activeElement : null;
    var element;
    if (!active || !els.subtitlePreview || !els.subtitlePreview.contains || !els.subtitlePreview.contains(active)) {
      return false;
    }
    element = active.closest ? active.closest("[data-subtitle-preview-text]") : null;
    if (!element) {
      return false;
    }
    return syncSubtitlePreviewEditFromElement(element, { status: false });
  }

  function syncSubtitlePreviewForCaptionImport(result) {
    var previewVariant = subtitleCodexModel.normalizeSubtitleVariant(state.subtitlePreviewVariant || "processed");
    var variants;
    syncFocusedSubtitlePreviewEdit();
    variants = ensureSubtitleVariants(result);
    if (!subtitleVariantHasEntries(variants[previewVariant])) {
      previewVariant = "processed";
    }
    state.subtitlePreviewVariant = previewVariant;
    if (previewVariant === "translated") {
      state.subtitleCaptionMode = "translated";
    } else {
      state.subtitleCaptionVariant = previewVariant;
      if (state.subtitleCaptionMode === "translated") {
        state.subtitleCaptionMode = "korean";
      }
    }
    applySubtitleVariantToCurrentResult(previewVariant);
    return previewVariant;
  }

  function subtitleEntriesForSelectedImportVariant(result) {
    var previewVariant = subtitleCodexModel.normalizeSubtitleVariant(state.subtitlePreviewVariant || state.subtitleCaptionVariant || "processed");
    return subtitleEntriesForVariant(result, previewVariant);
  }

  function captionEntriesForImport(result) {
    var entries = subtitleEntriesForSelectedImportVariant(result);
    return entries.map(function (entry) {
      return {
        start: Number(entry.start || 0),
        end: Number(entry.end || 0),
        text: entry.text
      };
    });
  }

  function translatedCaptionEntriesForImport(result) {
    var variants = ensureSubtitleVariants(result);
    if (!subtitleVariantHasEntries(variants.translated)) {
      throw new Error("번역본 자막이 없습니다. 먼저 번역을 실행하세요.");
    }
    return subtitleEntriesForVariant(result, "translated").map(function (entry) {
      return {
        start: Number(entry.start || 0),
        end: Number(entry.end || 0),
        text: entry.text
      };
    });
  }

  function assertParallelCaptionEntries(korean, translated) {
    var i;
    if (!korean.length || !translated.length) {
      throw new Error("한국어와 번역본 자막이 모두 필요합니다.");
    }
    if (korean.length !== translated.length) {
      throw new Error("한국어와 번역본 자막 개수가 달라 캡션을 함께 만들 수 없습니다.");
    }
    for (i = 0; i < korean.length; i += 1) {
      if (Math.abs(Number(korean[i].start || 0) - Number(translated[i].start || 0)) > 0.015 ||
          Math.abs(Number(korean[i].end || 0) - Number(translated[i].end || 0)) > 0.015) {
        throw new Error("한국어와 번역본 타임코드가 달라 캡션을 함께 만들 수 없습니다.");
      }
    }
  }

  function bilingualCaptionEntriesForImport(result) {
    var korean = captionEntriesForImport(result);
    var translated = translatedCaptionEntriesForImport(result);
    var merged = [];
    var i;
    assertParallelCaptionEntries(korean, translated);
    for (i = 0; i < korean.length; i += 1) {
      merged.push({
        start: korean[i].start,
        end: korean[i].end,
        text: korean[i].text + "\n" + translated[i].text
      });
    }
    return merged;
  }

  function captionActionsForImport(result) {
    var target = result && result.target ? result.target : {};
    var startAtTime = Number(target && target.timelineStart ? target.timelineStart : 0);
    var mode = normalizeSubtitleCaptionMode(state.subtitleCaptionMode);
    var koreanEntries = captionEntriesForImport(result);
    var translatedEntries;
    if (mode !== "korean" && !subtitleVariantHasEntries(ensureSubtitleVariants(result).translated)) {
      throw new Error("번역본 자막이 없습니다. 먼저 번역을 실행하세요.");
    }
    if (mode === "translated") {
      return [{
        type: "createCaptionTrack",
        captions: translatedCaptionEntriesForImport(result),
        startAtTime: startAtTime,
        name: subtitleCaptionTrackName(result, "translated")
      }];
    }
    if (mode === "bilingual") {
      return [{
        type: "createCaptionTrack",
        captions: bilingualCaptionEntriesForImport(result),
        startAtTime: startAtTime,
        name: subtitleCaptionTrackName(result, "bilingual")
      }];
    }
    if (mode === "separate") {
      translatedEntries = translatedCaptionEntriesForImport(result);
      assertParallelCaptionEntries(koreanEntries, translatedEntries);
      return [{
        type: "createCaptionTrack",
        captions: koreanEntries,
        startAtTime: startAtTime,
        name: subtitleCaptionTrackName(result, "korean")
      }, {
        type: "createCaptionTrack",
        captions: translatedEntries,
        startAtTime: startAtTime,
        name: subtitleCaptionTrackName(result, "translated")
      }];
    }
    return [{
      type: "createCaptionTrack",
      captions: koreanEntries,
      startAtTime: startAtTime,
      name: subtitleCaptionTrackName(result, "korean")
    }];
  }

  function subtitleCaptionTrackName(result, mode) {
    var variants = ensureSubtitleVariants(result);
    var captionMode = normalizeSubtitleCaptionMode(mode || state.subtitleCaptionMode);
    var koreanVariant = subtitlePreferredKoreanVariant(result);
    var korean = variants[koreanVariant] || variants.processed || {};
    var translated = variants.translated || {};
    if (captionMode === "translated") {
      return "TF agent Captions - " + subtitleCodexModel.subtitleVariantLabel("translated", translated.language || state.subtitleTranslationLanguage);
    }
    if (captionMode === "bilingual") {
      return "TF agent Captions - 한국어+번역";
    }
    if (captionMode === "separate") {
      return "TF agent Captions - 트랙 분리";
    }
    return "TF agent Captions - " + subtitleCodexModel.subtitleVariantLabel(koreanVariant, korean.language || state.subtitleTranslationLanguage);
  }

  async function ensureLoadedSubtitleMatchesCurrentSequence(actionLabel, result) {
    var subtitle = result || state.subtitleResult;
    var label = trimText(actionLabel || "자막 작업");
    var recordOwnerKey = subtitleHistoryModel.recordSequenceOwnerKey(subtitle);
    var selected = {
      sequenceID: state.subtitleSelectedSequenceID,
      sequenceKey: state.subtitleSelectedSequenceKey
    };
    var selectedOwnerKey = subtitleHistoryModel.sequenceOwnerKey(selected);
    var context;
    var activeSequence;
    if (!subtitle || !recordOwnerKey) {
      throw new Error(label + "에 사용할 자막의 시퀀스 식별자를 확인하지 못했습니다. 현재 시퀀스에서 자막을 새로 생성하세요.");
    }
    if (!selectedOwnerKey || !subtitleHistoryModel.recordMatchesSequence(subtitle, selected)) {
      throw new Error(label + " 대상 자막과 선택한 시퀀스가 다릅니다. 자막 목록에서 현재 시퀀스의 자막을 불러오세요.");
    }
    context = await fetchSubtitleProjectContext();
    activeSequence = context && context.activeSequence ? context.activeSequence : null;
    state.subtitleProjectContext = context;
    state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
    setSubtitleCurrentSequenceFromData(activeSequence);
    if (!subtitleHistoryModel.recordMatchesSequence(subtitle, activeSequence)) {
      throw new Error(label + " 대상 자막과 현재 Premiere 시퀀스가 다릅니다. 선택 시퀀스 적용 후 해당 자막을 다시 불러오세요.");
    }
    return context;
  }

  async function ensureSubtitleResultMatchesCurrentSequence(result) {
    return ensureLoadedSubtitleMatchesCurrentSequence("캡션 트랙 생성", result);
  }

  async function createCaptionTrackFromSubtitleResult(result) {
    await ensureSubtitleResultMatchesCurrentSequence(result);
    var raw = await hostJsonCall("applyActions", {
      actions: captionActionsForImport(result)
    }, HOST_ACTION_TIMEOUT_MS);
    var parsed = parseHostResult(raw);
    if (!parsed || !parsed.ok) {
      throw new Error(parsed && parsed.error ? parsed.error : "캡션 트랙 생성에 실패했습니다.");
    }
    if (parsed.data && parsed.data.failed) {
      throw new Error(formatSubtitleImportResult(parsed.data));
    }
    return parsed.data;
  }

  function captionResultFromSequence(data, context, runDir) {
    var source = data || {};
    var entries = Array.isArray(source.captions) ? source.captions : [];
    var sequenceName = trimText(source.sequenceName || (context && context.activeSequence && context.activeSequence.name) || "Active Sequence");
    var firstStart = entries.length ? Number(entries[0].start || 0) : 0;
    var lastEnd = entries.length ? Number(entries[entries.length - 1].end || entries[entries.length - 1].start || 0) : 0;
    var sourceTarget = source.target || null;
    var targetStart = sourceTarget && !isNaN(Number(sourceTarget.timelineStart)) ? Number(sourceTarget.timelineStart) : firstStart;
    var targetEnd = sourceTarget && !isNaN(Number(sourceTarget.timelineEnd)) ? Number(sourceTarget.timelineEnd) : lastEnd;
    var targetLabel = sourceTarget ? targetTitle(sourceTarget) : "Sequence captions";
    var srtText;
    var srtPath;
    var target;
    if (!node.available || !node.fs || !node.path) {
      throw new Error("CEP Node 연동을 사용할 수 없어 시퀀스 캡션을 저장할 수 없습니다.");
    }
    if (!entries.length) {
      throw new Error("활성 시퀀스에서 읽을 수 있는 캡션이 없습니다.");
    }
    if (!runDir) {
      throw new Error("시퀀스 캡션 저장 폴더를 만들 수 없습니다.");
    }
    node.fs.mkdirSync(runDir, { recursive: true });
    srtText = subtitleNgModel.formatSrtEntries(entries.map(function (entry, index) {
      return {
        index: index + 1,
        start: Math.max(0, Number(entry.start || 0) - targetStart),
        end: Math.max(0, Number(entry.end || entry.start || 0) - targetStart),
        text: trimText(entry.text || "")
      };
    }));
    srtPath = node.path.join(runDir, "sequence-captions.srt");
    node.fs.writeFileSync(srtPath, srtText, "utf8");
    target = {
      id: "sequence-captions-" + Date.now(),
      mode: "sequenceCaptions",
      modeLabel: "Sequence captions",
      label: targetLabel,
      title: targetLabel,
      selected: true,
      timelineStart: targetStart,
      timelineEnd: targetEnd,
      duration: Math.max(0, targetEnd - targetStart),
      sequenceKey: source.sequenceKey || subtitleSequenceKeyFromContext(context),
      sequenceID: source.sequenceID || "",
      sequenceName: sequenceName,
      sequenceTimebase: source.sequenceTimebase || "",
      sequenceZeroPoint: source.sequenceZeroPoint,
      sequenceEnd: source.sequenceEnd,
      selectedClipName: sourceTarget && sourceTarget.selectedClipName ? sourceTarget.selectedClipName : "",
      selectedClipNames: sourceTarget && sourceTarget.selectedClipNames ? sourceTarget.selectedClipNames : [],
      selectedItemCount: sourceTarget && sourceTarget.selectedItemCount ? sourceTarget.selectedItemCount : 0,
      sourceProjectItemName: sourceTarget && sourceTarget.sourceProjectItemName ? sourceTarget.sourceProjectItemName : "",
      sourceProjectItemNames: sourceTarget && sourceTarget.sourceProjectItemNames ? sourceTarget.sourceProjectItemNames : [],
      sourceKind: sourceTarget && sourceTarget.sourceKind ? sourceTarget.sourceKind : "",
      nestedSequence: !!(sourceTarget && sourceTarget.nestedSequence)
    };
    return {
      sourceSrtPath: srtPath,
      sourceJsonPath: "",
      rawSrtText: srtText,
      rawJsonText: "",
      srtPath: srtPath,
      wavPath: "",
      runDir: runDir,
      target: target,
      options: {
        source: "sequenceCaptions",
        language: "ko",
        model: "sequence-captions",
        split: subtitleSplitPayload()
      },
      splitSettings: subtitleSplitPayload(),
      processedEntries: [],
      processedSrt: "",
      createdAt: new Date().toISOString()
    };
  }

  function currentSubtitleResultCaptionCount() {
    var entries;
    try {
      entries = state.subtitleResult ? subtitleEntriesForVariant(state.subtitleResult, state.subtitlePreviewVariant || state.subtitleCaptionVariant || "processed") : [];
    } catch (_) {
      entries = [];
    }
    return entries && entries.length ? entries.length : 0;
  }

  async function recognizeSequenceCaptions() {
    var raw;
    var parsed;
    var data;
    var context;
    var freshTarget;
    var target;
    var runDir;
    var historyRecord;
    var savedHistoryRecord;
    var generatedCaptionResult;
    var previousSubtitleResult;
    var previousSubtitleHistoryId;
    var historyStatusSuffix = "";
    var currentCaptionCount;
    if (state.subtitleBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setSubtitleStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    previousSubtitleResult = state.subtitleResult;
    previousSubtitleHistoryId = state.activeSubtitleHistoryId;
    setSubtitleBusy(true);
    setSubtitleStage("target", 10, "캡션 인식 대상 구간 확인 중", { indeterminate: true });
    setSubtitleStatus("현재 타임라인 선택/중첩 구간을 다시 확인하는 중입니다.");
    try {
      freshTarget = await ensureFreshSubtitleTargetsForAction("시퀀스 캡션 인식");
      target = freshTarget.target;
      context = freshTarget.context;
      setSubtitleStage("target", 20, "선택 구간 캡션 트랙 확인 중", { indeterminate: true });
      setSubtitleStatus("선택한 타임라인 구간의 캡션 트랙을 자막 결과로 인식하는 중입니다: " + targetTitle(target));
      raw = await hostJsonCall("readSequenceCaptions", {
        target: target || {}
      }, SUBTITLE_RESOLVE_TIMEOUT_MS);
      parsed = parseHostResult(raw);
      if (!parsed || !parsed.ok) {
        throw new Error(parsed && parsed.error ? parsed.error : "시퀀스 캡션을 읽지 못했습니다.");
      }
      data = parsed.data || {};
      if (data.supported === false) {
        currentCaptionCount = currentSubtitleResultCaptionCount();
        if (currentCaptionCount) {
          setSubtitleStage("complete", 100, "현재 자막 결과 사용 가능");
          setSubtitleStatus("Premiere CEP API로 기존 캡션 트랙을 읽을 수 없습니다. 현재 자막 결과 " + String(currentCaptionCount) + "개는 유지되어 있으며 챕터 마커 탭의 자막/캡션 스캔에서 사용할 수 있습니다.");
          renderSubtitlePreviewForSelectedVariant();
          return;
        }
        throw new Error((data.errors && data.errors.length ? data.errors.join(" / ") : "") || "현재 Premiere CEP API에서 시퀀스 캡션 읽기를 지원하지 않습니다.");
      }
      if (!data.captions || !data.captions.length) {
        currentCaptionCount = currentSubtitleResultCaptionCount();
        if (currentCaptionCount) {
          setSubtitleStage("complete", 100, "현재 자막 결과 사용 가능");
          setSubtitleStatus("활성 시퀀스에서 읽을 수 있는 캡션 트랙은 없지만 현재 자막 결과 " + String(currentCaptionCount) + "개는 챕터 마커 탭의 자막/캡션 스캔에서 사용할 수 있습니다.");
          renderSubtitlePreviewForSelectedVariant();
          return;
        }
        throw new Error("활성 시퀀스에서 읽을 수 있는 캡션이 없습니다. 캡션 트랙이 있는지 확인하세요.");
      }
      setSubtitleStage("parse", 72, "시퀀스 캡션을 SRT 결과로 정리 중", { indeterminate: true });
      context = context || await fetchSubtitleProjectContext();
      state.subtitleProjectContext = context;
      state.subtitleProjectKey = subtitleProjectKeyFromContext(context);
      runDir = uniqueSubtitleHistoryRunDir(context) || createSubtitleRunDir();
      generatedCaptionResult = captionResultFromSequence(data, context, runDir);
      applySubtitleReflowToResult(generatedCaptionResult, subtitleSplitPayload());
      assertGeneratedSubtitleResult(generatedCaptionResult);
      setSubtitleStage("history", 92, "시퀀스 캡션 기록 저장 중", { indeterminate: true });
      if (state.subtitleProjectKey) {
        historyRecord = createSubtitleHistoryRecord(generatedCaptionResult, state.subtitleProjectContext);
        if (!historyRecord) {
          throw new Error("자막 기록을 저장하지 못했습니다. 프로젝트와 시퀀스 식별자를 확인하세요.");
        }
        savedHistoryRecord = saveSubtitleHistoryRecord(historyRecord);
        if (!savedHistoryRecord) {
          throw new Error("자막 기록을 저장하지 못했습니다. 기존 자막은 유지됩니다.");
        }
        generatedCaptionResult.resultId = savedHistoryRecord.id;
        generatedCaptionResult.historyRunDir = savedHistoryRecord.historyRunDir || savedHistoryRecord.runDir || "";
        generatedCaptionResult.historyRecordId = savedHistoryRecord.id;
        historyStatusSuffix = removeReplacedSubtitleHistoryRun(savedHistoryRecord, state.subtitleProjectContext);
      }
      state.subtitleResult = generatedCaptionResult;
      state.subtitlePreviewVariant = "processed";
      state.subtitleCaptionVariant = "processed";
      state.subtitleCaptionMode = "korean";
      renderSubtitlePreviewForSelectedVariant();
      setSubtitleStagePanel("review");
      renderSubtitleWordList();
      refreshSubtitleNgCandidates();
      if (els.subtitleResultSummary) {
        els.subtitleResultSummary.textContent = "시퀀스 캡션 인식 · " + subtitleSplitSummary(state.subtitleResult.splitSettings, (state.subtitleResult.processedEntries || []).length);
      }
      refreshSubtitleProjectHistory({ restoreActive: false });
      setSubtitleStage("complete", 100, "시퀀스 캡션 인식 완료");
      setSubtitleStatus("시퀀스 캡션 " + state.subtitleResult.processedEntries.length + "개를 자막 결과로 인식했습니다." + historyStatusSuffix);
    } catch (error) {
      if (isSubtitleSequenceChangedError(error)) {
        state.subtitleResult = null;
        state.activeSubtitleHistoryId = "";
      } else {
        state.subtitleResult = previousSubtitleResult || null;
        state.activeSubtitleHistoryId = previousSubtitleHistoryId || "";
      }
      renderSubtitleHistoryRecords();
      setSubtitleStage("failed", 0, "시퀀스 캡션 인식 실패");
      setSubtitleStatus("시퀀스 캡션 인식 실패: " + errorMessage(error), true);
    } finally {
      setSubtitleBusy(false);
    }
  }

  async function importGeneratedSubtitle() {
    var data;
    if (state.subtitleBusy) {
      return;
    }
    if (state.hostPremiere === false) {
      setSubtitleStatus("Premiere Pro 호스트가 감지되지 않았습니다. Premiere Pro에서 패널을 다시 열어 주세요.", true);
      return;
    }
    if (!state.subtitleResult || !state.subtitleResult.srtPath) {
      setSubtitleStatus("먼저 WhisperX 자막을 생성하세요.", true);
      return;
    }
    setSubtitleBusy(true);
    setSubtitleStatus("SRT를 Premiere 캡션 트랙으로 생성하는 중입니다.");
    try {
      syncSubtitlePreviewForCaptionImport(state.subtitleResult);
      data = await createCaptionTrackFromSubtitleResult(state.subtitleResult);
      setSubtitleStatus(formatSubtitleImportResult(data));
      addMessage("system", "캡션 트랙 생성 완료\n" + formatSubtitleImportResult(data));
    } catch (error) {
      setSubtitleStatus("캡션 트랙 생성에 실패했습니다: " + errorMessage(error), true);
    } finally {
      setSubtitleBusy(false);
    }
  }

  function loadFeatureDefaults() {
    var defaults = readFeatureDefaults();
    if (els.silenceDbRange) {
      els.silenceDbRange.value = String(defaults.silenceDb);
    }
    if (els.silenceDbInput) {
      els.silenceDbInput.value = String(defaults.silenceDb);
    }
    if (els.defaultSilenceDbInput) {
      els.defaultSilenceDbInput.value = String(defaults.silenceDb);
    }
    if (els.silenceMinDurationInput) {
      els.silenceMinDurationInput.value = String(defaults.minSilence);
    }
    if (els.defaultMinSilenceInput) {
      els.defaultMinSilenceInput.value = String(defaults.minSilence);
    }
    if (els.silencePaddingInput) {
      els.silencePaddingInput.value = String(defaults.silencePadding);
    }
    if (els.defaultSilencePaddingInput) {
      els.defaultSilencePaddingInput.value = String(defaults.silencePadding);
    }
    syncSilenceDb("number");
  }

  function saveFeatureDefaults() {
    var defaults = {
      silenceDb: clampNumberValue(els.defaultSilenceDbInput.value, SILENCE_DEFAULT_DB, -70, -10),
      minSilence: clampNumberValue(els.defaultMinSilenceInput.value, SILENCE_DEFAULT_MIN_DURATION, 0.05, 10),
      silencePadding: clampNumberValue(els.defaultSilencePaddingInput.value, SILENCE_DEFAULT_PADDING, 0, 3)
    };
    try {
      localStorage.setItem(FEATURE_DEFAULTS_STORAGE_KEY, JSON.stringify(defaults));
    } catch (_) {}
    loadFeatureDefaults();
    markSilencePreviewStale();
    setSilenceStatus("무음 제거 기본값을 저장했습니다.");
  }

  function resetFeatureDefaults() {
    try {
      localStorage.removeItem(FEATURE_DEFAULTS_STORAGE_KEY);
    } catch (_) {}
    loadFeatureDefaults();
    markSilencePreviewStale();
    setSilenceStatus("무음 제거 기본값을 초기화했습니다.");
  }

  function readFeatureDefaults() {
    var defaults = {
      silenceDb: SILENCE_DEFAULT_DB,
      minSilence: SILENCE_DEFAULT_MIN_DURATION,
      silencePadding: SILENCE_DEFAULT_PADDING
    };
    var stored;
    try {
      stored = JSON.parse(localStorage.getItem(FEATURE_DEFAULTS_STORAGE_KEY) || "{}");
      if (stored && typeof stored === "object") {
        if (Number(stored.silenceDb) === -35 && Number(stored.minSilence) === 0.35 && stored.silencePadding === undefined) {
          return defaults;
        }
        if (Number(stored.silenceDb) === -35 && Number(stored.minSilence) === 0.5 && Number(stored.silencePadding) === 0.8) {
          return defaults;
        }
        if (Number(stored.silenceDb) === -30 && Number(stored.minSilence) === 0.5 && Number(stored.silencePadding) === 0.25) {
          return defaults;
        }
        if (Number(stored.silenceDb) === -45 && Number(stored.minSilence) === 0.5 && Number(stored.silencePadding) === 0.25) {
          return defaults;
        }
        defaults.silenceDb = clampNumberValue(stored.silenceDb, defaults.silenceDb, -70, -10);
        defaults.minSilence = clampNumberValue(stored.minSilence, defaults.minSilence, 0.05, 10);
        defaults.silencePadding = clampNumberValue(stored.silencePadding, defaults.silencePadding, 0, 3);
      }
    } catch (_) {}
    return defaults;
  }

  function clampNumberValue(value, fallback, min, max) {
    var parsed = Number(value);
    if (isNaN(parsed)) {
      parsed = fallback;
    }
    if (parsed < min) {
      parsed = min;
    }
    if (parsed > max) {
      parsed = max;
    }
    return Math.round(parsed * 100) / 100;
  }

  function isFiniteNumber(value) {
    var parsed = Number(value);
    return !isNaN(parsed) && parsed !== Infinity && parsed !== -Infinity;
  }

  function formatSeconds(value) {
    var parsed = Number(value);
    if (isNaN(parsed)) {
      parsed = 0;
    }
    return String(Math.round(parsed * 100) / 100);
  }

  function trimText(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function lowerText(value) {
    return trimText(value).toLowerCase();
  }

  function normalizeHex(value, fallback) {
    var text = String(value || "").replace(/\s+/g, "");
    var shortMatch;
    if (/^#[0-9a-fA-F]{6}$/.test(text)) {
      return text.toLowerCase();
    }
    if (/^[0-9a-fA-F]{6}$/.test(text)) {
      return ("#" + text).toLowerCase();
    }
    shortMatch = text.match(/^#?([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
    if (shortMatch) {
      return ("#" + shortMatch[1] + shortMatch[1] + shortMatch[2] + shortMatch[2] + shortMatch[3] + shortMatch[3]).toLowerCase();
    }
    return fallback || "";
  }

  function normalizePath(value) {
    var text = String(value || "");
    if (text.indexOf("file://") === 0) {
      try {
        text = decodeURIComponent(new URL(text).pathname);
      } catch (_) {}
    }
    try {
      text = decodeURIComponent(text);
    } catch (_) {}
    text = text.replace(/^\/([A-Za-z]:[\\/])/, "$1");
    return text.replace(/[\\/]$/, "");
  }

  function dataRoot() {
    if (!node.available) {
      return "";
    }
    if (typeof process !== "undefined" && process.env && process.env.APPDATA) {
      return node.path.join(process.env.APPDATA, "PremiereAgent");
    }
    if (typeof process !== "undefined" && process.platform === "darwin") {
      return node.path.join(node.os.homedir(), "Library", "Application Support", "PremiereAgent");
    }
    return node.path.join(node.os.homedir(), ".premiere-agent");
  }

  function evalHost(script, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = null;
      if (timeoutMs && timeoutMs > 0) {
        timer = setTimeout(function () {
          if (done) {
            return;
          }
          done = true;
          reject(new Error("Adobe 호스트 응답 시간이 초과되었습니다."));
        }, timeoutMs);
      }
      try {
        cs.evalScript(script, function (result) {
          if (done) {
            return;
          }
          done = true;
          if (timer) {
            clearTimeout(timer);
          }
          resolve(result);
        });
      } catch (error) {
        if (!done) {
          done = true;
          if (timer) {
            clearTimeout(timer);
          }
          reject(error);
        }
      }
    });
  }

  function addMessage(role, content) {
    return null;
  }

  function delay(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function errorMessage(error) {
    return error && error.message ? error.message : String(error);
  }
})();

