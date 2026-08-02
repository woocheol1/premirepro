"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../client/tts-voice-catalog-model.js");

function voice(id, overrides) {
  return Object.assign({
    provider: "typecast", id, label: id, description: "", language: "unknown",
    languages: [], gender: null, age: null, useCases: [], categories: [],
    emotions: [], tags: [], source: "typecast", serverFavorite: false
  }, overrides || {});
}

test("Given the existing browser module convention, When required, Then it exposes the same API globally", () => {
  assert.equal(globalThis.TFAgentTtsVoiceCatalogModel, model);
});

test("Given malformed worker data, When parsing a catalog, Then unsafe envelopes and missing IDs are rejected", () => {
  assert.throws(() => model.parseCatalogEnvelope(null, "typecast"), /invalid/i);
  assert.throws(() => model.parseCatalogEnvelope({ ok: false, voices: [] }, "typecast"), /invalid/i);
  assert.deepEqual(model.parseCatalogEnvelope({ ok: true, provider: "typecast", voices: [{ label: "bad" }] }, "typecast"), []);
});

test("Given sanitized mixed voices, When parsed, Then provider identity and canonical metadata are immutable", () => {
  const input = { ok: true, provider: "elevenlabs", voices: [
    { id: "ko", label: "Seoul", languages: ["ko-KR"], verified_languages: [{ locale: "en-US" }], gender: "woman", age: "young adult", use_cases: ["ads", "교육"], tags: ["warm"] },
    { id: "multi", label: "Poly", languages: ["multilingual"], gender: "neutral" }
  ] };
  const parsed = model.parseCatalogEnvelope(input, "elevenlabs");
  assert.deepEqual(parsed.map((item) => [item.key, item.language, item.gender, item.age, item.useCases]), [
    ["elevenlabs:ko", "multilingual", "female", "young_adult", ["advertisement", "education"]],
    ["elevenlabs:multi", "multilingual", "neutral", null, []]
  ]);
  assert.equal(Object.isFrozen(parsed[0]), true);
  assert.equal(input.voices[0].gender, "woman");
});

test("Given documented language tokens, When classified, Then Korean English multilingual and unknown are stable", () => {
  assert.equal(model.classifyLanguage(["ko", "kor", "한국어"]), "korean");
  assert.equal(model.classifyLanguage(["en", "eng", "English"]), "english");
  assert.equal(model.classifyLanguage(["ko-KR", "en-US"]), "multilingual");
  assert.equal(model.classifyLanguage(["fr-FR"]), "unknown");
});

test("Given a search term, When filtering, Then all documented searchable fields participate", () => {
  const fields = ["label", "description", "id", "useCases", "categories", "languages", "emotions", "tags"];
  fields.forEach((field, index) => {
    const value = Array.isArray(voice("x")[field]) ? ["needle"] : "needle";
    assert.equal(model.filterVoices([voice("v" + index, { [field]: value })], { search: "NEEDLE" }).length, 1, field);
  });
});

test("Given language-scoped voices, When building facets, Then labels order and counts are deterministic", () => {
  const voices = [
    voice("a", { language: "korean", gender: "male", age: "middle_age", useCases: ["news"] }),
    voice("b", { language: "korean", gender: "female", age: "child", useCases: ["education"] }),
    voice("c", { language: "english", gender: "female", age: "child", useCases: ["education"] })
  ];
  const result = model.buildFacets(voices, "korean");
  assert.deepEqual(result.languages, [
    { id: "all", label: "전체", count: 3 }, { id: "korean", label: "한국어", count: 2 },
    { id: "english", label: "영어", count: 1 }, { id: "multilingual", label: "다국어", count: 0 },
    { id: "unknown", label: "미분류", count: 0 }
  ]);
  assert.deepEqual(result.genders, [{ id: "all", label: "전체", count: 2 }, { id: "female", label: "여성", count: 1 }, { id: "male", label: "남성", count: 1 }]);
  assert.deepEqual(result.ages.map((item) => item.id), ["all", "child", "middle_age"]);
  assert.deepEqual(result.useCases.map((item) => item.id), ["all", "education", "news"]);
});

test("Given stale downstream filters, When reconciling, Then invalid choices and page reset", () => {
  const voices = [voice("a", { language: "korean", gender: "female", age: "child", useCases: ["education"] })];
  assert.deepEqual(model.reconcileFilters(voices, { search: "", language: "korean", gender: "male", age: "elder", useCase: "news", favoriteOnly: false, page: 8 }),
    { search: "", language: "korean", gender: "all", age: "all", useCase: "all", favoriteOnly: false, page: 1 });
});

test("Given an invalid language and stale downstream filters, When reconciling, Then language resets before facets", () => {
  const voices = [voice("a", { language: "korean", gender: "female", age: "child", useCases: ["education"] })];
  assert.deepEqual(model.reconcileFilters(voices, { search: "x", language: "bogus", gender: "male", age: "elder", useCase: "news", favoriteOnly: true, page: 9 }),
    { search: "x", language: "all", gender: "all", age: "all", useCase: "all", favoriteOnly: true, page: 1 });
});

test("Given combined filters and effective favorites, When filtering, Then every predicate applies", () => {
  const voices = [voice("a", { label: "Warm News", language: "korean", gender: "female", age: "young_adult", useCases: ["news"], favorite: true }), voice("b", { label: "Warm News", language: "korean", gender: "male", age: "young_adult", useCases: ["news"], favorite: true })];
  assert.deepEqual(model.filterVoices(voices, { search: "warm", language: "korean", gender: "female", age: "young_adult", useCase: "news", favoriteOnly: true }).map((item) => item.id), ["a"]);
});

test("Given local server and hidden favorite sets, When toggled, Then effective state follows overlay rules", () => {
  const server = voice("srv", { serverFavorite: true });
  assert.equal(model.isEffectiveFavorite(server, new Set(), new Set()), true);
  const removed = model.toggleFavorite(server, new Set(), new Set());
  assert.deepEqual([...removed.local], []); assert.deepEqual([...removed.hidden], ["srv"]);
  const added = model.toggleFavorite(server, removed.local, removed.hidden);
  assert.deepEqual([...added.local], ["srv"]); assert.deepEqual([...added.hidden], []);
});

test("Given persisted favorite overlays, When applied, Then favorite-only filtering uses effective immutable voices", () => {
  const voices = [voice("local"), voice("server", { serverFavorite: true }), voice("hidden", { serverFavorite: true })];
  const overlaid = model.applyFavoriteState(voices, new Set(["local", "missing"]), new Set(["hidden"]));
  assert.deepEqual(model.filterVoices(overlaid, { favoriteOnly: true }).map((item) => item.id), ["local", "server"]);
  assert.equal(voices[0].favorite, undefined);
  assert.equal(Object.isFrozen(overlaid), true);
});

test("Given storage data, When loaded or reloaded, Then exact keys, corrupt JSON and missing IDs are handled", () => {
  assert.deepEqual(model.STORAGE_KEYS, { typecast: "typecast-favorites", typecastHidden: "typecast-favorites-hidden", elevenlabs: "elevenlabs-favorites", elevenlabsHidden: "elevenlabs-favorites-hidden" });
  const storage = { getItem(key) { return key === "typecast-favorites" ? '["kept-missing",3]' : key === "typecast-favorites-hidden" ? "broken" : "[]"; } };
  const loaded = model.loadFavoriteState(storage, "typecast");
  assert.deepEqual([...loaded.local], ["kept-missing"]); assert.deepEqual([...loaded.hidden], []);
  const unchanged = model.reduceStorageReload(loaded, { key: "unrelated" }, storage, "typecast");
  assert.equal(unchanged, loaded);
  assert.notEqual(model.reduceStorageReload(loaded, { key: "typecast-favorites" }, storage, "typecast"), loaded);
  assert.equal(model.serializeIds(new Set(["z", "a"])), '["a","z"]');
});

test("Given an invalid provider, When reading or reloading storage, Then it is rejected clearly", () => {
  const storage = { getItem() { return "[]"; } };
  assert.throws(() => model.loadFavoriteState(storage, "bogus"), /Unsupported voice provider: bogus/);
  assert.throws(() => model.reduceStorageReload({}, { key: "elevenlabs-favorites" }, storage, "bogus"), /Unsupported voice provider: bogus/);
});

test("Given controller consumers, When reading canonical constants, Then exact stable frozen values are exported", () => {
  assert.deepEqual(model.PROVIDERS, ["typecast", "elevenlabs"]);
  assert.deepEqual(model.LANGUAGE_IDS, ["all", "korean", "english", "multilingual", "unknown"]);
  assert.deepEqual(model.GENDER_IDS, ["all", "female", "male", "neutral"]);
  assert.deepEqual(model.AGE_IDS, ["all", "child", "teenager", "young_adult", "middle_age", "elder"]);
  assert.deepEqual(model.DEFAULT_FILTERS, { search: "", language: "all", gender: "all", age: "all", useCase: "all", favoriteOnly: false, page: 1 });
  [model.PROVIDERS, model.LANGUAGE_IDS, model.GENDER_IDS, model.AGE_IDS, model.DEFAULT_FILTERS].forEach((value) => assert.equal(Object.isFrozen(value), true));
});

test("Given viewport widths and stale pages, When paging, Then 3/6/8 sizing and clamping apply", () => {
  assert.equal(model.getPageSize(639), 3); assert.equal(model.getPageSize(640), 6); assert.equal(model.getPageSize(1024), 8);
  assert.deepEqual(model.getPage([1, 2, 3, 4], 99, 3), { currentPage: 2, totalPages: 2, pageSize: 3, items: [4] });
  assert.deepEqual(model.getPage([], -2, 6), { currentPage: 1, totalPages: 1, pageSize: 6, items: [] });
});
