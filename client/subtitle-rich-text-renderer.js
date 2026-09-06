(function (root, factory) {
  "use strict";
  var model = root.subtitleRichTextModel;
  if (!model && typeof module !== "undefined" && module.exports) {
    model = require("./subtitle-rich-text-model.js");
  }
  var api = factory(model || {});
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TFAgentSubtitleRichTextRenderer = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function (model) {
  "use strict";

  function boundedNumber(value, fallback, minimum, maximum) {
    var number = Number(value);
    if (!isFinite(number)) {
      number = fallback;
    }
    return Math.max(minimum, Math.min(maximum, number));
  }

  function nextCharacter(text, index) {
    var first = text.charCodeAt(index);
    var second;
    if (first >= 55296 && first <= 56319 && index + 1 < text.length) {
      second = text.charCodeAt(index + 1);
      if (second >= 56320 && second <= 57343) {
        return text.slice(index, index + 2);
      }
    }
    return text.charAt(index);
  }

  function fontFamily(style, fallback) {
    var family = String(style && style.fontFamily || fallback || "Segoe UI");
    return /[\s가-힣]/.test(family) ? '"' + family.replace(/"/g, "") + '"' : family;
  }

  function canvasFont(style, baseSize, fallbackFamily) {
    var scale = boundedNumber(style && style.fontScale, 1, 0.8, 2);
    var size = Math.max(10, baseSize * scale);
    var italic = style && style.italic ? "italic " : "normal ";
    var weight = style && style.bold ? "900 " : "600 ";
    return italic + weight + String(size) + "px " + fontFamily(style, fallbackFamily);
  }

  function glyphsForEntry(context, entry, settings) {
    var text = String(entry && entry.text || "");
    var segments = typeof model.segmentsForText === "function" ? model.segmentsForText(text, entry && entry.styleRuns || []) : [{ text: text, style: {} }];
    var glyphs = [];
    var segment;
    var character;
    var index;
    var i;
    for (i = 0; i < segments.length; i += 1) {
      segment = segments[i];
      index = 0;
      while (index < segment.text.length) {
        character = nextCharacter(segment.text, index);
        context.font = canvasFont(segment.style || {}, settings.baseFontSize, settings.fontFamily);
        glyphs.push({
          text: character,
          style: segment.style || {},
          font: context.font,
          width: character === "\n" ? 0 : context.measureText(character).width,
          size: settings.baseFontSize * boundedNumber(segment.style && segment.style.fontScale, 1, 0.8, 2)
        });
        index += character.length;
      }
    }
    return glyphs;
  }

  function layoutLines(glyphs, maxWidth, baseFontSize) {
    var lines = [];
    var line = { glyphs: [], width: 0, height: baseFontSize };
    var glyph;
    var i;
    for (i = 0; i < glyphs.length; i += 1) {
      glyph = glyphs[i];
      if (glyph.text === "\n") {
        lines.push(line);
        line = { glyphs: [], width: 0, height: baseFontSize };
        continue;
      }
      if (line.glyphs.length && line.width + glyph.width > maxWidth) {
        lines.push(line);
        line = { glyphs: [], width: 0, height: baseFontSize };
      }
      line.glyphs.push(glyph);
      line.width += glyph.width;
      line.height = Math.max(line.height, glyph.size);
    }
    if (line.glyphs.length || !lines.length) {
      lines.push(line);
    }
    return lines;
  }

  function renderCaption(canvas, entry, options) {
    var settings = options || {};
    var width = Math.round(boundedNumber(settings.width, 1920, 16, 8192));
    var height = Math.round(boundedNumber(settings.height, 1080, 16, 8192));
    var baseFontSize = boundedNumber(settings.baseFontSize, Math.round(height * 0.056), 12, 320);
    var maxWidth = width * boundedNumber(settings.maxWidthRatio, 0.84, 0.3, 0.96);
    var bottomMargin = height * boundedNumber(settings.bottomMarginRatio, 0.12, 0.03, 0.4);
    var lineGap = baseFontSize * 0.26;
    var context = canvas.getContext("2d");
    var renderSettings = { baseFontSize: baseFontSize, fontFamily: settings.fontFamily || "Segoe UI" };
    var glyphs;
    var lines;
    var totalHeight = 0;
    var y;
    var x;
    var line;
    var glyph;
    var i;
    var j;
    canvas.width = width;
    canvas.height = height;
    context.clearRect(0, 0, width, height);
    context.lineJoin = "round";
    context.strokeStyle = settings.strokeStyle || "rgba(0, 0, 0, 0.94)";
    context.fillStyle = settings.fillStyle || "#ffffff";
    context.lineWidth = boundedNumber(settings.strokeWidth, baseFontSize * 0.13, 1, 40);
    glyphs = glyphsForEntry(context, entry || {}, renderSettings);
    lines = layoutLines(glyphs, maxWidth, baseFontSize);
    for (i = 0; i < lines.length; i += 1) {
      totalHeight += lines[i].height + (i ? lineGap : 0);
    }
    y = Math.max(totalHeight, height - bottomMargin) - totalHeight;
    for (i = 0; i < lines.length; i += 1) {
      line = lines[i];
      y += line.height;
      x = (width - line.width) / 2;
      for (j = 0; j < line.glyphs.length; j += 1) {
        glyph = line.glyphs[j];
        context.font = glyph.font;
        context.strokeText(glyph.text, x, y);
        context.fillText(glyph.text, x, y);
        x += glyph.width;
      }
      y += lineGap;
    }
    return {
      width: width,
      height: height,
      lines: lines,
      dataUrl: canvas.toDataURL("image/png")
    };
  }

  return { renderCaption: renderCaption };
}));
