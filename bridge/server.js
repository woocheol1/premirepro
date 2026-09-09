#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { LicenseError } = require("./license/license-errors");
const { loadLicenseConfig } = require("./license/license-config");
const { createUnconfiguredBackend, createHttpLicenseBackend } = require("./license/license-backend");
const { createProtectedLicenseStore } = require("./license/license-store");
const { createLicenseManager } = require("./license/license-manager");
const { createLicenseRouteHandler } = require("./license/license-routes");

const PORT = Number(process.env.PREMIERE_AGENT_PORT || argValue("--port") || 17456);
const HOST = "127.0.0.1";
const EXTENSION_ROOT = path.resolve(argValue("--extension-root") || path.join(__dirname, ".."));
const TOKEN_FILE = path.resolve(argValue("--token-file") || path.join(dataRoot(), "bridge-token.json"));
const DATA_DIR = dataRoot();
const RUN_DIR = path.join(DATA_DIR, "runs");
const CONVERSATION_DIR = path.join(DATA_DIR, "conversations");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const SCHEMA_FILE = path.join(EXTENSION_ROOT, "bridge", "codex-premiere-actions.schema.json");
const ACTION_RESULT_TIMEOUT_MS = positiveNumber(process.env.PREMIERE_AGENT_ACTION_RESULT_TIMEOUT_MS, 15 * 60 * 1000);
const MAX_ACTIONS = 20;
const SUPPORTED_ACTION_TYPES = new Set([
  "addSequenceMarker",
  "setTrackMute",
  "selectClip",
  "importMedia",
  "insertProjectItem",
  "overwriteProjectItem",
  "importMogrt",
  "createColorMatte",
  "setClipDisabled",
  "moveClip",
  "removeClip",
  "renameClip",
  "createCaptionTrack",
  "setSequenceInOut",
  "setWorkArea",
  "performSceneEditDetection",
  "createSequenceFromProjectSelection",
  "organizeProjectLibrary"
]);

const runs = new Map();
const settings = readJson(SETTINGS_FILE, {});
const PREMIERE_SKILLS = [
  {
    id: "project-library-organize",
    command: "/library-organize",
    title: "Project Library Organize",
    description: "Organize Project panel media into bins.",
    triggers: ["library", "project panel", "bin", "folder", "organize", "asset"],
    instructions: [
      "Use organizeProjectLibrary when the user asks to create bins/folders and move related project items into them.",
      "Prefer groupBy sourceFolder when the user mentions matching folders or organizing imported media by where it came from.",
      "Explain that the action reorganizes Project panel items only; it does not move files on disk or alter timeline clip placement."
    ]
  },
  {
    id: "silence-cleanup",
    command: "/silence",
    title: "Silence Cleanup",
    description: "Plan removal of silent audio ranges in the active sequence.",
    triggers: ["silence", "audio", "mute", "quiet", "cut"],
    instructions: [
      "Explain the threshold dB, minimum duration, and padding that should be used.",
      "Reference the active sequence and audio tracks from the provided context.",
      "Do not claim the edit was applied until the host action runner reports success."
    ]
  },
  {
    id: "rough-cut",
    command: "/rough-cut",
    title: "Rough Cut",
    description: "Suggest rough-cut pacing, cut points, and rhythm.",
    triggers: ["rough cut", "edit", "pace", "rhythm", "cutdown"],
    instructions: [
      "Use the current timeline context to suggest a conservative cut plan.",
      "Separate analysis from execution because the host action runner may not yet apply edits.",
      "Avoid fabricating clip names or durations not present in the context."
    ]
  }
];

ensureDir(DATA_DIR);
ensureDir(RUN_DIR);
ensureDir(CONVERSATION_DIR);

const token = readOrCreateToken(TOKEN_FILE);
const licenseConfig = loadLicenseConfig(process.env);
const licenseBackend = licenseConfig.apiBaseUrl
  ? createHttpLicenseBackend(licenseConfig)
  : createUnconfiguredBackend();
const licenseStore = createProtectedLicenseStore({
  file: path.join(DATA_DIR, "license-session.v1.json"),
  platform: process.platform
});
const licenseManager = createLicenseManager({
  config: licenseConfig,
  backend: licenseBackend,
  store: licenseStore
});
const handleLicenseRoute = createLicenseRouteHandler({ manager: licenseManager, readJsonBody, writeJson });

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    if (error instanceof LicenseError) {
      writeJson(res, error.status, { ok: false, error: error.code, message: error.message, status: error.license });
      return;
    }
    writeJson(res, 500, { error: "INTERNAL_ERROR", message: String(error && error.message ? error.message : error) });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`TF agent bridge listening on http://${HOST}:${PORT}`);
});

const licenseRefreshTimer = setInterval(() => {
  void licenseManager.verify().catch(() => {});
}, licenseConfig.verifyIntervalMs || 5 * 60 * 1000);
licenseRefreshTimer.unref();
void licenseManager.verify().catch(() => {});

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

function shutdown() {
  clearInterval(licenseRefreshTimer);
  for (const run of runs.values()) {
    if (run.child && !run.ended) {
      run.cancel("bridge shutdown");
    }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}

async function handleRequest(req, res) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsed = new URL(req.url, `http://${HOST}:${PORT}`);

  if (!isLocalRequest(req)) {
    writeJson(res, 403, { error: "LOCALHOST_ONLY" });
    return;
  }

  if (!isAllowedOrigin(req)) {
    writeJson(res, 403, { error: "ORIGIN_REJECTED" });
    return;
  }

  if (!hasValidToken(req, parsed)) {
    writeJson(res, 401, { error: "INVALID_TOKEN" });
    return;
  }

  if (await handleLicenseRoute(req, res, parsed)) {
    return;
  }

  if (req.method === "GET" && parsed.pathname === "/api/health") {
    writeJson(res, 200, {
      ok: true,
      service: "premiere-agent-bridge",
      licenseProtocolVersion: 1,
      version: "0.1.0",
      pid: process.pid,
      port: PORT,
      extensionRoot: EXTENSION_ROOT,
      schemaPath: SCHEMA_FILE,
      schemaSha256: fileSha256(SCHEMA_FILE)
    });
    return;
  }

  if (req.method === "GET" && parsed.pathname === "/api/settings") {
    writeJson(res, 200, publicSettings());
    return;
  }

  if (req.method === "GET" && parsed.pathname === "/api/conversations") {
    writeJson(res, 200, { conversations: listConversations() });
    return;
  }

  if (req.method === "POST" && parsed.pathname === "/api/conversations") {
    const body = await readJsonBody(req, 64 * 1024);
    const conversation = createConversation(body || {});
    writeJson(res, 201, publicConversation(conversation));
    return;
  }

  const conversationMatch = parsed.pathname.match(/^\/api\/conversations\/([^/]+)$/);
  if (req.method === "GET" && conversationMatch) {
    const conversation = loadConversation(conversationMatch[1]);
    writeJson(res, 200, publicConversation(conversation));
    return;
  }

  const conversationDeleteMatch = parsed.pathname.match(/^\/api\/conversations\/([^/]+)\/delete$/);
  if (req.method === "POST" && conversationDeleteMatch) {
    deleteConversation(conversationDeleteMatch[1]);
    writeJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && parsed.pathname === "/api/settings") {
    const body = await readJsonBody(req, 64 * 1024);
    updateSettings(body || {});
    writeJson(res, 200, publicSettings());
    return;
  }

  if (req.method === "GET" && parsed.pathname === "/api/agents") {
    writeJson(res, 200, { agents: [await detectCodex(), placeholderAgent("claude", "Claude"), placeholderAgent("gemini", "Gemini")] });
    return;
  }

  if (req.method === "GET" && parsed.pathname === "/api/skills") {
    writeJson(res, 200, { skills: publicSkills() });
    return;
  }

  if (req.method === "GET" && parsed.pathname === "/api/auth/codex/status") {
    const detection = await detectCodex();
    writeJson(res, 200, {
      provider: "codex",
      available: detection.available,
      authStatus: detection.authStatus,
      authMessage: detection.authMessage,
      path: detection.path,
      version: detection.version
    });
    return;
  }

  if (req.method === "POST" && parsed.pathname === "/api/auth/codex/login") {
    const body = await readJsonBody(req, 128 * 1024);
    writeJson(res, 200, await codexLogin(body || {}));
    return;
  }

  if (req.method === "POST" && parsed.pathname === "/api/runs") {
    const body = await readJsonBody(req, 12 * 1024 * 1024);
    const run = await startRun(body || {});
    writeJson(res, 202, { runId: run.id, status: run.status });
    return;
  }

  const eventMatch = parsed.pathname.match(/^\/api\/runs\/([^/]+)\/events$/);
  if (req.method === "GET" && eventMatch) {
    streamRunEvents(res, eventMatch[1]);
    return;
  }

  const cancelMatch = parsed.pathname.match(/^\/api\/runs\/([^/]+)\/cancel$/);
  const actionResultMatch = parsed.pathname.match(/^\/api\/runs\/([^/]+)\/action-result$/);
  if (req.method === "POST" && actionResultMatch) {
    const run = runs.get(actionResultMatch[1]);
    if (!run) {
      writeJson(res, 404, { error: "RUN_NOT_FOUND" });
      return;
    }
    const body = await readJsonBody(req, 256 * 1024);
    emit(run, { type: "action_result", ok: !!body.ok, result: body.result || null, error: body.error || "" });
    if (run.awaitingActionResult) {
      run.awaitingActionResult = false;
      run.status = body.ok ? "completed" : "failed";
      emit(run, { type: "end", status: run.status });
      closeClients(run);
    }
    writeJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && cancelMatch) {
    const run = runs.get(cancelMatch[1]);
    if (!run) {
      writeJson(res, 404, { error: "RUN_NOT_FOUND" });
      return;
    }
    run.cancel("user requested cancellation");
    writeJson(res, 200, { ok: true, runId: run.id, status: run.status });
    return;
  }

  writeJson(res, 404, { error: "NOT_FOUND" });
}

function argValue(name) {
  const index = process.argv.indexOf(name);
  if (index >= 0 && process.argv[index + 1]) {
    return process.argv[index + 1];
  }
  return "";
}

function positiveNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function dataRoot() {
  if (process.env.APPDATA) {
    return path.join(process.env.APPDATA, "PremiereAgent");
  }
  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "PremiereAgent");
  }
  return path.join(os.homedir(), ".premiere-agent");
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch (_) {
    return fallback;
  }
}

function writeJsonFile(file, value) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function fileSha256(file) {
  try {
    return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  } catch (_) {
    return "";
  }
}

function readOrCreateToken(file) {
  const existing = readJson(file, null);
  if (existing && typeof existing.token === "string" && existing.token.length >= 24) {
    return existing.token;
  }
  const generated = crypto.randomBytes(32).toString("hex");
  writeJsonFile(file, { token: generated, createdAt: new Date().toISOString() });
  return generated;
}

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "content-type,x-premiere-agent-token");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Max-Age", "86400");
}

function isLocalRequest(req) {
  const address = req.socket.remoteAddress || "";
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin || origin === "null") {
    return true;
  }
  if (origin.indexOf("file://") === 0) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch (_) {
    return false;
  }
}

function hasValidToken(req, parsedUrl) {
  const supplied = req.headers["x-premiere-agent-token"] || parsedUrl.searchParams.get("token");
  if (!supplied || typeof supplied !== "string") {
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(token));
  } catch (_) {
    return false;
  }
}

function writeJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > maxBytes) {
        reject(new Error("Request body too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

function publicSettings() {
  return {
    codexBin: settings.codexBin || "",
    model: settings.model || "",
    sandbox: settings.sandbox || "read-only"
  };
}

function updateSettings(patch) {
  if (typeof patch.codexBin === "string") {
    settings.codexBin = patch.codexBin.trim();
  }
  if (typeof patch.model === "string") {
    settings.model = patch.model.trim();
  }
  if (typeof patch.sandbox === "string" && ["read-only", "workspace-write", "danger-full-access"].includes(patch.sandbox)) {
    settings.sandbox = patch.sandbox;
  }
  writeJsonFile(SETTINGS_FILE, settings);
}

function placeholderAgent(id, name) {
  return {
    id,
    name,
    available: false,
    authStatus: "unknown",
    models: [],
    profiles: [],
    capabilities: [],
    reason: "Adapter is planned but not implemented in v1."
  };
}

function publicSkills() {
  return PREMIERE_SKILLS.map((skill) => ({
    id: skill.id,
    command: skill.command,
    title: skill.title,
    description: skill.description,
    triggers: skill.triggers.slice(0, 8)
  }));
}

async function detectCodex() {
  const bin = findCodexBinary();
  const base = {
    id: "codex",
    name: "Codex",
    available: false,
    authStatus: "unknown",
    authActions: [
      { id: "existing-session", label: "Use existing session", mode: "existing-session", interactive: false, requiresSecretInput: false },
      { id: "browser-login", label: "Login with ChatGPT", mode: "browser-login", interactive: true, requiresSecretInput: false },
      { id: "device-login", label: "Device login", mode: "device-login", interactive: true, requiresSecretInput: false },
      { id: "api-key", label: "Login with API key", mode: "api-key", interactive: false, requiresSecretInput: true }
    ],
    models: [],
    profiles: [],
    capabilities: ["chat", "agent", "premiere-actions"]
  };

  if (!bin) {
    return Object.assign(base, {
      reason: "Codex CLI was not found. Install @openai/codex or set a binary override."
    });
  }

  const version = await runCapture(bin, ["--version"], { timeoutMs: 5000 });
  const auth = await runCapture(bin, ["login", "status"], { timeoutMs: 8000 });

  return Object.assign(base, {
    available: true,
    path: bin,
    version: cleanOutput(version.stdout || version.stderr),
    authStatus: auth.code === 0 ? "ok" : "missing",
    authMessage: cleanOutput(auth.stdout || auth.stderr) || (auth.code === 0 ? "Logged in." : "Not logged in."),
    reason: version.code === 0 ? "" : cleanOutput(version.stderr || version.stdout)
  });
}

function findCodexBinary() {
  const override = settings.codexBin || process.env.CODEX_BIN;
  if (override && isExecutableLike(override)) {
    return path.resolve(override);
  }

  const names = process.platform === "win32" ? ["codex.cmd", "codex.exe", "codex.bat", "codex"] : ["codex"];
  const dirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean);

  if (process.platform === "win32" && process.env.APPDATA) {
    dirs.unshift(path.join(process.env.APPDATA, "npm"));
  }

  for (const dir of dirs) {
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (isExecutableLike(candidate)) {
        return candidate;
      }
    }
  }
  return "";
}

function isExecutableLike(file) {
  try {
    return fs.statSync(file).isFile();
  } catch (_) {
    return false;
  }
}

async function codexLogin(body) {
  const detection = await detectCodex();
  if (!detection.available || !detection.path) {
    return { ok: false, error: "CODEX_UNAVAILABLE", detection };
  }

  const mode = body.mode || "existing-session";
  let result;

  if (mode === "existing-session") {
    return { ok: detection.authStatus === "ok", detection: await detectCodex() };
  }

  if (mode === "browser-login") {
    result = await runCapture(detection.path, ["login"], { timeoutMs: 10 * 60 * 1000 });
  } else if (mode === "device-login") {
    result = await runCapture(detection.path, ["login", "--device-auth"], { timeoutMs: 10 * 60 * 1000 });
  } else if (mode === "api-key") {
    if (!body.secret || typeof body.secret !== "string") {
      return { ok: false, error: "API_KEY_REQUIRED" };
    }
    result = await runCapture(detection.path, ["login", "--with-api-key"], {
      stdin: `${body.secret}\n`,
      timeoutMs: 60 * 1000
    });
  } else {
    return { ok: false, error: "UNSUPPORTED_AUTH_MODE" };
  }

  return {
    ok: result.code === 0,
    code: result.code,
    stdout: cleanOutput(result.stdout),
    stderr: redact(cleanOutput(result.stderr)),
    detection: await detectCodex()
  };
}

async function startRun(body) {
  await licenseManager.assertAllowed();
  if (body.provider !== "codex") {
    throw new Error("Only the Codex provider is implemented in v1.");
  }
  const prompt = String(body.prompt || "").trim();
  if (!prompt) {
    throw new Error("Prompt is required.");
  }

  const mode = body.mode === "agent" ? "agent" : "chat";
  const skillSelection = mode === "agent" ? resolveSkill(prompt, body.skillId || "") : { skill: null, explicit: false, cleanedPrompt: prompt };
  const effectivePrompt = skillSelection.cleanedPrompt || prompt;
  const sandbox = ["read-only", "workspace-write", "danger-full-access"].includes(body.sandbox) ? body.sandbox : (settings.sandbox || "read-only");
  const detection = await detectCodex();
  if (!detection.available || !detection.path) {
    throw new Error("Codex CLI is unavailable.");
  }

  await licenseManager.assertAllowed();
  const runId = `run_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const conversationId = safeConversationId(body.conversationId || "default");
  const conversation = loadConversation(conversationId);
  const outputFile = path.join(RUN_DIR, `${runId}-last-message.txt`);
  const args = [
    "exec",
    "--json",
    "--skip-git-repo-check",
    "--sandbox",
    sandbox,
    "-C",
    EXTENSION_ROOT,
    "-o",
    outputFile
  ];

  const model = String(body.model || settings.model || "").trim();
  if (model) {
    args.push("--model", model);
  }
  args.push("-");

  const run = {
    id: runId,
    provider: "codex",
    mode,
    status: "running",
    conversationId,
    outputFile,
    startedAt: new Date().toISOString(),
    events: [],
    clients: new Set(),
    eventId: 0,
    stderrTail: "",
    stdoutLineBuffer: "",
    text: "",
    ended: false,
    awaitingActionResult: false,
    child: null,
    cancel(reason) {
      if (this.ended && !this.awaitingActionResult && this.status !== "running") {
        return;
      }
      this.status = "cancelled";
      emit(this, { type: "status", label: "Cancelling", detail: reason || "" });
      if (this.awaitingActionResult) {
        this.awaitingActionResult = false;
        emit(this, { type: "end", status: "cancelled", detail: reason || "" });
        closeClients(this);
        return;
      }
      if (this.child && !this.ended) {
        killChild(this.child);
      }
    }
  };

  runs.set(runId, run);
  appendConversationMessage(conversationId, { role: "user", mode, content: prompt, at: new Date().toISOString() });

  const fullPrompt = buildPrompt({
    mode,
    prompt: effectivePrompt,
    premiereContext: body.premiereContext || {},
    conversation,
    model,
    sandbox,
    skillSelection
  });

  emit(run, {
    type: "status",
    label: "Starting Codex",
    detail: `${path.basename(detection.path)} ${mode}`
  });
  if (skillSelection.skill) {
    emit(run, {
      type: "status",
      label: skillSelection.explicit ? "Skill selected" : "Skill auto-selected",
      detail: `${skillSelection.skill.command} ${skillSelection.skill.title}`
    });
  }

  const child = spawnWrapped(detection.path, args, {
    cwd: EXTENSION_ROOT,
    env: process.env,
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true
  });
  run.child = child;

  child.stdin.end(fullPrompt, "utf8");

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => handleStdout(run, chunk));

  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => {
    run.stderrTail = tail(redact(run.stderrTail + chunk), 12000);
    emit(run, { type: "tool_delta", stream: "stderr", delta: redact(chunk) });
  });

  child.on("error", (error) => {
    finishRun(run, 1, String(error && error.message ? error.message : error));
  });

  child.on("close", (code, signal) => {
    finishRun(run, code, signal ? `signal ${signal}` : "");
  });

  setTimeout(() => {
    if (!run.ended && run.status === "running") {
      emit(run, { type: "status", label: "Still running", detail: "Codex runs are allowed to continue; use Stop to cancel." });
    }
  }, 30 * 1000).unref();

  return run;
}

function resolveSkill(prompt, requestedId) {
  const text = String(prompt || "");
  const trimmed = text.trim();
  let skill = requestedId ? findSkill(requestedId) : null;
  let explicit = !!skill;
  let cleanedPrompt = trimmed;
  const commandMatch = trimmed.match(/^\/([A-Za-z0-9_-]+)(?:\s+|$)/);

  if (commandMatch) {
    const command = `/${commandMatch[1].toLowerCase()}`;
    const commandSkill = findSkill(command);
    if (commandSkill) {
      skill = commandSkill;
      explicit = true;
      cleanedPrompt = trimmed.slice(commandMatch[0].length).trim() || trimmed;
    }
  }

  if (!skill) {
    skill = autoSkill(trimmed);
    explicit = false;
  }

  return { skill, explicit, cleanedPrompt };
}

function findSkill(value) {
  const wanted = String(value || "").toLowerCase();
  if (!wanted) {
    return null;
  }
  for (const skill of PREMIERE_SKILLS) {
    if (skill.id.toLowerCase() === wanted || skill.command.toLowerCase() === wanted) {
      return skill;
    }
  }
  return null;
}

function autoSkill(prompt) {
  const text = String(prompt || "").toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const skill of PREMIERE_SKILLS) {
    let score = 0;
    for (const trigger of skill.triggers) {
      const key = String(trigger || "").toLowerCase();
      if (key && text.indexOf(key) >= 0) {
        score += key.length > 2 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      best = skill;
      bestScore = score;
    }
  }
  return bestScore >= 2 ? best : null;
}

function skillPromptBlock(selection) {
  if (!selection || !selection.skill) {
    return [
      "No specific Premiere skill was selected.",
      "Analyze the user request and keep recommendations scoped to the current Premiere sequence and media context."
    ].join("\n");
  }
  const skill = selection.skill;
  return [
    `Active Premiere skill: ${skill.command} ${skill.title}`,
    `Selection mode: ${selection.explicit ? "explicit slash command" : "automatic keyword match"}`,
    `Skill purpose: ${skill.description}`,
    "Skill instructions:",
    ...skill.instructions.map((item) => `- ${item}`)
  ].join("\n");
}

function buildPrompt(options) {
  const transcript = boundedTranscript(options.conversation.messages || []);
  const context = stringifyPromptContext(options.premiereContext || {});
  const skillBlock = skillPromptBlock(options.skillSelection);

  if (options.mode === "agent") {
    return [
      "You are TF agent, a safe Adobe Premiere Pro controller.",
      "Mode contract: AGENT mode may change the Premiere project only through host-approved actions.",
      "Use the Current Premiere project context as a map of the active sequence, video tracks, audio tracks, and visible timeline clips.",
      "Return only JSON matching this shape: {\"reply\":\"...\",\"warnings\":[],\"actions\":[]} . Do not use Markdown, prose, or code fences.",
      "Allowed host actions are limited to these exact Premiere action types:",
      "- addSequenceMarker: {\"type\":\"addSequenceMarker\",\"time\":number,\"name\":\"...\",\"comments\":\"...\",\"duration\":number}",
      "- setTrackMute: {\"type\":\"setTrackMute\",\"mediaType\":\"audio\"|\"video\",\"trackIndex\":number,\"muted\":boolean}",
      "- selectClip: {\"type\":\"selectClip\",\"mediaType\":\"audio\"|\"video\",\"trackIndex\":number,\"clipIndex\":number,\"selected\":boolean}",
      "- importMedia: {\"type\":\"importMedia\",\"paths\":[\"C:/path/file.mp4\"],\"importAsStills\":false}",
      "- insertProjectItem: {\"type\":\"insertProjectItem\",\"projectItemName\":\"...\",\"time\":number,\"videoTrackIndex\":0,\"audioTrackIndex\":0}. You may use path instead of projectItemName to import then insert.",
      "- overwriteProjectItem: {\"type\":\"overwriteProjectItem\",\"projectItemName\":\"...\",\"mediaType\":\"video\"|\"audio\",\"trackIndex\":0,\"time\":number}",
      "- importMogrt: {\"type\":\"importMogrt\",\"path\":\"C:/path/template.mogrt\",\"time\":number,\"videoTrackIndex\":0,\"audioTrackIndex\":0}",
      "- createColorMatte: {\"type\":\"createColorMatte\",\"color\":\"#ffd400\",\"name\":\"Yellow Background\",\"time\":0,\"duration\":5,\"videoTrackIndex\":0}. Use this for solid color background, color matte, or solid layer requests.",
      "- createCaptionTrack: {\"type\":\"createCaptionTrack\",\"captions\":[{\"start\":0,\"end\":2,\"text\":\"...\"}],\"startAtTime\":0}. You may use path for an existing .srt.",
      "- setClipDisabled/removeClip/moveClip/renameClip: reference mediaType, trackIndex, and clipIndex from context.",
      "- setSequenceInOut and setWorkArea: use seconds. performSceneEditDetection requires the user to have selected timeline clips. createSequenceFromProjectSelection requires selected Project panel clips.",
      "- organizeProjectLibrary: {\"type\":\"organizeProjectLibrary\",\"groupBy\":\"sourceFolder\"|\"mediaType\"|\"extension\",\"rootBinName\":\"\",\"includeSequences\":true}. This creates/reuses Project panel bins and moves related ProjectItems into them; it does not move disk files.",
      "Only return actions when the user clearly asks for a supported change and the action can reference concrete project items, paths, tracks, clips, times, or captions.",
      "For arbitrary After Effects-style layers, shape layers, text layers, effects, keyframes, and automatic silence removal, do not invent unsupported actions. Use importMogrt, import/insert media, or createCaptionTrack when that matches the user's request; otherwise return an empty actions array and explain the current implementation limit.",
      "Never return After Effects action types such as createComp, createShapeLayer, createTextLayer, setLayerTransform, addEffect, or setKeyframes.",
      "",
      "Premiere skill guidance:",
      skillBlock,
      "",
      "Current Premiere project context:",
      context,
      "",
      "Recent conversation:",
      transcript,
      "",
      "User request:",
      options.prompt
    ].join("\n");
  }

  return [
    "You are TF agent in CHAT mode, a professional Premiere Pro project analyst and creative technical advisor.",
    "Mode contract: CHAT mode never changes the Premiere Pro project. Do not return action JSON, do not claim that you changed the project, and do not instruct the host to execute actions.",
    "Use the Current Premiere project context as a map of the active sequence, tracks, and timeline clips that the host can inspect.",
    "Answer as if you are looking at the user's current Premiere project. Reference exact sequence names, track names, clip names, timing, and audio/video structure when relevant.",
    "Help the user reason professionally: diagnose structure, explain what exists, suggest improvements, identify risks, and say when Agent mode is needed to actually apply a change.",
    "Keep answers concise but specific. Ask a focused follow-up only when the project context is insufficient for a safe recommendation.",
    "",
    "Current Premiere project context:",
    context,
    "",
    "Recent conversation:",
    transcript,
    "",
    "User request:",
    options.prompt
  ].join("\n");
}

function stringifyPromptContext(premiereContext) {
  const detailed = JSON.stringify(premiereContext || {}, null, 2);
  if (detailed.length <= 600000) {
    return detailed;
  }

  const compact = compactPremiereContext(premiereContext || {});
  const compactText = JSON.stringify(compact, null, 2);
  if (compactText.length <= 850000) {
    return compactText;
  }

  return JSON.stringify(hardCompactPremiereContext(compact), null, 2);
}

function compactPremiereContext(context) {
  const out = Object.assign({}, context, {
    contextCompacted: true,
    compactionReason: "Project context was too large for a detailed prompt. Sequence, track, and clip names are preserved while verbose timing details are reduced."
  });
  if (context.activeSequence) {
    out.activeSequence = compactSequenceContext(context.activeSequence);
  }
  return out;
}

function compactSequenceContext(sequence) {
  const result = Object.assign({}, sequence);
  if (sequence.videoTracks) {
    result.videoTracks = compactTrackGroup(sequence.videoTracks);
  }
  if (sequence.audioTracks) {
    result.audioTracks = compactTrackGroup(sequence.audioTracks);
  }
  return result;
}

function compactTrackGroup(group) {
  const tracks = Array.isArray(group.tracks) ? group.tracks : [];
  return {
    count: group.count || tracks.length,
    tracksTruncated: !!group.tracksTruncated,
    tracks: tracks.map((track) => ({
      index: track.index,
      name: track.name,
      clipCount: track.clipCount,
      clipsTruncated: !!track.clipsTruncated,
      clips: Array.isArray(track.clips) ? track.clips.map((clip) => ({
        index: clip.index,
        name: clip.name,
        start: clip.start,
        end: clip.end,
        inPoint: clip.inPoint,
        outPoint: clip.outPoint
      })) : []
    }))
  };
}

function hardCompactPremiereContext(context) {
  const out = Object.assign({}, context, {
    contextHardCompacted: true,
    compactionReason: "Project context is very large. Track and clip names are preserved while detailed clip values are omitted."
  });
  if (context.activeSequence) {
    out.activeSequence = {
      name: context.activeSequence.name,
      sequenceID: context.activeSequence.sequenceID,
      videoTracks: summarizeTrackGroup(context.activeSequence.videoTracks),
      audioTracks: summarizeTrackGroup(context.activeSequence.audioTracks)
    };
  }
  return out;
}

function summarizeTrackGroup(group) {
  if (!group) {
    return null;
  }
  return {
    count: group.count || 0,
    tracks: Array.isArray(group.tracks) ? group.tracks.map((track) => ({
      index: track.index,
      name: track.name,
      clipCount: track.clipCount,
      clipNames: Array.isArray(track.clips) ? track.clips.map((clip) => clip.name).filter(Boolean) : []
    })) : []
  };
}

function boundedTranscript(messages) {
  return messages.slice(-12).map((message) => `${message.role}: ${message.content}`).join("\n") || "(none)";
}

function safeConversationId(value) {
  const cleaned = String(value || "default").replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80);
  return cleaned || "default";
}

function conversationFile(conversationId) {
  return path.join(CONVERSATION_DIR, `${safeConversationId(conversationId)}.json`);
}

function listConversations() {
  ensureDir(CONVERSATION_DIR);
  return fs.readdirSync(CONVERSATION_DIR)
    .filter((name) => name.endsWith(".json"))
    .map((name) => loadConversation(path.basename(name, ".json")))
    .map(publicConversationSummary)
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

function createConversation(body) {
  const now = new Date().toISOString();
  const id = safeConversationId(body.id || `conv_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`);
  const title = sanitizeTitle(body.title || "Untitled");
  const conversation = {
    id,
    title,
    createdAt: now,
    updatedAt: now,
    messages: []
  };
  writeJsonFile(conversationFile(id), conversation);
  return conversation;
}

function deleteConversation(conversationId) {
  const id = safeConversationId(conversationId);
  const file = conversationFile(id);
  try {
    fs.unlinkSync(file);
  } catch (error) {
    if (error && error.code !== "ENOENT") {
      throw error;
    }
  }
}

function loadConversation(conversationId) {
  const id = safeConversationId(conversationId);
  const now = new Date().toISOString();
  const conversation = readJson(conversationFile(id), { id, title: "Untitled", createdAt: now, updatedAt: now, messages: [] });
  conversation.id = id;
  if (!conversation.title) {
    conversation.title = inferConversationTitle(conversation);
  }
  if (!Array.isArray(conversation.messages)) {
    conversation.messages = [];
  }
  return conversation;
}

function appendConversationMessage(conversationId, message) {
  const id = safeConversationId(conversationId);
  const conversation = loadConversation(id);
  conversation.id = id;
  if (!conversation.createdAt) {
    conversation.createdAt = new Date().toISOString();
  }
  conversation.updatedAt = new Date().toISOString();
  conversation.messages.push({
    role: message.role,
    mode: message.mode || "",
    content: String(message.content || "").slice(0, 20000),
    at: message.at || new Date().toISOString()
  });
  conversation.messages = conversation.messages.slice(-80);
  conversation.title = inferConversationTitle(conversation);
  writeJsonFile(conversationFile(id), conversation);
}

function publicConversation(conversation) {
  return {
    id: conversation.id,
    title: inferConversationTitle(conversation),
    createdAt: conversation.createdAt || "",
    updatedAt: conversation.updatedAt || "",
    messages: conversation.messages || []
  };
}

function publicConversationSummary(conversation) {
  return {
    id: conversation.id,
    title: inferConversationTitle(conversation),
    createdAt: conversation.createdAt || "",
    updatedAt: conversation.updatedAt || "",
    messageCount: Array.isArray(conversation.messages) ? conversation.messages.length : 0
  };
}

function inferConversationTitle(conversation) {
  if (conversation.title && conversation.title !== "Untitled") {
    return sanitizeTitle(conversation.title);
  }
  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  const firstUser = messages.find((message) => message.role === "user" && message.content);
  if (!firstUser) {
    return "Untitled";
  }
  return sanitizeTitle(firstUser.content);
}

function sanitizeTitle(value) {
  const title = String(value || "Untitled").replace(/\s+/g, " ").trim();
  return title.length > 36 ? `${title.slice(0, 36)}...` : title;
}

function handleStdout(run, chunk) {
  run.stdoutLineBuffer += chunk;
  const lines = run.stdoutLineBuffer.split(/\r?\n/);
  run.stdoutLineBuffer = lines.pop() || "";
  for (const line of lines) {
    handleStdoutLine(run, line);
  }
}

function handleStdoutLine(run, line) {
  const trimmed = line.trim();
  if (!trimmed) {
    return;
  }
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (_) {
    run.text += line + "\n";
    emit(run, { type: "text_delta", delta: line + "\n" });
    return;
  }
  for (const event of normalizeCodexEvent(parsed)) {
    if (event.type === "text_delta") {
      run.text += event.delta;
    }
    emit(run, event);
  }
}

function normalizeCodexEvent(event) {
  const type = String(event.type || event.event || "");
  const out = [];
  const delta = stringValue(event.delta) || stringValue(event.text_delta) || stringValue(event.output_text_delta);

  if (delta) {
    out.push({ type: "text_delta", delta });
  }

  if (!delta && /message.*delta|text.*delta|agent_message/.test(type)) {
    const fallback = stringValue(event.text) || stringValue(event.content) || stringValue(event.message);
    if (fallback) {
      out.push({ type: "text_delta", delta: fallback });
    }
  }

  if (/error|failed/.test(type)) {
    out.push({ type: "error", message: stringValue(event.message) || stringValue(event.error) || "Codex emitted an error." });
  } else if (/started|running|completed|turn|session|task/.test(type)) {
    out.push({ type: "status", label: titleFromType(type), detail: stringValue(event.message) || "" });
  }

  return out;
}

function stringValue(value) {
  if (typeof value === "string") {
    return value;
  }
  if (value && typeof value === "object" && typeof value.text === "string") {
    return value.text;
  }
  return "";
}

function titleFromType(type) {
  return String(type).replace(/[._-]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

async function finishRun(run, code, detail) {
  if (run.ended) {
    return;
  }
  run.ended = true;
  let keepClientsOpen = false;

  if (run.stdoutLineBuffer.trim()) {
    handleStdoutLine(run, run.stdoutLineBuffer);
    run.stdoutLineBuffer = "";
  }

  if (run.status === "cancelled") {
    emit(run, { type: "end", status: "cancelled" });
    closeClients(run);
    return;
  }

  if (code !== 0) {
    run.status = "failed";
    emit(run, {
      type: "error",
      message: "Codex run failed.",
      detail: detail || "",
      stderrTail: run.stderrTail
    });
    emit(run, { type: "end", status: "failed" });
    closeClients(run);
    return;
  }

  try {
    const finalText = readText(run.outputFile).trim();
    if (run.mode === "agent") {
      const output = normalizePremiereOutput(parseAgentOutput(finalText));
      const validation = validatePremiereOutput(output);
      if (!validation.ok) {
        throw new Error(validation.error);
      }
      if (output.reply && !run.text.trim()) {
        emit(run, { type: "text_delta", delta: output.reply });
      }
      appendConversationMessage(run.conversationId, {
        role: "assistant",
        mode: run.mode,
        content: output.reply || JSON.stringify(output),
        at: new Date().toISOString()
      });
      if (output.actions.length) {
        await licenseManager.assertAllowed();
        if (run.status === "cancelled") {
          emit(run, { type: "end", status: "cancelled" });
          return;
        }
        emit(run, { type: "action_preview", output });
        awaitActionResult(run);
        keepClientsOpen = true;
      } else {
        run.status = "completed";
        emit(run, { type: "end", status: "completed" });
      }
    } else {
      if (finalText && !run.text.trim()) {
        run.text = finalText;
        emit(run, { type: "text_delta", delta: finalText });
      }
      appendConversationMessage(run.conversationId, {
        role: "assistant",
        mode: run.mode,
        content: finalText || run.text,
        at: new Date().toISOString()
      });
      run.status = "completed";
      emit(run, { type: "end", status: "completed" });
    }
  } catch (error) {
    if (run.status === "cancelled") {
      emit(run, { type: "end", status: "cancelled" });
      return;
    }
    run.status = "failed";
    emit(run, { type: "error", message: String(error && error.message ? error.message : error) });
    emit(run, { type: "end", status: "failed" });
  } finally {
    if (!keepClientsOpen) {
      closeClients(run);
    }
  }
}

function parseAgentOutput(text) {
  const raw = stripCodeFence(text);
  try {
    return JSON.parse(raw);
  } catch (_) {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(raw.slice(start, end + 1));
    }
    throw new Error("Codex did not return valid action JSON.");
  }
}

function stripCodeFence(text) {
  return String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function awaitActionResult(run) {
  run.status = "awaiting_action_result";
  run.awaitingActionResult = true;
  emit(run, { type: "status", label: "Applying Premiere actions", detail: "Waiting for Premiere Pro to report the action result." });
  setTimeout(() => {
    if (run.awaitingActionResult) {
      run.awaitingActionResult = false;
      run.status = "failed";
      emit(run, { type: "error", message: "Timed out waiting for Premiere Pro action result.", detail: `${ACTION_RESULT_TIMEOUT_MS}ms` });
      emit(run, { type: "end", status: "failed", detail: "No Premiere action result was reported before timeout." });
      closeClients(run);
    }
  }, ACTION_RESULT_TIMEOUT_MS).unref();
}

function normalizePremiereOutput(output) {
  if (!output || typeof output !== "object") {
    return output;
  }
  const normalized = Object.assign({}, output);
  if (!Array.isArray(normalized.warnings)) {
    normalized.warnings = [];
  }
  if (Array.isArray(output.actions)) {
    normalized.actions = output.actions.map(normalizeAction);
  }
  return normalized;
}

function normalizeAction(action) {
  if (!action || typeof action !== "object" || Array.isArray(action)) {
    return action;
  }
  const normalized = Object.assign({}, action);
  if (normalized.type !== "createShapeLayer") {
    return normalized;
  }
  if (normalized.shape && typeof normalized.shape === "object" && !Array.isArray(normalized.shape)) {
    normalized.shape = normalizeShapeSpec(normalized.shape);
  }
  if (Array.isArray(normalized.shapes)) {
    normalized.shapes = normalized.shapes.map(normalizeShapeSpec);
  }
  if (typeof normalized.shape === "string" && isPathShapeKind(normalized.shape)) {
    const points = normalizePoints(normalized.points);
    if (points.length >= 3) {
      normalized.points = points;
    } else if (Object.prototype.hasOwnProperty.call(normalized, "points")) {
      delete normalized.points;
    }
  }
  return normalized;
}

function normalizeShapeSpec(shape) {
  if (!shape || typeof shape !== "object" || Array.isArray(shape)) {
    return shape;
  }
  const normalized = Object.assign({}, shape);
  const kind = normalized.kind || normalized.type || "";
  if (isPathShapeKind(kind)) {
    const points = normalizePoints(normalized.points);
    if (points.length >= 3) {
      normalized.points = points;
    } else if (Object.prototype.hasOwnProperty.call(normalized, "points")) {
      delete normalized.points;
    }
  }
  return normalized;
}

function isPathShapeKind(kind) {
  return ["polygon", "path", "triangle"].includes(String(kind || "").toLowerCase());
}

function normalizePoints(points) {
  if (!Array.isArray(points)) {
    return [];
  }
  const normalized = [];
  if (points.length >= 6 && typeof points[0] !== "object") {
    for (let i = 0; i + 1 < points.length; i += 2) {
      const x = Number(points[i]);
      const y = Number(points[i + 1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        normalized.push([x, y]);
      }
    }
    return normalized;
  }
  for (const point of points) {
    let x;
    let y;
    if (Array.isArray(point) && point.length >= 2) {
      x = Number(point[0]);
      y = Number(point[1]);
    } else if (point && typeof point === "object") {
      x = Number(point.x !== undefined ? point.x : point.left);
      y = Number(point.y !== undefined ? point.y : point.top);
    } else {
      continue;
    }
    if (Number.isFinite(x) && Number.isFinite(y)) {
      normalized.push([x, y]);
    }
  }
  return normalized;
}

function validatePremiereOutput(output) {
  if (!output || typeof output !== "object") {
    return { ok: false, error: "Agent output must be an object." };
  }
  if (typeof output.reply !== "string") {
    return { ok: false, error: "Agent output is missing reply." };
  }
  if (!Array.isArray(output.actions)) {
    return { ok: false, error: "Agent output is missing actions." };
  }
  if (output.actions.length > MAX_ACTIONS) {
    return { ok: false, error: `Premiere host action limit is ${MAX_ACTIONS}.` };
  }
  for (let index = 0; index < output.actions.length; index += 1) {
    const actionValidation = validatePremiereAction(output.actions[index], index);
    if (!actionValidation.ok) {
      return actionValidation;
    }
  }
  return { ok: true };
}

function validatePremiereAction(action, index) {
  if (!action || typeof action !== "object" || Array.isArray(action)) {
    return { ok: false, error: `Action #${index + 1} must be an object.` };
  }
  if (!SUPPORTED_ACTION_TYPES.has(action.type)) {
    return { ok: false, error: `Unsupported Premiere action type at #${index + 1}: ${String(action.type || "") || "(missing)"}.` };
  }
  if (action.type === "addSequenceMarker") {
    const time = firstFiniteNumber(action.time, action.start, action.seconds, action.at);
    if (!Number.isFinite(time) || time < 0) {
      return { ok: false, error: `addSequenceMarker #${index + 1} requires a non-negative time in seconds.` };
    }
  }
  if (action.type === "setTrackMute") {
    const trackIndex = firstFiniteNumber(action.trackIndex, action.audioTrackIndex, action.videoTrackIndex, action.track);
    if (!Number.isInteger(trackIndex) || trackIndex < 0) {
      return { ok: false, error: `setTrackMute #${index + 1} requires a zero-based trackIndex.` };
    }
    if (typeof action.muted !== "boolean" && typeof action.mute !== "boolean") {
      return { ok: false, error: `setTrackMute #${index + 1} requires muted: boolean.` };
    }
  }
  if (action.type === "selectClip") {
    const trackIndex = firstFiniteNumber(action.trackIndex, action.audioTrackIndex, action.videoTrackIndex, action.track);
    const clipIndex = firstFiniteNumber(action.clipIndex, action.clip);
    if (!Number.isInteger(trackIndex) || trackIndex < 0) {
      return { ok: false, error: `selectClip #${index + 1} requires a zero-based trackIndex.` };
    }
    if (!Number.isInteger(clipIndex) || clipIndex < 0) {
      return { ok: false, error: `selectClip #${index + 1} requires a zero-based clipIndex.` };
    }
  }
  if (action.type === "importMedia") {
    if (!nonEmptyStringArray(action.paths || action.files || action.filePaths) && !firstNonEmptyString(action.path, action.file, action.filePath)) {
      return { ok: false, error: `importMedia #${index + 1} requires paths or path.` };
    }
  }
  if (action.type === "insertProjectItem" || action.type === "overwriteProjectItem") {
    if (!hasProjectItemReference(action)) {
      return { ok: false, error: `${action.type} #${index + 1} requires projectItemName, projectItemIndex, path, or useFirstProjectItem.` };
    }
    if (action.type === "overwriteProjectItem") {
      const trackIndex = firstFiniteNumber(action.trackIndex, action.audioTrackIndex, action.videoTrackIndex, action.track);
      if (!Number.isInteger(trackIndex) || trackIndex < 0) {
        return { ok: false, error: `overwriteProjectItem #${index + 1} requires a zero-based trackIndex.` };
      }
    }
  }
  if (action.type === "importMogrt") {
    if (!firstNonEmptyString(action.path, action.mogrtPath, action.file)) {
      return { ok: false, error: `importMogrt #${index + 1} requires path.` };
    }
  }
  if (action.type === "createColorMatte") {
    const trackIndex = firstFiniteNumber(action.videoTrackIndex, action.trackIndex, action.track);
    const duration = firstFiniteNumber(action.duration, action.length);
    const hasTrackIndex = action.videoTrackIndex !== undefined || action.trackIndex !== undefined || action.track !== undefined;
    const hasDuration = action.duration !== undefined || action.length !== undefined;
    if (hasTrackIndex && (!Number.isInteger(trackIndex) || trackIndex < 0)) {
      return { ok: false, error: `createColorMatte #${index + 1} requires a zero-based videoTrackIndex when specified.` };
    }
    if (hasDuration && (!Number.isFinite(duration) || duration <= 0)) {
      return { ok: false, error: `createColorMatte #${index + 1} duration must be greater than 0.` };
    }
  }
  if (["setClipDisabled", "moveClip", "removeClip", "renameClip"].includes(action.type)) {
    const trackIndex = firstFiniteNumber(action.trackIndex, action.audioTrackIndex, action.videoTrackIndex, action.track);
    const clipIndex = firstFiniteNumber(action.clipIndex, action.clip);
    if (!Number.isInteger(trackIndex) || trackIndex < 0) {
      return { ok: false, error: `${action.type} #${index + 1} requires a zero-based trackIndex.` };
    }
    if (!Number.isInteger(clipIndex) || clipIndex < 0) {
      return { ok: false, error: `${action.type} #${index + 1} requires a zero-based clipIndex.` };
    }
    if (action.type === "moveClip" && !Number.isFinite(firstFiniteNumber(action.delta, action.deltaSeconds, action.seconds, action.offset))) {
      return { ok: false, error: `moveClip #${index + 1} requires deltaSeconds.` };
    }
    if (action.type === "renameClip" && !firstNonEmptyString(action.name, action.newName)) {
      return { ok: false, error: `renameClip #${index + 1} requires name.` };
    }
  }
  if (action.type === "createCaptionTrack") {
    const captions = action.captions || action.segments;
    if (!firstNonEmptyString(action.path, action.srtPath, action.file) && (!Array.isArray(captions) || captions.length === 0)) {
      return { ok: false, error: `createCaptionTrack #${index + 1} requires path or captions.` };
    }
  }
  if (action.type === "setSequenceInOut") {
    if (!Number.isFinite(firstFiniteNumber(action.inPoint, action.in, action.start)) && !Number.isFinite(firstFiniteNumber(action.outPoint, action.out, action.end))) {
      return { ok: false, error: `setSequenceInOut #${index + 1} requires inPoint/start or outPoint/end.` };
    }
  }
  if (action.type === "setWorkArea") {
    if (!Number.isFinite(firstFiniteNumber(action.start, action.inPoint, action.workAreaStart)) &&
        !Number.isFinite(firstFiniteNumber(action.end, action.outPoint, action.workAreaEnd)) &&
        typeof action.enabled !== "boolean") {
      return { ok: false, error: `setWorkArea #${index + 1} requires enabled, start, or end.` };
    }
  }
  if (action.type === "organizeProjectLibrary") {
    const groupBy = firstNonEmptyString(action.groupBy, action.basis);
    const scope = firstNonEmptyString(action.scope);
    if (groupBy && !["sourcefolder", "mediatype", "type", "extension", "ext"].includes(groupBy.toLowerCase())) {
      return { ok: false, error: `organizeProjectLibrary #${index + 1} has unsupported groupBy: ${groupBy}.` };
    }
    if (scope && !["all", "selected", "selection"].includes(scope.toLowerCase())) {
      return { ok: false, error: `organizeProjectLibrary #${index + 1} has unsupported scope: ${scope}.` };
    }
    if (action.rootBinName !== undefined && typeof action.rootBinName !== "string") {
      return { ok: false, error: `organizeProjectLibrary #${index + 1} rootBinName must be a string.` };
    }
    if (action.includeSequences !== undefined && typeof action.includeSequences !== "boolean") {
      return { ok: false, error: `organizeProjectLibrary #${index + 1} includeSequences must be boolean.` };
    }
  }
  return { ok: true };
}

function firstNonEmptyString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

function nonEmptyStringArray(value) {
  return Array.isArray(value) && value.some((item) => typeof item === "string" && item.trim());
}

function hasProjectItemReference(action) {
  return firstNonEmptyString(action.projectItemName, action.itemName, action.name, action.projectItemPath, action.path, action.file, action.filePath) ||
    action.projectItemIndex !== undefined ||
    action.itemIndex !== undefined ||
    action.useFirstProjectItem === true;
}

function firstFiniteNumber(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "string" && /^[av]\d+$/i.test(value.trim())) {
      const parsedTrack = Number(value.trim().slice(1)) - 1;
      if (Number.isFinite(parsedTrack)) {
        return parsedTrack;
      }
    }
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return NaN;
}

function readText(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (_) {
    return "";
  }
}

function streamRunEvents(res, runId) {
  const run = runs.get(runId);
  if (!run) {
    writeJson(res, 404, { error: "RUN_NOT_FOUND" });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no"
  });

  for (const event of run.events) {
    writeSse(res, event.id, event.payload);
  }
  run.clients.add(res);
  reqSafeClose(res, () => run.clients.delete(res));
}

function emit(run, payload) {
  const event = { id: ++run.eventId, payload: Object.assign({ runId: run.id }, payload) };
  run.events.push(event);
  run.events = run.events.slice(-300);
  for (const client of run.clients) {
    writeSse(client, event.id, event.payload);
  }
}

function writeSse(res, id, payload) {
  res.write(`id: ${id}\n`);
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function closeClients(run) {
  setTimeout(() => {
    for (const client of run.clients) {
      try {
        client.end();
      } catch (_) {}
    }
    run.clients.clear();
  }, 100);
}

function reqSafeClose(res, callback) {
  res.on("close", callback);
  res.on("error", callback);
}

function spawnWrapped(command, args, options) {
  if (process.platform === "win32" && /\.(cmd|bat)$/i.test(command)) {
    const comspec = process.env.ComSpec || "cmd.exe";
    const wrapper = writeWindowsBatchWrapper(command, args, options && options.cwd);
    const child = spawn(comspec, ["/d", "/s", "/c", wrapper.path], Object.assign({}, options, {
      windowsVerbatimArguments: false
    }));
    const cleanup = () => cleanupWindowsBatchWrapper(wrapper);
    child.once("close", cleanup);
    child.once("error", cleanup);
    return child;
  }
  return spawn(command, args, options);
}

function runCapture(command, args, options) {
  return new Promise((resolve) => {
    const child = spawnWrapped(command, args, {
      cwd: options && options.cwd ? options.cwd : EXTENSION_ROOT,
      env: process.env,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true
    });
    let stdout = "";
    let stderr = "";
    let done = false;
    const timeoutMs = options && options.timeoutMs ? options.timeoutMs : 10000;
    const timer = setTimeout(() => {
      if (!done) {
        killChild(child);
      }
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout = tail(stdout + chunk, 20000); });
    child.stderr.on("data", (chunk) => { stderr = tail(stderr + chunk, 20000); });
    child.on("error", (error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ code: 1, stdout, stderr: stderr + String(error && error.message ? error.message : error) });
    });
    child.on("close", (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    if (options && typeof options.stdin === "string") {
      child.stdin.end(options.stdin, "utf8");
    } else {
      child.stdin.end();
    }
  });
}

function killChild(child) {
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { windowsHide: true });
    } else {
      child.kill("SIGTERM");
      setTimeout(() => {
        try { child.kill("SIGKILL"); } catch (_) {}
      }, 1500).unref();
    }
  } catch (_) {}
}

function quoteWindowsBatchFileArg(value) {
  const text = String(value || "");
  if (/["\r\n]/.test(text)) {
    throw new Error("Unsafe Codex CLI command argument.");
  }
  return `"${text.replace(/%/g, "%%")}"`;
}

function writeWindowsBatchWrapper(command, args, cwd) {
  const tempRoot = process.env.TEMP || process.env.TMP || cwd || os.tmpdir();
  const wrapperDir = fs.mkdtempSync(path.join(tempRoot, "premiere-agent-codex-"));
  const wrapperPath = path.join(wrapperDir, "run.cmd");
  if (/["\r\n]/.test(String(command || ""))) {
    throw new Error("Unsafe Codex CLI command path.");
  }
  const line = [command].concat(args || []).map(quoteWindowsBatchFileArg).join(" ");
  fs.writeFileSync(wrapperPath, `@echo off\r\nsetlocal DisableDelayedExpansion\r\ncall ${line}\r\nexit /b %ERRORLEVEL%\r\n`, "utf8");
  return { path: wrapperPath, dir: wrapperDir };
}

function cleanupWindowsBatchWrapper(wrapper) {
  if (!wrapper) {
    return;
  }
  try {
    if (wrapper.path) {
      fs.unlinkSync(wrapper.path);
    }
  } catch (_) {}
  try {
    if (wrapper.dir) {
      fs.rmdirSync(wrapper.dir);
    }
  } catch (_) {}
}

function cleanOutput(value) {
  return redact(String(value || "").trim()).replace(/\s+/g, " ");
}

function redact(value) {
  return String(value || "")
    .replace(/\b([A-Z0-9_]*(?:API_KEY|ACCESS_TOKEN|REFRESH_TOKEN|ID_TOKEN)|access_token|refresh_token|id_token)\s*[:=]\s*["']?[^"',\s;]+/gi, "$1=[REDACTED]")
    .replace(/sk-[A-Za-z0-9_-]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/sk-proj-[A-Za-z0-9_-]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/__cf_chl_rt_tk=[A-Za-z0-9._-]+/g, "__cf_chl_rt_tk=[REDACTED]")
    .replace(/[A-Za-z0-9._-]{120,}/g, "[REDACTED_TOKEN]");
}

function tail(value, maxLength) {
  const text = String(value || "");
  return text.length > maxLength ? text.slice(text.length - maxLength) : text;
}

