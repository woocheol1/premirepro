#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

const PORT = Number(process.env.AE_AGENT_PORT || argValue("--port") || 17456);
const HOST = "127.0.0.1";
const EXTENSION_ROOT = path.resolve(argValue("--extension-root") || path.join(__dirname, ".."));
const TOKEN_FILE = path.resolve(argValue("--token-file") || path.join(dataRoot(), "bridge-token.json"));
const DATA_DIR = dataRoot();
const RUN_DIR = path.join(DATA_DIR, "runs");
const CONVERSATION_DIR = path.join(DATA_DIR, "conversations");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const SCHEMA_FILE = path.join(EXTENSION_ROOT, "bridge", "codex-ae-actions.schema.json");
const ACTION_RESULT_TIMEOUT_MS = positiveNumber(process.env.AE_AGENT_ACTION_RESULT_TIMEOUT_MS, 15 * 60 * 1000);

const runs = new Map();
const settings = readJson(SETTINGS_FILE, {});
const AE_SKILLS = [
  {
    id: "character-rig",
    command: "/character-rig",
    title: "Character Rig",
    description: "캐릭터, 날개, 얼굴 파츠처럼 여러 레이어를 null 리그에 묶어 애니메이션합니다.",
    triggers: ["character", "bird", "wing", "face", "rig", "parent", "캐릭터", "새", "날개", "얼굴", "리그", "부모"],
    instructions: [
      "Create a named null controller first, then create every visible part with a unique name.",
      "Set each part's transform before setParent, then parent every part to the null controller.",
      "Animate the parent null for whole-character motion and animate child rotations only for local movement such as wing flaps.",
      "Use filled simple shape layers with ellipse, rect, triangle, or path shapes; path/triangle points must contain at least three valid [x,y] vertices.",
      "For birds, make readable body, head, wings, tail, beak, eye, and cheek parts instead of using only overlapping outline ellipses."
    ]
  },
  {
    id: "kinetic-text",
    command: "/kinetic-text",
    title: "Kinetic Text",
    description: "텍스트 레이어와 키프레임으로 자막, 타이틀, 강조 모션을 만듭니다.",
    triggers: ["text", "title", "caption", "subtitle", "kinetic", "타이틀", "자막", "텍스트", "문구", "글자"],
    instructions: [
      "Use createTextLayer for text, set readable positions, and keep text inside the comp safe area.",
      "Use opacity, position, scale, or rotation keyframes for entrance and emphasis.",
      "Name every text layer by purpose, for example Title Main, Subtitle, or Caption 01.",
      "Prefer short staged keyframes over excessive tiny keyframes."
    ]
  },
  {
    id: "logo-reveal",
    command: "/logo-reveal",
    title: "Logo Reveal",
    description: "로고/브랜드 등장 모션, 글로우, 그림자, 블러를 조합합니다.",
    triggers: ["logo", "brand", "reveal", "intro", "로고", "브랜드", "인트로", "등장"],
    instructions: [
      "Build a clear center-focused composition with named logo/text/shape layers.",
      "Use safe effects sparingly: Glow, Drop Shadow, Gaussian Blur, Fill, Gradient Ramp, or 4-Color Gradient.",
      "If using blur or glow, add settings with practical values and keyframe opacity or scale for the reveal.",
      "Avoid relying on external footage unless the current AE context shows matching layers already exist."
    ]
  },
  {
    id: "lower-third",
    command: "/lower-third",
    title: "Lower Third",
    description: "이름표, 방송 자막, 정보 바 같은 하단 그래픽을 만듭니다.",
    triggers: ["lower third", "name tag", "caption bar", "nameplate", "하단", "이름표", "정보바", "뉴스"],
    instructions: [
      "Place the design in the lower third safe area and keep text legible.",
      "Use separate background, accent, primary text, and secondary text layers.",
      "Animate the background and text with short position or opacity keyframes.",
      "Use shape strokes and fills instead of complex effects unless explicitly requested."
    ]
  },
  {
    id: "motion-background",
    command: "/motion-bg",
    title: "Motion Background",
    description: "배경 패턴, 그라데이션, 추상 모션 배경을 생성합니다.",
    triggers: ["background", "gradient", "pattern", "loop", "배경", "그라데이션", "패턴", "루프"],
    instructions: [
      "Create background layers behind foreground content and use names beginning with BG.",
      "Use large shape layers, Gradient Ramp, 4-Color Gradient, Fractal Noise, or Turbulent Displace when useful.",
      "Keep opacity and colors controlled so foreground text stays readable.",
      "For loops, make first and last keyframes match."
    ]
  },
  {
    id: "effect-polish",
    command: "/effect-polish",
    title: "Effect Polish",
    description: "선택 레이어나 기존 레이어에 안전한 효과와 세팅을 적용합니다.",
    triggers: ["effect", "glow", "blur", "shadow", "polish", "효과", "글로우", "블러", "그림자", "보정"],
    instructions: [
      "Target existing layer names from Current AE context when possible; otherwise create named layers first.",
      "Use addEffect with a safe effect name and a settings object for common parameters.",
      "Prefer match-name-safe built-in effects: Fill, Gaussian Blur, Fast Box Blur, Glow, Drop Shadow, Tint, Gradient Ramp, Fractal Noise, Turbulent Displace, and Expression Controls.",
      "Do not stack many heavy effects unless the user explicitly asks for a complex look."
    ]
  }
];

ensureDir(DATA_DIR);
ensureDir(RUN_DIR);
ensureDir(CONVERSATION_DIR);

const token = readOrCreateToken(TOKEN_FILE);

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    writeJson(res, 500, { error: "INTERNAL_ERROR", message: String(error && error.message ? error.message : error) });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`AE Agent bridge listening on http://${HOST}:${PORT}`);
});

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

function shutdown() {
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

  if (req.method === "GET" && parsed.pathname === "/api/health") {
    writeJson(res, 200, {
      ok: true,
      service: "ae-agent-bridge",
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
    return path.join(process.env.APPDATA, "AEAgent");
  }
  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "AEAgent");
  }
  return path.join(os.homedir(), ".ae-agent");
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
  res.setHeader("Access-Control-Allow-Headers", "content-type,x-ae-agent-token");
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
  const supplied = req.headers["x-ae-agent-token"] || parsedUrl.searchParams.get("token");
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
  return AE_SKILLS.map((skill) => ({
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
    capabilities: ["chat", "agent", "safe-ae-actions"]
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
      if (this.ended && !this.awaitingActionResult) {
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
      if (this.child) {
        killChild(this.child);
      }
    }
  };

  runs.set(runId, run);
  appendConversationMessage(conversationId, { role: "user", mode, content: prompt, at: new Date().toISOString() });

  const fullPrompt = buildPrompt({
    mode,
    prompt: effectivePrompt,
    aeContext: body.aeContext || {},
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
  for (const skill of AE_SKILLS) {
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
  for (const skill of AE_SKILLS) {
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
      "No specific AE skill was selected.",
      "Analyze the user request and choose the safest combination of comp setup, layer creation, transforms, parenting, effects, and keyframes."
    ].join("\n");
  }
  const skill = selection.skill;
  return [
    `Active AE skill: ${skill.command} ${skill.title}`,
    `Selection mode: ${selection.explicit ? "explicit slash command" : "automatic keyword match"}`,
    `Skill purpose: ${skill.description}`,
    "Skill instructions:",
    ...skill.instructions.map((item) => `- ${item}`)
  ].join("\n");
}

function buildPrompt(options) {
  const transcript = boundedTranscript(options.conversation.messages || []);
  const context = stringifyPromptContext(options.aeContext || {});
  const skillBlock = skillPromptBlock(options.skillSelection);

  if (options.mode === "agent") {
    return [
      "You are AE Agent, a safe Adobe After Effects controller.",
      "Mode contract: AGENT mode is the only mode that changes the After Effects project. Produce executable safe actions for the host.",
      "Use the Current AE project context as a full project map: all compositions, layers, sources, text, parent links, effects, and key effect properties that the host can inspect.",
      "Return only JSON matching this shape: {\"reply\":\"...\",\"warnings\":[],\"actions\":[...]} . Do not use Markdown, prose, or code fences.",
      "The host will execute only these safe action types: ensureComp, createComp, setCompSettings, createShapeLayer, createTextLayer, createNullLayer, setLayerTransform, setParent, addEffect, setKeyframes.",
      "For a new composition, use createComp with name or compName, width, height, duration, frameRate, pixelAspect, bgColor/backgroundColor, and optional open:false.",
      "For existing composition setting changes, use setCompSettings with comp or compName when the target is not the active composition. It can change width, height, duration, frameRate, pixelAspect, bgColor/backgroundColor, workAreaStart, workAreaDuration, displayStartTime, and newName.",
      "Use multiple createShapeLayer actions for separate visual parts. For motion, use setKeyframes on position, scale, rotation, or opacity.",
      "Use stable unique layer names. For creation actions, put the layer name in name. For target actions, put the exact existing layer name in layer.",
      "Actions apply to the active composition unless an action includes comp or compName. If the request names a non-active composition from Current AE context, include that exact composition name in comp.",
      "Never call setParent, setLayerTransform, addEffect, or setKeyframes for a layer before that layer has been created or is present in Current AE context.",
      "For parented rigs, create a named null layer first, create visible parts, set their local transforms, then setParent children to the null and animate the null for whole-object motion.",
      "For keyframes, prefer keyframes: [{\"time\":0,\"value\":[x,y]}]. Rotation and opacity values may be [number]; position and anchorPoint [x,y]; scale [x,y] or [x,y,z].",
      "For shape layers, prefer shape/shapes objects with kind, size, offset, points, fillColor, fillOpacity, strokeColor, and strokeWidth. Colors may be 0-1 or 0-255 RGB arrays.",
      "Never send polygon/path/triangle shapes with empty points. If points are present, include at least three valid [x,y] vertices; if unsure, use ellipse or rect.",
      "Allowed effects by display name or match name: Fill, Gaussian Blur, Fast Box Blur, Glow, Drop Shadow, Tint, Gradient Ramp, 4-Color Gradient, Fractal Noise, Turbulent Displace, Transform, Slider Control, Angle Control, Color Control, Checkbox Control, Point Control, 3D Point Control, Dropdown Control, Layer Control.",
      "For effects, use addEffect with effect and optional settings. Keep settings practical: blur/radius under 80, glow intensity under 3, opacity 0-100.",
      "Prefer named layers so later actions can target them. Keep values practical for the active comp dimensions.",
      "For a flying bird, do not approximate it as outline ovals. Build filled, readable parts: body, belly, head, front wing, back wing, tail feathers, beak, eye, and cheek; parent them to a null and keyframe the null from offscreen left into the frame.",
      "",
      "AE skill guidance:",
      skillBlock,
      "",
      "Current AE project context:",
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
    "You are AE Agent in CHAT mode, a professional After Effects project analyst and creative technical advisor.",
    "Mode contract: CHAT mode never changes the After Effects project. Do not return action JSON, do not claim that you changed the project, and do not instruct the host to execute actions.",
    "Use the Current AE project context as a full project map: all compositions, layers, sources, text, parent links, effects, and key effect properties that the host can inspect.",
    "Answer as if you are looking at the user's current AE project. Reference exact composition names, layer names, effects, parenting, timing, and dimensions when relevant.",
    "Help the user reason professionally: diagnose structure, explain what exists, suggest improvements, identify risks, and say when Agent mode is needed to actually apply a change.",
    "Keep answers concise but specific. Ask a focused follow-up only when the project context is insufficient for a safe recommendation.",
    "",
    "Current AE project context:",
    context,
    "",
    "Recent conversation:",
    transcript,
    "",
    "User request:",
    options.prompt
  ].join("\n");
}

function stringifyPromptContext(aeContext) {
  const detailed = JSON.stringify(aeContext || {}, null, 2);
  if (detailed.length <= 600000) {
    return detailed;
  }

  const compact = compactAeContext(aeContext || {});
  const compactText = JSON.stringify(compact, null, 2);
  if (compactText.length <= 850000) {
    return compactText;
  }

  return JSON.stringify(hardCompactAeContext(compact), null, 2);
}

function compactAeContext(context) {
  const out = Object.assign({}, context, {
    contextCompacted: true,
    compactionReason: "Project context was too large for a detailed prompt. Layer/effect names are preserved; verbose effect properties and long text are reduced."
  });
  if (Array.isArray(context.comps)) {
    out.comps = context.comps.map((comp) => ({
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
      layers: Array.isArray(comp.layers) ? comp.layers.map(compactLayerContext) : []
    }));
  }
  if (Array.isArray(context.footage)) {
    out.footage = context.footage.map((item) => ({
      index: item.index,
      name: item.name,
      typeName: item.typeName,
      width: item.width,
      height: item.height,
      duration: item.duration
    }));
  }
  return out;
}

function compactLayerContext(layer) {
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
    effects: Array.isArray(layer.effects) ? layer.effects.map((effect) => ({
      index: effect.index,
      name: effect.name,
      matchName: effect.matchName,
      enabled: effect.enabled !== false
    })) : [],
    maskCount: layer.maskCount || 0
  };
}

function hardCompactAeContext(context) {
  const out = Object.assign({}, context, {
    contextHardCompacted: true,
    compactionReason: "Project context is very large. Each comp keeps layer names and effect names, while detailed per-layer values are omitted."
  });
  if (Array.isArray(context.comps)) {
    out.comps = context.comps.map((comp) => ({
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
      layers: Array.isArray(comp.layers) ? comp.layers.map((layer) => ({
        index: layer.index,
        name: layer.name,
        typeName: layer.typeName,
        parent: layer.parent || null,
        effects: Array.isArray(layer.effects) ? layer.effects.map((effect) => effect.name || effect.matchName).filter(Boolean) : []
      })) : []
    }));
  }
  return out;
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
  const title = sanitizeTitle(body.title || "새 대화");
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
  const conversation = readJson(conversationFile(id), { id, title: "새 대화", createdAt: now, updatedAt: now, messages: [] });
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
  if (conversation.title && conversation.title !== "새 대화") {
    return sanitizeTitle(conversation.title);
  }
  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  const firstUser = messages.find((message) => message.role === "user" && message.content);
  if (!firstUser) {
    return "새 대화";
  }
  return sanitizeTitle(firstUser.content);
}

function sanitizeTitle(value) {
  const title = String(value || "새 대화").replace(/\s+/g, " ").trim();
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

function finishRun(run, code, detail) {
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
      const output = normalizeAeOutput(parseAgentOutput(finalText));
      const validation = validateAeOutput(output);
      if (!validation.ok) {
        throw new Error(validation.error);
      }
      if (output.reply && !run.text.trim()) {
        emit(run, { type: "text_delta", delta: output.reply });
      }
      emit(run, { type: "action_preview", output });
      appendConversationMessage(run.conversationId, {
        role: "assistant",
        mode: run.mode,
        content: output.reply || JSON.stringify(output),
        at: new Date().toISOString()
      });
      awaitActionResult(run);
      keepClientsOpen = true;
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
  emit(run, { type: "status", label: "Applying AE actions", detail: "Waiting for After Effects to report the action result." });
  setTimeout(() => {
    if (run.awaitingActionResult) {
      run.awaitingActionResult = false;
      run.status = "failed";
      emit(run, { type: "error", message: "Timed out waiting for After Effects action result.", detail: `${ACTION_RESULT_TIMEOUT_MS}ms` });
      emit(run, { type: "end", status: "failed", detail: "No AE action result was reported before timeout." });
      closeClients(run);
    }
  }, ACTION_RESULT_TIMEOUT_MS).unref();
}

function normalizeAeOutput(output) {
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

function validateAeOutput(output) {
  const allowedTypes = new Set([
    "ensureComp",
    "createComp",
    "setCompSettings",
    "createShapeLayer",
    "createTextLayer",
    "createNullLayer",
    "setLayerTransform",
    "setParent",
    "addEffect",
    "setKeyframes"
  ]);
  const allowedEffects = new Set([
    "fill",
    "adbe fill",
    "gaussian blur",
    "gaussian blur 2",
    "adbe gaussian blur 2",
    "glow",
    "adbe glow",
    "adbe glo2",
    "drop shadow",
    "adbe drop shadow",
    "tint",
    "adbe tint",
    "fast box blur",
    "adbe box blur2",
    "gradient ramp",
    "adbe ramp",
    "4-color gradient",
    "4 color gradient",
    "adbe 4colorgradient",
    "fractal noise",
    "adbe fractal noise",
    "turbulent displace",
    "adbe turbulent displace",
    "transform",
    "adbe geometry2",
    "slider control",
    "adbe slider control",
    "angle control",
    "adbe angle control",
    "color control",
    "adbe color control",
    "checkbox control",
    "adbe checkbox control",
    "point control",
    "adbe point control",
    "3d point control",
    "adbe point3d control",
    "dropdown control",
    "adbe dropdown control",
    "layer control",
    "adbe layer control"
  ]);

  if (!output || typeof output !== "object") {
    return { ok: false, error: "Agent output must be an object." };
  }
  if (typeof output.reply !== "string") {
    return { ok: false, error: "Agent output is missing reply." };
  }
  if (!Array.isArray(output.actions)) {
    return { ok: false, error: "Agent output is missing actions." };
  }
  if (output.actions.length > 80) {
    return { ok: false, error: "Too many actions." };
  }
  for (const action of output.actions) {
    if (!action || !allowedTypes.has(action.type)) {
      return { ok: false, error: `Unsupported action type: ${action && action.type}` };
    }
    if (action.type === "addEffect" && !allowedEffects.has(String(action.effect || "").toLowerCase())) {
      return { ok: false, error: `Effect is not allowlisted: ${action.effect}` };
    }
  }
  return { ok: true };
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
    return spawn(comspec, ["/d", "/s", "/c", quoteCmdLine([command].concat(args))], options);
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

function quoteCmdLine(args) {
  return args.map((arg) => {
    const value = String(arg);
    if (!/[ \t"&|<>^]/.test(value)) {
      return value;
    }
    return `"${value.replace(/"/g, '\\"')}"`;
  }).join(" ");
}

function cleanOutput(value) {
  return redact(String(value || "").trim()).replace(/\s+/g, " ");
}

function redact(value) {
  return String(value || "")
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
