const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const sourcePath = "C:/CursorDevelopment/app/auto_movie2/backend/data/voice_metadata.json";
const snapshotPath = path.join(__dirname, "..", "client", "tts-provider-worker", "data", "typecast-voice-metadata.json");
const forbiddenFields = new Set(["sample_audio_url", "api_key", "popularity", "popularity_score", "avatar_url", "description", "tags", "gender", "age_group"]);

function parseSourceVoices(raw) {
  const voicesLabel = raw.indexOf('"voices"');
  const voicesStart = raw.indexOf("{", voicesLabel);
  const mappingsLabel = raw.indexOf('"name_mappings"', voicesStart);
  const voicesEnd = raw.lastIndexOf(",", mappingsLabel);
  assert.notEqual(voicesLabel, -1, "source voices label must exist");
  assert.notEqual(mappingsLabel, -1, "source name mappings label must exist");
  return JSON.parse(raw.slice(voicesStart, voicesEnd));
}

test("Given the legacy source When its usable voices object is characterized Then it contains 106 unique voices with the observed language split", { skip: !fs.existsSync(sourcePath) }, () => {
  const raw = fs.readFileSync(sourcePath, "utf8");
  const entries = Object.entries(parseSourceVoices(raw)).filter(([voiceId]) => !voiceId.startsWith("_"));
  const languages = entries.map(([, metadata]) => metadata.language);

  assert.equal(entries.length, 106);
  assert.equal(new Set(entries.map(([voiceId]) => voiceId)).size, 106);
  assert.equal(languages.filter((language) => language === "kor").length, 105);
  assert.equal(languages.filter((language) => language === "unclassified").length, 1);
  assert.equal(crypto.createHash("sha256").update(fs.readFileSync(sourcePath)).digest("hex"), "4538bfb69e98311b4a815723cd3213482a66740dbd38ecb3eb8a9536af8bce63");
});

function validateSnapshot(snapshot) {
  assert.equal(snapshot.schemaVersion, 1);
  assert.deepEqual(Object.keys(snapshot.provenance).sort(), ["capturedAt", "checksum", "sourceLabel"]);
  assert.match(snapshot.provenance.sourceLabel, /^[a-zA-Z0-9._/-]+$/);
  assert.match(snapshot.provenance.capturedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(snapshot.provenance.checksum, /^sha256:[a-f0-9]{64}$/);
  assert.equal(Array.isArray(snapshot.voices), true);
  assert.equal(new Set(snapshot.voices.map((voice) => voice.voice_id)).size, snapshot.voices.length);
}

function mergeLiveVoices(liveVoices, snapshotVoices) {
  const snapshotById = new Map(snapshotVoices.map((voice) => [voice.voice_id, voice]));
  return liveVoices.map((liveVoice) => {
    const verification = snapshotById.get(liveVoice.voice_id);
    return {
      ...liveVoice,
      korean_name: verification?.korean_name ?? liveVoice.voice_name,
      verified_language: verification?.verified_language ?? "unknown",
    };
  });
}

test("Given the repository snapshot When its contract is parsed Then provenance and exact verification counts are deterministic", () => {
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));

  validateSnapshot(snapshot);
  assert.equal(snapshot.provenance.sourceLabel, "auto_movie2/backend/data/voice_metadata.json");
  assert.equal(snapshot.provenance.checksum, "sha256:4538bfb69e98311b4a815723cd3213482a66740dbd38ecb3eb8a9536af8bce63");
  assert.equal(snapshot.voices.length, 106);
  assert.equal(snapshot.voices.filter((voice) => voice.verified_language === "korean").length, 105);
  assert.equal(snapshot.voices.filter((voice) => voice.verified_language === "unknown").length, 1);
});

test("Given the repository snapshot When every field and string is inspected Then forbidden and machine-specific data are absent", () => {
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
  const serialized = JSON.stringify(snapshot);

  for (const voice of snapshot.voices) {
    assert.deepEqual(Object.keys(voice).sort(), ["korean_name", "verified_language", "voice_id"]);
    assert.equal(Object.keys(voice).some((field) => forbiddenFields.has(field)), false);
  }
  assert.doesNotMatch(serialized, /[A-Za-z]:[\\/]/);
  assert.doesNotMatch(serialized, /sample_audio_url|api[_-]?key|popularity/i);
});

test("Given malformed and duplicate fixtures When snapshot validation runs Then the contract rejects them", () => {
  assert.throws(() => JSON.parse('{"schemaVersion":1,'), SyntaxError);
  assert.throws(() => validateSnapshot({ schemaVersion: 1, voices: [] }), TypeError);
  assert.throws(() => validateSnapshot({
    schemaVersion: 1,
    provenance: { sourceLabel: "portable.json", capturedAt: "2026-07-11", checksum: `sha256:${"0".repeat(64)}` },
    voices: [
      { voice_id: "duplicate", verified_language: "korean", korean_name: "Known" },
      { voice_id: "duplicate", verified_language: "unknown", korean_name: "Duplicate" },
    ],
  }), assert.AssertionError);
});

test("Given live known, live unknown, and stale snapshot-only voices When ID-based API-first merge runs Then only live voices remain", () => {
  const liveVoices = [
    { voice_id: "known", voice_name: "API Known", gender: "female", age: "young", use_cases: ["narration"] },
    { voice_id: "new-live", voice_name: "API New", gender: "male", age: "adult", use_cases: ["game"] },
  ];
  const snapshotVoices = [
    { voice_id: "known", verified_language: "korean", korean_name: "검증됨", gender: "stale" },
    { voice_id: "snapshot-only", verified_language: "korean", korean_name: "노출 금지" },
  ];

  const merged = mergeLiveVoices(liveVoices, snapshotVoices);

  assert.deepEqual(merged.map((voice) => voice.voice_id), ["known", "new-live"]);
  assert.deepEqual(merged.map((voice) => voice.verified_language), ["korean", "unknown"]);
  assert.equal(merged[0].gender, "female");
  assert.equal(merged[1].korean_name, "API New");
});
