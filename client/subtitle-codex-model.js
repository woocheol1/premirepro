(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSubtitleCodexModel = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var CORRECTION_LANGUAGES = [
    { id: "ko", label: "한국어", trackSuffix: "KO" },
    { id: "en", label: "영어", trackSuffix: "EN" },
    { id: "ja", label: "일본어", trackSuffix: "JA" },
    { id: "zh-Hans", label: "중국어 간체", trackSuffix: "ZH" },
    { id: "es", label: "스페인어", trackSuffix: "ES" }
  ];
  var TRANSLATION_LANGUAGES = [
    { id: "en", label: "영어", trackSuffix: "EN" },
    { id: "ja", label: "일본어", trackSuffix: "JA" },
    { id: "zh-Hans", label: "중국어 간체", trackSuffix: "ZH" },
    { id: "es", label: "스페인어", trackSuffix: "ES" }
  ];
  var DEFAULT_CORRECTION_LANGUAGE = "ko";
  var DEFAULT_TRANSLATION_LANGUAGE = "en";
  var VARIANT_IDS = ["processed", "corrected", "translated"];

  function trimText(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function pad2(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function pad3(value) {
    if (value < 10) {
      return "00" + value;
    }
    if (value < 100) {
      return "0" + value;
    }
    return String(value);
  }

  function secondsToSrtTime(value) {
    var totalMs = Math.max(0, Math.round(Number(value || 0) * 1000));
    var hours = Math.floor(totalMs / 3600000);
    var minutes = Math.floor((totalMs % 3600000) / 60000);
    var seconds = Math.floor((totalMs % 60000) / 1000);
    var ms = totalMs % 1000;
    return pad2(hours) + ":" + pad2(minutes) + ":" + pad2(seconds) + "," + pad3(ms);
  }

  function srtTimeToSeconds(value) {
    var match = String(value || "").match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
    if (!match) {
      return 0;
    }
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
  }

  function formatSrtEntries(entries) {
    return (entries || []).map(function (entry, index) {
      return [
        String(index + 1),
        secondsToSrtTime(entry.start) + " --> " + secondsToSrtTime(entry.end),
        trimText(entry.text)
      ].join("\n");
    }).join("\n\n");
  }

  function parseSrtEntries(text) {
    var blocks = String(text || "").replace(/\r\n/g, "\n").split(/\n\s*\n/);
    var entries = [];
    var i;
    var lines;
    var timeLineIndex;
    var match;
    var body;
    for (i = 0; i < blocks.length; i += 1) {
      lines = blocks[i].split("\n").filter(function (line) {
        return trimText(line);
      });
      if (lines.length < 2) {
        continue;
      }
      timeLineIndex = lines[0].indexOf("-->") >= 0 ? 0 : 1;
      match = String(lines[timeLineIndex] || "").match(/(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/);
      if (!match) {
        continue;
      }
      body = lines.slice(timeLineIndex + 1).join(" ");
      entries.push({
        index: entries.length + 1,
        start: srtTimeToSeconds(match[1]),
        end: srtTimeToSeconds(match[2]),
        text: trimText(body)
      });
    }
    return entries;
  }

  function normalizeEntries(entries) {
    var result = [];
    var i;
    var entry;
    for (i = 0; i < (entries || []).length; i += 1) {
      entry = entries[i] || {};
      result.push({
        index: i + 1,
        start: Number(entry.start || 0),
        end: Number(entry.end || 0),
        text: trimText(entry.text || entry.caption || entry.label || "")
      });
    }
    return result;
  }

  function languageById(list, id, fallbackId) {
    var value = String(id || "");
    var i;
    var source = list && list.length ? list : TRANSLATION_LANGUAGES;
    for (i = 0; i < source.length; i += 1) {
      if (source[i].id === value) {
        return source[i];
      }
    }
    if (fallbackId) {
      for (i = 0; i < source.length; i += 1) {
        if (source[i].id === fallbackId) {
          return source[i];
        }
      }
    }
    return source[0];
  }

  function correctionLanguageById(id) {
    return languageById(CORRECTION_LANGUAGES, id || DEFAULT_CORRECTION_LANGUAGE, DEFAULT_CORRECTION_LANGUAGE);
  }

  function normalizeTranslationLanguage(id) {
    return languageById(TRANSLATION_LANGUAGES, id || DEFAULT_TRANSLATION_LANGUAGE, DEFAULT_TRANSLATION_LANGUAGE).id;
  }

  function normalizeCorrectionLanguage(id) {
    return correctionLanguageById(id || DEFAULT_CORRECTION_LANGUAGE).id;
  }

  function normalizeSubtitleVariant(value) {
    var id = String(value || "");
    return VARIANT_IDS.indexOf(id) >= 0 ? id : "processed";
  }

  function basePromptRules() {
    return [
      "반드시 SRT 형식만 출력하세요.",
      "타임코드 절대 변경 금지.",
      "자막 개수와 순서 유지.",
      "각 자막 번호도 같은 순서로 유지하세요.",
      "설명, 요약, 마크다운 코드블록, 주석을 출력하지 마세요."
    ].join("\n");
  }

  function fillerCleanupRules() {
    return [
      "추임새 정리 옵션이 켜져 있습니다.",
      "음, 어, 그, 저, 아, 뭐, 막, 약간, 이제, 그러니까, 그니까, 뭐랄까, 있잖아, 자 같은 불필요한 말버릇은 문맥에 맞게 정리하세요.",
      "단, 의미가 있는 단어는 유지하세요. 예: 그 사람, 이제 시작합니다, 약간의 차이처럼 문장 의미를 만드는 표현은 삭제하지 마세요.",
      "추임새 정리는 텍스트만 수정하고 타임코드, 자막 개수, 순서, 번호는 절대 바꾸지 마세요."
    ].join("\n");
  }

  function buildSubtitleCorrectionPrompt(entries, options) {
    var source = formatSrtEntries(normalizeEntries(entries));
    var language = correctionLanguageById(options && options.language ? options.language : DEFAULT_CORRECTION_LANGUAGE);
    var cleanupRules = options && options.cleanupFillers === true ? fillerCleanupRules() : "";
    var note = options && options.note ? "\n참고 문맥: " + trimText(options.note) : "";
    return [
      "당신은 " + language.label + " 영상 자막 교정 담당자입니다.",
      "WhisperX가 만든 " + language.label + " 전사 오류를 문맥과 맥락에 맞게 보정하세요.",
      "다른 언어로 번역하지 말고 입력 자막의 언어를 유지하세요.",
      "영어/외래어 오인식, 비슷한 발음의 잘못된 단어, 어색한 표기와 문장부호를 자연스럽게 고치세요.",
      "말투와 의미는 유지하고 없는 내용을 추가하지 마세요.",
      cleanupRules,
      basePromptRules(),
      note,
      "",
      "[입력 SRT]",
      source,
      "",
      "[출력]"
    ].join("\n");
  }

  function buildSubtitleTranslationPrompt(entries, languageId, options) {
    var targetLanguage = languageById(TRANSLATION_LANGUAGES, languageId, DEFAULT_TRANSLATION_LANGUAGE);
    var source = formatSrtEntries(normalizeEntries(entries));
    var note = options && options.note ? "\n참고 문맥: " + trimText(options.note) : "";
    return [
      "당신은 영상 자막 번역 담당자입니다.",
      "아래 한국어 SRT의 자막 텍스트만 " + targetLanguage.label + "로 번역하세요.",
      "번역문은 해당 언어권 시청자가 자연스럽게 읽을 수 있게 하되 의미를 유지하세요.",
      basePromptRules(),
      note,
      "",
      "[입력 SRT]",
      source,
      "",
      "[출력]"
    ].join("\n");
  }

  function extractSrtText(outputText) {
    var text = String(outputText || "").replace(/\r\n/g, "\n");
    var fence = text.match(/```(?:srt)?\s*([\s\S]*?)```/i);
    var index;
    if (fence && fence[1]) {
      return trimText(fence[1]);
    }
    index = text.search(/(?:^|\n)\s*(?:1\s*\n)?\d{2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{2}:\d{2}:\d{2},\d{3}/);
    if (index >= 0) {
      return trimText(text.slice(index));
    }
    return trimText(text);
  }

  function nearlyEqual(a, b, tolerance) {
    return Math.abs(Number(a || 0) - Number(b || 0)) <= (tolerance || 0.015);
  }

  function validateSubtitleCodexOutput(sourceEntries, outputText, parser, options) {
    var source = normalizeEntries(sourceEntries);
    var tools = parser || {};
    var parse = typeof tools.parseSrtEntries === "function" ? tools.parseSrtEntries : parseSrtEntries;
    var format = typeof tools.formatSrtEntries === "function" ? tools.formatSrtEntries : formatSrtEntries;
    var tolerance = options && options.timeToleranceSeconds ? Number(options.timeToleranceSeconds) : 0.015;
    var srtText = extractSrtText(outputText);
    var parsed;
    var normalized = [];
    var blankCount = 0;
    var blankLimit;
    var i;
    var entry;
    try {
      parsed = parse(srtText) || [];
    } catch (_) {
      parsed = [];
    }
    if (!parsed.length) {
      return { ok: false, error: "Codex 결과를 SRT로 해석하지 못했습니다." };
    }
    if (parsed.length !== source.length) {
      return { ok: false, error: "Codex 결과의 자막 개수가 원본과 다릅니다. 적용하지 않았습니다." };
    }
    for (i = 0; i < source.length; i += 1) {
      entry = parsed[i] || {};
      if (!nearlyEqual(entry.start, source[i].start, tolerance) || !nearlyEqual(entry.end, source[i].end, tolerance)) {
        return { ok: false, error: "Codex 결과의 타임코드가 원본과 다릅니다. 적용하지 않았습니다." };
      }
      if (!trimText(entry.text)) {
        blankCount += 1;
      }
      normalized.push({
        index: i + 1,
        start: source[i].start,
        end: source[i].end,
        text: trimText(entry.text)
      });
    }
    blankLimit = Math.max(1, Math.ceil(source.length * 0.2));
    if (blankCount >= blankLimit) {
      return { ok: false, error: "Codex 결과에 빈 자막이 너무 많습니다. 적용하지 않았습니다." };
    }
    return {
      ok: true,
      entries: normalized,
      srt: format(normalized)
    };
  }

  function subtitleVariantLabel(variant, languageId) {
    var id = normalizeSubtitleVariant(variant);
    if (id === "corrected") {
      return "문맥 보정";
    }
    if (id === "translated") {
      return "번역 " + languageById(TRANSLATION_LANGUAGES, languageId, DEFAULT_TRANSLATION_LANGUAGE).label;
    }
    return "원본";
  }

  return {
    CORRECTION_LANGUAGES: CORRECTION_LANGUAGES,
    TRANSLATION_LANGUAGES: TRANSLATION_LANGUAGES,
    DEFAULT_CORRECTION_LANGUAGE: DEFAULT_CORRECTION_LANGUAGE,
    DEFAULT_TRANSLATION_LANGUAGE: DEFAULT_TRANSLATION_LANGUAGE,
    normalizeCorrectionLanguage: normalizeCorrectionLanguage,
    normalizeTranslationLanguage: normalizeTranslationLanguage,
    normalizeSubtitleVariant: normalizeSubtitleVariant,
    buildSubtitleCorrectionPrompt: buildSubtitleCorrectionPrompt,
    buildSubtitleTranslationPrompt: buildSubtitleTranslationPrompt,
    validateSubtitleCodexOutput: validateSubtitleCodexOutput,
    subtitleVariantLabel: subtitleVariantLabel,
    formatSrtEntries: formatSrtEntries,
    parseSrtEntries: parseSrtEntries
  };
});
