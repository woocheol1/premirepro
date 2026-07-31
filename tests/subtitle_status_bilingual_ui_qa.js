"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const repoRoot = path.resolve(__dirname, "..");
const indexJsPath = path.join(repoRoot, "client", "index.js");
const baseUrl = process.env.BASE_URL || "http://127.0.0.1:8765";
const artifactDir = process.env.HARNESS_ARTIFACT_DIR ||
  path.join(os.tmpdir(), "tf-agent-subtitle-status-bilingual-ui");
const chromePath = process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const remotePort = 9400 + (process.pid % 400);

function delay(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function injectedIndexSource() {
  const source = fs.readFileSync(indexJsPath, "utf8");
  const marker = "\n})();";
  const hook = [
    "",
    "  window.__TFAgentSubtitleStatusQa = {",
    "    state: state,",
    "    setToolDetail: setToolDetail,",
    "    setSubtitleStagePanel: setSubtitleStagePanel,",
    "    setSubtitleSubtab: setSubtitleSubtab,",
    "    renderSubtitlePreviewForSelectedVariant: renderSubtitlePreviewForSelectedVariant,",
    "    refreshSubtitleActionAvailability: refreshSubtitleActionAvailability",
    "  };",
    ""
  ].join("\n");
  const markerIndex = source.lastIndexOf(marker);
  assert.ok(markerIndex >= 0, "Unable to inject the subtitle QA hook.");
  return source.slice(0, markerIndex) + hook + source.slice(markerIndex);
}

function cepMockScript() {
  return `
(() => {
  const sequence = {
    sequenceKey: "id:fallback-sequence-id",
    sequenceID: "fallback-sequence-id",
    sequenceName: "20260703_1654360037",
    sequenceTimebase: "254016000000",
    sequenceZeroPoint: 0,
    sequenceEnd: 12,
    active: true
  };
  const target = {
    id: "target-1",
    mode: "sequence",
    title: "전체 시퀀스",
    selected: true,
    timelineStart: 0,
    timelineEnd: 12,
    duration: 12,
    sequenceKey: sequence.sequenceKey,
    sequenceID: sequence.sequenceID,
    sequenceName: sequence.sequenceName,
    sequenceTimebase: sequence.sequenceTimebase,
    sequenceZeroPoint: sequence.sequenceZeroPoint,
    sequenceEnd: sequence.sequenceEnd
  };
  function ok(data) {
    return JSON.stringify({ ok: true, data: data });
  }
  function commandName(script) {
    const match = String(script || "").match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/);
    return match ? match[1] : "";
  }
  window.__tfAgentQaErrors = [];
  window.addEventListener("error", (event) => {
    window.__tfAgentQaErrors.push(String(event.message || event.error || "window error"));
  });
  window.addEventListener("unhandledrejection", (event) => {
    window.__tfAgentQaErrors.push(String(event.reason || "unhandled rejection"));
  });
  window.__tfAgentHostCalls = [];
  window.__adobe_cep__ = {
    getSystemPath: () => "",
    evalScript: (script, callback) => {
      const name = commandName(script);
      window.__tfAgentHostCalls.push(name);
      if (name === "ping") {
        callback(ok({ premiereHost: true }));
        return;
      }
      if (name === "getContext") {
        callback(ok({
          projectPath: "C:\\\\Fixture\\\\subtitle-status.prproj",
          projectName: "subtitle-status.prproj",
          activeSequence: sequence
        }));
        return;
      }
      if (name === "listProjectSequences") {
        callback(ok({ sequences: [sequence], activeSequence: sequence }));
        return;
      }
      if (name === "listSubtitleRanges") {
        callback(ok({
          targets: [target],
          defaultTargetIds: [target.id],
          sequenceKey: sequence.sequenceKey,
          sequenceID: sequence.sequenceID,
          sequenceName: sequence.sequenceName,
          sequenceTimebase: sequence.sequenceTimebase,
          sequenceZeroPoint: sequence.sequenceZeroPoint,
          sequenceEnd: sequence.sequenceEnd
        }));
        return;
      }
      if (name === "seekTimeline") {
        callback(ok({ time: 0 }));
        return;
      }
      callback(ok({}));
    }
  };
})();
`;
}

function seedScript() {
  return `
(() => {
  const h = window.__TFAgentSubtitleStatusQa;
  const mainEntries = [
    { index: 1, start: 0, end: 3, text: "첫 번째 메인 자막입니다." },
    { index: 2, start: 3, end: 7, text: "두 번째 메인 자막입니다." },
    { index: 3, start: 7, end: 11, text: "세 번째 메인 자막입니다." }
  ];
  const translatedEntries = [
    { index: 1, start: 0, end: 3, text: "This is the first translated subtitle." },
    { index: 2, start: 3, end: 7, text: "This is the second translated subtitle." },
    { index: 3, start: 7, end: 11, text: "This is the third translated subtitle." }
  ];
  const sequence = {
    sequenceKey: "id:fallback-sequence-id",
    sequenceID: "fallback-sequence-id",
    sequenceName: "20260703_1654360037",
    sequenceTimebase: "254016000000",
    sequenceZeroPoint: 0,
    sequenceEnd: 12,
    active: true
  };
  const target = {
    id: "target-1",
    mode: "sequence",
    title: "전체 시퀀스",
    selected: true,
    timelineStart: 0,
    timelineEnd: 12,
    duration: 12,
    sequenceKey: sequence.sequenceKey,
    sequenceID: sequence.sequenceID,
    sequenceName: sequence.sequenceName,
    sequenceTimebase: sequence.sequenceTimebase,
    sequenceZeroPoint: sequence.sequenceZeroPoint,
    sequenceEnd: sequence.sequenceEnd
  };
  h.state.hostPremiere = true;
  h.state.subtitleBusy = false;
  h.state.subtitleCodexBusy = false;
  h.state.subtitlePreviewVariant = "processed";
  h.state.subtitlePreviewDisplayMode = "single";
  h.state.subtitleCaptionVariant = "processed";
  h.state.subtitleCaptionMode = "korean";
  h.state.subtitleTranslationLanguage = "en";
  h.state.subtitleProjectSequences = [sequence];
  h.state.subtitleCurrentSequenceKey = sequence.sequenceKey;
  h.state.subtitleCurrentSequenceID = sequence.sequenceID;
  h.state.subtitleCurrentSequenceName = sequence.sequenceName;
  h.state.subtitleSelectedSequenceKey = sequence.sequenceKey;
  h.state.subtitleSelectedSequenceID = sequence.sequenceID;
  h.state.subtitleSelectedSequenceName = sequence.sequenceName;
  h.state.subtitleValidatedSequenceKey = sequence.sequenceKey;
  h.state.subtitleValidatedSequenceID = sequence.sequenceID;
  h.state.subtitleValidatedSequenceName = sequence.sequenceName;
  h.state.subtitleTargetSequenceKey = sequence.sequenceKey;
  h.state.subtitleTargets = [target];
  h.state.subtitleResult = {
    target: target,
    splitSettings: { mode: "semantic", maxChars: 42 },
    processedEntries: mainEntries,
    processedSrtPath: "fixture-main.srt",
    srtPath: "fixture-main.srt",
    subtitleVariants: {
      processed: {
        kind: "processed",
        label: "원본",
        entries: mainEntries,
        srt: "",
        path: "fixture-main.srt",
        updatedAt: new Date().toISOString()
      },
      translated: {
        kind: "translated",
        label: "번역 영어",
        language: "en",
        entries: translatedEntries,
        srt: "",
        path: "fixture-en.srt",
        updatedAt: new Date().toISOString()
      }
    },
    rawSrtText: "",
    processedSrt: "",
    runDir: "",
    createdAt: new Date().toISOString()
  };
  h.setToolDetail("subtitle");
  h.setSubtitleStagePanel("create");
  h.setSubtitleSubtab("preview");
  h.renderSubtitlePreviewForSelectedVariant();
  h.refreshSubtitleActionAvailability();
  return true;
})();
`;
}

class CdpClient {
  constructor(url, source) {
    this.url = url;
    this.source = source;
    this.id = 0;
    this.pending = new Map();
    this.socket = null;
  }

  async connect() {
    const self = this;
    this.socket = new WebSocket(this.url);
    this.socket.addEventListener("message", function (event) {
      const message = JSON.parse(String(event.data));
      if (message.id && self.pending.has(message.id)) {
        const pending = self.pending.get(message.id);
        self.pending.delete(message.id);
        if (message.error) {
          pending.reject(new Error(message.error.message || "CDP command failed."));
        } else {
          pending.resolve(message.result || {});
        }
        return;
      }
      if (message.method === "Fetch.requestPaused") {
        self.handlePausedRequest(message.params).catch(function (error) {
          process.stderr.write(String(error.stack || error) + "\n");
        });
      }
    });
    await new Promise(function (resolve, reject) {
      self.socket.addEventListener("open", resolve, { once: true });
      self.socket.addEventListener("error", reject, { once: true });
    });
  }

  send(method, params) {
    const self = this;
    const id = ++this.id;
    return new Promise(function (resolve, reject) {
      self.pending.set(id, { resolve: resolve, reject: reject });
      self.socket.send(JSON.stringify({ id: id, method: method, params: params || {} }));
    });
  }

  async handlePausedRequest(params) {
    if (/\/client\/index\.js(?:\?|$)/.test(params.request.url)) {
      await this.send("Fetch.fulfillRequest", {
        requestId: params.requestId,
        responseCode: 200,
        responseHeaders: [
          { name: "Content-Type", value: "application/javascript; charset=utf-8" },
          { name: "Cache-Control", value: "no-store" }
        ],
        body: Buffer.from(this.source, "utf8").toString("base64")
      });
      return;
    }
    await this.send("Fetch.continueRequest", { requestId: params.requestId });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression: expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || "Browser evaluation failed.");
    }
    return result.result ? result.result.value : undefined;
  }

  async waitFor(expression, timeoutMs) {
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeoutMs) {
      if (await this.evaluate(expression)) {
        return;
      }
      await delay(50);
    }
    throw new Error("Timed out waiting for browser state: " + expression);
  }
}

async function waitForDebugTarget() {
  const endpoint = "http://127.0.0.1:" + remotePort + "/json/list";
  const startedAt = Date.now();
  while (Date.now() - startedAt < 10000) {
    try {
      const response = await fetch(endpoint);
      if (response.ok) {
        const targets = await response.json();
        const pageTarget = targets.find(function (target) {
          return target.type === "page";
        });
        if (pageTarget && pageTarget.webSocketDebuggerUrl) {
          return pageTarget;
        }
      }
    } catch (_) {}
    await delay(100);
  }
  throw new Error("Chrome DevTools target did not become available.");
}

async function captureScreenshot(client, fileName) {
  const result = await client.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false
  });
  fs.writeFileSync(path.join(artifactDir, fileName), Buffer.from(result.data, "base64"));
}

async function runViewportScenario(client, viewport) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: viewport.width <= 375
  });
  await client.send("Page.navigate", { url: baseUrl + "/client/index.html?qa=" + viewport.width });
  await client.waitFor(
    'document.readyState === "complete" && !!window.__TFAgentSubtitleStatusQa',
    10000
  );
  await client.evaluate(seedScript());

  const controllerState = await client.evaluate(`(() => {
    const controller = document.getElementById("subtitleRefreshGate");
    return {
      text: controller.textContent,
      selectVisible: !!document.getElementById("subtitleSequenceSelect").offsetParent
    };
  })()`);
  assert.equal(controllerState.selectVisible, true);
  assert.doesNotMatch(controllerState.text, /현재 열린 Premiere 타임라인|타임라인 연결 완료/);

  await client.evaluate('document.getElementById("refreshSubtitleStatusButton").focus(); document.getElementById("refreshSubtitleStatusButton").click();');
  await client.waitFor('!document.getElementById("subtitleStatusModal").hidden', 5000);
  await client.waitFor('document.getElementById("subtitleRefreshGateTitle").textContent.indexOf("타임라인 연결 완료") >= 0', 5000);
  const modalState = await client.evaluate(`(() => {
    const modal = document.querySelector(".subtitle-status-modal");
    const rect = modal.getBoundingClientRect();
    return {
      title: document.getElementById("subtitleRefreshGateTitle").textContent,
      timeline: document.getElementById("subtitleActiveTimelineName").textContent,
      engine: document.getElementById("subtitleStatusWhisperx").textContent,
      fits: rect.left >= 0 && rect.right <= window.innerWidth
    };
  })()`);
  assert.match(modalState.title, /타임라인 연결 완료/);
  assert.match(modalState.timeline, /20260703_1654360037/);
  assert.ok(modalState.engine.length > 0);
  assert.equal(modalState.fits, true);
  await captureScreenshot(
    client,
    "status-modal-" + viewport.width + "x" + viewport.height + ".png"
  );

  await client.evaluate('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));');
  const closeState = await client.evaluate(`(() => ({
    hidden: document.getElementById("subtitleStatusModal").hidden,
    focusRestored: document.activeElement === document.getElementById("refreshSubtitleStatusButton")
  }))()`);
  assert.equal(closeState.hidden, true);
  assert.equal(closeState.focusRestored, true);

  await client.evaluate(`(() => {
    const h = window.__TFAgentSubtitleStatusQa;
    h.setSubtitleStagePanel("review");
    h.setSubtitleSubtab("preview");
    h.renderSubtitlePreviewForSelectedVariant();
    h.refreshSubtitleActionAvailability();
    document.querySelector('[data-subtitle-preview-variant="bilingual"]').click();
  })()`);
  await client.waitFor('document.querySelectorAll(".subtitle-preview-main-line").length === 3', 5000);
  const bilingualState = await client.evaluate(`(() => {
    const button = document.querySelector('[data-subtitle-preview-variant="bilingual"]');
    const preview = document.getElementById("subtitlePreview");
    const rect = preview.getBoundingClientRect();
    return {
      selected: button.getAttribute("aria-selected"),
      main: Array.from(document.querySelectorAll(".subtitle-preview-main-line")).map((node) => node.textContent),
      translated: Array.from(document.querySelectorAll(".subtitle-preview-translated-line")).map((node) => node.textContent),
      editableCount: preview.querySelectorAll('[contenteditable="true"]').length,
      fits: rect.left >= 0 && rect.right <= window.innerWidth
    };
  })()`);
  assert.equal(bilingualState.selected, "true");
  assert.deepEqual(bilingualState.main, [
    "첫 번째 메인 자막입니다.",
    "두 번째 메인 자막입니다.",
    "세 번째 메인 자막입니다."
  ]);
  assert.deepEqual(bilingualState.translated, [
    "This is the first translated subtitle.",
    "This is the second translated subtitle.",
    "This is the third translated subtitle."
  ]);
  assert.equal(bilingualState.editableCount, 0);
  assert.equal(bilingualState.fits, true);
  assert.deepEqual(await client.evaluate("window.__tfAgentQaErrors.slice()"), []);
  await client.evaluate('document.getElementById("subtitlePreview").scrollIntoView({ block: "center" });');
  await delay(100);
  await captureScreenshot(
    client,
    "bilingual-preview-" + viewport.width + "x" + viewport.height + ".png"
  );
}

async function main() {
  assert.equal(fs.existsSync(chromePath), true, "Chrome executable is missing.");
  fs.mkdirSync(artifactDir, { recursive: true });
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "tf-agent-chrome-"));
  const chrome = spawn(chromePath, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-allow-origins=*",
    "--remote-debugging-port=" + remotePort,
    "--user-data-dir=" + profileDir,
    "about:blank"
  ], {
    windowsHide: true,
    stdio: "ignore"
  });
  let client;
  try {
    const target = await waitForDebugTarget();
    client = new CdpClient(target.webSocketDebuggerUrl, injectedIndexSource());
    await client.connect();
    await client.send("Page.enable");
    await client.send("Runtime.enable");
    await client.send("Fetch.enable", {
      patterns: [{ urlPattern: "*client/index.js*", requestStage: "Request" }]
    });
    await client.send("Page.addScriptToEvaluateOnNewDocument", {
      source: cepMockScript()
    });
    const viewports = [
      { width: 375, height: 800 },
      { width: 768, height: 820 },
      { width: 1280, height: 900 }
    ];
    for (const viewport of viewports) {
      await runViewportScenario(client, viewport);
    }
    await client.send("Browser.close");
    process.stdout.write("Subtitle status/bilingual UI QA passed. Artifacts: " + artifactDir + "\n");
  } finally {
    if (!chrome.killed) {
      chrome.kill();
    }
    await delay(300);
    const resolvedProfile = path.resolve(profileDir);
    const resolvedTemp = path.resolve(os.tmpdir());
    assert.equal(
      resolvedProfile.startsWith(resolvedTemp + path.sep),
      true,
      "Refusing to remove a Chrome profile outside the temporary directory."
    );
    fs.rmSync(resolvedProfile, { recursive: true, force: true });
  }
}

main().catch(function (error) {
  process.stderr.write(String(error.stack || error) + "\n");
  process.exitCode = 1;
});
