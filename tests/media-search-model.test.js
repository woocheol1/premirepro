const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const media = require("../client/media-search-model.js");

test("media search model exposes browser global when CEP Node module exists", () => {
  const modelPath = path.join(__dirname, "..", "client", "media-search-model.js");
  const code = fs.readFileSync(modelPath, "utf8");
  const sandbox = {
    window: {},
    module: { exports: {} },
    globalThis: {}
  };

  vm.runInNewContext(code, sandbox, { filename: modelPath });

  assert.equal(typeof sandbox.module.exports.providerSupportsMediaType, "function");
  assert.equal(typeof sandbox.window.TFAgentMediaSearchModel.providerSupportsMediaType, "function");
  assert.equal(typeof sandbox.window.TFAgentMediaSearchModel.buildProviderRequest, "function");
});

test("provider support matrix excludes unsupported media types", () => {
  assert.deepEqual(media.mediaProvidersForType("photo", "all"), ["pexels", "unsplash", "pixabay"]);
  assert.deepEqual(media.mediaProvidersForType("video", "all"), ["pexels", "pixabay"]);
  assert.deepEqual(media.mediaProvidersForType("gif", "all"), ["pixabay"]);
  assert.deepEqual(media.mediaProvidersForType("sticker", "all"), ["pixabay"]);
  assert.equal(media.providerSupportsMediaType("unsplash", "video"), false);
  assert.equal(media.providerSupportsMediaType("pexels", "gif"), false);
});

test("provider requests use documented endpoints and omit unsupported sources", () => {
  const keys = { pexels: "px-key", unsplash: "un-key", pixabay: "pb-key" };
  const pexelsPhoto = media.buildProviderRequest("pexels", "photo", "city lights", 2, 12, keys);
  const pexelsVideo = media.buildProviderRequest("pexels", "video", "city lights", 1, 12, keys);
  const unsplashPhoto = media.buildProviderRequest("unsplash", "photo", "city lights", 1, 12, keys);
  const pixabayGif = media.buildProviderRequest("pixabay", "gif", "city lights", 1, 12, keys);

  assert.match(pexelsPhoto.url, /^https:\/\/api\.pexels\.com\/v1\/search\?/);
  assert.match(pexelsVideo.url, /^https:\/\/api\.pexels\.com\/v1\/videos\/search\?/);
  assert.equal(pexelsPhoto.headers.Authorization, "px-key");
  assert.match(unsplashPhoto.url, /^https:\/\/api\.unsplash\.com\/search\/photos\?/);
  assert.equal(unsplashPhoto.headers.Authorization, "Client-ID un-key");
  assert.match(pixabayGif.url, /^https:\/\/pixabay\.com\/api\/\?/);
  assert.match(pixabayGif.url, /image_type=all/);
  assert.throws(
    () => media.buildProviderRequest("unsplash", "video", "city lights", 1, 12, keys),
    /지원하지/
  );
});

test("missing API key reports a Korean user-facing error without echoing the key", () => {
  assert.throws(
    () => media.buildProviderRequest("pexels", "photo", "desk", 1, 12, { pexels: "" }),
    /Pexels API 키가 없습니다/
  );
});

test("normalizers return common media result shape", () => {
  const pexelsPhoto = media.normalizePexelsPhoto({
    id: 101,
    width: 4000,
    height: 3000,
    url: "https://www.pexels.com/photo/101/",
    photographer: "Ada",
    photographer_url: "https://www.pexels.com/@ada",
    src: {
      original: "https://images.pexels.com/photos/101/source.jpg",
      large: "https://images.pexels.com/photos/101/large.jpg",
      tiny: "https://images.pexels.com/photos/101/tiny.jpg"
    },
    alt: "desk photo"
  });
  const unsplashPhoto = media.normalizeUnsplashPhoto({
    id: "abc",
    width: 2400,
    height: 1600,
    alt_description: "workspace",
    urls: {
      thumb: "https://images.unsplash.com/thumb.jpg",
      regular: "https://images.unsplash.com/regular.jpg",
      full: "https://images.unsplash.com/full.jpg"
    },
    links: {
      html: "https://unsplash.com/photos/abc",
      download_location: "https://api.unsplash.com/photos/abc/download"
    },
    user: { name: "Grace", links: { html: "https://unsplash.com/@grace" } }
  });
  const pixabayVideo = media.normalizePixabayVideo({
    id: 77,
    pageURL: "https://pixabay.com/videos/id-77/",
    tags: "film, desk",
    user: "Lin",
    videos: {
      medium: {
        url: "https://cdn.pixabay.com/video/77_medium.mp4",
        width: 1280,
        height: 720,
        thumbnail: "https://cdn.pixabay.com/video/77_medium.jpg"
      }
    }
  });

  for (const item of [pexelsPhoto, unsplashPhoto, pixabayVideo]) {
    assert.ok(item.id);
    assert.ok(item.provider);
    assert.ok(item.author);
    assert.ok(item.width > 0);
    assert.ok(item.height > 0);
    assert.ok(item.thumbnailUrl);
    assert.ok(item.downloadUrl);
    assert.ok(item.sourceUrl);
  }
});

test("download file names are sanitized and stable for cache reuse", () => {
  const name = media.mediaResultFileName({
    id: "a/b:c*?",
    provider: "Pexels",
    mediaType: "photo",
    title: "bad / title: with * chars",
    downloadUrl: "https://images.example.com/file.jpg?token=secret"
  });

  assert.match(name, /^pexels-photo-a-b-c-bad-title-with-chars-[a-f0-9]{8}\.jpg$/);
  assert.doesNotMatch(name, /[\\/:*?"<>|]/);
});

test("media file names keep different remote assets distinct even when names collide", () => {
  const first = media.mediaResultFileName({
    id: "same",
    provider: "pixabay",
    mediaType: "photo",
    title: "same title",
    downloadUrl: "https://cdn.example.com/a/file.jpg"
  });
  const second = media.mediaResultFileName({
    id: "same",
    provider: "pixabay",
    mediaType: "photo",
    title: "same title",
    downloadUrl: "https://cdn.example.com/b/file.jpg"
  });

  assert.notEqual(first, second);
});

test("media file names get a numeric suffix when the target folder already has that name", () => {
  const existing = new Set(["clip.mp4", "clip-2.mp4", "bad-title.jpg"]);

  assert.equal(media.uniqueMediaFileName("clip.mp4", (name) => existing.has(name)), "clip-3.mp4");
  assert.equal(media.uniqueMediaFileName("bad / title?.jpg", (name) => existing.has(name)), "bad-title-2.jpg");
  assert.equal(media.uniqueMediaFileName("fresh.mov", (name) => existing.has(name)), "fresh.mov");
});

test("timeline payload targets the media bin, playhead, and empty tracks", () => {
  const payload = media.mediaTimelinePayload(
    "C:\\Users\\User\\AppData\\Local\\TFAgent\\media-cache\\clip.mp4",
    {
      id: "pixabay-video-77",
      mediaType: "video",
      title: "Clip",
      provider: "pixabay",
      sourceUrl: "https://pixabay.com/videos/id-77/",
      attribution: "Pixabay Lin"
    },
    { mode: "insert", videoTrackIndex: 1, audioTrackIndex: 0 }
  );

  assert.deepEqual(payload, {
    path: "C:\\Users\\User\\AppData\\Local\\TFAgent\\media-cache\\clip.mp4",
    name: "Clip",
    assetType: "video",
    extension: "mp4",
    importAsStills: false,
    targetBinName: "TF agent Media",
    assetId: "pixabay:video:pixabay-video-77",
    provider: "pixabay",
    sourceUrl: "https://pixabay.com/videos/id-77/",
    attribution: "Pixabay Lin",
    mode: "insert",
    videoTrackIndex: 1,
    audioTrackIndex: 0,
    preferEmptyVideoTrack: true,
    preferEmptyAudioTrack: true,
    requireEmptyTimelineTrack: true,
    usePlayerPosition: true
  });
});

test("media search snapshots are isolated by project and media type", () => {
  let storage = media.upsertMediaSearchSnapshot({}, {
    projectKey: "project-a",
    mediaType: "photo",
    query: "city",
    providerFilter: "pexels",
    page: 2,
    results: [{ id: "pexels-photo-1", provider: "pexels", mediaType: "photo", title: "City" }],
    statusText: "1 result",
    statusError: false
  });
  storage = media.upsertMediaSearchSnapshot(storage, {
    projectKey: "project-a",
    mediaType: "video",
    query: "motion",
    providerFilter: "pixabay",
    page: 1,
    results: [{ id: "pixabay-video-2", provider: "pixabay", mediaType: "video", title: "Motion" }]
  });
  storage = media.upsertMediaSearchSnapshot(storage, {
    projectKey: "project-b",
    mediaType: "photo",
    query: "forest",
    providerFilter: "unsplash",
    page: 1,
    results: [{ id: "unsplash-photo-3", provider: "unsplash", mediaType: "photo", title: "Forest" }]
  });

  assert.deepEqual(media.mediaSearchSnapshot(storage, "project-a", "photo"), {
    mediaType: "photo",
    query: "city",
    providerFilter: "pexels",
    page: 2,
    results: [{ id: "pexels-photo-1", provider: "pexels", mediaType: "photo", title: "City" }],
    statusText: "1 result",
    statusError: false
  });
  assert.equal(media.mediaSearchSnapshot(storage, "project-a", "video").query, "motion");
  assert.equal(media.mediaSearchSnapshot(storage, "project-b", "photo").query, "forest");
  assert.equal(media.mediaSearchSnapshot(storage, "project-b", "video").query, "");
});

test("media archive items are global, type-filterable, and deduped by media identity", () => {
  const first = media.addMediaArchiveItem([], {
    id: "pexels-photo-1",
    provider: "pexels",
    mediaType: "photo",
    title: "City",
    thumbnailUrl: "https://img.example/thumb.jpg",
    downloadUrl: "https://img.example/original.jpg",
    sourceUrl: "https://pexels.example/photo/1",
    author: "Ada"
  }, { archivedAt: "2026-06-16T00:00:00.000Z" });
  const duplicate = media.addMediaArchiveItem(first.items, {
    id: "pexels-photo-1",
    provider: "pexels",
    mediaType: "photo",
    title: "City updated",
    thumbnailUrl: "https://img.example/thumb-2.jpg",
    downloadUrl: "https://img.example/original.jpg",
    sourceUrl: "https://pexels.example/photo/1",
    author: "Ada"
  }, { archivedAt: "2026-06-16T00:01:00.000Z" });
  const withVideo = media.addMediaArchiveItem(duplicate.items, {
    id: "pixabay-video-2",
    provider: "pixabay",
    mediaType: "video",
    title: "Motion",
    thumbnailUrl: "https://video.example/thumb.jpg",
    downloadUrl: "https://video.example/clip.mp4",
    sourceUrl: "https://pixabay.example/video/2",
    author: "Lin"
  }, { archivedAt: "2026-06-16T00:02:00.000Z" });

  assert.equal(first.added, true);
  assert.equal(duplicate.added, false);
  assert.equal(withVideo.items.length, 2);
  assert.equal(withVideo.items[0].archiveId, "pexels:photo:pexels-photo-1");
  assert.equal(withVideo.items[0].title, "City");
  assert.equal(withVideo.items[0].archivedAt, "2026-06-16T00:00:00.000Z");
  assert.deepEqual(media.filterMediaArchiveItems(withVideo.items, "photo").map((item) => item.archiveId), ["pexels:photo:pexels-photo-1"]);
  assert.deepEqual(media.filterMediaArchiveItems(withVideo.items, "video").map((item) => item.archiveId), ["pixabay:video:pixabay-video-2"]);
});
