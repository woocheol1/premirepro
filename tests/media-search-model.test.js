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
  assert.deepEqual(media.mediaProvidersForType("photo", "all"), ["pexels", "pixabay"]);
  assert.deepEqual(media.mediaProvidersForType("video", "all"), ["pexels", "pixabay"]);
  assert.deepEqual(media.mediaProvidersForType("gif", "all"), ["pixabay"]);
  assert.deepEqual(media.mediaProvidersForType("sticker", "all"), ["pixabay"]);
  assert.equal(media.providerSupportsMediaType("unsplash", "video"), false);
  assert.equal(media.providerSupportsMediaType("pexels", "gif"), false);
});

test("provider maximum page sizes match the official one-request limits", () => {
  assert.equal(media.providerMaxPerPage("pexels"), 80);
  assert.equal(media.providerMaxPerPage("unsplash"), 0);
  assert.equal(media.providerMaxPerPage("pixabay"), 200);
});

test("portrait and landscape requests use each provider's documented orientation contract", () => {
  const apiKeys = { pexels: "px-key", unsplash: "un-key", pixabay: "pb-key" };
  const pexelsPortrait = media.buildProviderRequest({
    provider: "pexels",
    mediaType: "video",
    query: "vertical city",
    page: 1,
    perPage: 80,
    orientation: "portrait",
    apiKeys,
  });
  const pexelsLandscape = media.buildProviderRequest({
    provider: "pexels",
    mediaType: "photo",
    query: "wide city",
    page: 1,
    perPage: 30,
    orientation: "landscape",
    apiKeys,
  });
  const pixabayPortrait = media.buildProviderRequest({
    provider: "pixabay",
    mediaType: "photo",
    query: "vertical city",
    page: 1,
    perPage: 200,
    orientation: "portrait",
    apiKeys,
  });
  const pixabayVideo = media.buildProviderRequest({
    provider: "pixabay",
    mediaType: "video",
    query: "vertical city",
    page: 1,
    perPage: 200,
    orientation: "portrait",
    apiKeys,
  });

  assert.match(pexelsPortrait.url, /[?&]orientation=portrait(?:&|$)/);
  assert.match(pexelsLandscape.url, /[?&]orientation=landscape(?:&|$)/);
  assert.match(pixabayPortrait.url, /[?&]orientation=vertical(?:&|$)/);
  assert.doesNotMatch(pixabayVideo.url, /[?&]orientation=/);
  assert.deepEqual(media.filterMediaResultsByOrientation([
    { id: "wide", width: 1920, height: 1080 },
    { id: "tall", width: 1080, height: 1920 },
    { id: "square", width: 1080, height: 1080 },
  ], "portrait").map((item) => item.id), ["tall"]);
});

test("maximum provider requests carry each provider's documented page size", () => {
  const keys = { pexels: "px-key", unsplash: "un-key", pixabay: "pb-key" };
  const pexels = media.buildProviderRequest({ provider: "pexels", mediaType: "video", query: "여행용 샴푸 소분", page: 1, perPage: media.providerMaxPerPage("pexels"), apiKeys: keys });
  const pixabay = media.buildProviderRequest({ provider: "pixabay", mediaType: "video", query: "여행용 샴푸 소분", page: 1, perPage: media.providerMaxPerPage("pixabay"), apiKeys: keys });

  assert.match(pexels.url, /per_page=80/);
  assert.match(pixabay.url, /per_page=200/);
});

test("provider requests use documented endpoints and omit unsupported sources", () => {
  const keys = { pexels: "px-key", unsplash: "un-key", pixabay: "pb-key" };
  const pexelsPhoto = media.buildProviderRequest({ provider: "pexels", mediaType: "photo", query: "city lights", page: 2, perPage: 12, apiKeys: keys });
  const pexelsVideo = media.buildProviderRequest({ provider: "pexels", mediaType: "video", query: "city lights", page: 1, perPage: 12, apiKeys: keys });
  const pixabayGif = media.buildProviderRequest({ provider: "pixabay", mediaType: "gif", query: "city lights", page: 1, perPage: 12, apiKeys: keys });

  assert.match(pexelsPhoto.url, /^https:\/\/api\.pexels\.com\/v1\/search\?/);
  assert.match(pexelsVideo.url, /^https:\/\/api\.pexels\.com\/v1\/videos\/search\?/);
  assert.match(pexelsVideo.url, /locale=ko-KR/);
  assert.equal(pexelsPhoto.headers.Authorization, "px-key");
  assert.match(pixabayGif.url, /^https:\/\/pixabay\.com\/api\/videos\/\?/);
  assert.match(pixabayGif.url, /lang=ko/);
  assert.match(pixabayGif.url, /video_type=animation/);
  assert.throws(
    () => media.buildProviderRequest({ provider: "unsplash", mediaType: "video", query: "city lights", page: 1, perPage: 12, apiKeys: keys }),
    /지원하지/
  );
});

test("missing API key reports a Korean user-facing error without echoing the key", () => {
  assert.throws(
    () => media.buildProviderRequest({ provider: "pexels", mediaType: "photo", query: "desk", page: 1, perPage: 12, apiKeys: { pexels: "" } }),
    /Pexels API 키가 없습니다/
  );
});

test("Pixabay sticker thumbnails keep the stable preview URL after the webformat URL expires", () => {
  const sticker = media.normalizePixabayImage({
    id: 195893,
    pageURL: "https://pixabay.com/vectors/sticker-195893/",
    tags: "cute, sticker",
    user: "Ada",
    imageWidth: 1920,
    imageHeight: 1080,
    previewURL: "https://cdn.pixabay.com/photo/2013/10/15/09/12/flower-195893_150.jpg",
    webformatURL: "https://pixabay.com/get/expired-token_640.jpg"
  }, "sticker");

  assert.equal(sticker.thumbnailUrl, "https://pixabay.com/get/expired-token_640.jpg");
  assert.equal(sticker.thumbnailFallbackUrl, "https://cdn.pixabay.com/photo/2013/10/15/09/12/flower-195893_150.jpg");
  assert.deepEqual(media.mediaThumbnailUrls(sticker), [
    "https://pixabay.com/get/expired-token_640.jpg",
    "https://cdn.pixabay.com/photo/2013/10/15/09/12/flower-195893_150.jpg"
  ]);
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

  for (const item of [pexelsPhoto, pixabayVideo]) {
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

test("video normalizers keep lightweight previews separate from full downloads", () => {
  const pexels = media.normalizePexelsVideo({
    id: 88,
    url: "https://www.pexels.com/video/88/",
    user: { name: "Ada" },
    video_files: [
      { link: "https://videos.pexels.com/88-hd.mp4", file_type: "video/mp4", width: 1920, height: 1080 },
      { link: "https://videos.pexels.com/88-sd.mp4", file_type: "video/mp4", width: 640, height: 360 }
    ],
    video_pictures: [{ picture: "https://images.pexels.com/88.jpg" }]
  });
  const pixabay = media.normalizePixabayVideo({
    id: 99,
    pageURL: "https://pixabay.com/videos/id-99/",
    user: "Lin",
    videos: {
      large: { url: "https://cdn.pixabay.com/99-large.mp4", width: 1920, height: 1080, thumbnail: "large.jpg" },
      tiny: { url: "https://cdn.pixabay.com/99-tiny.mp4", width: 320, height: 180, thumbnail: "tiny.jpg" }
    }
  });
  const pixabayGif = media.normalizePixabayVideo({
    id: 100,
    pageURL: "https://pixabay.com/videos/id-100/",
    user: "Mina",
    videos: {
      large: { url: "https://cdn.pixabay.com/100-large.mp4", width: 1920, height: 1080, thumbnail: "gif-large.jpg" },
      tiny: { url: "https://cdn.pixabay.com/100-tiny.mp4", width: 320, height: 180, thumbnail: "gif-tiny.jpg" }
    }
  }, "gif");

  assert.equal(pexels.previewUrl, "https://videos.pexels.com/88-sd.mp4");
  assert.equal(pexels.downloadUrl, "https://videos.pexels.com/88-hd.mp4");
  assert.equal(pixabay.previewUrl, "https://cdn.pixabay.com/99-tiny.mp4");
  assert.equal(pixabay.downloadUrl, "https://cdn.pixabay.com/99-large.mp4");
  assert.equal(pixabay.thumbnailUrl, "tiny.jpg");
  assert.equal(pixabayGif.id, "pixabay-gif-100");
  assert.equal(pixabayGif.mediaType, "gif");
  assert.equal(pixabayGif.previewMediaType, "video");
  assert.equal(pixabayGif.previewUrl, "https://cdn.pixabay.com/100-tiny.mp4");
  assert.equal(pixabayGif.downloadUrl, "https://cdn.pixabay.com/100-large.mp4");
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
    orientation: "all",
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
    orientation: "all",
    page: 2,
    results: [{ id: "pexels-photo-1", provider: "pexels", mediaType: "photo", title: "City" }],
    statusText: "1 result",
    statusError: false
  });
  assert.equal(media.mediaSearchSnapshot(storage, "project-a", "video").query, "motion");
  assert.equal(media.mediaSearchSnapshot(storage, "project-b", "photo").query, "forest");
  assert.equal(media.mediaSearchSnapshot(storage, "project-b", "video").query, "");
});

test("new media searches default to landscape orientation", () => {
  assert.equal(media.normalizeMediaSearchSnapshot({ mediaType: "photo" }).orientation, "landscape");
  assert.equal(media.mediaSearchSnapshot({}, "project-new", "video").orientation, "landscape");
});

test("legacy image-backed GIF snapshots request a refresh instead of opening JPEG URLs as video", () => {
  const snapshot = media.normalizeMediaSearchSnapshot({
    mediaType: "gif",
    query: "animated sticker",
    providerFilter: "pixabay",
    results: [{
      id: "pixabay-gif-10",
      provider: "pixabay",
      mediaType: "gif",
      previewUrl: "https://cdn.example.com/legacy-preview.jpg",
      downloadUrl: "https://cdn.example.com/legacy-download.jpg"
    }]
  });

  assert.deepEqual(snapshot.results, [], "legacy image search results must not be passed to the video preview element");
  assert.equal(snapshot.refreshRequired, true, "the saved GIF query should be refreshed from the animation-video endpoint");
  assert.equal(media.mediaResultSeekablePreviewUrl({
    mediaType: "gif",
    previewUrl: "https://cdn.example.com/poster.jpg",
    downloadUrl: "https://cdn.example.com/animation.mp4"
  }), "https://cdn.example.com/animation.mp4");
});

test("legacy Pixabay sticker snapshots refresh before restoring expiring thumbnails", () => {
  const snapshot = media.normalizeMediaSearchSnapshot({
    mediaType: "sticker",
    query: "cute",
    providerFilter: "pixabay",
    results: [{
      id: "pixabay-sticker-195893",
      provider: "pixabay",
      mediaType: "sticker",
      thumbnailUrl: "https://pixabay.com/get/expired-token_640.jpg",
      previewUrl: "https://pixabay.com/get/expired-token_1280.jpg"
    }]
  });

  assert.equal(snapshot.refreshRequired, true, "saved sticker results without a stable fallback must be refreshed");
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

test("media archive items can be removed by card identity without affecting other items", () => {
  const items = media.normalizeMediaArchiveItems([
    { id: "photo-1", provider: "pexels", mediaType: "photo", title: "First" },
    { id: "photo-2", provider: "pexels", mediaType: "photo", title: "Second" }
  ]);

  const removed = media.removeMediaArchiveItem(items, items[0].archiveId);
  const missing = media.removeMediaArchiveItem(removed.items, items[0].archiveId);

  assert.equal(removed.removed, true);
  assert.equal(removed.item.archiveId, "pexels:photo:photo-1");
  assert.deepEqual(removed.items.map((item) => item.archiveId), ["pexels:photo:photo-2"]);
  assert.equal(missing.removed, false);
  assert.deepEqual(missing.items, removed.items);
});

test("retired provider keys and saved searches normalize to the supported providers", () => {
  assert.deepEqual(media.normalizeMediaApiKeys({ pexels: " px ", unsplash: "retired", pixabay: " pb " }), { pexels: "px", pixabay: "pb" });
  const storage = media.normalizeMediaSearchStorage({
    providerFilter: "unsplash", query: "forest", results: [
      { id: "retired", provider: "unsplash", mediaType: "photo" },
      { id: "kept", provider: "pexels", mediaType: "photo" }
    ]
  });
  const snapshot = media.mediaSearchSnapshot(storage, storage.activeProjectKey, "photo");
  assert.equal(snapshot.providerFilter, "all");
  assert.deepEqual(snapshot.results.map(item => item.id), ["kept"]);
  assert.equal(snapshot.refreshRequired, true);
  assert.throws(() => media.buildProviderRequest({ provider: "unsplash", mediaType: "photo", query: "forest", apiKeys: { unsplash: "retired" } }), /지원하지/);
});

test("retired archive sources are hidden without deleting saved metadata", () => {
  const items = [{ id: "old", provider: "unsplash", mediaType: "photo" }, { id: "active", provider: "pixabay", mediaType: "photo" }];
  assert.equal(media.normalizeMediaArchiveItems(items).length, 2);
  assert.deepEqual(media.filterMediaArchiveItems(items, "photo").map(item => item.id), ["active"]);
});
