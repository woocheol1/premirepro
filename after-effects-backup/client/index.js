(function () {
  "use strict";

  var BRIDGE_PORT = 17456;
  var BRIDGE_ORIGIN = "http://127.0.0.1:" + BRIDGE_PORT;
  var HISTORY_STORAGE_KEY = "aeAgent.activeConversationId";
  var FEATURE_DEFAULTS_STORAGE_KEY = "aeAgent.featureDefaults";
  var DEFAULT_BRIDGE_TIMEOUT_MS = 15000;
  var START_RUN_TIMEOUT_MS = 60000;
  var HOST_CONTEXT_TIMEOUT_MS = 30000;
  var HOST_ACTION_TIMEOUT_MS = 12 * 60 * 1000;
  var MAX_CONTEXT_BODY_CHARS = 8 * 1024 * 1024;
  var cs = createCSInterface();
  var node = loadNode();
  var state = {
    extensionRoot: normalizePath(extensionRootPath()),
    token: "",
    tokenFile: "",
    mode: "chat",
    provider: "codex",
    busy: false,
    bridgeRetryTimer: null,
    currentRunId: "",
    eventSource: null,
    assistantNode: null,
    liveStatusNode: null,
    liveStatusItems: [],
    conversationId: "",
    conversations: [],
    settings: { codexBin: "", model: "", sandbox: "read-only" },
    agents: [],
    skills: [],
    hostAfterEffects: null,
    brandReplaceBusy: false,
    silenceBusy: false
  };

  var els = {};

  window.onerror = function (message, source, line) {
    if (!isAppReady()) {
      showBootError("패널 스크립트 오류", String(message || "알 수 없는 오류") + (line ? " (" + line + ")" : ""));
    }
    setBridgeStatusSafe("패널 오류: " + message + (line ? " (" + line + ")" : ""));
  };
  window.onunhandledrejection = function (event) {
    if (!isAppReady()) {
      showBootError("패널 비동기 오류", errorMessage(event && event.reason ? event.reason : event));
    }
    setBridgeStatusSafe("패널 비동기 오류: " + errorMessage(event && event.reason ? event.reason : event));
  };

  document.addEventListener("DOMContentLoaded", function () {
    try {
      setBootMessage("AE Agent 로딩 중", "패널 UI를 초기화하고 있습니다.", false);
      cacheElements();
      wireEvents();
      loadFeatureDefaults();
      setWorkspaceTab("start");
      setToolDetail("silence");
      setMode("chat");
      markAppReady();
      detectHost();
      connectBridge();
    } catch (error) {
      showBootError("AE Agent 초기화 실패", errorMessage(error));
      setBridgeStatusSafe("초기화 실패: " + errorMessage(error));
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
        crypto: require("crypto"),
        childProcess: require("child_process")
      };
    } catch (error) {
      return { available: false, error: error };
    }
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
      "bridgeStatus",
      "codexPill",
      "messages",
      "promptInput",
      "sendButton",
      "stopButton",
      "startTabButton",
      "toolsTabButton",
      "chatTabButton",
      "statusTabButton",
      "startView",
      "toolsView",
      "chatView",
      "statusView",
      "startSilenceButton",
      "startBrandButton",
      "startChatButton",
      "startSettingsButton",
      "silenceToolButton",
      "brandToolButton",
      "skillsToolButton",
      "silenceDetail",
      "brandDetail",
      "openBrandPanelButton",
      "silenceDbRange",
      "silenceDbInput",
      "silenceDbLabel",
      "silenceScopeInput",
      "silenceMinDurationInput",
      "silencePaddingInput",
      "silenceRippleCheck",
      "silenceCleanupCheck",
      "applySilenceButton",
      "openSettingsFromSilenceButton",
      "silenceStatus",
      "settingsButton",
      "skillsButton",
      "closeSkillsButton",
      "brandReplacePanel",
      "closeBrandReplaceButton",
      "brandFontInput",
      "brandColorInput",
      "brandColorHexInput",
      "brandLogoPathInput",
      "browseBrandLogoButton",
      "clearBrandLogoButton",
      "brandScopeInput",
      "brandLogoKeywordsInput",
      "brandReplaceFontCheck",
      "brandReplaceTextColorCheck",
      "brandReplaceShapeColorCheck",
      "brandReplaceLogoCheck",
      "applyBrandReplaceButton",
      "brandReplaceStatus",
      "closeSettingsButton",
      "settingsPanel",
      "skillsPanel",
      "skillList",
      "newChatButton",
      "deleteChatButton",
      "conversationSelect",
      "chatModeButton",
      "agentModeButton",
      "codexPath",
      "codexVersion",
      "codexAuth",
      "binaryOverrideInput",
      "saveSettingsButton",
      "refreshAgentsButton",
      "chatgptLoginButton",
      "apiKeyInput",
      "apiKeyLoginButton",
      "modelInput",
      "sandboxInput",
      "defaultSilenceDbInput",
      "defaultMinSilenceInput",
      "saveFeatureDefaultsButton",
      "resetFeatureDefaultsButton",
      "refreshAgentsFromStatusButton"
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
      titleEl.textContent = title || "AE Agent";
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
    on(els.startTabButton, "click", function () { setWorkspaceTab("start"); });
    on(els.toolsTabButton, "click", function () { setWorkspaceTab("tools"); });
    on(els.chatTabButton, "click", function () { setWorkspaceTab("chat"); });
    on(els.statusTabButton, "click", function () { setWorkspaceTab("status"); });
    on(els.startSilenceButton, "click", openSilenceWorkflow);
    on(els.startBrandButton, "click", openBrandReplacePanel);
    on(els.startChatButton, "click", function () { setWorkspaceTab("chat"); });
    on(els.startSettingsButton, "click", openSettingsPanel);
    on(els.silenceToolButton, "click", function () { setToolDetail("silence"); });
    on(els.brandToolButton, "click", function () { setToolDetail("brand"); });
    on(els.skillsToolButton, "click", function () {
      setToolDetail("skills");
      openSkillsPanel();
    });
    on(els.openBrandPanelButton, "click", openBrandReplacePanel);
    on(els.silenceDbRange, "input", function () { syncSilenceDb("range"); });
    on(els.silenceDbInput, "input", function () { syncSilenceDb("number"); });
    on(els.applySilenceButton, "click", applySilenceRemoval);
    on(els.openSettingsFromSilenceButton, "click", openSettingsPanel);
    on(els.saveFeatureDefaultsButton, "click", saveFeatureDefaults);
    on(els.resetFeatureDefaultsButton, "click", resetFeatureDefaults);
    on(els.refreshAgentsFromStatusButton, "click", refreshAgents);
    on(els.closeBrandReplaceButton, "click", function () {
      els.brandReplacePanel.classList.remove("open");
    });
    on(els.browseBrandLogoButton, "click", browseBrandLogoFile);
    on(els.clearBrandLogoButton, "click", function () {
      els.brandLogoPathInput.value = "";
    });
    on(els.brandColorInput, "input", function () {
      els.brandColorHexInput.value = normalizeHex(els.brandColorInput.value, "#ffffff");
    });
    on(els.brandColorHexInput, "input", function () {
      var hex = normalizeHex(els.brandColorHexInput.value, "");
      if (hex) {
        els.brandColorInput.value = hex;
      }
    });
    on(els.applyBrandReplaceButton, "click", applyBrandReplace);
    on(els.settingsButton, "click", openSettingsPanel);
    on(els.skillsButton, "click", openSkillsPanel);
    on(els.closeSkillsButton, "click", function () {
      els.skillsPanel.classList.remove("open");
    });
    on(els.closeSettingsButton, "click", function () {
      els.settingsPanel.classList.remove("open");
    });
    on(els.newChatButton, "click", newChat);
    on(els.deleteChatButton, "click", deleteCurrentChat);
    on(els.conversationSelect, "change", function () {
      selectConversation(els.conversationSelect.value);
    });
    on(els.chatModeButton, "click", function () { setMode("chat"); });
    on(els.agentModeButton, "click", function () { setMode("agent"); });
    on(els.sendButton, "click", sendPrompt);
    on(els.stopButton, "click", cancelRun);
    on(els.refreshAgentsButton, "click", refreshAgents);
    on(els.saveSettingsButton, "click", saveSettings);
    on(els.chatgptLoginButton, "click", function () { loginCodex("browser-login"); });
    on(els.apiKeyLoginButton, "click", function () { loginCodex("api-key"); });
    on(els.promptInput, "keydown", function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        sendPrompt();
      }
    });

    var disabledProviders = document.querySelectorAll(".provider-tab.disabled");
    for (var i = 0; i < disabledProviders.length; i += 1) {
      disabledProviders[i].addEventListener("click", function () {
        addMessage("system", "이 provider는 UI만 준비되어 있고 아직 실행 어댑터가 없습니다.");
      });
    }
  }

  function on(element, eventName, handler) {
    if (!element || !element.addEventListener) {
      return;
    }
    element.addEventListener(eventName, handler);
  }

  function closePanel(panel) {
    if (panel && panel.classList) {
      panel.classList.remove("open");
    }
  }

  function openSettingsPanel() {
    closePanel(els.brandReplacePanel);
    closePanel(els.skillsPanel);
    if (els.settingsPanel) {
      els.settingsPanel.classList.add("open");
    }
  }

  function openSkillsPanel() {
    renderSkills();
    closePanel(els.brandReplacePanel);
    closePanel(els.settingsPanel);
    if (els.skillsPanel) {
      els.skillsPanel.classList.add("open");
    }
  }

  function openSilenceWorkflow() {
    closePanel(els.brandReplacePanel);
    closePanel(els.skillsPanel);
    closePanel(els.settingsPanel);
    setWorkspaceTab("tools");
    setToolDetail("silence");
  }

  function detectHost() {
    evalHost("AEAgent.ping()", 3000).then(function (raw) {
      var result = parseHostResult(raw);
      var data = result && result.data ? result.data : {};
      if (result && result.ok && data.afterEffectsHost === false) {
        state.hostAfterEffects = false;
        setSilenceStatus("After Effects에서 패널 UI는 열렸습니다. 무음 제거 실행기는 아직 After Effects 호스트 API 경로에 연결되어 있어, 실행 시 AE 전용 연결 작업이 필요합니다.", true);
        return;
      }
      if (result && result.ok) {
        state.hostAfterEffects = true;
      }
    }).catch(function () {});
  }

  function setWorkspaceTab(tab) {
    var active = tab || "start";
    toggleTab(els.startTabButton, els.startView, active === "start");
    toggleTab(els.toolsTabButton, els.toolsView, active === "tools");
    toggleTab(els.chatTabButton, els.chatView, active === "chat");
    toggleTab(els.statusTabButton, els.statusView, active === "status");
  }

  function toggleTab(button, view, isActive) {
    if (button && button.classList) {
      button.classList.toggle("active", !!isActive);
      button.setAttribute("aria-selected", isActive ? "true" : "false");
    }
    if (view && view.classList) {
      view.classList.toggle("active", !!isActive);
      view.hidden = !isActive;
    }
  }

  function setToolDetail(tool) {
    var active = tool || "silence";
    toggleToolButton(els.silenceToolButton, active === "silence");
    toggleToolButton(els.brandToolButton, active === "brand");
    toggleToolButton(els.skillsToolButton, active === "skills");
    toggleToolDetail(els.silenceDetail, active === "silence");
    toggleToolDetail(els.brandDetail, active === "brand" || active === "skills");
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

  function openBrandReplacePanel() {
    closePanel(els.settingsPanel);
    closePanel(els.skillsPanel);
    setWorkspaceTab("tools");
    setToolDetail("brand");
    if (els.brandReplacePanel) {
      els.brandReplacePanel.classList.add("open");
    }
  }

  async function browseBrandLogoFile() {
    setBrandStatus("로고 파일 선택 중...");
    try {
      var raw = await evalHost("AEAgent.chooseLogoFile()");
      var result = parseHostResult(raw);
      if (result && result.ok && result.data && result.data.path) {
        els.brandLogoPathInput.value = result.data.path;
        setBrandStatus("로고 파일을 선택했습니다.");
        return;
      }
      setBrandStatus(result && result.error ? result.error : "선택된 파일이 없습니다.", true);
    } catch (error) {
      setBrandStatus("로고 파일을 선택하지 못했습니다: " + errorMessage(error), true);
    }
  }

  async function applyBrandReplace() {
    var payload;
    var raw;
    var result;
    if (state.brandReplaceBusy) {
      return;
    }
    payload = brandReplacePayload();
    if (!payload.updateFont && !payload.updateTextColor && !payload.updateShapeColor && !payload.updateLogo) {
      setBrandStatus("적용할 항목이 없습니다. 폰트명, 컬러 옵션, 로고 파일을 확인하세요.", true);
      return;
    }
    state.brandReplaceBusy = true;
    els.applyBrandReplaceButton.disabled = true;
    setBrandStatus("프로젝트를 순회하는 중...");
    try {
      raw = await evalHost("AEAgent.replaceBrandAssets(" + JSON.stringify(JSON.stringify(payload)) + ")", HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setBrandStatus(formatBrandResult(result.data));
        addMessage("system", "원터치 전역 교체 완료\n" + formatBrandResult(result.data));
      } else {
        setBrandStatus(result && result.error ? result.error : "전역 교체에 실패했습니다.", true);
      }
    } catch (error) {
      setBrandStatus("전역 교체에 실패했습니다: " + errorMessage(error), true);
    } finally {
      state.brandReplaceBusy = false;
      els.applyBrandReplaceButton.disabled = false;
    }
  }

  function brandReplacePayload() {
    var fontName = els.brandFontInput.value.trim();
    var logoPath = els.brandLogoPathInput.value.trim();
    var colorHex = normalizeHex(els.brandColorHexInput.value || els.brandColorInput.value, "#ffffff");
    els.brandColorInput.value = colorHex;
    els.brandColorHexInput.value = colorHex;
    return {
      fontName: fontName,
      colorHex: colorHex,
      logoPath: logoPath,
      logoKeywords: els.brandLogoKeywordsInput.value,
      scope: els.brandScopeInput.value,
      updateFont: !!(els.brandReplaceFontCheck.checked && fontName),
      updateTextColor: !!els.brandReplaceTextColorCheck.checked,
      updateShapeColor: !!els.brandReplaceShapeColorCheck.checked,
      updateLogo: !!(els.brandReplaceLogoCheck.checked && logoPath)
    };
  }

  function parseHostResult(raw) {
    try {
      return JSON.parse(raw);
    } catch (error) {
      return { ok: false, error: "Adobe 호스트 응답을 해석하지 못했습니다: " + String(raw || "") };
    }
  }

  function formatBrandResult(data) {
    var result = data || {};
    return [
      "컴프 " + (result.comps || 0) + "개 / 레이어 " + (result.layers || 0) + "개 확인",
      "폰트 " + (result.fonts || 0) + "개, 텍스트 컬러 " + (result.textColors || 0) + "개 변경",
      "쉐이프 Fill " + (result.shapeFills || 0) + "개, Stroke " + (result.shapeStrokes || 0) + "개 변경",
      "로고 " + (result.logos || 0) + "개 교체"
    ].join("\n");
  }

  function setBrandStatus(text, isError) {
    els.brandReplaceStatus.textContent = text;
    els.brandReplaceStatus.classList.toggle("error-text", !!isError);
  }

  function syncSilenceDb(source) {
    var value = source === "range" ? els.silenceDbRange.value : els.silenceDbInput.value;
    var db = clampNumberValue(value, -35, -70, -10);
    if (els.silenceDbRange) {
      els.silenceDbRange.value = String(db);
    }
    if (els.silenceDbInput) {
      els.silenceDbInput.value = String(db);
    }
    if (els.silenceDbLabel) {
      els.silenceDbLabel.textContent = db + " dB";
    }
  }

  async function applySilenceRemoval() {
    var payload;
    var raw;
    var result;
    if (state.silenceBusy) {
      return;
    }
    if (state.hostAfterEffects === false) {
      setSilenceStatus("After Effects용 무음 제거 실행기는 아직 연결되지 않았습니다. 현재 수정은 AE에서 패널이 검은 화면으로 끝나지 않게 로드/진단을 먼저 복구합니다.", true);
      return;
    }
    payload = silenceRemovalPayload();
    state.silenceBusy = true;
    if (els.applySilenceButton) {
      els.applySilenceButton.disabled = true;
    }
    setSilenceStatus("오디오를 분석하는 중입니다. 긴 시퀀스는 시간이 걸릴 수 있습니다.");
    try {
      raw = await evalHost("AEAgent.removeSilentSections(" + JSON.stringify(JSON.stringify(payload)) + ")", HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (result && result.ok) {
        setSilenceStatus(formatSilenceResult(result.data));
        addMessage("system", "무음 구간 제거 완료\n" + formatSilenceResult(result.data));
      } else {
        setSilenceStatus(result && result.error ? result.error : "무음 구간 제거에 실패했습니다.", true);
      }
    } catch (error) {
      setSilenceStatus("무음 구간 제거에 실패했습니다: " + errorMessage(error), true);
    } finally {
      state.silenceBusy = false;
      if (els.applySilenceButton) {
        els.applySilenceButton.disabled = false;
      }
    }
  }

  function silenceRemovalPayload() {
    syncSilenceDb("number");
    return {
      thresholdDb: clampNumberValue(els.silenceDbInput.value, -35, -70, -10),
      scope: els.silenceScopeInput.value,
      minDuration: clampNumberValue(els.silenceMinDurationInput.value, 0.35, 0.05, 10),
      padding: clampNumberValue(els.silencePaddingInput.value, 0.08, 0, 3),
      ripple: !!els.silenceRippleCheck.checked,
      cleanupAnalysisLayer: !!els.silenceCleanupCheck.checked
    };
  }

  function formatSilenceResult(data) {
    var result = data || {};
    var lines = [
      "기준 " + (result.thresholdDb || 0) + " dB / 최소 " + formatSeconds(result.minDuration || 0) + "초",
      "감지 " + (result.detectedRanges || 0) + "구간, 삭제 " + (result.removedRanges || 0) + "구간",
      "총 " + formatSeconds(result.removedDuration || 0) + "초 제거, 레이어 " + (result.layersTouched || 0) + "개 조정"
    ];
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
    syncSilenceDb("number");
  }

  function saveFeatureDefaults() {
    var defaults = {
      silenceDb: clampNumberValue(els.defaultSilenceDbInput.value, -35, -70, -10),
      minSilence: clampNumberValue(els.defaultMinSilenceInput.value, 0.35, 0.05, 10)
    };
    try {
      localStorage.setItem(FEATURE_DEFAULTS_STORAGE_KEY, JSON.stringify(defaults));
    } catch (_) {}
    loadFeatureDefaults();
    setSilenceStatus("무음 제거 기본값을 저장했습니다.");
  }

  function resetFeatureDefaults() {
    try {
      localStorage.removeItem(FEATURE_DEFAULTS_STORAGE_KEY);
    } catch (_) {}
    loadFeatureDefaults();
    setSilenceStatus("무음 제거 기본값을 초기화했습니다.");
  }

  function readFeatureDefaults() {
    var defaults = { silenceDb: -35, minSilence: 0.35 };
    var stored;
    try {
      stored = JSON.parse(localStorage.getItem(FEATURE_DEFAULTS_STORAGE_KEY) || "{}");
      if (stored && typeof stored === "object") {
        defaults.silenceDb = clampNumberValue(stored.silenceDb, defaults.silenceDb, -70, -10);
        defaults.minSilence = clampNumberValue(stored.minSilence, defaults.minSilence, 0.05, 10);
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

  function formatSeconds(value) {
    var parsed = Number(value);
    if (isNaN(parsed)) {
      parsed = 0;
    }
    return String(Math.round(parsed * 100) / 100);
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
    text = decodeURIComponent(text);
    text = text.replace(/^\/([A-Za-z]:[\\/])/, "$1");
    return text.replace(/[\\/]$/, "");
  }

  function dataRoot() {
    if (!node.available) {
      return "";
    }
    if (process.env.APPDATA) {
      return node.path.join(process.env.APPDATA, "AEAgent");
    }
    if (process.platform === "darwin") {
      return node.path.join(node.os.homedir(), "Library", "Application Support", "AEAgent");
    }
    return node.path.join(node.os.homedir(), ".ae-agent");
  }

  function ensureToken() {
    if (!node.available) {
      throw new Error("CEP Node 연동을 사용할 수 없어 로컬 브릿지를 시작할 수 없습니다.");
    }
    var root = dataRoot();
    state.tokenFile = node.path.join(root, "bridge-token.json");
    node.fs.mkdirSync(root, { recursive: true });
    try {
      var existing = JSON.parse(node.fs.readFileSync(state.tokenFile, "utf8").replace(/^\uFEFF/, ""));
      if (existing && existing.token) {
        state.token = existing.token;
        return;
      }
    } catch (_) {}
    state.token = node.crypto.randomBytes(32).toString("hex");
    node.fs.writeFileSync(state.tokenFile, JSON.stringify({ token: state.token, createdAt: new Date().toISOString() }, null, 2) + "\n", "utf8");
  }

  async function connectBridge() {
    setBridgeStatus("로컬 브릿지 연결 중...");
    try {
      ensureToken();
      if (!(await pingBridge())) {
        startBridge();
        await waitForBridge();
      }
      await loadSettings();
      await loadSkills();
      await refreshAgents();
      await loadConversations();
      if (state.bridgeRetryTimer) {
        clearTimeout(state.bridgeRetryTimer);
        state.bridgeRetryTimer = null;
      }
      setBridgeStatus("브릿지 연결됨.");
    } catch (error) {
      setBridgeStatus("브릿지 연결 실패: " + errorMessage(error));
      addMessage("system error", "브릿지 연결 실패: " + errorMessage(error));
      scheduleBridgeRetry();
    }
  }

  function scheduleBridgeRetry() {
    if (state.bridgeRetryTimer) {
      return;
    }
    state.bridgeRetryTimer = setTimeout(function () {
      state.bridgeRetryTimer = null;
      connectBridge();
    }, 5000);
  }

  async function pingBridge() {
    try {
      var response = await apiFetch("/api/health", { method: "GET" }, 1200);
      return !!response.ok;
    } catch (_) {
      return false;
    }
  }

  function startBridge() {
    if (!node.available) {
      throw new Error("CEP Node 연동을 사용할 수 없습니다.");
    }
    var serverPath = node.path.join(state.extensionRoot, "bridge", "server.js");
    var nodeBin = findNodeBinary();
    var tempRoot = node.os.tmpdir ? node.os.tmpdir() : dataRoot();
    var outLog = node.path.join(tempRoot, "ae-agent-bridge-out.log");
    var errLog = node.path.join(tempRoot, "ae-agent-bridge-err.log");
    var outFd;
    var errFd;
    if (!node.fs.existsSync(serverPath)) {
      throw new Error("브릿지 서버 파일을 찾을 수 없습니다: " + serverPath);
    }
    if (!nodeBin) {
      throw new Error("node.exe를 찾을 수 없습니다. Node.js 설치 또는 PATH 설정을 확인하세요.");
    }
    try {
      outFd = node.fs.openSync(outLog, "a");
      errFd = node.fs.openSync(errLog, "a");
    } catch (_) {
      outFd = "ignore";
      errFd = "ignore";
    }
    var child = node.childProcess.spawn(nodeBin, [
      serverPath,
      "--extension-root",
      state.extensionRoot,
      "--token-file",
      state.tokenFile,
      "--port",
      String(BRIDGE_PORT)
    ], {
      cwd: state.extensionRoot,
      detached: true,
      stdio: ["ignore", outFd, errFd],
      windowsHide: true
    });
    child.on("error", function (error) {
      setBridgeStatusSafe("브릿지 실행 실패: " + errorMessage(error));
    });
    child.unref();
  }

  function findNodeBinary() {
    var candidates = [];
    var envPath;
    var pathParts;
    var names;
    var i;
    var j;
    var found;

    if (!node.available) {
      return "";
    }
    if (process.execPath && /node(?:\.exe)?$/i.test(process.execPath) && node.fs.existsSync(process.execPath)) {
      return process.execPath;
    }
    if (process.env.NODE_EXE) {
      candidates.push(process.env.NODE_EXE);
    }
    if (process.env.ProgramFiles) {
      candidates.push(node.path.join(process.env.ProgramFiles, "nodejs", "node.exe"));
    }
    if (process.env["ProgramFiles(x86)"]) {
      candidates.push(node.path.join(process.env["ProgramFiles(x86)"], "nodejs", "node.exe"));
    }
    if (process.env.LOCALAPPDATA) {
      candidates.push(node.path.join(process.env.LOCALAPPDATA, "Programs", "nodejs", "node.exe"));
    }
    envPath = process.env.PATH || process.env.Path || "";
    pathParts = envPath.split(";");
    names = process.platform === "win32" ? ["node.exe", "node.cmd", "node.bat", "node"] : ["node"];
    for (i = 0; i < pathParts.length; i += 1) {
      for (j = 0; j < names.length; j += 1) {
        candidates.push(node.path.join(pathParts[i], names[j]));
      }
    }
    for (i = 0; i < candidates.length; i += 1) {
      if (candidates[i] && node.fs.existsSync(candidates[i])) {
        return candidates[i];
      }
    }
    try {
      found = node.childProcess.spawnSync(process.platform === "win32" ? "where" : "which", ["node"], { encoding: "utf8", windowsHide: true });
      if (found && found.status === 0 && found.stdout) {
        candidates = found.stdout.split(/\r?\n/);
        for (i = 0; i < candidates.length; i += 1) {
          if (candidates[i] && node.fs.existsSync(candidates[i])) {
            return candidates[i];
          }
        }
      }
    } catch (_) {}
    return "";
  }

  async function waitForBridge() {
    for (var i = 0; i < 20; i += 1) {
      await delay(300);
      if (await pingBridge()) {
        return;
      }
    }
    throw new Error("브릿지가 포트 " + BRIDGE_PORT + "에서 준비되지 않았습니다.");
  }

  async function loadSettings() {
    state.settings = await apiFetch("/api/settings", { method: "GET" });
    els.binaryOverrideInput.value = state.settings.codexBin || "";
    els.modelInput.value = state.settings.model || "";
    els.sandboxInput.value = state.settings.sandbox || "read-only";
  }

  async function saveSettings() {
    try {
      state.settings = await apiFetch("/api/settings", {
        method: "POST",
        body: JSON.stringify({
          codexBin: els.binaryOverrideInput.value,
          model: els.modelInput.value,
          sandbox: els.sandboxInput.value
        })
      });
      addMessage("system", "설정을 저장했습니다.");
      await refreshAgents();
    } catch (error) {
      addMessage("system error", "설정을 저장하지 못했습니다: " + errorMessage(error));
    }
  }

  async function refreshAgents() {
    try {
      var payload = await apiFetch("/api/agents", { method: "GET" });
      state.agents = payload.agents || [];
      renderAgentStatus();
    } catch (error) {
      setBridgeStatus("에이전트 상태를 불러오지 못했습니다: " + errorMessage(error));
      renderAgentStatus();
    }
  }

  async function loadSkills() {
    try {
      var payload = await apiFetch("/api/skills", { method: "GET" });
      state.skills = payload.skills || [];
      renderSkills();
    } catch (_) {
      state.skills = [];
    }
  }

  function renderSkills() {
    if (!els.skillList) {
      return;
    }
    els.skillList.innerHTML = "";
    for (var i = 0; i < state.skills.length; i += 1) {
      els.skillList.appendChild(skillButton(state.skills[i]));
    }
    if (!state.skills.length) {
      var empty = document.createElement("div");
      empty.className = "skill-empty";
      empty.textContent = "사용 가능한 스킬이 없습니다.";
      els.skillList.appendChild(empty);
    }
  }

  function skillButton(skill) {
    var button = document.createElement("button");
    var title = document.createElement("span");
    var command = document.createElement("code");
    var desc = document.createElement("small");
    button.type = "button";
    button.className = "skill-card";
    title.textContent = skill.title || skill.id;
    command.textContent = skill.command || "";
    desc.textContent = skill.description || "";
    button.appendChild(title);
    button.appendChild(command);
    button.appendChild(desc);
    button.addEventListener("click", function () {
      insertSkillCommand(skill.command || "");
    });
    return button;
  }

  function insertSkillCommand(command) {
    if (!command) {
      return;
    }
    setMode("agent");
    setWorkspaceTab("chat");
    els.skillsPanel.classList.remove("open");
    if (els.promptInput.value.trim().indexOf(command) !== 0) {
      els.promptInput.value = command + " " + els.promptInput.value.trim();
    }
    els.promptInput.focus();
  }

  function findSkillCommand(command) {
    var wanted = String(command || "").toLowerCase();
    for (var i = 0; i < state.skills.length; i += 1) {
      if (String(state.skills[i].command || "").toLowerCase() === wanted) {
        return state.skills[i];
      }
    }
    return null;
  }

  function showSkillHelp() {
    var lines = ["스킬 목록"];
    for (var i = 0; i < state.skills.length; i += 1) {
      lines.push((state.skills[i].command || "") + " - " + (state.skills[i].description || state.skills[i].title || ""));
    }
    addMessage("system", lines.join("\n"));
  }

  async function loadConversations(preferredId) {
    var savedId = preferredId || getSavedConversationId();
    var payload = await apiFetch("/api/conversations", { method: "GET" });
    state.conversations = payload.conversations || [];

    if (savedId && findConversation(savedId)) {
      await selectConversation(savedId);
      return;
    }
    if (state.conversations.length > 0) {
      await selectConversation(state.conversations[0].id);
      return;
    }
    await newChat();
  }

  async function newChat() {
    if (state.busy) {
      addMessage("system", "현재 실행을 중지한 뒤 새 대화를 시작하세요.");
      return;
    }
    var conversation = await apiFetch("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ title: "새 대화" })
    });
    state.conversationId = conversation.id;
    saveActiveConversationId();
    await refreshConversationList(conversation.id);
    renderConversation(conversation);
  }

  async function selectConversation(id) {
    if (!id || state.busy) {
      renderHistoryControls();
      return;
    }
    var conversation = await apiFetch("/api/conversations/" + encodeURIComponent(id), { method: "GET" });
    state.conversationId = conversation.id;
    saveActiveConversationId();
    renderConversation(conversation);
    renderHistoryControls();
  }

  async function deleteCurrentChat() {
    if (state.busy || !state.conversationId) {
      return;
    }
    if (!window.confirm("현재 대화를 삭제할까요?")) {
      return;
    }
    await apiFetch("/api/conversations/" + encodeURIComponent(state.conversationId) + "/delete", { method: "POST" });
    state.conversationId = "";
    saveActiveConversationId();
    await loadConversations("");
  }

  async function refreshConversationList(preferredId) {
    var payload = await apiFetch("/api/conversations", { method: "GET" });
    state.conversations = payload.conversations || [];
    if (preferredId) {
      state.conversationId = preferredId;
    }
    renderHistoryControls();
  }

  function renderHistoryControls() {
    els.conversationSelect.innerHTML = "";
    for (var i = 0; i < state.conversations.length; i += 1) {
      var option = document.createElement("option");
      option.value = state.conversations[i].id;
      option.textContent = formatConversationLabel(state.conversations[i]);
      els.conversationSelect.appendChild(option);
    }
    if (!state.conversations.length) {
      var empty = document.createElement("option");
      empty.value = "";
      empty.textContent = "새 대화";
      els.conversationSelect.appendChild(empty);
    }
    els.conversationSelect.value = state.conversationId || "";
    els.conversationSelect.disabled = state.busy;
    els.newChatButton.disabled = state.busy;
    els.deleteChatButton.disabled = state.busy || !state.conversationId || !findConversation(state.conversationId);
  }

  function formatConversationLabel(conversation) {
    var title = conversation.title || "새 대화";
    if (!conversation.updatedAt) {
      return title;
    }
    var date = new Date(conversation.updatedAt);
    if (isNaN(date.getTime())) {
      return title;
    }
    return (date.getMonth() + 1) + "/" + date.getDate() + " " + pad2(date.getHours()) + ":" + pad2(date.getMinutes()) + " - " + title;
  }

  function pad2(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function findConversation(id) {
    for (var i = 0; i < state.conversations.length; i += 1) {
      if (state.conversations[i].id === id) {
        return state.conversations[i];
      }
    }
    return null;
  }

  function renderConversation(conversation) {
    state.assistantNode = null;
    els.messages.innerHTML = "";
    var messages = conversation && Array.isArray(conversation.messages) ? conversation.messages : [];
    if (!messages.length) {
      renderWelcome();
      return;
    }
    for (var i = 0; i < messages.length; i += 1) {
      if (messages[i].role === "user" || messages[i].role === "assistant") {
        addMessage(messages[i].role, messages[i].content || "");
      }
    }
  }

  function renderWelcome() {
    els.messages.innerHTML = "";
    var welcome = document.createElement("div");
    welcome.className = "welcome";
    welcome.innerHTML = "<div class=\"bubble-mark\">AE</div><h1>AE Agent</h1><p>컴포지션을 물어보거나 에이전트 모드에서 안전한 AE 액션을 생성하세요.</p>";
    els.messages.appendChild(welcome);
  }

  function getSavedConversationId() {
    try {
      return localStorage.getItem(HISTORY_STORAGE_KEY) || "";
    } catch (_) {
      return "";
    }
  }

  function saveActiveConversationId() {
    try {
      if (state.conversationId) {
        localStorage.setItem(HISTORY_STORAGE_KEY, state.conversationId);
      } else {
        localStorage.removeItem(HISTORY_STORAGE_KEY);
      }
    } catch (_) {}
  }

  function renderAgentStatus() {
    var codex = findAgent("codex");
    if (!codex) {
      els.codexPill.textContent = "없음";
      els.codexPill.className = "warn";
      return;
    }

    els.codexPath.textContent = codex.path || codex.reason || "찾을 수 없음";
    els.codexVersion.textContent = codex.version || "알 수 없음";
    els.codexAuth.textContent = localizeAuth(codex.authMessage || codex.authStatus || "알 수 없음");

    if (codex.available && codex.authStatus === "ok") {
      els.codexPill.textContent = "준비됨";
      els.codexPill.className = "ok";
    } else if (codex.available) {
      els.codexPill.textContent = "로그인";
      els.codexPill.className = "warn";
    } else {
      els.codexPill.textContent = "없음";
      els.codexPill.className = "warn";
    }
  }

  function findAgent(id) {
    for (var i = 0; i < state.agents.length; i += 1) {
      if (state.agents[i].id === id) {
        return state.agents[i];
      }
    }
    return null;
  }

  function localizeAuth(message) {
    if (message === "Logged in using ChatGPT") {
      return "ChatGPT로 로그인됨";
    }
    if (message === "Logged in.") {
      return "로그인됨";
    }
    if (message === "missing") {
      return "로그인 필요";
    }
    return message;
  }

  async function loginCodex(mode) {
    try {
      var body = { mode: mode };
      if (mode === "api-key") {
        if (!els.apiKeyInput.value.trim()) {
          addMessage("system error", "API 키를 입력한 뒤 로그인하세요.");
          return;
        }
        body.secret = els.apiKeyInput.value;
      }
      setBridgeStatus("Codex 로그인 처리 중...");
      var result = await apiFetch("/api/auth/codex/login", {
        method: "POST",
        body: JSON.stringify(body)
      }, 10 * 60 * 1000);
      els.apiKeyInput.value = "";
      addMessage(result.ok ? "system" : "system error", result.ok ? "Codex 로그인이 완료되었습니다." : "Codex 로그인 실패: " + (result.stderr || result.error || "알 수 없는 오류"));
      await refreshAgents();
      setBridgeStatus("브릿지 연결됨.");
    } catch (error) {
      addMessage("system error", "Codex 로그인 실패: " + errorMessage(error));
    }
  }

  function setMode(mode) {
    state.mode = mode;
    els.chatModeButton.classList.toggle("active", mode === "chat");
    els.agentModeButton.classList.toggle("active", mode === "agent");
    els.promptInput.placeholder = mode === "agent"
      ? "실제로 적용할 작업을 입력하세요. 예: 로고에 Glow를 추가하고 1초 등장 애니메이션 적용"
      : "현재 프로젝트의 모든 컴포지션, 레이어, 효과에 대해 물어보세요";
  }

  async function sendPrompt() {
    if (state.busy) {
      return;
    }
    var prompt = els.promptInput.value.trim();
    if (!prompt) {
      return;
    }
    if (prompt === "/skills" || prompt === "/help") {
      els.promptInput.value = "";
      showSkillHelp();
      return;
    }
    if (prompt.charAt(0) === "/") {
      var command = prompt.split(/\s+/)[0];
      if (!findSkillCommand(command)) {
        addMessage("system error", "알 수 없는 스킬 명령입니다: " + command + "\n/skills 로 목록을 확인하세요.");
        return;
      }
      setMode("agent");
    }
    var codex = findAgent("codex");
    if (!codex || !codex.available) {
      addMessage("system error", "Codex CLI를 찾을 수 없습니다. 설정에서 CLI 경로를 확인하세요.");
      return;
    }
    if (!state.conversationId) {
      await newChat();
    }

    setBusy(true);
    els.promptInput.value = "";
    addMessage("user", prompt);
    state.assistantNode = null;
    state.liveStatusNode = null;
    state.liveStatusItems = [];
    updateLiveStatus("요청 준비 중");

    try {
      var aeContext = compactAeContextForRequest(await getAeContext());
      var run = await apiFetch("/api/runs", {
        method: "POST",
        body: JSON.stringify({
          provider: "codex",
          mode: state.mode,
          conversationId: state.conversationId,
          model: els.modelInput.value.trim(),
          sandbox: els.sandboxInput.value,
          prompt: prompt,
          aeContext: aeContext
        })
      }, START_RUN_TIMEOUT_MS);
      state.currentRunId = run.runId;
      openRunEvents(run.runId);
    } catch (error) {
      setBusy(false);
      addMessage("system error", "실행을 시작하지 못했습니다: " + errorMessage(error));
    }
  }

  function openRunEvents(runId) {
    if (state.eventSource) {
      state.eventSource.close();
    }
    state.eventSource = new EventSource(BRIDGE_ORIGIN + "/api/runs/" + encodeURIComponent(runId) + "/events?token=" + encodeURIComponent(state.token));
    state.eventSource.onmessage = function (event) {
      handleRunEvent(JSON.parse(event.data));
    };
    state.eventSource.onerror = function () {
      if (state.busy) {
        setBridgeStatus("실행 스트림이 끊겼습니다.");
        updateLiveStatus("실행 스트림 연결이 끊겼습니다.");
      }
    };
  }

  async function handleRunEvent(event) {
    if (event.type === "status") {
      var statusText = formatRunStatus(event);
      setBridgeStatus(statusText);
      updateLiveStatus(statusText);
      return;
    }
    if (event.type === "text_delta") {
      appendAssistantDelta(event.delta || "");
      return;
    }
    if (event.type === "tool_delta") {
      updateToolStatus(event.delta || "");
      return;
    }
    if (event.type === "action_preview") {
      await applyActionPreview(event.output);
      return;
    }
    if (event.type === "error") {
      updateLiveStatus("오류: " + (event.message || "실행 오류가 발생했습니다."));
      addMessage("system error", event.message || "실행 오류가 발생했습니다.");
      return;
    }
    if (event.type === "end") {
      updateLiveStatus(event.status === "completed" ? "완료" : "종료: " + (event.status || "unknown"));
      setBusy(false);
      if (state.eventSource) {
        state.eventSource.close();
        state.eventSource = null;
      }
      state.currentRunId = "";
      state.liveStatusNode = null;
      state.liveStatusItems = [];
      await refreshConversationList(state.conversationId);
      setBridgeStatus("브릿지 연결됨.");
    }
  }

  async function applyActionPreview(output) {
    if (!output || !output.actions || !output.actions.length) {
      addMessage("system", "에이전트가 실행할 편집 액션을 반환하지 않았습니다.");
      return;
    }
    updateLiveStatus("편집 액션 " + output.actions.length + "개 적용 중");
    addMessage("system", "안전 편집 액션 " + output.actions.length + "개를 적용합니다...");
    try {
      var result = await applyAeActions(output);
      if (result && result.ok) {
        var failedCount = result.data && result.data.failed ? result.data.failed : 0;
        var appliedCount = result.data && result.data.applied ? result.data.applied : 0;
        var summary = failedCount
          ? "편집 액션 적용 완료: " + appliedCount + "개, 실패 " + failedCount + "개"
          : "편집 액션 적용 완료: " + appliedCount + "개";
        addMessage(failedCount ? "system error" : "system", summary);
        if (failedCount && result.data.errors && result.data.errors.length) {
          addMessage("system error", formatActionErrors(result.data.errors));
        }
        updateLiveStatus(summary);
        await postActionResult({ ok: failedCount === 0, result: result.data, error: failedCount ? summary : "" });
      } else {
        var message = result && result.error ? result.error : "알 수 없는 오류";
        addMessage("system error", "편집 액션 실패: " + message);
        updateLiveStatus("편집 액션 실패: " + message);
        await postActionResult({ ok: false, error: message });
      }
    } catch (error) {
      addMessage("system error", "편집 액션 실패: " + errorMessage(error));
      updateLiveStatus("편집 액션 실패: " + errorMessage(error));
      await postActionResult({ ok: false, error: errorMessage(error) });
    }
  }

  function formatActionErrors(errors) {
    var lines = ["실패한 편집 액션:"];
    var limit = Math.min(errors.length, 5);
    var i;
    var item;
    var index;
    for (i = 0; i < limit; i += 1) {
      item = errors[i] || {};
      index = Number(item.index);
      lines.push("#" + (isNaN(index) ? "?" : index + 1) + " " + (item.type || "action") + ": " + (item.error || "unknown error"));
    }
    if (errors.length > limit) {
      lines.push("외 " + (errors.length - limit) + "개 오류");
    }
    return lines.join("\n");
  }

  async function postActionResult(payload) {
    if (!state.currentRunId) {
      return;
    }
    try {
      await apiFetch("/api/runs/" + encodeURIComponent(state.currentRunId) + "/action-result", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    } catch (_) {}
  }

  async function cancelRun() {
    if (!state.currentRunId) {
      return;
    }
    try {
      await apiFetch("/api/runs/" + encodeURIComponent(state.currentRunId) + "/cancel", { method: "POST" });
    } catch (error) {
      addMessage("system error", "중지 실패: " + errorMessage(error));
    }
  }

  function getAeContext() {
    return evalHost("AEAgent.getContext()", HOST_CONTEXT_TIMEOUT_MS).then(function (raw) {
      try {
        var result = JSON.parse(raw);
        if (result && result.ok) {
          return result.data;
        }
        return { error: result && result.error ? result.error : "호스트 컨텍스트를 가져올 수 없습니다." };
      } catch (error) {
        return { error: "호스트 컨텍스트 파싱 실패: " + errorMessage(error) };
      }
    });
  }

  function compactAeContextForRequest(context) {
    var compact;
    try {
      if (JSON.stringify(context || {}).length <= MAX_CONTEXT_BODY_CHARS) {
        return context;
      }
    } catch (_) {
      return { error: "호스트 컨텍스트를 직렬화할 수 없습니다." };
    }
    compact = compactAeContext(context || {});
    try {
      if (JSON.stringify(compact).length <= MAX_CONTEXT_BODY_CHARS) {
        return compact;
      }
    } catch (_) {}
    return hardCompactAeContext(context || {});
  }

  function compactAeContext(context) {
    return {
      hasProject: context.hasProject,
      projectName: context.projectName,
      projectPath: context.projectPath,
      numItems: context.numItems,
      activeComp: context.activeComp || null,
      compCount: context.compCount,
      footageCount: context.footageCount,
      folderCount: context.folderCount,
      contextCompactedForRequest: true,
      comps: mapArray(context.comps, function (comp) {
        return {
          index: comp.index,
          name: comp.name,
          width: comp.width,
          height: comp.height,
          pixelAspect: comp.pixelAspect,
          duration: comp.duration,
          frameRate: comp.frameRate,
          bgColor: comp.bgColor || null,
          workAreaStart: comp.workAreaStart,
          workAreaDuration: comp.workAreaDuration,
          displayStartTime: comp.displayStartTime,
          numLayers: comp.numLayers,
          selectedLayerIndexes: comp.selectedLayerIndexes || [],
          layers: mapArray(comp.layers, compactLayerForRequest)
        };
      }),
      footage: mapArray(context.footage, function (item) {
        return {
          index: item.index,
          name: item.name,
          typeName: item.typeName,
          width: item.width,
          height: item.height,
          duration: item.duration
        };
      }),
      folders: context.folders || []
    };
  }

  function compactLayerForRequest(layer) {
    return {
      index: layer.index,
      name: layer.name,
      matchName: layer.matchName,
      typeName: layer.typeName,
      selected: !!layer.selected,
      enabled: layer.enabled !== false,
      nullLayer: !!layer.nullLayer,
      parent: layer.parent || null,
      inPoint: layer.inPoint,
      outPoint: layer.outPoint,
      transform: layer.transform || {},
      source: layer.source ? {
        name: layer.source.name,
        typeName: layer.source.typeName,
        width: layer.source.width,
        height: layer.source.height,
        duration: layer.source.duration
      } : null,
      text: layer.text ? {
        text: String(layer.text.text || "").slice(0, 160),
        font: layer.text.font || "",
        fontSize: layer.text.fontSize,
        fillColor: layer.text.fillColor || null
      } : null,
      effects: mapArray(layer.effects, function (effect) {
        return {
          index: effect.index,
          name: effect.name,
          matchName: effect.matchName,
          enabled: effect.enabled !== false
        };
      }),
      maskCount: layer.maskCount || 0
    };
  }

  function hardCompactAeContext(context) {
    return {
      hasProject: context.hasProject,
      projectName: context.projectName,
      projectPath: context.projectPath,
      numItems: context.numItems,
      activeComp: context.activeComp || null,
      compCount: context.compCount,
      footageCount: context.footageCount,
      folderCount: context.folderCount,
      contextHardCompactedForRequest: true,
      comps: mapArray(context.comps, function (comp) {
        return {
          index: comp.index,
          name: comp.name,
              width: comp.width,
              height: comp.height,
              pixelAspect: comp.pixelAspect,
              duration: comp.duration,
              frameRate: comp.frameRate,
              bgColor: comp.bgColor || null,
              workAreaStart: comp.workAreaStart,
              workAreaDuration: comp.workAreaDuration,
              displayStartTime: comp.displayStartTime,
              numLayers: comp.numLayers,
          selectedLayerIndexes: comp.selectedLayerIndexes || [],
          layers: mapArray(comp.layers, function (layer) {
            return {
              index: layer.index,
              name: layer.name,
              typeName: layer.typeName,
              parent: layer.parent || null,
              effects: mapArray(layer.effects, function (effect) {
                return effect.name || effect.matchName || "";
              })
            };
          })
        };
      })
    };
  }

  function mapArray(value, mapper) {
    var result = [];
    var i;
    if (!value || !value.length) {
      return result;
    }
    for (i = 0; i < value.length; i += 1) {
      result.push(mapper(value[i], i));
    }
    return result;
  }

  function applyAeActions(output) {
    var payload = JSON.stringify(output);
    return evalHost("AEAgent.applyActions(" + JSON.stringify(payload) + ")", HOST_ACTION_TIMEOUT_MS).then(function (raw) {
      return JSON.parse(raw);
    });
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

  async function apiFetch(path, options, timeoutMs) {
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var didTimeout = false;
    var timer = setTimeout(function () {
      didTimeout = true;
      if (controller) {
        controller.abort();
      }
      if (timeoutError) {
        timeoutError(new Error("브릿지 요청 시간이 초과되었습니다: " + path));
      }
    }, timeoutMs || DEFAULT_BRIDGE_TIMEOUT_MS);
    var timeoutError;
    var request = {
      method: options.method || "GET",
      body: options.body,
      headers: {
        "Content-Type": "application/json",
        "X-AE-Agent-Token": state.token
      }
    };
    if (controller) {
      request.signal = controller.signal;
    }
    try {
      var fetchPromise = fetch(BRIDGE_ORIGIN + path, request);
      var timeoutPromise = new Promise(function (_, reject) {
        timeoutError = reject;
      });
      var response = await Promise.race([fetchPromise, timeoutPromise]);
      var text = await response.text();
      var payload = text ? JSON.parse(text) : {};
      if (!response.ok) {
        throw new Error(payload.message || payload.error || "HTTP " + response.status);
      }
      return payload;
    } catch (error) {
      if (didTimeout) {
        throw new Error("브릿지 요청 시간이 초과되었습니다: " + path);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  function addMessage(role, content) {
    removeWelcome();
    var nodeEl = document.createElement("div");
    var className = role;
    if (role.indexOf("system") === 0) {
      className = role;
      if (role.indexOf("error") >= 0 && className.indexOf("error") < 0) {
        className += " error";
      }
    }
    nodeEl.className = "message " + className;
    nodeEl.textContent = content;
    els.messages.appendChild(nodeEl);
    scrollMessages();
    return nodeEl;
  }

  function appendAssistantDelta(delta) {
    removeWelcome();
    if (!state.assistantNode) {
      state.assistantNode = addMessage("assistant", "");
    }
    state.assistantNode.textContent += delta;
    scrollMessages();
  }

  function updateLiveStatus(text) {
    var clean = compactText(text);
    if (!clean) {
      return;
    }
    if (state.liveStatusItems.length && state.liveStatusItems[state.liveStatusItems.length - 1] === clean) {
      return;
    }
    state.liveStatusItems.push(clean);
    if (state.liveStatusItems.length > 5) {
      state.liveStatusItems.shift();
    }
    if (!state.liveStatusNode) {
      state.liveStatusNode = addMessage("system live-status", "");
    }
    state.liveStatusNode.textContent = "작업 중\n- " + state.liveStatusItems.join("\n- ");
    scrollMessages();
  }

  function updateToolStatus(delta) {
    var text = compactText(stripAnsi(delta));
    var lines;
    var last = "";
    var i;
    if (!text) {
      return;
    }
    lines = text.split("\n");
    for (i = lines.length - 1; i >= 0; i -= 1) {
      if (lines[i].replace(/\s+/g, "")) {
        last = lines[i];
        break;
      }
    }
    if (!last || last.length > 220) {
      return;
    }
    updateLiveStatus(last);
  }

  function formatRunStatus(event) {
    var label = localizeRunLabel(event.label || "");
    var detail = compactText(event.detail || "");
    return label + (detail ? ": " + detail : "");
  }

  function localizeRunLabel(label) {
    var text = String(label || "");
    var key = text.toLowerCase();
    if (key === "starting codex") {
      return "Codex 시작 중";
    }
    if (key === "still running") {
      return "계속 작업 중";
    }
    if (key === "cancelling") {
      return "중지 중";
    }
    if (key === "skill selected") {
      return "스킬 적용";
    }
    if (key === "skill auto-selected") {
      return "스킬 자동 적용";
    }
    if (key.indexOf("turn") >= 0 && key.indexOf("start") >= 0) {
      return "요청 처리 시작";
    }
    if (key.indexOf("task") >= 0 && key.indexOf("complete") >= 0) {
      return "작업 정리 중";
    }
    if (key.indexOf("tool") >= 0 || key.indexOf("exec") >= 0 || key.indexOf("command") >= 0) {
      return "도구 실행 중";
    }
    if (key.indexOf("reason") >= 0 || key.indexOf("think") >= 0) {
      return "응답 구성 중";
    }
    return text || "작업 중";
  }

  function stripAnsi(value) {
    return String(value || "").replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, "");
  }

  function compactText(value) {
    return String(value || "").replace(/\r/g, "\n").replace(/[ \t]+/g, " ").replace(/\n\s+/g, "\n").trim();
  }

  function removeWelcome() {
    var welcome = els.messages.querySelector(".welcome");
    if (welcome) {
      welcome.parentNode.removeChild(welcome);
    }
  }

  function scrollMessages() {
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function setBusy(value) {
    state.busy = value;
    els.sendButton.disabled = value;
    els.stopButton.classList.toggle("hidden", !value);
    renderHistoryControls();
  }

  function setBridgeStatus(text) {
    els.bridgeStatus.textContent = text;
  }

  function setBridgeStatusSafe(text) {
    if (els.bridgeStatus) {
      els.bridgeStatus.textContent = text;
    }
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

