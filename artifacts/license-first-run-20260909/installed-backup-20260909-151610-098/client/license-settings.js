(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (root) { root.TFAgentLicenseSettings = api; }
  if (typeof module === "object" && module.exports) { module.exports = api; }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  var STATE_LABELS = Object.freeze({
    BOOTING: "확인 중",
    BACKEND_UNCONFIGURED: "서버 준비 중",
    UNLINKED: "연결 안 됨",
    PAIRING: "연결 중",
    ACTIVE_ONLINE: "온라인 연결됨",
    ACTIVE_OFFLINE: "오프라인 임시 사용",
    ENTITLEMENT_REQUIRED: "이용 권한 필요",
    NOT_STARTED: "이용 시작 전",
    EXPIRED: "이용 기간 만료",
    SUSPENDED: "이용 중지",
    REVOKED: "기기 연결 해제",
    DEVICE_LIMIT: "PC 한도 도달",
    REPLACEMENT_LIMIT: "교체 한도 도달",
    SESSION_EXPIRED: "세션 만료",
    OFFLINE_EXPIRED: "오프라인 기간 만료",
    CLOCK_INVALID: "시스템 시간 확인 필요",
    SECURE_STORAGE_UNAVAILABLE: "보안 저장소 사용 불가",
    SERVICE_ERROR: "확인 실패"
  });

  function defaultFormatDate(value) {
    if (!value) { return "-"; }
    try {
      return new Intl.DateTimeFormat(
        root && root.TFAgentI18n ? root.TFAgentI18n.getLocale() : "ko",
        { dateStyle: "medium", timeStyle: "short" }
      ).format(new Date(value));
    } catch (_) { return String(value); }
  }

  function createController(options) {
    var deps = options || {};
    var documentRef = deps.document || (root && root.document);
    var request = deps.request || function (pathname, requestOptions) {
      return root.TFAgentLicenseBridge.request(pathname, requestOptions);
    };
    var confirmRef = deps.confirm || (root && root.confirm);
    var openExternal = deps.openExternal || function (url) {
      if (root && root.cep && root.cep.util && typeof root.cep.util.openURLInDefaultBrowser === "function") {
        root.cep.util.openURLInDefaultBrowser(url);
      }
    };
    var addWindowListener = deps.addWindowListener || function (name, handler) {
      if (root && root.addEventListener) { root.addEventListener(name, handler); }
    };
    var translate = deps.translate || function (key, fallback) {
      if (root && root.TFAgentI18n && typeof root.TFAgentI18n.translate === "function") {
        var translated = root.TFAgentI18n.translate(key);
        return translated === key ? fallback : translated;
      }
      return fallback;
    };
    var formatDate = deps.formatDate || defaultFormatDate;
    var elements = {};
    var currentStatus = null;
    var busy = false;
    var initialized = false;

    function element(id) { return documentRef.getElementById(id); }

    function collectElements() {
      [
        "licenseSettingsRoot",
        "licenseStateBadge",
        "licenseStateTitle",
        "licenseStateMessage",
        "licensePairingForm",
        "licensePairingCodeInput",
        "licenseDeviceNameInput",
        "licensePairButton",
        "licenseRefreshButton",
        "licenseDisconnectButton",
        "licenseMetadata",
        "licenseExpiresAt",
        "licenseLastVerifiedAt",
        "licenseOfflineGraceEndsAt",
        "licenseSettingsStatus",
        "licenseOpenAccountButton",
        "licenseManageDevicesButton"
      ].forEach(function (id) { elements[id] = element(id); });
    }

    function setBusy(nextBusy) {
      busy = !!nextBusy;
      [elements.licensePairButton, elements.licenseRefreshButton, elements.licenseDisconnectButton]
        .forEach(function (button) { if (button) { button.disabled = busy; } });
      if (elements.licenseSettingsRoot) {
        elements.licenseSettingsRoot.setAttribute("aria-busy", busy ? "true" : "false");
      }
    }

    function stateLabel(state) {
      var fallback = STATE_LABELS[state] || STATE_LABELS.SERVICE_ERROR;
      return translate("settings.license.state." + state, fallback);
    }

    function render(status) {
      var value = status && typeof status === "object" ? status : { state: "SERVICE_ERROR" };
      var state = STATE_LABELS[value.state] ? value.state : "SERVICE_ERROR";
      var connected = state === "ACTIVE_ONLINE" || state === "ACTIVE_OFFLINE";
      var becameLocked = value.enforcementEnabled !== false && !connected &&
        (!currentStatus || currentStatus.state !== state);
      currentStatus = value;
      if (elements.licenseSettingsRoot) {
        elements.licenseSettingsRoot.dataset.state = state;
        elements.licenseSettingsRoot.dataset.enforcement = value.enforcementEnabled === true ? "on" : "off";
      }
      if (elements.licenseStateBadge) {
        elements.licenseStateBadge.dataset.state = state;
        elements.licenseStateBadge.textContent = stateLabel(state);
      }
      if (elements.licenseStateTitle) { elements.licenseStateTitle.textContent = stateLabel(state); }
      if (elements.licenseStateMessage) {
        elements.licenseStateMessage.textContent = translate(
          "settings.license.message." + state,
          value.message || (state === "BACKEND_UNCONFIGURED" ? "라이선스 서버 연결을 준비 중입니다." : "라이선스 상태를 확인하세요.")
        );
      }
      if (elements.licenseDeviceNameInput && value.deviceName && !connected) {
        elements.licenseDeviceNameInput.value = value.deviceName;
      }
      if (elements.licensePairingForm) { elements.licensePairingForm.hidden = false; }
      if (elements.licenseMetadata) { elements.licenseMetadata.hidden = !connected; }
      if (elements.licenseExpiresAt) { elements.licenseExpiresAt.textContent = formatDate(value.expiresAt); }
      if (elements.licenseLastVerifiedAt) { elements.licenseLastVerifiedAt.textContent = formatDate(value.lastVerifiedAt); }
      if (elements.licenseOfflineGraceEndsAt) { elements.licenseOfflineGraceEndsAt.textContent = formatDate(value.offlineGraceEndsAt); }
      if (elements.licenseRefreshButton) { elements.licenseRefreshButton.hidden = !value.backendConfigured; }
      if (elements.licenseDisconnectButton) { elements.licenseDisconnectButton.hidden = !connected; }
      if (elements.licenseOpenAccountButton) { elements.licenseOpenAccountButton.hidden = !value.accountUrl; }
      if (elements.licenseManageDevicesButton) { elements.licenseManageDevicesButton.hidden = !value.deviceManagementUrl; }
      if (elements.licenseSettingsStatus) {
        elements.licenseSettingsStatus.textContent = value.enforcementEnabled === true
          ? translate("settings.license.enforcement.on", "라이선스 확인이 유료 기능 실행에 적용됩니다.")
          : translate("settings.license.enforcement.off", "현재 준비 단계에서는 기존 기능을 잠그지 않습니다.");
      }
      setBusy(busy);
      if (becameLocked && root && root.dispatchEvent && root.CustomEvent) {
        root.dispatchEvent(new root.CustomEvent("tf-agent:license-required", { detail: value }));
      }
      return value;
    }

    function statusFromError(error) {
      if (error && error.licenseStatus) { return error.licenseStatus; }
      var code = error && error.code ? error.code : "LICENSE_SERVICE_ERROR";
      return {
        state: code === "LICENSE_BACKEND_UNCONFIGURED" ? "BACKEND_UNCONFIGURED" : "SERVICE_ERROR",
        backendConfigured: code !== "LICENSE_BACKEND_UNCONFIGURED",
        enforcementEnabled: true,
        allowed: false,
        accountUrl: currentStatus && currentStatus.accountUrl,
        deviceManagementUrl: currentStatus && currentStatus.deviceManagementUrl,
        message: error && error.message ? error.message : "라이선스 상태를 확인하지 못했습니다."
      };
    }

    async function loadStatus() {
      setBusy(true);
      try {
        var response = await request("/api/license/status", { method: "GET" });
        return render(response.status);
      } catch (error) {
        return render(statusFromError(error));
      } finally { setBusy(false); }
    }

    async function pair() {
      if (busy) { return null; }
      var code = elements.licensePairingCodeInput ? elements.licensePairingCodeInput.value.trim() : "";
      var deviceName = elements.licenseDeviceNameInput ? elements.licenseDeviceNameInput.value.trim() : "";
      if (!code) {
        if (elements.licenseSettingsStatus) {
          elements.licenseSettingsStatus.textContent = translate("settings.license.codeRequired", "연결 코드를 입력하세요.");
        }
        return null;
      }
      setBusy(true);
      try {
        var response = await request("/api/license/pair", {
          method: "POST",
          body: { pairingCode: code, deviceName: deviceName }
        });
        return render(response.status);
      } catch (error) {
        return render(statusFromError(error));
      } finally {
        code = "";
        if (elements.licensePairingCodeInput) { elements.licensePairingCodeInput.value = ""; }
        setBusy(false);
      }
    }

    async function verify() {
      if (busy) { return currentStatus; }
      setBusy(true);
      try {
        var response = await request("/api/license/verify", { method: "POST" });
        return render(response.status);
      } catch (error) { return render(statusFromError(error)); }
      finally { setBusy(false); }
    }

    async function disconnect() {
      if (busy) { return null; }
      if (confirmRef && !confirmRef(translate("settings.license.disconnectConfirm", "이 PC의 저장된 연결을 해제할까요? 웹의 등록 기기는 유지됩니다. 기기 슬롯을 비우려면 웹에서 기기 관리를 사용하세요."))) {
        return null;
      }
      setBusy(true);
      try {
        var response = await request("/api/license/disconnect", { method: "POST" });
        return render(response.status);
      } catch (error) { return render(statusFromError(error)); }
      finally { setBusy(false); }
    }

    function bind(target, name, handler) {
      if (target && target.addEventListener) { target.addEventListener(name, handler); }
    }

    async function initialize() {
      if (!initialized) {
        initialized = true;
        collectElements();
        bind(elements.licensePairingForm, "submit", function (event) {
          if (event && event.preventDefault) { event.preventDefault(); }
          void pair();
        });
        bind(elements.licenseRefreshButton, "click", function () { void verify(); });
        bind(elements.licenseDisconnectButton, "click", function () { void disconnect(); });
        bind(elements.licenseOpenAccountButton, "click", function () {
          if (currentStatus && currentStatus.accountUrl) { openExternal(currentStatus.accountUrl); }
        });
        bind(elements.licenseManageDevicesButton, "click", function () {
          if (currentStatus && currentStatus.deviceManagementUrl) { openExternal(currentStatus.deviceManagementUrl); }
        });
        addWindowListener("tf-agent:settings-opened", function () { void loadStatus(); });
        addWindowListener("tf-agent:license-status", function (event) { if (event.detail) { render(event.detail); } });
        addWindowListener("tf-agent-locale-change", function () { if (currentStatus) { render(currentStatus); } });
      }
      return loadStatus();
    }

    return Object.freeze({ initialize: initialize, render: render, pair: pair, verify: verify, disconnect: disconnect });
  }

  function autoInitialize() {
    var controller = createController({ document: root.document });
    function recheck() { if (!root.document.hidden) { void controller.verify(); } }
    controller.initialize().then(function () { void controller.verify(); });
    root.addEventListener("online", recheck);
    root.addEventListener("focus", recheck);
    root.document.addEventListener("visibilitychange", recheck);
    root.setInterval(recheck, 5 * 60 * 1000);
  }

  if (root && root.document) {
    if (root.document.readyState !== "complete") { root.document.addEventListener("DOMContentLoaded", function () { root.setTimeout(autoInitialize, 0); }); }
    else { autoInitialize(); }
  }

  return Object.freeze({ createController: createController });
});
