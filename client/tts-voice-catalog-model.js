(function (root, factory) {
  "use strict";

  var api = factory();
  if (root) {
    root.TFAgentTtsVoiceCatalogModel = api;
  }
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var PROVIDERS = Object.freeze(["typecast", "elevenlabs"]);
  var STORAGE_KEYS = Object.freeze({
    typecast: "typecast-favorites",
    typecastHidden: "typecast-favorites-hidden",
    elevenlabs: "elevenlabs-favorites",
    elevenlabsHidden: "elevenlabs-favorites-hidden"
  });
  var LANGUAGE_OPTIONS = Object.freeze([
    ["all", "전체"], ["korean", "한국어"], ["english", "영어"],
    ["multilingual", "다국어"], ["unknown", "미분류"]
  ]);
  var GENDER_OPTIONS = Object.freeze([
    ["female", "여성"], ["male", "남성"], ["neutral", "중성"]
  ]);
  var AGE_OPTIONS = Object.freeze([
    ["child", "아동"], ["teenager", "청소년"], ["young_adult", "청년"],
    ["middle_age", "중년"], ["elder", "시니어"]
  ]);
  var LANGUAGE_IDS = Object.freeze(["all", "korean", "english", "multilingual", "unknown"]);
  var GENDER_IDS = Object.freeze(["all", "female", "male", "neutral"]);
  var AGE_IDS = Object.freeze(["all", "child", "teenager", "young_adult", "middle_age", "elder"]);
  var DEFAULT_FILTERS = Object.freeze({ search: "", language: "all", gender: "all", age: "all", useCase: "all", favoriteOnly: false, page: 1 });
  var USE_CASE_LABELS = Object.freeze({
    shorts: "숏폼", social: "소셜", advertisement: "광고", education: "교육",
    news: "뉴스", documentary: "다큐멘터리", conversational: "대화",
    radio: "라디오", narration: "내레이션", audiobook: "오디오북",
    character_animation: "캐릭터/애니메이션", podcast: "팟캐스트",
    voice_mail: "음성 메일", streaming: "스트리밍", general: "일반"
  });
  var AGE_ALIASES = Object.freeze({
    child: "child", kid: "child", "어린이": "child", "아동": "child",
    teen: "teenager", teenager: "teenager", "청소년": "teenager",
    young: "young_adult", "young adult": "young_adult", "청년": "young_adult",
    adult: "middle_age", "middle-aged": "middle_age", "middle age": "middle_age", "중년": "middle_age",
    senior: "elder", old: "elder", elderly: "elder", "시니어": "elder"
  });
  var USE_CASE_ALIASES = Object.freeze({
    ad: "advertisement", ads: "advertisement", advertising: "advertisement", "광고": "advertisement",
    educational: "education", "교육": "education", short: "shorts", "숏폼": "shorts",
    conversation: "conversational", character: "character_animation", animation: "character_animation",
    audiobook: "audiobook", "audio book": "audiobook", voicemail: "voice_mail", "voice mail": "voice_mail"
  });

  function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function normalizedToken(value) {
    return String(value || "").trim().toLowerCase().replace(/[_/]+/g, "-").replace(/\s+/g, " ");
  }

  function strings(value) {
    if (!Array.isArray(value)) return [];
    return value.reduce(function (items, item) {
      var candidate;
      if (typeof item === "string") candidate = item;
      else if (isRecord(item)) candidate = item.language || item.language_code || item.code || item.locale || item.name;
      if (typeof candidate === "string" && candidate.trim()) items.push(candidate.trim());
      return items;
    }, []);
  }

  function unique(values) {
    return Array.from(new Set(values.filter(function (value) {
      return typeof value === "string" && value.trim();
    }).map(function (value) { return value.trim(); })));
  }

  function isKorean(value) {
    var token = normalizedToken(value);
    return token === "ko" || token === "kor" || token === "korean" || token.indexOf("ko-") === 0 || token.indexOf("한국어") >= 0 || token.indexOf("한국") >= 0;
  }

  function isEnglish(value) {
    var token = normalizedToken(value);
    return token === "en" || token === "eng" || token === "english" || token.indexOf("en-") === 0 || token.indexOf("영어") >= 0;
  }

  function classifyLanguage(languages) {
    var tokens = Array.isArray(languages) ? languages : [];
    var korean = tokens.some(isKorean);
    var english = tokens.some(isEnglish);
    var explicitMultilingual = tokens.some(function (value) {
      var token = normalizedToken(value);
      return token === "multilingual" || token === "multi-language" || token === "다국어";
    });
    if (explicitMultilingual || (korean && english)) return "multilingual";
    if (korean) return "korean";
    if (english) return "english";
    return "unknown";
  }

  function canonicalGender(value) {
    var token = normalizedToken(value);
    if (token.indexOf("female") >= 0 || token.indexOf("woman") >= 0 || token.indexOf("여성") >= 0) return "female";
    if (token.indexOf("male") >= 0 || token.indexOf("man") >= 0 || token.indexOf("남성") >= 0) return "male";
    if (token.indexOf("neutral") >= 0 || token.indexOf("중성") >= 0) return "neutral";
    return null;
  }

  function canonicalAge(value) {
    var text = typeof value === "string" ? value.trim() : "";
    return text ? AGE_ALIASES[normalizedToken(text)] || normalizedToken(text).replace(/-/g, "_") : null;
  }

  function canonicalUseCase(value) {
    var token = normalizedToken(value);
    return USE_CASE_ALIASES[token] || token.replace(/-/g, "_");
  }

  function parseVoice(raw, provider) {
    var id;
    var verified;
    var languages;
    var useCases;
    var frozenArrays;
    if (!isRecord(raw)) return null;
    id = typeof raw.id === "string" ? raw.id.trim() : typeof raw.voice_id === "string" ? raw.voice_id.trim() : "";
    if (!id) return null;
    verified = strings(raw.verified_languages);
    languages = unique([raw.language, raw.default_language].concat(strings(raw.languages), strings(raw.recommended_languages), verified));
    useCases = unique(strings(raw.useCases).concat(strings(raw.use_cases), typeof raw.use_case === "string" ? [raw.use_case] : [])).map(canonicalUseCase);
    frozenArrays = {
      languages: Object.freeze(languages), useCases: Object.freeze(unique(useCases)),
      categories: Object.freeze(unique(strings(raw.categories))), emotions: Object.freeze(unique(strings(raw.emotions))),
      tags: Object.freeze(unique(strings(raw.tags)))
    };
    return Object.freeze({
      provider: provider, id: id, key: provider + ":" + id,
      label: typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : id,
      description: typeof raw.description === "string" ? raw.description.trim() : "",
      language: classifyLanguage(languages), languages: frozenArrays.languages,
      gender: canonicalGender(raw.gender), age: canonicalAge(raw.age || raw.age_group),
      useCases: frozenArrays.useCases, categories: frozenArrays.categories,
      emotions: frozenArrays.emotions, tags: frozenArrays.tags,
      source: typeof raw.source === "string" && raw.source.trim() ? raw.source.trim() : provider,
      publicOwnerId: typeof raw.publicOwnerId === "string" ? raw.publicOwnerId.trim() : "",
      serverFavorite: raw.serverFavorite === true || raw.is_favorite === true || raw.is_favorited === true || raw.is_bookmarked === true,
      favorite: raw.favorite === true
    });
  }

  function parseCatalogEnvelope(envelope, expectedProvider) {
    var payload;
    var provider;
    if (!isRecord(envelope) || envelope.ok !== true) throw new Error("Invalid catalog envelope");
    payload = isRecord(envelope.data) ? envelope.data : envelope;
    provider = payload.provider;
    if (PROVIDERS.indexOf(expectedProvider) < 0 || provider !== expectedProvider || !Array.isArray(payload.voices)) throw new Error("Invalid catalog envelope");
    return Object.freeze(payload.voices.map(function (raw) { return parseVoice(raw, provider); }).filter(Boolean));
  }

  function searchMatches(item, search) {
    var keyword = String(search || "").trim().toLowerCase();
    if (!keyword) return true;
    return [item.label, item.description, item.id].concat(item.useCases, item.categories, item.languages, item.emotions, item.tags).some(function (value) {
      return String(value).toLowerCase().indexOf(keyword) >= 0;
    });
  }

  function filterVoices(voices, filters) {
    var selected = filters || {};
    return Object.freeze(voices.filter(function (item) {
      return searchMatches(item, selected.search) && (!selected.language || selected.language === "all" || item.language === selected.language) &&
        (!selected.gender || selected.gender === "all" || item.gender === selected.gender) && (!selected.age || selected.age === "all" || item.age === selected.age) &&
        (!selected.useCase || selected.useCase === "all" || item.useCases.indexOf(selected.useCase) >= 0) && (!selected.favoriteOnly || item.favorite === true);
    }));
  }

  function countedOptions(options, voices, field) {
    var present = new Set(voices.reduce(function (values, item) {
      var fieldValue = item[field];
      return values.concat(Array.isArray(fieldValue) ? fieldValue : fieldValue ? [fieldValue] : []);
    }, []));
    return options.filter(function (option) { return option[0] === "all" || present.has(option[0]); }).map(function (option) {
      return Object.freeze({ id: option[0], label: option[1], count: option[0] === "all" ? voices.length : voices.filter(function (item) {
        return Array.isArray(item[field]) ? item[field].indexOf(option[0]) >= 0 : item[field] === option[0];
      }).length });
    });
  }

  function buildFacets(voices, language) {
    var scoped = !language || language === "all" ? voices.slice() : voices.filter(function (item) { return item.language === language; });
    var uses = unique(scoped.reduce(function (all, item) { return all.concat(item.useCases); }, [])).sort();
    return Object.freeze({
      languages: Object.freeze(LANGUAGE_OPTIONS.map(function (option) {
        return Object.freeze({ id: option[0], label: option[1], count: option[0] === "all" ? voices.length : voices.filter(function (item) { return item.language === option[0]; }).length });
      })),
      genders: Object.freeze(countedOptions([["all", "전체"]].concat(GENDER_OPTIONS), scoped, "gender")),
      ages: Object.freeze(countedOptions([["all", "전체"]].concat(AGE_OPTIONS), scoped, "age")),
      useCases: Object.freeze(countedOptions([["all", "전체"]].concat(uses.map(function (id) { return [id, USE_CASE_LABELS[id] || id]; })), scoped, "useCases"))
    });
  }

  function reconcileFilters(voices, filters) {
    var language = LANGUAGE_IDS.indexOf(filters.language) >= 0 ? filters.language : "all";
    var facets = buildFacets(voices, language);
    function valid(items, id) { return id === "all" || items.some(function (item) { return item.id === id; }); }
    return Object.freeze({ search: String(filters.search || ""), language: language,
      gender: valid(facets.genders, filters.gender) ? filters.gender : "all", age: valid(facets.ages, filters.age) ? filters.age : "all",
      useCase: valid(facets.useCases, filters.useCase) ? filters.useCase : "all", favoriteOnly: filters.favoriteOnly === true, page: 1 });
  }

  function isEffectiveFavorite(item, local, hidden) { return local.has(item.id) || (item.serverFavorite && !hidden.has(item.id)); }

  function applyFavoriteState(voices, local, hidden) {
    return Object.freeze(voices.map(function (item) {
      return Object.freeze(Object.assign({}, item, { favorite: isEffectiveFavorite(item, local, hidden) }));
    }));
  }

  function toggleFavorite(item, local, hidden) {
    var nextLocal = new Set(local);
    var nextHidden = new Set(hidden);
    if (isEffectiveFavorite(item, local, hidden)) { nextLocal.delete(item.id); if (item.serverFavorite) nextHidden.add(item.id); }
    else { nextLocal.add(item.id); nextHidden.delete(item.id); }
    return Object.freeze({ local: nextLocal, hidden: nextHidden });
  }

  function storagePair(provider) {
    if (provider === "typecast") return [STORAGE_KEYS.typecast, STORAGE_KEYS.typecastHidden];
    if (provider === "elevenlabs") return [STORAGE_KEYS.elevenlabs, STORAGE_KEYS.elevenlabsHidden];
    throw new Error("Unsupported voice provider: " + String(provider));
  }

  function readIds(storage, key) {
    var parsed;
    try { parsed = JSON.parse(storage.getItem(key) || "[]"); } catch (error) { return new Set(); }
    return new Set(Array.isArray(parsed) ? parsed.filter(function (id) { return typeof id === "string" && id.trim(); }).map(function (id) { return id.trim(); }) : []);
  }

  function loadFavoriteState(storage, provider) {
    var keys = storagePair(provider);
    return Object.freeze({ local: readIds(storage, keys[0]), hidden: readIds(storage, keys[1]) });
  }

  function reduceStorageReload(state, event, storage, provider) {
    return storagePair(provider).indexOf(event && event.key) >= 0 ? loadFavoriteState(storage, provider) : state;
  }

  function serializeIds(ids) { return JSON.stringify(Array.from(ids).sort()); }
  function getPageSize(width) { return width >= 1024 ? 8 : width >= 640 ? 6 : 3; }
  function getPage(items, requestedPage, pageSize) {
    var size = pageSize === 3 || pageSize === 6 || pageSize === 8 ? pageSize : 3;
    var totalPages = Math.max(1, Math.ceil(items.length / size));
    var currentPage = Math.min(Math.max(1, Math.floor(Number(requestedPage) || 1)), totalPages);
    return Object.freeze({ currentPage: currentPage, totalPages: totalPages, pageSize: size, items: items.slice((currentPage - 1) * size, currentPage * size) });
  }

  return Object.freeze({ PROVIDERS: PROVIDERS, LANGUAGE_IDS: LANGUAGE_IDS, GENDER_IDS: GENDER_IDS, AGE_IDS: AGE_IDS,
    DEFAULT_FILTERS: DEFAULT_FILTERS, STORAGE_KEYS: STORAGE_KEYS, classifyLanguage: classifyLanguage, parseCatalogEnvelope: parseCatalogEnvelope,
    filterVoices: filterVoices, buildFacets: buildFacets, reconcileFilters: reconcileFilters, isEffectiveFavorite: isEffectiveFavorite, applyFavoriteState: applyFavoriteState,
    toggleFavorite: toggleFavorite, loadFavoriteState: loadFavoriteState, reduceStorageReload: reduceStorageReload,
    serializeIds: serializeIds, getPageSize: getPageSize, getPage: getPage });
});
