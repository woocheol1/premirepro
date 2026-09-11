(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentSubtitleProjectCaptions = api;
  if (typeof module === "object" && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  function fail(message) {
    var error = new Error(message);
    error.code = "PROJECT_CAPTIONS_UNSUPPORTED";
    throw error;
  }
  function entities(text) {
    return text.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos);/gi, function (_, key) {
      if (key.charAt(0) === "#") return String.fromCodePoint(parseInt(key.slice(key.charAt(1) === "x" ? 2 : 1), key.charAt(1) === "x" ? 16 : 10));
      return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[key];
    });
  }
  function parseXml(xml) {
    var document = { name: "document", children: [], attrs: {}, text: "" };
    var stack = [document];
    var ids = Object.create(null);
    var uids = Object.create(null);
    var tokens = String(xml).match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]*>|[^<]+/g) || [];
    tokens.forEach(function (token) {
      var parent = stack[stack.length - 1];
      if (token.indexOf("<?") === 0 || token.indexOf("<!--") === 0) return;
      if (token.indexOf("<![CDATA[") === 0) { parent.text += token.slice(9, -3); return; }
      if (token.charAt(0) !== "<") { parent.text += entities(token); return; }
      if (token.indexOf("</") === 0) {
        if (stack.length === 1 || token.slice(2, -1).trim() !== parent.name) fail("프로젝트 XML 태그가 손상되었습니다.");
        stack.pop(); return;
      }
      var match = /^<([\w.:-]+)([\s\S]*?)\/?>$/.exec(token);
      if (!match) fail("프로젝트 XML 형식을 읽을 수 없습니다.");
      var node = { name: match[1], children: [], attrs: {}, text: "" };
      match[2].replace(/([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, function (_, key, a, b) { node.attrs[key] = entities(a === undefined ? b : a); return _; });
      parent.children.push(node);
      // Premiere has separate nested serialization scopes; references here use root objects.
      if (parent.name === "PremiereData") {
        if (node.attrs.ObjectID) ids[node.attrs.ObjectID] = node;
        if (node.attrs.ObjectUID) uids[node.attrs.ObjectUID] = node;
      }
      if (!/\/>$/.test(token)) stack.push(node);
    });
    if (stack.length !== 1 || document.children.length !== 1 || document.children[0].name !== "PremiereData") fail("올바른 Premiere 프로젝트 XML이 아닙니다.");
    return { nodes: document.children[0].children, resolve: function (node) {
      var target = node && (node.attrs.ObjectRef ? ids[node.attrs.ObjectRef] : uids[node.attrs.ObjectURef]);
      if (!target) fail("타임라인 캡션의 프로젝트 참조를 찾을 수 없습니다.");
      return target;
    } };
  }
  function children(node, name) { return node ? node.children.filter(function (child) { return child.name === name; }) : []; }
  function child(node, name) { return children(node, name)[0]; }
  function path(node, names) { return names.split("/").reduce(function (current, name) { return child(current, name); }, node); }
  function value(node) { return node ? node.text.trim() : ""; }
  function decodeText(encoded) {
    var base64 = encoded.replace(/\s/g, "");
    if (!base64 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) fail("캡션 텍스트 인코딩이 손상되었습니다.");
    var bytes;
    if (typeof atob === "function") { var binary = atob(base64); bytes = Uint8Array.from(binary, function (c) { return c.charCodeAt(0); }); }
    else if (typeof Buffer !== "undefined") bytes = Buffer.from(base64, "base64");
    else fail("캡션 텍스트 디코더를 사용할 수 없습니다.");
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    function bounds(offset, size) { if (!Number.isInteger(offset) || offset < 0 || offset + size > bytes.length) fail("캡션 텍스트 데이터 범위가 잘못되었습니다."); }
    function u32(offset) { bounds(offset, 4); return view.getUint32(offset, true); }
    function field(table, index) {
      bounds(table, 4);
      var vt = table - view.getInt32(table, true);
      bounds(vt, 4);
      var size = view.getUint16(vt, true);
      bounds(vt, size);
      if (4 + index * 2 >= size) fail("지원하지 않는 캡션 텍스트 구조입니다.");
      var offset = view.getUint16(vt + 4 + index * 2, true);
      if (!offset) fail("캡션 텍스트 필드가 없습니다.");
      bounds(table + offset, 4);
      return table + offset;
    }
    function pointer(offset) { return offset + u32(offset); }
    if (u32(8) !== 0x11223344) fail("지원하지 않는 캡션 텍스트 형식입니다.");
    var style = pointer(field(pointer(12), 0));
    var paragraphs = pointer(field(style, 0));
    var count = u32(paragraphs);
    bounds(paragraphs + 4, count * 4);
    if (!count) fail("캡션에 텍스트 단락이 없습니다.");
    var lines = [];
    for (var i = 0; i < count; i += 1) {
      var text = pointer(field(pointer(paragraphs + 4 + i * 4), 0));
      var length = u32(text);
      bounds(text + 4, length + 1);
      if (bytes[text + 4 + length] !== 0) fail("캡션 텍스트 문자열이 손상되었습니다.");
      var escaped = "";
      for (var j = 0; j < length; j += 1) escaped += "%" + ("0" + bytes[text + 4 + j].toString(16)).slice(-2);
      try { lines.push(decodeURIComponent(escaped)); } catch (_) { fail("캡션 텍스트가 올바른 UTF-8이 아닙니다."); }
    }
    return lines.join("\n");
  }
  function extractSequenceCaptions(xml, options) {
    var opts = options || {};
    var project = parseXml(xml);
    var sequences = project.nodes.filter(function (node) {
      return node.name === "Sequence" && node.attrs.ObjectUID && (opts.sequenceID ? node.attrs.ObjectUID === String(opts.sequenceID) : value(child(node, "Name")) === opts.sequenceName);
    });
    if (sequences.length !== 1) fail("선택한 시퀀스를 프로젝트에서 정확히 찾을 수 없습니다.");
    var sequence = sequences[0];
    var tracks = [];
    children(child(sequence, "TrackGroups"), "TrackGroup").forEach(function (groupRef) {
      var group = project.resolve(child(groupRef, "Second"));
      if (group.name !== "DataTrackGroup") return;
      children(path(group, "TrackGroup/Tracks"), "Track").forEach(function (trackRef) {
        var track = project.resolve(trackRef);
        if (track.name !== "CaptionDataClipTrack") fail("지원하지 않는 타임라인 데이터 트랙입니다.");
        var clipTrack = path(track, "DataClipTrack/ClipTrack");
        if (!clipTrack || !child(clipTrack, "ClipItems")) fail("캡션 트랙 구조를 읽을 수 없습니다.");
        var index = Number(trackRef.attrs.Index);
        if (!Number.isInteger(index) || index < 0) fail("캡션 트랙 번호가 잘못되었습니다.");
        var captions = children(path(clipTrack, "ClipItems/TrackItems"), "TrackItem").map(function (clipRef, clipIndex) {
          var clip = project.resolve(clipRef);
          if (clip.name !== "CaptionDataClipTrackItem") fail("지원하지 않는 타임라인 캡션 클립입니다.");
          var timing = path(clip, "DataClipTrackItem/ClipTrackItem/TrackItem");
          var startText = value(child(timing, "Start"));
          var endText = value(child(timing, "End"));
          if (!/^-?\d+$/.test(startText) || !/^-?\d+$/.test(endText)) fail("캡션 클립의 시작/끝 시간이 잘못되었습니다.");
          var start = Number(startText) / 254016000000;
          var end = Number(endText) / 254016000000;
          if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) fail("캡션 클립의 시간 범위가 잘못되었습니다.");
          var blocks = children(child(clip, "BlockVector"), "BlockVectorItem");
          if (!blocks.length) fail("캡션 클립의 텍스트 블록이 없습니다.");
          var text = blocks.map(function (ref) {
            var block = project.resolve(ref);
            var data = child(block, "FormattedTextData");
            if (block.name !== "Block" || !data || data.attrs.Encoding !== "base64") fail("지원하지 않는 캡션 텍스트 블록입니다.");
            return decodeText(data.text);
          }).join("\n");
          return { start: start, end: end, text: text, trackIndex: index, clipIndex: clipIndex };
        });
        captions.sort(function (a, b) { return a.start - b.start || a.end - b.end || a.clipIndex - b.clipIndex; });
        tracks.push({ index: index, name: value(path(clipTrack, "Track/Name")) || "캡션 " + (index + 1), captionCount: captions.length, captions: captions });
      });
    });
    if (!child(sequence, "TrackGroups")) fail("시퀀스 트랙 정보를 읽을 수 없습니다.");
    tracks.sort(function (a, b) { return a.index - b.index; });
    var captions = []
      .concat.apply([], tracks.map(function (track) { return track.captions; }));
    captions.sort(function (a, b) { return a.start - b.start || a.trackIndex - b.trackIndex || a.clipIndex - b.clipIndex; });
    return { sequenceID: sequence.attrs.ObjectUID, sequenceName: value(child(sequence, "Name")), tracks: tracks, captions: captions };
  }
  return { extractSequenceCaptions: extractSequenceCaptions };
}));
