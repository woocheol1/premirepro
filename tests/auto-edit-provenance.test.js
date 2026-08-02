const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const provenancePath = path.join(repoRoot, "client", "auto-edit-provenance.json");
const EXPECTED_SOURCE_SHA = "8fd96c8357923ad8edac74da6fd690bae16ad7c9";
const EXPECTED_PIPELINES = new Set([
  "animated-explainer",
  "animation",
  "avatar-spokesperson",
  "character-animation",
  "cinematic",
  "clip-factory",
  "documentary-montage",
  "framework-smoke",
  "hybrid",
  "localization-dub",
  "podcast-repurpose",
  "screen-demo",
  "talking-head"
]);
const DISALLOWED_REUSE_MODES = new Set([
  "direct-use",
  "direct-copy",
  "copy",
  "adapt-source",
  "source-copy"
]);
const SECRET_KEY_PATTERN = /(api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|secret|credential|private[_-]?key|bearer)/i;
const SECRET_VALUE_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{20,}\b/,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bBearer\s+[A-Za-z0-9._~-]{16,}\b/i
];
const SPEECH_OR_SUBTITLE_DEPENDENCY = /(speech|subtitle|caption|transcript|diariz|whisper|\btts\b)/i;
const NON_PORTABLE_PATH_PATTERN = /^(?:[A-Za-z]:[\\/]|\\\\|\/|~[\\/]|%[^%]+%[\\/])|(?:\b(?:Users|Documents and Settings|home|AppData|CursorDevelop2)\b)/i;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function collectSecretLikePaths(value, currentPath = "root", matches = []) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectSecretLikePaths(item, `${currentPath}[${index}]`, matches));
    return matches;
  }
  if (!isRecord(value)) {
    if (typeof value === "string" && SECRET_VALUE_PATTERNS.some((pattern) => pattern.test(value))) {
      matches.push(currentPath);
    }
    return matches;
  }
  for (const [key, child] of Object.entries(value)) {
    const childPath = `${currentPath}.${key}`;
    if (SECRET_KEY_PATTERN.test(key)) matches.push(childPath);
    collectSecretLikePaths(child, childPath, matches);
  }
  return matches;
}

function validateProvenance(contract) {
  const errors = [];
  if (!isRecord(contract)) return ["contract must be an object"];
  if (contract.schema_version !== "1.0") errors.push("schema_version must be 1.0");
  if (contract.source_sha !== EXPECTED_SOURCE_SHA) errors.push("source_sha does not match the frozen source commit");
  if (!isRecord(contract.source)) {
    errors.push("source metadata is required");
  } else {
    if (typeof contract.source.path !== "string" || NON_PORTABLE_PATH_PATTERN.test(contract.source.path)) {
      errors.push("source.path must be a portable logical repository identifier");
    }
    if (contract.source.commit_sha !== EXPECTED_SOURCE_SHA) errors.push("source.commit_sha does not match the frozen source commit");
    if (typeof contract.source.tree_sha !== "string" || !/^[0-9a-f]{40}$/i.test(contract.source.tree_sha)) {
      errors.push("source.tree_sha must be a git tree SHA");
    }
    if (contract.source.license_spdx !== "AGPL-3.0-only") errors.push("source license must be AGPL-3.0-only");
    if (contract.source.license_path !== "LICENSE") errors.push("source license path must be LICENSE");
  }
  if (!isRecord(contract.license) || contract.license.spdx !== "AGPL-3.0-only") {
    errors.push("license metadata must identify AGPL-3.0-only");
  } else if (typeof contract.license.source_path !== "string" || NON_PORTABLE_PATH_PATTERN.test(contract.license.source_path)) {
    errors.push("license.source_path must be portable");
  }
  if (!isRecord(contract.target_policy) || contract.target_policy.speech_or_subtitle_runtime !== false) {
    errors.push("target policy must disable speech/subtitle runtimes");
  }

  if (!Array.isArray(contract.pipelines)) {
    errors.push("pipelines must be an array");
  } else {
    if (contract.pipelines.length !== EXPECTED_PIPELINES.size) {
      errors.push(`expected exactly ${EXPECTED_PIPELINES.size} pipeline rows`);
    }
    const names = contract.pipelines.map((row) => row && row.name);
    if (new Set(names).size !== names.length) errors.push("pipeline names must be unique");
    for (const expectedName of EXPECTED_PIPELINES) {
      if (!names.includes(expectedName)) errors.push(`missing manifest row: ${expectedName}`);
    }

    for (const row of contract.pipelines) {
      if (!isRecord(row)) {
        errors.push("each pipeline row must be an object");
        continue;
      }
      if (typeof row.name !== "string" || !EXPECTED_PIPELINES.has(row.name)) errors.push("unknown pipeline name");
      if (typeof row.manifest_path !== "string" || !/^pipeline_defs\/[A-Za-z0-9._-]+\.yaml$/.test(row.manifest_path)) {
        errors.push(`${row.name || "pipeline"} has an invalid manifest_path`);
      }
      if (typeof row.source_manifest_sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(row.source_manifest_sha256)) {
        errors.push(`${row.name || "pipeline"} has no source manifest digest`);
      }
      if (typeof row.source_status !== "string" || !["production", "beta"].includes(row.source_status)) {
        errors.push(`${row.name || "pipeline"} must identify production or beta status`);
      }
      if (typeof row.capability !== "string" || row.capability.trim() === "") errors.push(`${row.name || "pipeline"} has no capability`);
      if (!Array.isArray(row.inputs) || row.inputs.length === 0) errors.push(`${row.name || "pipeline"} has no inputs`);
      if (!Array.isArray(row.outputs) || row.outputs.length === 0) errors.push(`${row.name || "pipeline"} has no outputs`);
      if (!isRecord(row.runtime)) {
        errors.push(`${row.name || "pipeline"} has no runtime contract`);
      } else {
        if (!Array.isArray(row.runtime.dependencies)) errors.push(`${row.name || "pipeline"} runtime.dependencies must be an array`);
        for (const dependency of row.runtime.dependencies || []) {
          if (typeof dependency !== "string" || SPEECH_OR_SUBTITLE_DEPENDENCY.test(dependency)) {
            errors.push(`${row.name || "pipeline"} declares a speech/subtitle runtime dependency`);
          }
        }
        if (row.runtime.speech_or_subtitle !== false) errors.push(`${row.name || "pipeline"} speech_or_subtitle must be false`);
        if (row.runtime.target_owned !== true) errors.push(`${row.name || "pipeline"} runtime must be target-owned`);
      }
      if (!isRecord(row.target_capability) || typeof row.target_capability.id !== "string" || row.target_capability.id.trim() === "") {
        errors.push(`${row.name || "pipeline"} must have exactly one target capability mapping`);
      }
      if (Array.isArray(row.target_capabilities) || Array.isArray(row.target_capability_mappings)) {
        errors.push(`${row.name || "pipeline"} must not contain multiple target capability mappings`);
      }
      if (typeof row.reuse_mode !== "string" || DISALLOWED_REUSE_MODES.has(row.reuse_mode)) {
        errors.push(`${row.name || "pipeline"} has a forbidden reuse mode`);
      }
      if (!isRecord(row.agpl_reuse)) {
        errors.push(`${row.name || "pipeline"} has no AGPL reuse status`);
      } else {
        if (row.agpl_reuse.distributable !== false) errors.push(`${row.name || "pipeline"} AGPL material cannot be distributable`);
        if (row.agpl_reuse.code_copy !== false) errors.push(`${row.name || "pipeline"} must not copy AGPL code`);
        if (row.agpl_reuse.source_code_copied !== false) errors.push(`${row.name || "pipeline"} source_code_copied must be false`);
        if (row.agpl_reuse.prompts_copied !== false) errors.push(`${row.name || "pipeline"} prompts_copied must be false`);
        if (row.agpl_reuse.assets_copied !== false) errors.push(`${row.name || "pipeline"} assets_copied must be false`);
      }
      if (typeof row.relevance !== "string" || row.relevance.trim() === "") errors.push(`${row.name || "pipeline"} has no relevance statement`);
      if (typeof row.risk_exclusion_reason !== "string" || row.risk_exclusion_reason.trim() === "") {
        errors.push(`${row.name || "pipeline"} has no risk/exclusion reason`);
      }
    }
  }
  const secretPaths = collectSecretLikePaths(contract);
  if (secretPaths.length > 0) errors.push(`secret-like fields/values found at ${secretPaths.join(", ")}`);
  return errors;
}

test("OpenMontage provenance contract covers all 13 manifests without unsafe reuse", () => {
  const contract = JSON.parse(fs.readFileSync(provenancePath, "utf8"));
  const errors = validateProvenance(contract);
  assert.deepEqual(errors, [], errors.join("; "));
  assert.equal(contract.pipelines.length, 13);
  assert.equal(new Set(contract.pipelines.map((row) => row.name)).size, 13);
  assert.equal(contract.source_sha, EXPECTED_SOURCE_SHA);
});

test("provenance failure fixtures fail closed at the contract boundary", () => {
  const baseline = JSON.parse(fs.readFileSync(provenancePath, "utf8"));
  const fixtures = [
    ["missing manifest", (contract) => { contract.pipelines.pop(); }],
    ["direct copy", (contract) => { contract.pipelines[0].reuse_mode = "direct-copy"; }],
    ["subtitle runtime", (contract) => { contract.pipelines[0].runtime.dependencies.push("subtitle-runtime"); }],
    ["secret-like value", (contract) => { contract.metadata = { api_key: "sk-test-only-not-a-secret" }; }]
  ];
  for (const [name, mutate] of fixtures) {
    const fixture = JSON.parse(JSON.stringify(baseline));
    mutate(fixture);
    assert.notDeepEqual(validateProvenance(fixture), [], `${name} fixture was accepted`);
  }
});

test("provenance paths reject machine-specific drive, UNC, rooted, and profile variants", () => {
  const baseline = JSON.parse(fs.readFileSync(provenancePath, "utf8"));
  assert.equal(NON_PORTABLE_PATH_PATTERN.test(baseline.source.path), false);
  assert.equal(NON_PORTABLE_PATH_PATTERN.test(baseline.license.source_path), false);
  for (const [label, value] of [
    ["drive", "C:\\CursorDevelop2\\OpenMontage"],
    ["UNC", "\\\\build-host\\OpenMontage"],
    ["rooted", "/Users/build/OpenMontage"],
    ["profile", "%USERPROFILE%\\OpenMontage"]
  ]) {
    const fixture = JSON.parse(JSON.stringify(baseline));
    fixture.source.path = value;
    assert.notDeepEqual(validateProvenance(fixture), [], `${label} checkout path was accepted`);
  }
});

module.exports = { validateProvenance };
