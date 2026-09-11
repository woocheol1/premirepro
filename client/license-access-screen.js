(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root && root.document) {
    root.TFAgentLicenseAccessScreen = api.create({
      document: root.document,
      onExpired: function (status) { root.dispatchEvent(new root.CustomEvent("tf-agent:license-status", { detail: status })); }
    });
    root.addEventListener("tf-agent:license-required", function (event) {
      root.TFAgentLicenseAccessScreen.render(event.detail || { state: "SERVICE_ERROR", allowed: false });
    });
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function create(options) {
    var documentRef = options.document;
    var deadlineTimer = null;
    var successTimer = null;
    var successReady = false;
    var latestStatus = null;
    var recoveryTargets = [];
    var recoveryBound = false;
    var cancelIds = ["cancelAutoEditAnalysisButton", "stopAutoEditApplyButton", "cancelVideoAnalysisButton", "cancelSubtitleGenerationButton", "cancelSilenceScanButton", "cancelSubtitleTimelineSrtWaitButton"];
    var setTimer = options.setTimeout || setTimeout;
    var clearTimer = options.clearTimeout || clearTimeout;
    var now = options.now || Date.now;

    function render(status) {
      var screen = documentRef.getElementById("licenseAccessScreen");
      if (!screen) { return; }
      var form = documentRef.getElementById("licenseSettingsRoot");
      var active = status && (status.state === "ACTIVE_ONLINE" || status.state === "ACTIVE_OFFLINE");
      var allowed = !!(active && status.allowed === true);
      var expiresAt = status && status.expiresAt ? Date.parse(status.expiresAt) : Infinity;
      var offlineEnds = Date.parse(status && status.offlineGraceEndsAt);
      var deadline = status && status.state === "ACTIVE_OFFLINE" ? Math.min(expiresAt, offlineEnds) : expiresAt;
      if (Number.isNaN(deadline) || deadline <= now()) { allowed = false; }
      latestStatus = status;
      var title = documentRef.getElementById("licenseAccessTitle");
      var formHost = documentRef.getElementById("licenseAccessFormHost");
      var intro = documentRef.getElementById("licenseAccessIntro");
      if (!allowed) {
        if (successTimer !== null) { clearTimer(successTimer); successTimer = null; }
        successReady = false;
        title.textContent = "TF agent 계정 연결";
        if (formHost) { formHost.hidden = false; }
        if (intro) { intro.textContent = "사이트에서 로그인한 뒤 이 PC를 인증하면 편집 도구를 사용할 수 있습니다."; }
      } else if (documentRef.body.dataset.licenseAccess === "locked" && !successReady) {
        title.textContent = "인증 완료";
        if (intro) { intro.textContent = "잠시 후 편집 도구가 열립니다."; }
        if (formHost) { formHost.hidden = true; }
        if (successTimer === null) {
          successTimer = setTimer(function () {
            successTimer = null;
            successReady = true;
            render(latestStatus);
          }, 2000);
        }
        return;
      }
      if (deadlineTimer !== null) { clearTimer(deadlineTimer); deadlineTimer = null; }
      var target = documentRef.getElementById(allowed ? "settingsAccountPanel" : "licenseAccessFormHost");
      var wasLocked = documentRef.body.dataset.licenseAccess === "locked";
      var stopButton = documentRef.getElementById("licenseStopTasksButton");
      if (!allowed && !wasLocked) {
        recoveryTargets = cancelIds.map(function (id) { return documentRef.getElementById(id); }).filter(function (button) {
          return button && !button.hidden && !button.disabled && button.getClientRects().length > 0;
        });
      }
      if (stopButton) {
        stopButton.hidden = allowed || recoveryTargets.length === 0;
        if (!recoveryBound) {
          recoveryBound = true;
          stopButton.addEventListener("click", function () {
            recoveryTargets.forEach(function (button) { if (!button.hidden && !button.disabled) { button.click(); } });
            recoveryTargets = [];
            stopButton.hidden = true;
          });
        }
      }
      if (form && target && form.parentNode !== target) { target.appendChild(form); }
      documentRef.body.dataset.licenseAccess = allowed ? "allowed" : "locked";
      screen.hidden = allowed;
      if (!allowed && !wasLocked) { documentRef.getElementById("licenseAccessTitle").focus(); }
      if (allowed && wasLocked) {
        var settings = documentRef.getElementById("settingsPanel");
        if (settings) { settings.classList.remove("open"); }
        var navigation = documentRef.getElementById("settingsButton");
        if (navigation) { navigation.focus(); }
      }
      if (allowed && Number.isFinite(deadline)) {
        deadlineTimer = setTimer(function () {
          if (deadline > now()) { render(status); return; }
          var expired = { state: expiresAt <= now() ? "EXPIRED" : "OFFLINE_EXPIRED", allowed: false, enforcementEnabled: true };
          render(expired);
          if (options.onExpired) { options.onExpired(expired); }
        }, Math.min(deadline - now() + 1, 2147483647));
      }
    }
    return Object.freeze({ render: render });
  }
  return Object.freeze({ create: create });
});
