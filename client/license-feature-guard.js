(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root && root.document) {
    root.TFAgentLicenseFeatureGuard = api.create({
      request: function (path, options) { return root.TFAgentLicenseBridge.request(path, options); },
      onStatus: function (status) {
        root.dispatchEvent(new root.CustomEvent("tf-agent:license-status", { detail: status }));
      },
      onDenied: function (status) {
        root.dispatchEvent(new root.CustomEvent("tf-agent:license-required", { detail: status }));
        if (!root.document.getElementById("licenseSettingsRoot") && typeof root.CSInterface === "function") {
          try { new root.CSInterface().requestOpenExtension("com.dnal.premiereagent.panel", ""); } catch (_) {}
        }
      }
    });
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  // Navigation, inspection and transaction recovery remain usable after a license expires.
  var FREE_HOST_CALLS = Object.freeze([
    "ping", "getContext", "getTimelineInventory", "chooseLibraryFolder",
    "inspectMaskToMotionTarget", "inspectSilenceClipSelection", "inspectSilenceRemovalTransaction",
    "inspectZoomInTarget", "listMaskToMotionLayerTargets", "listMulticamSequence", "listPremiereEffects",
    "listProjectMedia", "listProjectSequences", "listSilenceTargets", "listSubtitleRanges",
    "openProjectSequence", "previewPremiereEffectTargets", "previewUtilityChapterMarkers",
    "previewUtilityFolderOrganization", "readSequenceCaptions", "resolveSilenceClipSelection",
    "resolveSilenceTargets", "resolveSubtitleRange", "scanUtilityCaptionMarkers",
    "scanUtilityProjectLibrary", "scanUtilitySubtitleRemovalClips", "seekTimeline",
    "selectProjectMediaItem", "confirmProjectMediaItemSelection", "setMaskToMotionTargetSelection",
    "setSilenceSelectionInOut", "setSubtitleSelectionInOut", "rollbackSilenceRemovalTransaction",
    "commitSilenceRemovalTransaction", "refreshSilenceRemovalTransaction", "retainSilenceRemovalTransaction",
    "inspectAutoEditTransaction", "rollbackAutoEditTransaction", "retryAutoEditCleanup", "finalizeAutoEditTransaction"
  ]);

  function create(options) {
    var deps = options || {};
    function publish(status) { if (deps.onStatus) { deps.onStatus(status); } }
    function deny(error) {
      var status = error && error.licenseStatus || {
        state: "SERVICE_ERROR", enforcementEnabled: true, allowed: false,
        message: error && error.message || "계정 연결을 확인한 뒤 다시 실행하세요."
      };
      publish(status);
      if (deps.onDenied) { deps.onDenied(status); }
      return error;
    }
    async function authorize() {
      try {
        var result = await deps.request("/api/license/authorize", { method: "POST" });
        if (!result || result.ok !== true || !result.status || result.status.allowed !== true) {
          var rejected = new Error(result && result.message || "계정 연결을 확인한 뒤 다시 실행하세요.");
          rejected.code = "LICENSE_REQUIRED";
          rejected.licenseStatus = result && result.status;
          throw rejected;
        }
        publish(result.status);
        return result.status;
      } catch (error) { throw deny(error); }
    }
    async function run(operation) { await authorize(); return operation(); }
    function host(name, operation) {
      return FREE_HOST_CALLS.indexOf(name) >= 0 ? operation() : run(operation);
    }
    return Object.freeze({ authorize: authorize, run: run, host: host });
  }
  return Object.freeze({ create: create });
});
