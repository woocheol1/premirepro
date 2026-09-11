const test = require("node:test");
const assert = require("node:assert/strict");
const source = require("../client/silence-caption-source.js");
const context = require("../client/silence-caption-context.js");

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function timeline(text = "타임라인", sequenceKey = "id:a") {
  return { sequenceKey, captions: [{ start: 180, end: 181, text }, { start: 182, end: 183, text: text + " 뒤" }] };
}
function harness() {
  const state = { selection: { sequenceKey: "id:a", sequenceID: "a" }, preview: {}, active: true, busy: false, timeline: null, generated: null, renders: 0, reads: 0 };
  const requests = [];
  const controller = source.create({
    getSelection: () => state.selection, getPreview: () => state.preview,
    isActive: () => state.active, isBusy: () => state.busy,
    getTimelineData: () => state.timeline, getGeneratedResult: () => state.generated,
    contextForRange: context.forRange, render: () => { state.renders += 1; },
    readSnapshot: () => { state.reads += 1; const request = deferred(); requests.push(request); return request.promise; }
  });
  return { state, requests, controller };
}
const range = { timelineStart: 181.2, timelineEnd: 181.8 };

test("timeline context is independent of subtitle review source and keeps absolute seconds", () => {
  const h = harness();
  h.state.timeline = Object.freeze(timeline());
  h.state.generated = { target: { sequenceKey: "id:a", timelineStart: 180 }, processedEntries: [{ start: 0, end: 1, text: "분석 결과" }] };
  assert.equal(h.controller.forRange(range).previous.text, "타임라인");
  h.state.timeline = null;
  assert.equal(h.controller.forRange(range).previous.text, "분석 결과");
  assert.equal(h.state.generated.processedEntries[0].start, 0);
});

test("unrelated timeline and generated results are never displayed", () => {
  const h = harness();
  h.state.timeline = timeline("다른 시퀀스", "id:b");
  h.state.generated = { target: { sequenceKey: "id:b", timelineStart: 180 }, processedEntries: [{ start: 0, end: 1, text: "다른 결과" }] };
  assert.equal(h.controller.forRange(range).hasSubtitles, false);
});

test("refresh deduplicates in-flight work and uses fresh captions without mutating source UI", async () => {
  const h = harness();
  h.state.timeline = timeline("저장된 결과");
  const first = h.controller.refresh();
  const duplicate = h.controller.refresh();
  assert.equal(h.state.reads, 1);
  assert.equal(h.controller.forRange(range).hasSubtitles, false);
  h.requests[0].resolve({ data: timeline("최신 결과") });
  await Promise.all([first, duplicate]);
  assert.equal(h.controller.forRange(range).previous.text, "최신 결과");
  assert.equal(h.state.timeline.captions[0].text, "저장된 결과");
});

test("failed refresh suppresses stale cache and subsequent refresh can retry", async () => {
  const h = harness();
  h.state.timeline = timeline("오래된 결과");
  const failed = h.controller.refresh();
  h.requests[0].reject(new Error("호스트 연결 오류"));
  await failed;
  assert.equal(h.controller.forRange(range).hasSubtitles, false);
  assert.match(h.controller.forRange(range).message, /오류|실패/);
  const retry = h.controller.refresh();
  h.requests[1].resolve({ data: timeline("다시 읽은 결과") });
  await retry;
  assert.equal(h.controller.forRange(range).previous.text, "다시 읽은 결과");
});

test("preview, sequence, active and busy changes discard pending responses", async () => {
  for (const change of [
    (s) => { s.preview = {}; },
    (s) => { s.selection = { sequenceKey: "id:b", sequenceID: "b" }; },
    (s) => { s.active = false; },
    (s) => { s.busy = true; }
  ]) {
    const h = harness();
    const pending = h.controller.refresh();
    change(h.state);
    h.requests[0].resolve({ data: timeline("만료된 응답") });
    await pending;
    assert.equal(h.controller.forRange(range).hasSubtitles, false);
  }
});

test("invalidating cancels acceptance while a new request can finish independently", async () => {
  const h = harness();
  const first = h.controller.refresh();
  h.controller.invalidate();
  const second = h.controller.refresh();
  h.requests[1].resolve({ data: timeline("새 요청") });
  await second;
  h.requests[0].resolve({ data: timeline("옛 요청") });
  await first;
  assert.equal(h.controller.forRange(range).previous.text, "새 요청");
});

test("a fresh empty timeline can use matching generated subtitles instead of old timeline cache", async () => {
  const h = harness();
  h.state.timeline = timeline("이전 캡션");
  h.state.generated = { target: { sequenceKey: "id:a", timelineStart: 180 }, processedEntries: [{ start: 0, end: 1, text: "생성 자막" }] };
  const pending = h.controller.refresh();
  h.requests[0].resolve({ data: { sequenceKey: "id:a", captions: [] } });
  await pending;
  assert.equal(h.controller.forRange(range).previous.text, "생성 자막");
});

test("out-of-coverage screenshot ranges display no nearby caption rather than the last line", () => {
  const h = harness();
  h.state.timeline = { sequenceKey: "id:a", captions: [{ start: 84.2833, end: 85.8667, text: "이제 이거를 사용하면 됩니다." }] };
  const found = h.controller.forRange({ timelineStart: 182.3, timelineEnd: 182.4 });
  assert.equal(found.previous, null);
  assert.equal(found.next, null);
  assert.match(found.message, /근처|가까운/);
});

test("snapshot identity mismatch fails without installing its captions", async () => {
  const h = harness();
  const pending = h.controller.refresh();
  h.requests[0].resolve({ data: timeline("다른 시퀀스", "id:b") });
  await pending;
  assert.equal(h.controller.forRange(range).hasSubtitles, false);
  assert.match(h.controller.forRange(range).message, /실패/);
});

test("returning to the same sequence after leaving permits a fresh request", async () => {
  const h = harness();
  const old = h.controller.refresh();
  h.state.active = false;
  h.requests[0].resolve({ data: timeline("떠나기 전") });
  await old;
  h.state.active = true;
  const reentered = h.controller.refresh();
  assert.equal(h.state.reads, 2);
  h.requests[1].resolve({ data: timeline("다시 들어온 후") });
  await reentered;
  assert.equal(h.controller.forRange(range).previous.text, "다시 들어온 후");
});

test("track-only cached snapshots are read without modifying their caption arrays", () => {
  const h = harness();
  const captions = Object.freeze(timeline().captions.map(Object.freeze));
  h.state.timeline = Object.freeze({ sequenceKey: "id:a", tracks: Object.freeze([Object.freeze({ captions })]) });
  assert.equal(h.controller.forRange(range).next.text, "타임라인 뒤");
});

test("apply preflight invalidates pending context and idle restarts the read for surviving preview", async () => {
  const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
  const h = harness();
  const code = fs.readFileSync(path.join(__dirname, "../client/index.js"), "utf8");
  const start = code.indexOf("  function setSilenceBusy(isBusy) {");
  const end = code.indexOf("  function setSilenceCurrentClipRefreshBusy", start);
  const sandbox = { state: { silenceBusy:false, silencePreview:{ranges:[range]} }, els:{}, silenceCaptionSource:h.controller,
    renderSilenceAnalysisRanges(){}, updateSilenceActionAvailability(){}, refreshSilenceRangeCaptionRows(){} };
  vm.runInNewContext(code.slice(start,end), sandbox);
  const previous = h.controller.refresh();
  h.state.busy = true; sandbox.setSilenceBusy(true);
  h.state.busy = false; sandbox.setSilenceBusy(false);
  assert.equal(h.state.reads,2);
  h.requests[0].resolve({data:timeline("적용 전 캡션")});
  await previous;
  assert.equal(h.controller.forRange(range).previous,null);
  h.requests[1].resolve({data:timeline("다시 읽은 캡션")});
  await h.controller.refresh();
  assert.equal(h.controller.forRange(range).previous.text,"다시 읽은 캡션");
});
