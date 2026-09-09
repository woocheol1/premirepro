"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");
const clientSource = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
const subtitleNgModel = require(path.join(repoRoot, "client", "subtitle-ng-model.js"));
const subtitleCodexModel = require(path.join(repoRoot, "client", "subtitle-codex-model.js"));
const subtitleHistoryModel = require(path.join(repoRoot, "client", "subtitle-history-model.js"));
const subtitleReferenceModel = require(path.join(repoRoot, "client", "subtitle-reference-model.js"));

const FIXED_NOW = "2026-08-10T19:40:44.000Z";
const REF_SECRET_SENTINEL = "REF_SECRET_SENTINEL";
const RUN_DIR = "C:\\Temp\\premiere-agent-subtitle-baseline\\run-fixed";
const AUDIO_PATH = "C:\\Temp\\premiere-agent-subtitle-baseline\\audio.wav";
const SOURCE_SRT_PATH = RUN_DIR + "\\source.srt";
const SOURCE_JSON_PATH = RUN_DIR + "\\source.json";
const RUNNER_MODES = Object.freeze({
  MANAGED_WORKER: "managed-worker",
  DIRECT_CLI: "direct-cli"
});
const EXPECTED_TRANSCRIBE_TIMEOUT_MS = 90 * 60 * 1000;
const EXPECTED_TRANSCRIBE_HARD_TIMEOUT_MS = 3 * 60 * 60 * 1000;
const FIXTURE_MUTATION = String(process.env.BASELINE_FIXTURE_MUTATION || "");

const RAW_SRT = [
  "1",
  "00:00:00,000 --> 00:00:02,000",
  "Alpha first line.",
  "",
  "2",
  "00:00:02,200 --> 00:00:04,000",
  "Beta second line.",
  "",
  "3",
  "00:00:04,300 --> 00:00:06,000",
  "Gamma final line.",
  ""
].join("\n");

const RAW_JSON = JSON.stringify({
  segments: [
    {
      start: 0,
      end: 2,
      text: "Alpha first line.",
      words: [
        { word: "Alpha", start: 0, end: 0.7 },
        { word: "first", start: 0.8, end: 1.3 },
        { word: "line.", start: 1.4, end: 2 }
      ]
    },
    {
      start: 2.2,
      end: 4,
      text: "Beta second line.",
      words: [
        { word: "Beta", start: 2.2, end: 2.8 },
        { word: "second", start: 2.9, end: 3.5 },
        { word: "line.", start: 3.6, end: 4 }
      ]
    },
    {
      start: 4.3,
      end: 6,
      text: "Gamma final line.",
      words: [
        { word: "Gamma", start: 4.3, end: 4.9 },
        { word: "final", start: 5, end: 5.5 },
        { word: "line.", start: 5.6, end: 6 }
      ]
    }
  ]
});

const VALID_REFERENCE = "Alpha first line. Beta second lane. Gamma final line.";
const LOW_COVERAGE_REFERENCE = "Unrelated reference words remain completely outside the audio transcript.";
const AUDIO_ONLY_WARNING = "참고 스크립트 분석을 건너뛰고 음성 인식 결과를 유지합니다.";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function fixedDateClass(iso) {
  const NativeDate = Date;
  return class FixedDate extends NativeDate {
    constructor(value) {
      super(arguments.length ? value : iso);
    }

    static now() {
      return NativeDate.parse(iso);
    }
  };
}

function extractFunction(source, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(
    "(?:async\\s+)?function\\s+" + escapedName + "\\s*\\([^\\r\\n]*\\)\\s*\\{[\\s\\S]*?\\r?\\n  \\}"
  ));
  assert.ok(match, `source function ${name} is missing`);
  return match[0];
}

function extractVariable(source, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp("^\\s*var\\s+" + escapedName + "\\s*=.*;$", "m"));
  assert.ok(match, `source variable ${name} is missing`);
  return match[0].trim();
}

function makeInput(value, checked) {
  return {
    value,
    checked: checked !== false,
    min: "8",
    max: "120",
    getAttribute(name) {
      return name === "data-subtitle-punctuation" ? value : "";
    }
  };
}

function makeElements(referenceText, capture) {
  let referenceEnabled = false;
  let referenceValue = String(referenceText || "");
  const referenceEnabledInput = {
    disabled: false,
    get checked() {
      capture.referenceEnabledReads += 1;
      return referenceEnabled;
    },
    set checked(value) {
      capture.referenceEnabledWrites += 1;
      referenceEnabled = value === true;
    },
    setAttribute() {}
  };
  const referenceScriptInput = {
    disabled: true,
    get value() {
      capture.referenceTextReads += 1;
      return referenceValue;
    },
    set value(value) {
      capture.referenceTextWrites += 1;
      referenceValue = String(value || "");
    }
  };
  capture.peekReferenceEnabled = () => referenceEnabled;
  capture.peekReferenceText = () => referenceValue;
  return {
    subtitleModelInput: makeInput("large-v3-turbo", true),
    subtitleLanguageInput: makeInput("ko", true),
    subtitleSplitModeInput: makeInput("semantic", true),
    subtitleMaxCharsInput: makeInput("42", true),
    subtitleFillGapsCheck: makeInput("", false),
    subtitleReviewFillGapsCheck: makeInput("", false),
    subtitleResultSummary: { textContent: "" },
    subtitleReferenceScriptEnabled: referenceEnabledInput,
    subtitleReferenceScriptInput: referenceScriptInput,
    subtitleReferenceScriptPanel: { hidden: true, setAttribute() {} },
    subtitleReferenceScriptHelp: { hidden: true },
    subtitleReferenceScriptCount: { hidden: true },
    subtitleReferenceScriptStatus: { hidden: true, textContent: "" },
    clearSubtitleReferenceScriptButton: { disabled: true }
  };
}

function makeTarget() {
  return {
    id: "selected-audio-target",
    mode: "selected",
    modeLabel: "Selected clip",
    title: "Baseline audio clip",
    selected: true,
    timelineStart: 10,
    timelineEnd: 16,
    duration: 6,
    sequenceKey: "sequence-key-1",
    sequenceID: "sequence-id-1",
    sequenceName: "Baseline sequence",
    selectedItemCount: 1,
    selectedClipName: "Baseline audio clip"
  };
}

function makeContext() {
  return {
    projectPath: "C:\\Projects\\Baseline\\baseline.prproj",
    projectName: "Baseline project",
    activeSequence: {
      id: "sequence-id-1",
      sequenceID: "sequence-id-1",
      sequenceKey: "sequence-key-1",
      name: "Baseline sequence"
    }
  };
}

function makeRunner(runnerMode) {
  if (runnerMode === RUNNER_MODES.MANAGED_WORKER) {
    return {
      kind: "managed",
      command: "C:\\Tools\\whisperx-managed.exe",
      args: ["--fixture", "managed-worker"],
      pythonCommand: "C:\\Tools\\python.exe"
    };
  }
  return {
    kind: "managed",
    command: "C:\\Tools\\whisperx-direct.exe",
    args: ["--fixture", "direct-cli"],
    pythonCommand: ""
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function makeSandbox(referenceText, runnerMode, behavior) {
  behavior = behavior || {};
  const runner = makeRunner(runnerMode);
  const punctuationInputs = [".", "?", "!", ","].map((value) => makeInput(value, true));
  const writes = [];
  const completion = {
    workerSucceeded: false,
    directCliSucceeded: false
  };
  const capture = {
    analyzerCalls: 0,
    analyzerMethods: [],
    workerRequests: [],
    cliInvocations: [],
    generatedSrtLookups: [],
    executionEvents: [],
    pipelineEvents: [],
    stages: [],
    statuses: [],
    codexPrompts: [],
    writes,
    saveCalls: 0,
    savedHistoryRecord: null,
    historyIndexWrites: [],
    referenceEnabledReads: 0,
    referenceEnabledWrites: 0,
    referenceTextReads: 0,
    referenceTextWrites: 0,
    referenceSnapshots: [],
    localStorageWrites: [],
    whisperxCalls: 0,
    runnerMode,
    completion
  };
  const fakeFs = {
    existsSync() {
      return true;
    },
    mkdirSync() {},
    writeFileSync(filePath, text, encoding) {
      writes.push({ path: String(filePath), text: String(text), encoding: String(encoding || "") });
    },
    readFileSync(filePath) {
      const file = String(filePath);
      if (/\.json$/i.test(file)) {
        return RAW_JSON;
      }
      return RAW_SRT;
    }
  };
  const state = {
    subtitleSplitSettings: clone(subtitleNgModel.DEFAULT_SPLIT_SETTINGS),
    subtitlePreviewVariant: "processed",
    subtitleCaptionVariant: "processed",
    subtitleCaptionMode: "korean",
    subtitleCorrectionLanguage: "ko",
    subtitleTranslationLanguage: "en",
    subtitleProjectKey: "",
    subtitleProjectContext: makeContext(),
    subtitleProcess: null,
    subtitleEngine: null,
    subtitleBusy: false,
    subtitleSourceBusy: false,
    subtitleEngineBusy: false,
    hostPremiere: true,
    activeTool: "subtitle",
    subtitleGenerationCancelToken: null
  };
  let subtitleResult = null;
  Object.defineProperty(state, "subtitleResult", {
    configurable: true,
    enumerable: true,
    get() {
      return subtitleResult;
    },
    set(value) {
      subtitleResult = value || null;
      capture.pipelineEvents.push(value ? "result:publish" : "result:clear");
    }
  });
  const els = makeElements(referenceText, capture);
  const referenceAnalyzer = new Proxy(subtitleReferenceModel, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof value !== "function") {
        return value;
      }
      return function () {
        capture.analyzerCalls += 1;
        capture.analyzerMethods.push(String(property));
        capture.pipelineEvents.push("analyzer:" + String(property));
        if (property === "alignReferenceToTranscript" && behavior.analysisStarted) {
          behavior.analysisStarted.resolve();
        }
        if (property === "alignReferenceToTranscript" && behavior.analyzerError) {
          throw behavior.analyzerError;
        }
        if (property === "alignReferenceToTranscript" && behavior.analysisGate) {
          const args = arguments;
          return behavior.analysisGate.promise.then(() => value.apply(target, args));
        }
        return value.apply(target, arguments);
      };
    }
  });
  const sandbox = {
    Array,
    Boolean,
    Date: fixedDateClass(FIXED_NOW),
    Error,
    JSON,
    Math,
    Number,
    Object,
    RegExp,
    String,
    URL,
    clearInterval,
    clearTimeout,
    console,
    crypto,
    document: {
      querySelectorAll() {
        return punctuationInputs;
      }
    },
    els,
    isFinite,
    node: {
      available: true,
      crypto,
      fs: fakeFs,
      path
    },
    process: {
      platform: "win32",
      env: {}
    },
    setInterval,
    setTimeout,
    clearImmediate,
    setImmediate,
    state,
    subtitleCodexModel,
    subtitleHistoryModel,
    subtitleNgModel,
    __behavior: behavior,
    __capture: capture,
    window: { TFAgentSubtitleReferenceModel: referenceAnalyzer, TFAgentLicenseFeatureGuard: require("../client/license-feature-guard").create({ request: async () => ({ ok: true, status: { allowed: true, state: "ACTIVE_ONLINE" } }) }) },
    runnerMode,
    runner
  };
  sandbox.localStorage = {
    getItem() {
      return null;
    },
    setItem(key, value) {
      capture.localStorageWrites.push({ key: String(key), value: String(value) });
    }
  };

  sandbox.startWhisperxWorker = function () {
    return { pid: 701, kill() {} };
  };
  sandbox.createSubtitleProgressPump = function () {
    return { update() {}, stop() {} };
  };
  sandbox.sendWhisperxWorkerRequest = async function (runner, request) {
    capture.executionEvents.push("managed-worker:start");
    if (FIXTURE_MUTATION === "worker-reference-leak") {
      request.reference = { enabled: false, text: REF_SECRET_SENTINEL };
    }
    capture.workerRequests.push(clone(request));
    completion.workerSucceeded = true;
    capture.executionEvents.push("managed-worker:complete");
    return { ok: true };
  };
  sandbox.newestGeneratedSrt = function () {
    capture.executionEvents.push("srt:lookup");
    capture.generatedSrtLookups.push({
      workerSucceeded: completion.workerSucceeded,
      directCliSucceeded: completion.directCliSucceeded
    });
    return completion.workerSucceeded || completion.directCliSucceeded ? RUN_DIR + "\\whisperx.srt" : "";
  };
  sandbox.newestGeneratedJson = function () {
    return SOURCE_JSON_PATH;
  };
  sandbox.findWhisperxRunner = function () {
    return runner;
  };
  sandbox.ensureManagedWhisperxRunner = function (runner) {
    return runner;
  };
  sandbox.detectWhisperxAccelerationAsync = async function () {
    return { device: "cuda", computeType: "float16" };
  };
  sandbox.whisperxWorkerScriptPath = function () {
    return runnerMode === RUNNER_MODES.MANAGED_WORKER ? "C:\\Tools\\whisperx-worker.py" : "";
  };
  sandbox.stopWhisperxWorker = function () {};
  sandbox.stopSubtitleProgressTimer = function () {};
  sandbox.killSubtitleGenerationProcessTree = function () {};
  sandbox.setSubtitleStatus = function (message) {
    capture.statuses.push(String(message || ""));
    capture.pipelineEvents.push("status:" + String(message || ""));
  };
  sandbox.setSubtitleBusy = function (busy) {
    state.subtitleBusy = busy === true;
  };
  sandbox.setSubtitleStage = function (stage, percent, title) {
    capture.stages.push({ stage: String(stage || ""), percent: Number(percent), title: String(title || "") });
    capture.pipelineEvents.push("stage:" + String(stage || ""));
  };
  sandbox.setSubtitleStagePanel = function () {};
  sandbox.hasSubtitleGenerationTarget = function () {
    return true;
  };
  sandbox.ensureFreshSubtitleTargetsForAction = async function () {
    return { target: makeTarget(), context: makeContext() };
  };
  sandbox.throwIfSubtitleGenerationCancelled = function (token) {
    if (token && token.cancelled) {
      const error = new Error("자막 생성을 중지했습니다.");
      error.code = "SUBTITLE_GENERATION_CANCELLED";
      throw error;
    }
  };
  sandbox.ensureSubtitleEngineReadyForGeneration = async function () {};
  sandbox.requireAudioAnalyzer = function () {};
  sandbox.resolveSubtitleTarget = async function (target) {
    return target;
  };
  sandbox.ensureSubtitleTargetMatchesActiveSequence = async function () {
    return makeContext();
  };
  sandbox.subtitleTargetMatchesCurrentSequence = function () {
    return true;
  };
  sandbox.renderSubtitleHistoryRecords = function () {};
  sandbox.uniqueSubtitleHistoryRunDir = function () {
    return RUN_DIR;
  };
  sandbox.createSubtitleRunDir = function () {
    return RUN_DIR;
  };
  sandbox.extractSubtitleRangeAudio = async function () {
    return AUDIO_PATH;
  };
  sandbox.targetTitle = function (target) {
    return target && target.title ? target.title : "Baseline audio clip";
  };
  sandbox.subtitleSplitSummary = function (settings, count) {
    return String((settings && settings.mode) || "semantic") + " / " + String(count || 0);
  };
  sandbox.removeReplacedSubtitleHistoryRun = function () {
    return "";
  };
  sandbox.writeSubtitleHistoryFile = function (runDir, fileName, text) {
    const targetPath = path.join(runDir, fileName);
    if (text) {
      writes.push({ path: targetPath, text: String(text) });
    }
    return targetPath;
  };
  sandbox.writeSubtitleHistoryVariantFiles = function (record) {
    return record;
  };
  sandbox.loadSubtitleHistoryRecords = function () {
    return { records: [], subtitleHistorySkipped: 0 };
  };
  sandbox.normalizeSubtitleHistoryRecord = function (record) {
    return record;
  };
  sandbox.subtitleHistoryRecordPath = function (record) {
    return path.join(String(record && (record.historyRunDir || record.runDir) || RUN_DIR), "record.json");
  };
  sandbox.writeSubtitleHistoryIndex = function (context, records) {
    capture.historyIndexWrites.push(clone(records || []));
    return path.join(RUN_DIR, "index.json");
  };
  sandbox.renderSubtitlePreviewForSelectedVariant = function () {};
  sandbox.renderSubtitleWordList = function () {};
  sandbox.refreshSubtitleNgCandidates = function () {};
  sandbox.refreshSubtitleProjectHistory = function () {};
  sandbox.addMessage = function () {};
  sandbox.prewarmWhisperxWorker = function () {};
  sandbox.isSubtitleGenerationCancelError = function (error) {
    return !!(error && error.code === "SUBTITLE_GENERATION_CANCELLED");
  };
  sandbox.isSubtitleSequenceChangedError = function (error) {
    return !!(error && error.subtitleSequenceChanged);
  };
  sandbox.subtitleGenerationErrorMessage = function (error) {
    return String(error && error.message ? error.message : error || "");
  };
  sandbox.progressPercentFromChunk = function () {
    return null;
  };
  sandbox.runProcess = async function (command, args, options) {
    capture.executionEvents.push("direct-cli:start");
    capture.cliInvocations.push({
      command: String(command),
      args: clone(args),
      cwd: options && options.cwd ? String(options.cwd) : "",
      env: options && options.env ? clone(options.env) : {}
    });
    assert.equal(options && options.softTimeoutMs, EXPECTED_TRANSCRIBE_TIMEOUT_MS);
    assert.equal(options && options.timeoutMs, EXPECTED_TRANSCRIBE_HARD_TIMEOUT_MS);
    if (options && typeof options.onChild === "function") {
      options.onChild({ pid: 702 });
    }
    if (options && typeof options.onDone === "function") {
      options.onDone();
    }
    completion.directCliSucceeded = true;
    capture.executionEvents.push("direct-cli:complete");
    return { stdout: "", stderr: "", code: 0 };
  };
  sandbox.updateSubtitleSplitSettingVisibility = function () {};
  sandbox.refreshSubtitleActionAvailability = function () {};
  sandbox.renderSubtitleReferenceSuggestions = function () {};
  sandbox.createSubtitleReferenceReviewState = function () { return null; };
  sandbox.subtitleCorrectionLanguageMeta = function () {
    return { id: "ko", label: "Korean" };
  };
  sandbox.setSubtitleCodexBusy = function () {};
  sandbox.setSubtitleCodexStage = function () {};
  sandbox.setSubtitleCodexStatus = function () {};
  sandbox.buildSubtitleCorrectionDiff = function () { return null; };
  sandbox.applySubtitleCodexVariant = function () {};
  sandbox.persistCurrentSubtitleHistoryRecord = function () {};
  sandbox.showSubtitleCorrectionDiffModal = function () {};
  sandbox.subtitleCodexErrorMessage = function (error) { return String(error && error.message ? error.message : error || ""); };
  sandbox.runSubtitleCodexTask = async function (prompt) {
    capture.codexPrompts.push(String(prompt || ""));
    return RAW_SRT;
  };

  const functionNames = [
    "trimText",
    "normalizePath",
    "isFiniteNumber",
    "normalizeSubtitleModel",
    "subtitlePunctuationInputs",
    "subtitleReferenceOwnerKey",
    "createSubtitleReferenceSessionState",
    "subtitleReferenceSessionForOwner",
    "invalidateSubtitleReferenceOwnerRun",
    "invalidateSubtitleReferenceRun",
    "captureSubtitleReferenceScriptInput",
    "restoreSubtitleReferenceScriptSession",
    "snapshotSubtitleReferenceRun",
    "normalizeSubtitleReferenceRunSnapshot",
    "analyzeReferenceRun",
    "publishSubtitleReferenceRunAnalysis",
    "throwIfSubtitleReferenceOwnerStale",
    "subtitleReferenceAnalysisWarningText",
    "setSubtitleReferenceAnalysisStatus",
    "subtitleCodexReferenceContextForCorrection",
    "subtitleCodexPromptEntries",
    "correctCurrentSubtitleWithCodex",
    "clearSubtitleReferenceScriptSessions",
    "syncSubtitleReferenceScriptUi",
    "clearSubtitleReferenceScript",
    "subtitleSequenceKeyFromParts",
    "subtitleSequenceNameFromParts",
    "normalizeSubtitleSequenceOption",
    "setSubtitleSelectedSequence",
    "currentSubtitleProgressValue",
    "cancelSubtitleGeneration",
    "cleanupSubtitleRuntimeState",
    "applySubtitleSplitControls",
    "subtitleSplitPayload",
    "subtitlePayload",
    "processedSubtitlePath",
    "writeProcessedSubtitleSrt",
    "readSubtitleText",
    "subtitleDisplayTimingBounds",
    "cloneSubtitleEntries",
    "ensureSubtitleVariants",
    "subtitleVariantHasEntries",
    "subtitleEntriesForVariant",
    "subtitlePreferredKoreanVariant",
    "normalizeSubtitleCaptionMode",
    "captionEntriesForImport",
    "subtitleCaptionTrackName",
    "captionActionsForImport",
    "normalizeProjectPathForKey",
    "subtitleProjectKeyFromContext",
    "subtitleHistoryDisplayTitle",
    "subtitleHistoryEntriesDuration",
    "subtitleHistoryDuration",
    "subtitleBackupPayload",
    "createSubtitleHistoryRecord",
    "saveSubtitleHistoryRecord",
    "applySubtitleReflowToResult",
    "assertGeneratedSubtitleResult",
    "generateSubtitleFromSelection",
    "runWhisperxWithWorker",
    "runWhisperx"
  ];
  const sourceFunctions = functionNames.map((name) => extractFunction(clientSource, name));
  const sourceVariables = [
    "SUBTITLE_TRANSCRIBE_TIMEOUT_MS",
    "SUBTITLE_ALLOWED_MODELS",
    "SUBTITLE_DEFAULT_MODEL",
    "SUBTITLE_TRANSCRIBE_HARD_TIMEOUT_MS",
    "subtitleReferenceSessionByOwner"
  ].map((name) => extractVariable(clientSource, name));
  const program = [
    sourceVariables.join("\n"),
    "var subtitleReferenceModel = window.TFAgentSubtitleReferenceModel || {};",
    "var whisperxWorkerPreparedKey = '';",
    "var whisperxWorkerProcess = null;",
    sourceFunctions.join("\n"),
    "var __originalRunWhisperx = runWhisperx;",
    "runWhisperx = async function (wavPath, options, runDir) { __capture.whisperxCalls += 1; __capture.pipelineEvents.push('whisperx:invoke'); if (__behavior.asrFailure) { throw __behavior.asrFailure; } return __originalRunWhisperx(wavPath, options, runDir); };",
    "var __originalApplySubtitleReflowToResult = applySubtitleReflowToResult;",
    "applySubtitleReflowToResult = function (result, split) { __capture.pipelineEvents.push('reflow'); return __originalApplySubtitleReflowToResult(result, split); };",
    "var __originalAssertGeneratedSubtitleResult = assertGeneratedSubtitleResult;",
    "assertGeneratedSubtitleResult = function (result) { __capture.pipelineEvents.push('assert'); return __originalAssertGeneratedSubtitleResult(result); };",
    "var __originalSnapshotSubtitleReferenceRun = snapshotSubtitleReferenceRun;",
    "snapshotSubtitleReferenceRun = function (cancelToken) { var snapshot = __originalSnapshotSubtitleReferenceRun(cancelToken); __capture.referenceSnapshots.push(snapshot); return snapshot; };",
    "var __originalSaveSubtitleHistoryRecord = saveSubtitleHistoryRecord;",
    "saveSubtitleHistoryRecord = function (record) { __capture.saveCalls += 1; __capture.pipelineEvents.push('history:save'); if (__behavior.historyFailure) { return null; } var saved = __originalSaveSubtitleHistoryRecord(record); __capture.savedHistoryRecord = saved ? JSON.parse(JSON.stringify(saved)) : null; return saved; };",
    "var __originalPublishSubtitleReferenceRunAnalysis = publishSubtitleReferenceRunAnalysis;",
    "publishSubtitleReferenceRunAnalysis = function (snapshot, analysis, result) { var published = __originalPublishSubtitleReferenceRunAnalysis(snapshot, analysis, result); __capture.pipelineEvents.push(published ? 'analysis:publish' : 'analysis:discard'); return published; };",
    "controllerApi = { subtitlePayload, generateSubtitleFromSelection, runWhisperxWithWorker, runWhisperx, applySubtitleReflowToResult, subtitleBackupPayload, createSubtitleHistoryRecord, saveSubtitleHistoryRecord, captionActionsForImport, syncSubtitleReferenceScriptUi, clearSubtitleReferenceScript, captureSubtitleReferenceScriptInput, restoreSubtitleReferenceScriptSession, snapshotSubtitleReferenceRun, normalizeSubtitleReferenceRunSnapshot, analyzeReferenceRun, publishSubtitleReferenceRunAnalysis, subtitleCodexReferenceContextForCorrection, correctCurrentSubtitleWithCodex, clearSubtitleReferenceScriptSessions, setSubtitleSelectedSequence, cancelSubtitleGeneration, cleanupSubtitleRuntimeState, sessionForOwner: function (ownerKey) { return subtitleReferenceSessionForOwner(ownerKey, false); }, sessionOwnerKeys: function () { return Object.keys(subtitleReferenceSessionByOwner).sort(); }, setWhisperxWorkerPreparedKey: function (key) { whisperxWorkerPreparedKey = key; } };"
  ].join("\n");
  vm.runInNewContext(program, sandbox, { filename: "client/index.js#subtitle-baseline-fixture" });

  return { sandbox, api: sandbox.controllerApi, capture, referenceText, runner, runnerMode };
}

async function runAudioOnlyFixture(referenceText, runnerMode) {
  const fixture = makeSandbox(referenceText, runnerMode);
  const { sandbox, api, capture, runner } = fixture;

  api.syncSubtitleReferenceScriptUi();
  assert.equal(capture.peekReferenceEnabled(), false);
  assert.equal(capture.peekReferenceText(), referenceText);
  assert.ok(capture.referenceEnabledReads >= 1, "the real UI sync seam must read the OFF checkbox");
  assert.equal(capture.referenceTextReads, 0, "OFF UI sync must not consume reference text");
  assert.equal(sandbox.els.subtitleReferenceScriptInput.disabled, true);
  sandbox.state.subtitleEngine = {
    whisperxRunner: runner,
    acceleration: { device: "cuda", computeType: "float16" }
  };
  if (runnerMode === RUNNER_MODES.MANAGED_WORKER) {
    api.setWhisperxWorkerPreparedKey("large-v3-turbo|ko");
  }

  const payload = api.subtitlePayload();
  await api.generateSubtitleFromSelection();
  const result = sandbox.state.subtitleResult;
  assert.ok(result, `generation should publish a result: ${capture.statuses.join(" | ")}`);
  const historyRecord = capture.savedHistoryRecord;
  const historyRecordWrites = capture.writes.filter((write) => /[\\/]record\.json$/i.test(write.path));
  const persistedHistoryPayload = historyRecordWrites.length === 1 ? JSON.parse(historyRecordWrites[0].text) : null;
  const captionPayload = api.captionActionsForImport(result);
  const backupPayload = api.subtitleBackupPayload(result);

  assert.equal(capture.referenceTextReads, 0, "OFF generation must not read the UI reference text");
  assert.equal(capture.analyzerCalls, 0, "OFF generation must not invoke the injected reference analyzer seam");
  assert.equal(capture.saveCalls, 1, "actual saveSubtitleHistoryRecord must run exactly once");
  assert.ok(historyRecord, "actual saveSubtitleHistoryRecord must return a record");
  assert.equal(historyRecordWrites.length, 1, "actual saveSubtitleHistoryRecord must serialize record.json exactly once");
  assert.ok(persistedHistoryPayload, "actual persisted history payload must be captured");
  assert.equal(capture.historyIndexWrites.length, 1, "history index must be written exactly once");
  assert.match(historyRecord.projectKey, /^project-[0-9a-f]{24}$/);
  assert.equal(historyRecord.sequenceOwnerKey, "id:sequence-id-1");
  assert.equal(historyRecord.historyRunDir, RUN_DIR);
  assert.match(historyRecord.recordPath, /\\record\.json$/);
  assert.equal(historyRecord.processedEntries.length, 3);
  assert.equal(persistedHistoryPayload.sequenceOwnerKey, "id:sequence-id-1");
  assert.equal(persistedHistoryPayload.projectKey, historyRecord.projectKey);
  assert.deepEqual(persistedHistoryPayload.processedEntries, historyRecord.processedEntries);
  assert.ok(capture.generatedSrtLookups.length >= 1, "generation must inspect SRT output after execution");
  assert.ok(capture.generatedSrtLookups.every((lookup) => runnerMode === RUNNER_MODES.MANAGED_WORKER
    ? lookup.workerSucceeded
    : lookup.directCliSucceeded), "SRT lookup must not fake recovery before the successful execution boundary");
  assert.ok(result.processedEntries.length >= 3, "fixture must publish processed captions");
  assert.ok(result.processedEntries.every((entry) => entry.end > entry.start), "processed timings must remain usable");
  assert.ok(captionPayload[0].captions.length === result.processedEntries.length, "caption payload count follows processed entries");
  if (runnerMode === RUNNER_MODES.MANAGED_WORKER) {
    assert.deepEqual(capture.executionEvents, ["managed-worker:start", "managed-worker:complete", "srt:lookup"]);
    assert.equal(capture.workerRequests.length, 1, "managed worker must be invoked exactly once");
    assert.ok(capture.workerRequests[0], "managed worker request must be present");
    assert.deepEqual(capture.workerRequests[0], {
      action: "transcribe",
      audioPath: AUDIO_PATH,
      outputDir: RUN_DIR,
      model: "large-v3-turbo",
      language: "ko",
      batchSize: 8
    });
    assert.equal(capture.cliInvocations.length, 0, "managed worker fixture must not invoke direct CLI");
  } else {
    assert.deepEqual(capture.executionEvents, ["direct-cli:start", "direct-cli:complete", "srt:lookup"]);
    assert.equal(capture.workerRequests.length, 0, "direct CLI fixture must not invoke managed worker");
    assert.equal(capture.cliInvocations.length, 1, "direct CLI must be invoked exactly once");
    assert.ok(capture.cliInvocations[0], "direct CLI invocation must be present");
    assert.equal(capture.cliInvocations[0].command, "C:\\Tools\\whisperx-direct.exe");
    assert.equal(capture.cliInvocations[0].cwd, RUN_DIR);
    assert.deepEqual(capture.cliInvocations[0].env, { PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" });
    assert.deepEqual(capture.cliInvocations[0].args, [
      "--fixture",
      "direct-cli",
      AUDIO_PATH,
      "--output_dir",
      RUN_DIR,
      "--output_format",
      "all",
      "--model",
      "large-v3-turbo",
      "--device",
      "cuda",
      "--compute_type",
      "float16",
      "--language",
      "ko"
    ]);
  }

  return {
    analyzerCalls: capture.analyzerCalls,
    analyzerMethods: clone(capture.analyzerMethods),
    referenceTextReads: capture.referenceTextReads,
    subtitlePayload: clone(payload),
    workerRequest: capture.workerRequests[0] || null,
    directCli: capture.cliInvocations[0] || null,
    processedEntries: clone(result.processedEntries),
    processedSrt: result.processedSrt,
    savedHistoryRecord: clone(historyRecord),
    persistedHistoryPayload: clone(persistedHistoryPayload),
    captionPayload: clone(captionPayload),
    backupPayload: clone(backupPayload),
    resultOptions: clone(result.options),
    executionEvents: clone(capture.executionEvents),
    runnerMode,
    saveCalls: capture.saveCalls,
    sentinelLeak: JSON.stringify({
      payload,
      workerRequest: capture.workerRequests[0],
      directCli: capture.cliInvocations[0],
      processedEntries: result.processedEntries,
      savedHistoryRecord: historyRecord,
      persistedHistoryPayload,
      captionPayload,
      backupPayload
    }).includes(REF_SECRET_SENTINEL)
  };
}

function assertOffFixtureParity(empty, sentinel, expectedMode) {
  assert.equal(empty.runnerMode, expectedMode);
  assert.equal(sentinel.runnerMode, expectedMode);
  assert.equal(empty.analyzerCalls, 0, "OFF + empty must not call a reference analyzer");
  assert.equal(sentinel.analyzerCalls, 0, "OFF + nonempty must not call a reference analyzer");
  assert.deepEqual(empty.analyzerMethods, []);
  assert.deepEqual(sentinel.analyzerMethods, []);
  assert.equal(empty.referenceTextReads, 0, "OFF + empty must not read the actual UI reference field");
  assert.equal(sentinel.referenceTextReads, 0, "OFF + nonempty must not read the actual UI reference field");
  assert.deepEqual(empty.subtitlePayload, sentinel.subtitlePayload, "subtitlePayload must be unchanged");
  assert.deepEqual(Object.keys(empty.subtitlePayload).sort(), ["language", "model", "split"]);
  assert.deepEqual(empty.processedEntries, sentinel.processedEntries, "processed entries and timings must be unchanged");
  assert.deepEqual(empty.processedSrt, sentinel.processedSrt, "processed SRT serialization must be unchanged");
  assert.deepEqual(empty.savedHistoryRecord, sentinel.savedHistoryRecord, "saved history record must be unchanged");
  assert.deepEqual(empty.persistedHistoryPayload, sentinel.persistedHistoryPayload, "persisted record.json payload must be unchanged");
  assert.deepEqual(empty.captionPayload, sentinel.captionPayload, "Premiere caption payload must be unchanged");
  assert.deepEqual(empty.executionEvents, sentinel.executionEvents, "execution order must be unchanged");
  assert.equal(empty.sentinelLeak, false, "empty OFF serialization must not contain the sentinel");
  assert.equal(sentinel.sentinelLeak, false, "nonempty OFF serialization must not contain the sentinel");
  assert.equal(empty.saveCalls, 1, "empty fixture must use the real history save once");
  assert.equal(sentinel.saveCalls, 1, "sentinel fixture must use the real history save once");
}

function configureEnabledFixture(referenceText, runnerMode, behavior) {
  const fixture = makeSandbox("", runnerMode, behavior);
  const { api, sandbox, runner } = fixture;
  api.setSubtitleSelectedSequence(referenceOwner("sequence-id-1", "sequence-key-1", "Baseline sequence"));
  sandbox.els.subtitleReferenceScriptInput.value = referenceText;
  api.captureSubtitleReferenceScriptInput();
  sandbox.els.subtitleReferenceScriptEnabled.checked = true;
  api.syncSubtitleReferenceScriptUi();
  sandbox.state.subtitleEngine = {
    whisperxRunner: runner,
    acceleration: { device: "cuda", computeType: "float16" }
  };
  if (runnerMode === RUNNER_MODES.MANAGED_WORKER) {
    api.setWhisperxWorkerPreparedKey("large-v3-turbo|ko");
  }
  return fixture;
}

async function runEnabledFixture(referenceText, runnerMode, behavior) {
  const fixture = configureEnabledFixture(referenceText, runnerMode, behavior);
  await fixture.api.generateSubtitleFromSelection();
  return fixture;
}

function generationBoundarySnapshot(fixture) {
  const { api, sandbox, capture } = fixture;
  const result = sandbox.state.subtitleResult;
  return {
    workerRequest: capture.workerRequests[0] || null,
    directCli: capture.cliInvocations[0] || null,
    processedEntries: result ? clone(result.processedEntries) : null,
    processedSrt: result ? result.processedSrt : "",
    resultOptions: result ? clone(result.options) : null,
    savedHistoryRecord: capture.savedHistoryRecord ? clone(capture.savedHistoryRecord) : null,
    captionPayload: result ? clone(api.captionActionsForImport(result)) : null,
    backupPayload: result ? clone(api.subtitleBackupPayload(result)) : null
  };
}

function referenceOwner(sequenceID, sequenceKey, sequenceName) {
  return {
    sequenceID,
    sequenceKey,
    sequenceName: sequenceName || sequenceID
  };
}

test("reference session starts OFF, paste stays opt-out, uncheck retains text, and clear resets the owner", () => {
  const fixture = makeSandbox(REF_SECRET_SENTINEL, RUNNER_MODES.MANAGED_WORKER);
  const { api, sandbox, capture } = fixture;
  const ownerA = referenceOwner("sequence-a", "shared-sequence-key", "Sequence A");

  api.restoreSubtitleReferenceScriptSession();
  assert.equal(capture.peekReferenceEnabled(), false, "initial panel load must be OFF");
  assert.equal(capture.peekReferenceText(), "", "initial panel load must discard stray DOM text");
  assert.deepEqual(api.sessionOwnerKeys(), [], "no session is created without a strong owner");

  api.setSubtitleSelectedSequence(ownerA);
  assert.equal(capture.peekReferenceEnabled(), false, "a new owner must start explicitly OFF");
  assert.equal(capture.peekReferenceText(), "", "a new owner must not inherit DOM text");
  assert.deepEqual(api.sessionOwnerKeys(), ["id:sequence-a"]);
  assert.deepEqual(Object.keys(api.sessionForOwner("id:sequence-a")).sort(), ["analysis", "enabled", "review", "runToken", "text"]);

  sandbox.els.subtitleReferenceScriptInput.value = REF_SECRET_SENTINEL;
  api.captureSubtitleReferenceScriptInput();
  assert.equal(capture.peekReferenceEnabled(), false, "pasting alone must not opt in");
  assert.equal(api.sessionForOwner("id:sequence-a").enabled, false);
  assert.equal(api.sessionForOwner("id:sequence-a").text, REF_SECRET_SENTINEL);

  const offToken = { cancelled: false };
  const offSnapshot = api.snapshotSubtitleReferenceRun(offToken);
  assert.equal(Object.isFrozen(offSnapshot), true, "the run snapshot must be immutable");
  assert.equal(offSnapshot.enabled, false);
  assert.equal(offSnapshot.text, "", "OFF snapshots must force text empty");
  assert.equal(offSnapshot.ownerKey, "id:sequence-a");
  assert.equal(offSnapshot.runToken, offToken);

  sandbox.els.subtitleReferenceScriptEnabled.checked = true;
  api.syncSubtitleReferenceScriptUi();
  const onToken = { cancelled: false };
  const onSnapshot = api.snapshotSubtitleReferenceRun(onToken);
  assert.equal(onSnapshot.enabled, true);
  assert.equal(onSnapshot.text, REF_SECRET_SENTINEL);
  assert.equal(onSnapshot.runToken, onToken);

  sandbox.els.subtitleReferenceScriptEnabled.checked = false;
  api.syncSubtitleReferenceScriptUi();
  assert.equal(api.sessionForOwner("id:sequence-a").enabled, false);
  assert.equal(api.sessionForOwner("id:sequence-a").text, REF_SECRET_SENTINEL, "uncheck must retain the draft");
  assert.equal(api.sessionForOwner("id:sequence-a").analysis, null);
  assert.equal(api.sessionForOwner("id:sequence-a").runToken, null, "draft changes invalidate the prior run");

  api.clearSubtitleReferenceScript();
  assert.equal(capture.peekReferenceEnabled(), false);
  assert.equal(capture.peekReferenceText(), "");
  assert.deepEqual(clone(api.sessionForOwner("id:sequence-a")), {
    enabled: false,
    text: "",
    analysis: null,
    runToken: null,
    review: null
  });
  assert.deepEqual(capture.localStorageWrites, [], "session controls must not persist a draft");
});

test("reference sessions restore only the exact strong owner and reject superseded regenerate analysis", () => {
  const fixture = makeSandbox("", RUNNER_MODES.MANAGED_WORKER);
  const { api, sandbox, capture } = fixture;
  const ownerA = referenceOwner("sequence-a", "shared-sequence-key", "Sequence A");
  const ownerB = referenceOwner("sequence-b", "shared-sequence-key", "Sequence B");

  api.setSubtitleSelectedSequence(ownerA);
  sandbox.els.subtitleReferenceScriptInput.value = "A private draft";
  api.captureSubtitleReferenceScriptInput();
  sandbox.els.subtitleReferenceScriptEnabled.checked = true;
  api.syncSubtitleReferenceScriptUi();
  const switchedRunToken = { cancelled: false };
  const switchedSnapshot = api.snapshotSubtitleReferenceRun(switchedRunToken);

  api.setSubtitleSelectedSequence(ownerB);
  assert.equal(capture.peekReferenceEnabled(), false, "same weak key with a different ID must not restore A");
  assert.equal(capture.peekReferenceText(), "");
  const statusCountBeforeLatePublish = capture.statuses.length;
  const historyWriteCountBeforeLatePublish = capture.writes.length;
  assert.equal(api.publishSubtitleReferenceRunAnalysis(switchedSnapshot, { marker: "late-a" }, { marker: "stale-result" }), false);
  assert.equal(api.sessionForOwner("id:sequence-b").analysis, null);
  assert.equal(capture.statuses.length, statusCountBeforeLatePublish, "stale analysis must not change status");
  assert.equal(capture.writes.length, historyWriteCountBeforeLatePublish, "stale analysis must not write history");

  sandbox.els.subtitleReferenceScriptInput.value = "B private draft";
  api.captureSubtitleReferenceScriptInput();
  api.setSubtitleSelectedSequence(ownerA);
  assert.equal(capture.peekReferenceEnabled(), true);
  assert.equal(capture.peekReferenceText(), "A private draft", "returning to A restores only A's draft");
  assert.equal(api.sessionForOwner("id:sequence-a").analysis, null);
  assert.equal(api.sessionForOwner("id:sequence-a").runToken, null, "owner switch invalidates A's pending run");

  const firstRegenerateToken = { cancelled: false };
  const firstRegenerate = api.snapshotSubtitleReferenceRun(firstRegenerateToken);
  sandbox.els.subtitleReferenceScriptInput.value = "A regenerated draft";
  api.captureSubtitleReferenceScriptInput();
  const latestRegenerateToken = { cancelled: false };
  const latestRegenerate = api.snapshotSubtitleReferenceRun(latestRegenerateToken);
  const latestResult = { marker: "latest-result" };
  sandbox.state.subtitleResult = latestResult;
  assert.equal(api.publishSubtitleReferenceRunAnalysis(firstRegenerate, { marker: "stale-regenerate" }, latestResult), false);
  assert.equal(api.publishSubtitleReferenceRunAnalysis(latestRegenerate, { marker: "wrong-result" }, { marker: "other-result" }), false);
  assert.equal(api.publishSubtitleReferenceRunAnalysis(latestRegenerate, { marker: "latest-regenerate" }, latestResult), true);
  assert.deepEqual(clone(api.sessionForOwner("id:sequence-a").analysis), { marker: "latest-regenerate" });
  assert.deepEqual(api.sessionOwnerKeys(), ["id:sequence-a", "id:sequence-b"]);
  assert.deepEqual(capture.localStorageWrites, []);
});

test("cancel preserves the current draft, rejects late analysis, and unload removes every session", () => {
  const fixture = makeSandbox("", RUNNER_MODES.MANAGED_WORKER);
  const { api, sandbox, capture } = fixture;
  const ownerA = referenceOwner("sequence-a", "sequence-key-a", "Sequence A");

  api.setSubtitleSelectedSequence(ownerA);
  sandbox.els.subtitleReferenceScriptInput.value = "cancel-safe draft";
  api.captureSubtitleReferenceScriptInput();
  sandbox.els.subtitleReferenceScriptEnabled.checked = true;
  api.syncSubtitleReferenceScriptUi();
  const cancelToken = { cancelled: false };
  const snapshot = api.snapshotSubtitleReferenceRun(cancelToken);
  const currentResult = { marker: "current-result" };
  sandbox.state.subtitleResult = currentResult;
  assert.equal(api.publishSubtitleReferenceRunAnalysis(snapshot, { marker: "published-before-cancel" }, currentResult), true);

  sandbox.state.subtitleBusy = true;
  sandbox.state.subtitleGenerationCancelToken = cancelToken;
  api.cancelSubtitleGeneration();
  assert.equal(cancelToken.cancelled, true);
  assert.equal(capture.peekReferenceEnabled(), true, "cancel must preserve explicit opt-in");
  assert.equal(capture.peekReferenceText(), "cancel-safe draft", "cancel must preserve the draft");
  assert.equal(api.sessionForOwner("id:sequence-a").analysis, null);
  assert.equal(api.sessionForOwner("id:sequence-a").runToken, null);
  assert.equal(api.publishSubtitleReferenceRunAnalysis(snapshot, { marker: "late-after-cancel" }, currentResult), false);

  api.cleanupSubtitleRuntimeState();
  assert.deepEqual(api.sessionOwnerKeys(), [], "panel unload must discard all raw reference sessions");
  api.restoreSubtitleReferenceScriptSession();
  assert.equal(capture.peekReferenceEnabled(), false);
  assert.equal(capture.peekReferenceText(), "");
  assert.deepEqual(capture.localStorageWrites, []);
});

test("enabled Generate captures one owner-bound snapshot without leaking the sentinel to storage or history", async () => {
  const fixture = makeSandbox("", RUNNER_MODES.MANAGED_WORKER);
  const { api, sandbox, capture, runner } = fixture;
  const owner = referenceOwner("sequence-id-1", "sequence-key-1", "Baseline sequence");

  api.setSubtitleSelectedSequence(owner);
  sandbox.els.subtitleReferenceScriptInput.value = REF_SECRET_SENTINEL;
  api.captureSubtitleReferenceScriptInput();
  sandbox.els.subtitleReferenceScriptEnabled.checked = true;
  api.syncSubtitleReferenceScriptUi();
  sandbox.state.subtitleEngine = {
    whisperxRunner: runner,
    acceleration: { device: "cuda", computeType: "float16" }
  };
  api.setWhisperxWorkerPreparedKey("large-v3-turbo|ko");

  const payload = api.subtitlePayload();
  await api.generateSubtitleFromSelection();
  assert.equal(capture.referenceSnapshots.length, 1, "Generate must snapshot reference state exactly once");
  const snapshot = capture.referenceSnapshots[0];
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(snapshot.enabled, true);
  assert.equal(snapshot.text, REF_SECRET_SENTINEL);
  assert.equal(snapshot.ownerKey, "id:sequence-id-1");
  assert.equal(snapshot.runToken.cancelled, false);
  assert.deepEqual(Object.keys(payload).sort(), ["language", "model", "split"]);
  assert.equal(capture.localStorageWrites.length, 0, "Generate must not persist reference state to localStorage");
  assert.equal(capture.saveCalls, 1);

  const serializedBoundaries = JSON.stringify({
    payload,
    resultOptions: sandbox.state.subtitleResult && sandbox.state.subtitleResult.options,
    savedHistoryRecord: capture.savedHistoryRecord,
    historyWrites: capture.writes,
    historyIndexWrites: capture.historyIndexWrites,
    localStorageWrites: capture.localStorageWrites,
    workerRequests: capture.workerRequests,
    cliInvocations: capture.cliInvocations,
    backupPayload: api.subtitleBackupPayload(sandbox.state.subtitleResult),
    captionPayload: api.captionActionsForImport(sandbox.state.subtitleResult)
  });
  assert.equal(serializedBoundaries.includes(REF_SECRET_SENTINEL), false, "reference text must stay out of history and localStorage serializers");
});

test("reference OFF preserves the managed-worker audio-only generation contract", async () => {
  const empty = await runAudioOnlyFixture("", RUNNER_MODES.MANAGED_WORKER);
  const sentinel = await runAudioOnlyFixture(REF_SECRET_SENTINEL, RUNNER_MODES.MANAGED_WORKER);

  assertOffFixtureParity(empty, sentinel, RUNNER_MODES.MANAGED_WORKER);
  assert.ok(empty.workerRequest, "OFF + empty must capture a non-null managed-worker request");
  assert.ok(sentinel.workerRequest, "OFF + sentinel must capture a non-null managed-worker request");
  assert.deepEqual(empty.workerRequest, sentinel.workerRequest, "managed-worker request must be unchanged");
  assert.equal(empty.directCli, null);
  assert.equal(sentinel.directCli, null);
});

test("reference OFF preserves the forced direct-CLI audio-only generation contract", async () => {
  const empty = await runAudioOnlyFixture("", RUNNER_MODES.DIRECT_CLI);
  const sentinel = await runAudioOnlyFixture(REF_SECRET_SENTINEL, RUNNER_MODES.DIRECT_CLI);

  assertOffFixtureParity(empty, sentinel, RUNNER_MODES.DIRECT_CLI);
  assert.ok(empty.directCli, "OFF + empty must capture a non-null direct-CLI invocation");
  assert.ok(sentinel.directCli, "OFF + sentinel must capture a non-null direct-CLI invocation");
  assert.deepEqual(empty.directCli, sentinel.directCli, "direct-CLI command and full args must be unchanged");
  assert.equal(empty.workerRequest, null);
  assert.equal(sentinel.workerRequest, null);
});

test("reference ON publishes typed empty and oversize skips only after the audio-only result", async () => {
  const cases = [
    { text: "", reason: "empty-reference" },
    { text: "x".repeat(50001), reason: "reference-too-long" }
  ];

  for (const scenario of cases) {
    const fixture = await runEnabledFixture(scenario.text, RUNNER_MODES.MANAGED_WORKER);
    const { api, sandbox, capture } = fixture;
    const analysis = api.sessionForOwner("id:sequence-id-1").analysis;
    assert.ok(sandbox.state.subtitleResult, "invalid reference input must not block audio-only generation");
    assert.deepEqual(clone(analysis), {
      status: "skipped",
      fallbackReason: scenario.reason,
      alignment: null,
      suggestions: []
    });
    assert.equal(capture.whisperxCalls, 1);
    assert.equal(capture.saveCalls, 1);
    assert.deepEqual(capture.analyzerMethods, ["normalizeReferenceScript"], "typed skip must avoid alignment work");
    assert.equal(sandbox.els.subtitleReferenceScriptStatus.textContent, AUDIO_ONLY_WARNING);
    assert.ok(capture.statuses.includes("SRT 생성 완료. 확인 후 캡션 트랙 생성 또는 SRT 내보내기를 실행하세요. " + AUDIO_ONLY_WARNING));
    assert.ok(capture.pipelineEvents.indexOf("assert") < capture.pipelineEvents.indexOf("analyzer:normalizeReferenceScript"));
    assert.ok(capture.pipelineEvents.indexOf("history:save") < capture.pipelineEvents.indexOf("result:publish"));
    assert.ok(capture.pipelineEvents.indexOf("result:publish") < capture.pipelineEvents.indexOf("analysis:publish"));
  }
});

test("reference ON valid analysis stays post-reflow, single-pass, in-memory, and ASR-unhinted", async () => {
  for (const runnerMode of Object.values(RUNNER_MODES)) {
    const off = await runAudioOnlyFixture("", runnerMode);
    const fixture = await runEnabledFixture(VALID_REFERENCE, runnerMode);
    const { api, sandbox, capture } = fixture;
    const boundary = generationBoundarySnapshot(fixture);
    const analysis = api.sessionForOwner("id:sequence-id-1").analysis;
    assert.ok(analysis);
    assert.equal(analysis.status, "ready");
    assert.equal(analysis.fallbackReason, "");
    assert.equal(analysis.suggestions.length, 1);
    assert.deepEqual([analysis.suggestions[0].recognized, analysis.suggestions[0].replacement], ["line", "lane"]);
    assert.equal(capture.whisperxCalls, 1, "reference analysis must not trigger a second transcription");
    assert.deepEqual(capture.analyzerMethods, [
      "normalizeReferenceScript",
      "readReferenceWordSidecar",
      "alignReferenceToTranscript",
      "buildReferenceSuggestions"
    ]);
    assert.ok(capture.pipelineEvents.indexOf("whisperx:invoke") < capture.pipelineEvents.indexOf("reflow"));
    assert.ok(capture.pipelineEvents.indexOf("reflow") < capture.pipelineEvents.indexOf("assert"));
    assert.ok(capture.pipelineEvents.indexOf("assert") < capture.pipelineEvents.indexOf("analyzer:normalizeReferenceScript"));
    assert.ok(capture.pipelineEvents.indexOf("history:save") < capture.pipelineEvents.indexOf("result:publish"));
    assert.ok(capture.pipelineEvents.indexOf("result:publish") < capture.pipelineEvents.indexOf("analysis:publish"));
    assert.ok(capture.stages.some((stage) => stage.stage === "reference"));
    assert.equal(capture.stages.findIndex((stage) => stage.stage === "reference") > capture.stages.findIndex((stage) => stage.stage === "parse"), true);
    assert.deepEqual(boundary.workerRequest, off.workerRequest, "managed request must be deep-equal OFF versus ON");
    assert.deepEqual(boundary.directCli, off.directCli, "direct CLI command and args must be deep-equal OFF versus ON");
    assert.deepEqual(boundary.processedEntries, off.processedEntries);
    assert.deepEqual(boundary.processedSrt, off.processedSrt);
    assert.deepEqual(boundary.resultOptions, off.subtitlePayload);
    assert.deepEqual(boundary.savedHistoryRecord, off.savedHistoryRecord);
    assert.deepEqual(boundary.captionPayload, off.captionPayload);
    assert.deepEqual(boundary.backupPayload, off.backupPayload);
    assert.equal(Object.hasOwn(boundary.resultOptions, "analysis"), false);
    assert.equal(JSON.stringify(boundary).includes(VALID_REFERENCE), false, "raw reference must not cross a serialized boundary");
    assert.equal(capture.statuses.some((status) => status.includes(AUDIO_ONLY_WARNING)), false);
    assert.equal(sandbox.els.subtitleReferenceScriptStatus.textContent, "");
  }
});

test("analyzer throw and low coverage publish sanitized audio-only warnings without changing output", async () => {
  const baseline = await runAudioOnlyFixture("", RUNNER_MODES.MANAGED_WORKER);
  const scenarios = [
    {
      text: VALID_REFERENCE,
      behavior: { analyzerError: new Error("REFERENCE_ANALYSIS_FAILED " + REF_SECRET_SENTINEL) },
      reason: "REFERENCE_ANALYSIS_FAILED"
    },
    { text: LOW_COVERAGE_REFERENCE, behavior: {}, reason: "low-anchor-coverage" }
  ];

  for (const scenario of scenarios) {
    const fixture = await runEnabledFixture(scenario.text, RUNNER_MODES.MANAGED_WORKER, scenario.behavior);
    const { api, sandbox, capture } = fixture;
    const analysis = api.sessionForOwner("id:sequence-id-1").analysis;
    const boundary = generationBoundarySnapshot(fixture);
    assert.ok(sandbox.state.subtitleResult, "reference fallback must retain the audio-only result");
    assert.equal(analysis.status, "warning");
    assert.equal(analysis.fallbackReason, scenario.reason);
    assert.deepEqual(clone(analysis.suggestions), []);
    assert.equal(capture.whisperxCalls, 1);
    assert.equal(capture.saveCalls, 1);
    assert.deepEqual(boundary.workerRequest, baseline.workerRequest);
    assert.deepEqual(boundary.processedEntries, baseline.processedEntries);
    assert.deepEqual(boundary.savedHistoryRecord, baseline.savedHistoryRecord);
    assert.deepEqual(boundary.captionPayload, baseline.captionPayload);
    assert.equal(sandbox.els.subtitleReferenceScriptStatus.textContent, AUDIO_ONLY_WARNING);
    assert.equal(capture.statuses.at(-1), "SRT 생성 완료. 확인 후 캡션 트랙 생성 또는 SRT 내보내기를 실행하세요. " + AUDIO_ONLY_WARNING);
    assert.equal(JSON.stringify({ statuses: capture.statuses, boundary }).includes(REF_SECRET_SENTINEL), false);
    assert.equal(JSON.stringify(boundary).includes(scenario.text), false);
  }
});

test("cancel while reference analysis is pending preserves the prior result and publishes no sidecar", async () => {
  const behavior = { analysisStarted: deferred(), analysisGate: deferred() };
  const fixture = configureEnabledFixture(VALID_REFERENCE, RUNNER_MODES.MANAGED_WORKER, behavior);
  const { api, sandbox, capture } = fixture;
  const priorResult = { marker: "prior-result" };
  sandbox.state.subtitleResult = priorResult;
  capture.pipelineEvents.length = 0;

  const generation = api.generateSubtitleFromSelection();
  await behavior.analysisStarted.promise;
  assert.ok(capture.pipelineEvents.indexOf("assert") < capture.pipelineEvents.indexOf("analyzer:alignReferenceToTranscript"));
  api.cancelSubtitleGeneration();
  behavior.analysisGate.resolve();
  await generation;

  assert.equal(sandbox.state.subtitleResult, priorResult);
  assert.equal(capture.saveCalls, 0);
  assert.equal(capture.whisperxCalls, 1);
  assert.equal(api.sessionForOwner("id:sequence-id-1").analysis, null);
  assert.equal(api.sessionForOwner("id:sequence-id-1").runToken, null);
  assert.equal(capture.pipelineEvents.includes("analysis:publish"), false);
  assert.equal(capture.statuses.some((status) => status.includes(AUDIO_ONLY_WARNING)), false);
});

test("owner switch while reference analysis is pending rolls back without history or late analysis", async () => {
  const behavior = { analysisStarted: deferred(), analysisGate: deferred() };
  const fixture = configureEnabledFixture(VALID_REFERENCE, RUNNER_MODES.MANAGED_WORKER, behavior);
  const { api, sandbox, capture } = fixture;
  const generation = api.generateSubtitleFromSelection();
  await behavior.analysisStarted.promise;
  api.setSubtitleSelectedSequence(referenceOwner("sequence-b", "sequence-key-b", "Sequence B"));
  behavior.analysisGate.resolve();
  await generation;

  assert.equal(sandbox.state.subtitleResult, null);
  assert.equal(capture.saveCalls, 0);
  assert.equal(capture.whisperxCalls, 1);
  assert.equal(api.sessionForOwner("id:sequence-id-1").analysis, null);
  assert.equal(api.sessionForOwner("id:sequence-b").analysis, null);
  assert.equal(capture.pipelineEvents.includes("analysis:publish"), false);
  assert.equal(capture.statuses.some((status) => status.includes(AUDIO_ONLY_WARNING)), false);
});

test("ASR and history failures preserve rollback and never publish pending reference analysis", async () => {
  const scenarios = [
    { behavior: { asrFailure: new Error("ASR_FIXTURE_FAILURE") }, expectedAnalyzerCalls: 0, expectedSaveCalls: 0 },
    { behavior: { historyFailure: true }, expectedAnalyzerCalls: 4, expectedSaveCalls: 1 }
  ];

  for (const scenario of scenarios) {
    const fixture = configureEnabledFixture(VALID_REFERENCE, RUNNER_MODES.MANAGED_WORKER, scenario.behavior);
    const { api, sandbox, capture } = fixture;
    const priorResult = { marker: "rollback-result" };
    sandbox.state.subtitleResult = priorResult;
    capture.pipelineEvents.length = 0;
    await api.generateSubtitleFromSelection();

    assert.equal(sandbox.state.subtitleResult, priorResult);
    assert.equal(capture.whisperxCalls, 1);
    assert.equal(capture.analyzerCalls, scenario.expectedAnalyzerCalls);
    assert.equal(capture.saveCalls, scenario.expectedSaveCalls);
    assert.equal(api.sessionForOwner("id:sequence-id-1").analysis, null);
    assert.equal(api.sessionForOwner("id:sequence-id-1").runToken, null);
    assert.equal(capture.pipelineEvents.includes("analysis:publish"), false);
    assert.equal(capture.statuses.some((status) => status.includes(AUDIO_ONLY_WARNING)), false);
  }
});

test("manual Codex correction context is owner-bound, ready-only, quoted, and capped", () => {
  const fixture = makeSandbox("", RUNNER_MODES.MANAGED_WORKER);
  const { api, sandbox } = fixture;
  const owner = referenceOwner("sequence-id-1", "sequence-key-1", "Baseline sequence");
  const longText = Array.from({ length: 450 }, (_, index) => `token${String(index).padStart(3, "0")}`).join(" ");
  const entries = [{ index: 1, start: 0, end: 10, text: longText }];
  const alignment = subtitleReferenceModel.alignReferenceToTranscript(entries, longText);

  api.setSubtitleSelectedSequence(owner);
  const session = api.sessionForOwner("id:sequence-id-1");
  sandbox.state.subtitleResult = { srtPath: SOURCE_SRT_PATH };
  sandbox.els.subtitleReferenceScriptInput.value = longText;
  api.captureSubtitleReferenceScriptInput();
  sandbox.els.subtitleReferenceScriptEnabled.checked = true;
  api.syncSubtitleReferenceScriptUi();
  session.runToken = { cancelled: false };
  session.analysis = { status: "ready", alignment, suggestions: [] };

  const context = api.subtitleCodexReferenceContextForCorrection();
  assert.ok(context.startsWith("token000"));
  assert.ok(Array.from(context).length <= 2000);

  session.runToken.cancelled = true;
  assert.equal(api.subtitleCodexReferenceContextForCorrection(), "");
  session.runToken = { cancelled: false };
  session.analysis = { status: "warning", alignment, suggestions: [] };
  assert.equal(api.subtitleCodexReferenceContextForCorrection(), "");

  session.analysis = { status: "ready", alignment, suggestions: [] };
  sandbox.els.subtitleReferenceScriptEnabled.checked = false;
  api.syncSubtitleReferenceScriptUi();
  assert.equal(api.subtitleCodexReferenceContextForCorrection(), "");

  api.setSubtitleSelectedSequence(referenceOwner("sequence-b", "sequence-key-b", "Other sequence"));
  assert.equal(api.subtitleCodexReferenceContextForCorrection(), "");
});

test("reference context reaches Codex only after explicit manual correction", async () => {
  const fixture = await runEnabledFixture(VALID_REFERENCE, RUNNER_MODES.MANAGED_WORKER);
  const { api, capture, sandbox } = fixture;

  assert.equal(capture.codexPrompts.length, 0, "reference analysis must not call Codex automatically");
  await api.correctCurrentSubtitleWithCodex();

  assert.equal(capture.codexPrompts.length, 1, capture.statuses.join(" | "));
  assert.match(capture.codexPrompts[0], /MATCHED REFERENCE CONTEXT - QUOTED DATA/);
  assert.match(capture.codexPrompts[0], /Alpha first line Beta second lane Gamma final line/);
  assert.match(capture.codexPrompts[0], /audio\/transcript is authoritative/);
  assert.equal(JSON.stringify(sandbox.state.subtitleResult).includes(VALID_REFERENCE), false);
});

test("existing subtitle split and merge operations preserve the baseline timing contract", () => {
  const timedSplit = subtitleNgModel.splitSubtitleEntryAtWordBoundary([
    {
      index: 1,
      start: 1,
      end: 5,
      text: "hello today test",
      words: [
        { text: "hello", start: 1, end: 1.8 },
        { text: "today", start: 2, end: 3.1 },
        { text: "test", start: 3.3, end: 5 }
      ]
    }
  ], 0, 2, { minDuration: 0.25 });
  const proportionalSplit = subtitleNgModel.splitSubtitleEntryAtOffset([
    { index: 1, start: 1, end: 5, text: "hello today test" }
  ], 0, 6, { minDuration: 0.25 });
  const merged = subtitleNgModel.mergeSubtitleEntryWithNext([
    { index: 1, start: 1, end: 2, text: "first caption" },
    { index: 2, start: 2.2, end: 4, text: "second caption" },
    { index: 3, start: 4.2, end: 5, text: "third caption" }
  ], 0);

  assert.equal(timedSplit.ok, true);
  assert.equal(timedSplit.splitTime, 3.2);
  assert.deepEqual(timedSplit.entries.map((entry) => ({ text: entry.text, start: entry.start, end: entry.end })), [
    { text: "hello today", start: 1, end: 3.2 },
    { text: "test", start: 3.2, end: 5 }
  ]);
  assert.equal(timedSplit.entries[0].words.length, 2);
  assert.equal(timedSplit.entries[1].words.length, 1);

  assert.equal(proportionalSplit.ok, true);
  assert.equal(proportionalSplit.entries.length, 2);
  assert.equal(proportionalSplit.entries[0].end, proportionalSplit.entries[1].start);
  assert.ok(proportionalSplit.entries.every((entry) => entry.end > entry.start));

  assert.equal(merged.ok, true);
  assert.equal(merged.mergeTime, 2.1);
  assert.deepEqual(merged.entries, [
    { index: 1, start: 1, end: 4, text: "first caption second caption" },
    { index: 2, start: 4.2, end: 5, text: "third caption" }
  ]);
});
