(function (root, factory) {
  "use strict";

  var api = factory();
  if (root) {
    root.TFAgentMediaSearchModel = api;
  }
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var PROVIDERS = ["pexels", "unsplash", "pixabay"];
  var MEDIA_TYPES = ["photo", "video", "gif", "sticker"];
  var MEDIA_ORIENTATIONS = ["all", "landscape", "portrait"];
  var MEDIA_PROJECT_BIN_NAME = "TF agent Media";
  var MEDIA_SEARCH_STORAGE_VERSION = 2;
  var DEFAULT_MEDIA_PROJECT_KEY = "project-unsaved";
  var MEDIA_ARCHIVE_DIR_NAME = "media-archive";
  var MEDIA_ARCHIVE_FILE_NAME = "archive.json";
  var PROVIDER_LABELS = {
    pexels: "Pexels",
    unsplash: "Unsplash",
    pixabay: "Pixabay"
  };
  var MEDIA_TYPE_LABELS = {
    photo: "사진",
    video: "동영상",
    gif: "GIF",
    sticker: "스티커"
  };
  var MEDIA_ORIENTATION_LABELS = {
    all: "전체",
    landscape: "가로형",
    portrait: "세로형"
  };
  var SUPPORT_MATRIX = {
    photo: ["pexels", "unsplash", "pixabay"],
    video: ["pexels", "pixabay"],
    gif: ["pixabay"],
    sticker: ["pixabay"]
  };
  var PROVIDER_MAX_PER_PAGE = {
    pexels: 80,
    unsplash: 30,
    pixabay: 200
  };

  function normalizeProvider(provider) {
    return String(provider || "").trim().toLowerCase();
  }

  function normalizeMediaType(type) {
    var value = String(type || "").trim().toLowerCase();
    return MEDIA_TYPES.indexOf(value) >= 0 ? value : "photo";
  }

  function normalizeMediaOrientation(orientation) {
    var value = String(orientation || "").trim().toLowerCase();
    return MEDIA_ORIENTATIONS.indexOf(value) >= 0 ? value : "all";
  }

  function providerLabel(provider) {
    return PROVIDER_LABELS[normalizeProvider(provider)] || String(provider || "");
  }

  function mediaTypeLabel(type) {
    return MEDIA_TYPE_LABELS[normalizeMediaType(type)] || String(type || "");
  }

  function mediaOrientationLabel(orientation) {
    return MEDIA_ORIENTATION_LABELS[normalizeMediaOrientation(orientation)];
  }

  function providerSupportsMediaType(provider, mediaType) {
    var supported = SUPPORT_MATRIX[normalizeMediaType(mediaType)] || [];
    return supported.indexOf(normalizeProvider(provider)) >= 0;
  }

  function mediaProvidersForType(mediaType, filter) {
    var supported = SUPPORT_MATRIX[normalizeMediaType(mediaType)] || [];
    var providerFilter = normalizeProvider(filter || "all");
    if (providerFilter && providerFilter !== "all") {
      return supported.indexOf(providerFilter) >= 0 ? [providerFilter] : [];
    }
    return supported.slice();
  }

  function normalizeMediaApiKeys(keys) {
    keys = keys || {};
    return {
      pexels: String(keys.pexels || "").trim(),
      unsplash: String(keys.unsplash || "").trim(),
      pixabay: String(keys.pixabay || "").trim()
    };
  }

  function maskedMediaApiKey(value) {
    var text = String(value || "").trim();
    if (!text) {
      return "";
    }
    if (text.length <= 8) {
      return "••••";
    }
    return text.slice(0, 4) + "••••" + text.slice(-4);
  }

  function clampPage(value) {
    var page = Math.round(Number(value) || 1);
    return Math.max(1, page);
  }

  function clampPerPage(provider, value) {
    var count = Math.round(Number(value) || 18);
    if (provider === "unsplash") {
      return Math.max(1, Math.min(30, count));
    }
    if (provider === "pixabay") {
      return Math.max(3, Math.min(200, count));
    }
    return Math.max(1, Math.min(80, count));
  }

  function providerMaxPerPage(provider) {
    return PROVIDER_MAX_PER_PAGE[normalizeProvider(provider)] || 0;
  }

  function queryString(params) {
    var parts = [];
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key];
      if (value === undefined || value === null || value === "") {
        return;
      }
      parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)));
    });
    return parts.join("&");
  }

  function buildProviderRequest(options) {
    var requestOptions = options || {};
    var source = normalizeProvider(requestOptions.provider);
    var type = normalizeMediaType(requestOptions.mediaType);
    var orientation = normalizeMediaOrientation(requestOptions.orientation);
    var keys = normalizeMediaApiKeys(requestOptions.apiKeys);
    var search = String(requestOptions.query || "").trim();
    var requestPage = clampPage(requestOptions.page);
    var requestPerPage = clampPerPage(source, requestOptions.perPage);
    var url = "";
    var params;
    if (PROVIDERS.indexOf(source) < 0) {
      throw new Error("지원하지 않는 미디어 소스입니다.");
    }
    if (!providerSupportsMediaType(source, type)) {
      throw new Error(providerLabel(source) + "는 " + mediaTypeLabel(type) + " 검색을 지원하지 않습니다.");
    }
    if (!search) {
      throw new Error("검색어를 입력하세요.");
    }
    if (!keys[source]) {
      throw new Error(providerLabel(source) + " API 키가 없습니다. 설정에서 API 키를 저장하세요.");
    }
    if (source === "pexels") {
      params = { query: search, page: requestPage, per_page: requestPerPage, locale: "ko-KR" };
      if (orientation !== "all") {
        params.orientation = orientation;
      }
      url = type === "video"
        ? "https://api.pexels.com/v1/videos/search?" + queryString(params)
        : "https://api.pexels.com/v1/search?" + queryString(params);
      return { provider: source, mediaType: type, method: "GET", url: url, headers: { Authorization: keys.pexels } };
    }
    if (source === "unsplash") {
      params = { query: search, page: requestPage, per_page: requestPerPage };
      if (orientation !== "all") {
        params.orientation = orientation;
      }
      url = "https://api.unsplash.com/search/photos?" + queryString(params);
      return { provider: source, mediaType: type, method: "GET", url: url, headers: { Authorization: "Client-ID " + keys.unsplash } };
    }
    params = {
      key: keys.pixabay,
      q: search,
      page: requestPage,
      per_page: requestPerPage,
      lang: "ko",
      safesearch: "true"
    };
    if (type === "video" || type === "gif") {
      if (type === "gif") {
        params.video_type = "animation";
      }
      url = "https://pixabay.com/api/videos/?" + queryString(params);
      return { provider: source, mediaType: type, method: "GET", url: url, headers: {} };
    }
    params.image_type = type === "sticker" ? "vector" : type === "photo" ? "photo" : "all";
    if (orientation !== "all") {
      params.orientation = orientation === "landscape" ? "horizontal" : "vertical";
    }
    if (type === "sticker") {
      params.colors = "transparent";
    }
    url = "https://pixabay.com/api/?" + queryString(params);
    return { provider: source, mediaType: type, method: "GET", url: url, headers: {} };
  }

  function mediaResultOrientation(result) {
    var width = numberValue(result && result.width);
    var height = numberValue(result && result.height);
    if (!width || !height) {
      return "unknown";
    }
    if (width === height) {
      return "square";
    }
    return width > height ? "landscape" : "portrait";
  }

  function filterMediaResultsByOrientation(results, orientation) {
    var selected = normalizeMediaOrientation(orientation);
    var items = Array.isArray(results) ? results : [];
    if (selected === "all") {
      return items.slice();
    }
    return items.filter(function (result) {
      return mediaResultOrientation(result) === selected;
    });
  }

  function normalizeProviderResponse(provider, mediaType, payload) {
    var source = normalizeProvider(provider);
    var type = normalizeMediaType(mediaType);
    var items = [];
    if (!payload) {
      return items;
    }
    if (source === "pexels" && type === "video") {
      items = payload.videos || [];
      return items.map(normalizePexelsVideo).filter(Boolean);
    }
    if (source === "pexels") {
      items = payload.photos || [];
      return items.map(normalizePexelsPhoto).filter(Boolean);
    }
    if (source === "unsplash") {
      items = payload.results || [];
      return items.map(normalizeUnsplashPhoto).filter(Boolean);
    }
    if (source === "pixabay" && (type === "video" || type === "gif")) {
      items = payload.hits || [];
      return items.map(function (hit) {
        return normalizePixabayVideo(hit, type);
      }).filter(Boolean);
    }
    if (source === "pixabay") {
      items = payload.hits || [];
      return items.map(function (hit) {
        return normalizePixabayImage(hit, type);
      }).filter(Boolean);
    }
    return items;
  }

  function normalizePexelsPhoto(photo) {
    var src = photo && photo.src ? photo.src : {};
    if (!photo || !photo.id || !(src.original || src.large || src.medium || src.tiny)) {
      return null;
    }
    return {
      id: "pexels-photo-" + String(photo.id),
      provider: "pexels",
      mediaType: "photo",
      title: photo.alt || "Pexels photo " + String(photo.id),
      author: photo.photographer || "Pexels",
      width: numberValue(photo.width),
      height: numberValue(photo.height),
      thumbnailUrl: src.medium || src.small || src.tiny || src.large || src.original,
      previewUrl: src.large2x || src.large || src.original || src.medium,
      downloadUrl: src.original || src.large2x || src.large || src.medium,
      sourceUrl: photo.url || "",
      attribution: attributionText("pexels", photo.photographer || ""),
      authorUrl: photo.photographer_url || ""
    };
  }

  function normalizePexelsVideo(video) {
    var file = choosePexelsVideoFile(video && video.video_files ? video.video_files : []);
    var previewFile = choosePexelsVideoPreviewFile(video && video.video_files ? video.video_files : []);
    var picture = choosePexelsVideoPicture(video);
    var user = video && video.user ? video.user : {};
    if (!video || !video.id || !file || !file.link) {
      return null;
    }
    return {
      id: "pexels-video-" + String(video.id),
      provider: "pexels",
      mediaType: "video",
      title: "Pexels video " + String(video.id),
      author: user.name || "Pexels",
      width: numberValue(file.width || video.width),
      height: numberValue(file.height || video.height),
      thumbnailUrl: picture || video.image || "",
      previewUrl: previewFile && previewFile.link ? previewFile.link : file.link,
      downloadUrl: file.link,
      sourceUrl: video.url || "",
      attribution: attributionText("pexels", user.name || ""),
      authorUrl: user.url || ""
    };
  }

  function choosePexelsVideoFile(files) {
    var mp4Files = (files || []).filter(function (file) {
      return file && file.link && /mp4/i.test(String(file.file_type || file.link));
    });
    mp4Files.sort(function (a, b) {
      var aScore = numberValue(a.width) * numberValue(a.height);
      var bScore = numberValue(b.width) * numberValue(b.height);
      return bScore - aScore;
    });
    return mp4Files[0] || files[0] || null;
  }

  function choosePexelsVideoPreviewFile(files) {
    var mp4Files = (files || []).filter(function (file) {
      return file && file.link && /mp4/i.test(String(file.file_type || file.link));
    });
    var measuredFiles = mp4Files.filter(function (file) {
      return numberValue(file.width) * numberValue(file.height) > 0;
    });
    measuredFiles.sort(function (a, b) {
      return numberValue(a.width) * numberValue(a.height) - numberValue(b.width) * numberValue(b.height);
    });
    return measuredFiles[0] || mp4Files[0] || files[0] || null;
  }

  function choosePexelsVideoPicture(video) {
    var pictures = video && video.video_pictures ? video.video_pictures : [];
    return pictures.length && pictures[0].picture ? pictures[0].picture : video && video.image ? video.image : "";
  }

  function normalizeUnsplashPhoto(photo) {
    var urls = photo && photo.urls ? photo.urls : {};
    var links = photo && photo.links ? photo.links : {};
    var user = photo && photo.user ? photo.user : {};
    if (!photo || !photo.id || !(urls.full || urls.regular || urls.small || urls.thumb)) {
      return null;
    }
    return {
      id: "unsplash-photo-" + String(photo.id),
      provider: "unsplash",
      mediaType: "photo",
      title: photo.alt_description || photo.description || "Unsplash photo " + String(photo.id),
      author: user.name || user.username || "Unsplash",
      width: numberValue(photo.width),
      height: numberValue(photo.height),
      thumbnailUrl: urls.thumb || urls.small || urls.regular || urls.full,
      previewUrl: urls.regular || urls.small || urls.full,
      downloadUrl: urls.full || urls.raw || urls.regular || urls.small,
      downloadTrackUrl: links.download_location || "",
      sourceUrl: links.html || "",
      attribution: attributionText("unsplash", user.name || user.username || ""),
      authorUrl: user.links && user.links.html ? user.links.html : ""
    };
  }

  function normalizePixabayImage(hit, mediaType) {
    var type = normalizeMediaType(mediaType);
    var download = hit && (hit.largeImageURL || hit.imageURL || hit.webformatURL || hit.previewURL || hit.vectorURL);
    if (!hit || !hit.id || !download) {
      return null;
    }
    return {
      id: "pixabay-" + type + "-" + String(hit.id),
      provider: "pixabay",
      mediaType: type,
      title: hit.tags || "Pixabay image " + String(hit.id),
      author: hit.user || "Pixabay",
      width: numberValue(hit.imageWidth || hit.webformatWidth || hit.previewWidth),
      height: numberValue(hit.imageHeight || hit.webformatHeight || hit.previewHeight),
      thumbnailUrl: hit.webformatURL || hit.previewURL || hit.largeImageURL || download,
      thumbnailFallbackUrl: hit.previewURL || "",
      previewUrl: hit.largeImageURL || hit.webformatURL || hit.previewURL || download,
      downloadUrl: download,
      sourceUrl: hit.pageURL || "",
      attribution: attributionText("pixabay", hit.user || ""),
      authorUrl: hit.user && hit.user_id ? "https://pixabay.com/users/" + encodeURIComponent(hit.user) + "-" + String(hit.user_id) + "/" : ""
    };
  }

  function normalizePixabayVideo(hit, mediaType) {
    var type = normalizeMediaType(mediaType || "video");
    var file = choosePixabayVideoFile(hit && hit.videos ? hit.videos : {});
    var previewFile = choosePixabayVideoPreviewFile(hit && hit.videos ? hit.videos : {});
    if (!hit || !hit.id || !file || !file.url) {
      return null;
    }
    return {
      id: "pixabay-" + type + "-" + String(hit.id),
      provider: "pixabay",
      mediaType: type,
      title: hit.tags || "Pixabay video " + String(hit.id),
      author: hit.user || "Pixabay",
      width: numberValue(file.width),
      height: numberValue(file.height),
      thumbnailUrl: (previewFile && previewFile.thumbnail) || file.thumbnail || "",
      previewUrl: previewFile && previewFile.url ? previewFile.url : file.url,
      previewMediaType: "video",
      downloadUrl: file.url,
      sourceUrl: hit.pageURL || "",
      attribution: attributionText("pixabay", hit.user || ""),
      authorUrl: hit.user && hit.user_id ? "https://pixabay.com/users/" + encodeURIComponent(hit.user) + "-" + String(hit.user_id) + "/" : ""
    };
  }

  function choosePixabayVideoFile(videos) {
    return videos.large && videos.large.url
      ? videos.large
      : videos.medium && videos.medium.url
        ? videos.medium
        : videos.small && videos.small.url
          ? videos.small
          : videos.tiny && videos.tiny.url
            ? videos.tiny
            : null;
  }

  function choosePixabayVideoPreviewFile(videos) {
    return videos.tiny && videos.tiny.url
      ? videos.tiny
      : videos.small && videos.small.url
        ? videos.small
        : videos.medium && videos.medium.url
          ? videos.medium
          : videos.large && videos.large.url
            ? videos.large
            : null;
  }

  function attributionText(provider, author) {
    var label = providerLabel(provider);
    return author ? label + " " + author : label;
  }

  function numberValue(value) {
    var number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
  }

  function mediaThumbnailUrls(result) {
    var item = result || {};
    var seen = {};
    return [item.thumbnailUrl, item.thumbnailFallbackUrl, item.previewUrl]
      .map(function (url) { return String(url || "").trim(); })
      .filter(function (url) {
        if (!url || seen[url]) {
          return false;
        }
        seen[url] = true;
        return true;
      });
  }

  function extensionFromUrl(url, fallback) {
    var clean = String(url || "").split("#")[0].split("?")[0];
    var match = clean.match(/\.([a-z0-9]{2,5})$/i);
    var ext = match ? match[1].toLowerCase() : "";
    if (ext === "jpeg") {
      return "jpg";
    }
    return ext || String(fallback || "jpg").replace(/^\./, "").toLowerCase();
  }

  function sanitizeMediaFileName(value) {
    var text = String(value || "")
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/[\u0000-\u001f]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[._-]+|[._-]+$/g, "");
    return text || "media";
  }

  function fileSlug(value, maxLength) {
    var slug = sanitizeMediaFileName(value).toLowerCase();
    if (!slug || slug === "media") {
      return "";
    }
    return slug.slice(0, maxLength || 54).replace(/[._-]+$/g, "");
  }

  function stableHash(value) {
    var text = String(value || "");
    var hash = 2166136261;
    var i;
    for (i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return ("00000000" + (hash >>> 0).toString(16)).slice(-8);
  }

  function mediaAssetIdentity(result) {
    var item = result || {};
    var provider = normalizeProvider(item.provider || "media") || "media";
    var type = normalizeMediaType(item.mediaType || "photo");
    var id = String(item.id || "").trim();
    if (!id) {
      id = stableHash(item.sourceUrl || item.downloadUrl || item.previewUrl || item.thumbnailUrl || item.title || "media");
    }
    return provider + ":" + type + ":" + id;
  }

  function mediaResultFileName(result) {
    var item = result || {};
    var provider = fileSlug(item.provider || "media", 24) || "media";
    var type = fileSlug(item.mediaType || "asset", 24) || "asset";
    var id = fileSlug(String(item.id || "").replace(new RegExp("^" + provider + "-" + type + "-?", "i"), ""), 36);
    var title = fileSlug(item.title || item.author || "", 54);
    var unique = stableHash([mediaAssetIdentity(item), item.sourceUrl || "", item.downloadUrl || "", item.previewUrl || "", item.thumbnailUrl || ""].join("|"));
    var pieces = [provider, type];
    if (id) {
      pieces.push(id);
    }
    if (title && title !== id) {
      pieces.push(title);
    }
    pieces.push(unique);
    return sanitizeMediaFileName(pieces.join("-")) + "." + extensionFromUrl(item.downloadUrl || item.previewUrl || item.thumbnailUrl, item.mediaType === "video" ? "mp4" : "jpg");
  }

  function mediaFileNameParts(fileName) {
    var safe = sanitizeMediaFileName(fileName || "media");
    var dot = safe.lastIndexOf(".");
    var stem = safe;
    var ext = "";
    if (dot > 0 && dot < safe.length - 1) {
      stem = safe.slice(0, dot);
      ext = safe.slice(dot);
    }
    stem = sanitizeMediaFileName(stem).replace(/[._-]+$/g, "") || "media";
    return { stem: stem, ext: ext };
  }

  function uniqueMediaFileName(fileName, exists) {
    var parts = mediaFileNameParts(fileName);
    var candidate = parts.stem + parts.ext;
    var index = 2;
    var limit = 10000;
    function isTaken(name) {
      try {
        return typeof exists === "function" && !!exists(name);
      } catch (_) {
        return false;
      }
    }
    while (isTaken(candidate) && index < limit) {
      candidate = parts.stem + "-" + index + parts.ext;
      index += 1;
    }
    if (isTaken(candidate)) {
      candidate = parts.stem + "-" + stableHash(fileName + "|" + String(index)) + parts.ext;
    }
    return candidate;
  }

  function extensionFromPath(filePath, fallback) {
    var match = String(filePath || "").match(/\.([A-Za-z0-9]{1,8})$/);
    return match ? match[1].toLowerCase() : String(fallback || "").toLowerCase();
  }

  function mediaTimelinePayload(localPath, result, options) {
    var item = result || {};
    var opts = options || {};
    var ext = extensionFromPath(localPath, item.mediaType === "video" ? "mp4" : "jpg");
    var payload = {
      path: String(localPath || ""),
      name: item.title || item.id || "Media asset",
      assetType: item.mediaType === "video" ? "video" : "image",
      extension: ext,
      importAsStills: false,
      targetBinName: MEDIA_PROJECT_BIN_NAME,
      assetId: mediaAssetIdentity(item),
      provider: normalizeProvider(item.provider || ""),
      sourceUrl: String(item.sourceUrl || ""),
      attribution: String(item.attribution || "")
    };
    if (opts.includeTimelineOptions !== false) {
      payload.mode = opts.mode || "insert";
      payload.videoTrackIndex = Math.max(0, Math.round(Number(opts.videoTrackIndex) || 0));
      payload.audioTrackIndex = Math.max(0, Math.round(Number(opts.audioTrackIndex) || 0));
      payload.preferEmptyVideoTrack = opts.preferEmptyVideoTrack !== false;
      payload.preferEmptyAudioTrack = item.mediaType === "video" && opts.preferEmptyAudioTrack !== false;
      payload.requireEmptyTimelineTrack = opts.requireEmptyTimelineTrack !== false;
      payload.usePlayerPosition = true;
    }
    return payload;
  }

  function clonePlainObject(value) {
    var clone = {};
    Object.keys(value || {}).forEach(function (key) {
      clone[key] = value[key];
    });
    return clone;
  }

  function normalizeProviderFilterValue(value) {
    var provider = normalizeProvider(value || "all");
    if (!provider || provider === "all") {
      return "all";
    }
    return PROVIDERS.indexOf(provider) >= 0 ? provider : "all";
  }

  function normalizeProjectKey(value) {
    var text = String(value || "").trim();
    return text || DEFAULT_MEDIA_PROJECT_KEY;
  }

  function normalizeProjectPathForMediaKey(projectPath) {
    return String(projectPath || "")
      .trim()
      .replace(/\\/g, "/")
      .toLowerCase();
  }

  function mediaSearchProjectKeyFromContext(context) {
    var projectPath = normalizeProjectPathForMediaKey(context && context.projectPath);
    var projectName = String(context && context.projectName ? context.projectName : "").trim().toLowerCase();
    if (projectPath) {
      return "project-" + stableHash(projectPath);
    }
    if (projectName) {
      return "project-name-" + stableHash(projectName);
    }
    return DEFAULT_MEDIA_PROJECT_KEY;
  }

  function normalizeMediaSearchSnapshot(snapshot) {
    var source = snapshot || {};
    var type = normalizeMediaType(source.mediaType || source.type || "photo");
    var sourceResults = Array.isArray(source.results) ? source.results.filter(Boolean).map(clonePlainObject) : [];
    var results = sourceResults;
    var normalized;
    var refreshRequired = !!source.refreshRequired;
    if (type === "gif") {
      results = sourceResults.filter(mediaResultHasSeekablePreview);
      refreshRequired = refreshRequired || results.length !== sourceResults.length;
    }
    if (type === "sticker") {
      refreshRequired = refreshRequired || sourceResults.some(function (result) {
        return normalizeProvider(result && result.provider) === "pixabay" && !String(result.thumbnailFallbackUrl || "").trim();
      });
    }
    normalized = {
      mediaType: type,
      query: String(source.query || ""),
      providerFilter: normalizeProviderFilterValue(source.providerFilter || source.provider || "all"),
      orientation: normalizeMediaOrientation(source.orientation || "landscape"),
      page: clampPage(source.page || 1),
      results: results,
      statusText: String(source.statusText || ""),
      statusError: !!source.statusError
    };
    if (refreshRequired) {
      normalized.refreshRequired = true;
    }
    return normalized;
  }

  function mediaResultSeekablePreviewUrl(result) {
    var item = result || {};
    var previewExtension = extensionFromUrl(item.previewUrl, "bin");
    var downloadExtension = extensionFromUrl(item.downloadUrl, "bin");
    var videoExtensions = ["mp4", "webm", "ogv", "mov", "m4v"];
    if ((item.previewMediaType === "video" || videoExtensions.indexOf(previewExtension) >= 0) && item.previewUrl) {
      return String(item.previewUrl);
    }
    if (videoExtensions.indexOf(downloadExtension) >= 0 && item.downloadUrl) {
      return String(item.downloadUrl);
    }
    return "";
  }

  function mediaResultHasSeekablePreview(result) {
    return !!mediaResultSeekablePreviewUrl(result);
  }

  function normalizeMediaSearchProject(value) {
    var source = value || {};
    var activeType = normalizeMediaType(source.activeType || source.type || "photo");
    var types = {};
    MEDIA_TYPES.forEach(function (type) {
      if (source.types && source.types[type]) {
        types[type] = normalizeMediaSearchSnapshot(Object.assign({}, source.types[type], { mediaType: type }));
      }
    });
    return {
      activeType: activeType,
      providerFilter: normalizeProviderFilterValue(source.providerFilter || "all"),
      types: types
    };
  }

  function normalizeMediaSearchStorage(value) {
    var source = value || {};
    var projects = {};
    var storedProjects = source.projects || {};
    var activeProjectKey = normalizeProjectKey(source.activeProjectKey);
    var key;
    Object.keys(storedProjects).forEach(function (projectKey) {
      key = normalizeProjectKey(projectKey);
      projects[key] = normalizeMediaSearchProject(storedProjects[projectKey]);
    });
    if (!Object.keys(projects).length && (source.type || source.providerFilter || source.query || source.results)) {
      projects[DEFAULT_MEDIA_PROJECT_KEY] = normalizeMediaSearchProject({
        activeType: source.type || "photo",
        providerFilter: source.providerFilter || "all",
        types: {
          photo: {
            mediaType: "photo",
            query: source.query || "",
            providerFilter: source.providerFilter || "all",
            orientation: source.orientation || "all",
            page: source.page || 1,
            results: source.results || [],
            statusText: source.statusText || "",
            statusError: !!source.statusError
          }
        }
      });
      activeProjectKey = DEFAULT_MEDIA_PROJECT_KEY;
    }
    return {
      version: MEDIA_SEARCH_STORAGE_VERSION,
      activeProjectKey: activeProjectKey,
      projects: projects
    };
  }

  function mediaSearchSnapshot(storage, projectKey, mediaType) {
    var normalized = normalizeMediaSearchStorage(storage);
    var key = normalizeProjectKey(projectKey || normalized.activeProjectKey);
    var type = normalizeMediaType(mediaType || "photo");
    var project = normalized.projects[key];
    if (!project || !project.types || !project.types[type]) {
      return normalizeMediaSearchSnapshot({ mediaType: type });
    }
    return normalizeMediaSearchSnapshot(project.types[type]);
  }

  function mediaSearchActiveType(storage, projectKey, fallbackType) {
    var normalized = normalizeMediaSearchStorage(storage);
    var key = normalizeProjectKey(projectKey || normalized.activeProjectKey);
    var project = normalized.projects[key];
    return normalizeMediaType(project && project.activeType ? project.activeType : fallbackType || "photo");
  }

  function upsertMediaSearchSnapshot(storage, snapshot) {
    var normalized = normalizeMediaSearchStorage(storage);
    var source = snapshot || {};
    var key = normalizeProjectKey(source.projectKey || normalized.activeProjectKey);
    var nextSnapshot = normalizeMediaSearchSnapshot(source);
    var project = normalizeMediaSearchProject(normalized.projects[key] || {});
    project.activeType = nextSnapshot.mediaType;
    project.providerFilter = nextSnapshot.providerFilter;
    project.types[nextSnapshot.mediaType] = nextSnapshot;
    normalized.projects[key] = project;
    normalized.activeProjectKey = key;
    return normalized;
  }

  function normalizeMediaArchiveItem(result, options) {
    var item = result || {};
    var opts = options || {};
    var type = normalizeMediaType(item.mediaType || "photo");
    var archiveId = mediaAssetIdentity(item);
    return {
      archiveId: archiveId,
      id: String(item.id || ""),
      provider: normalizeProvider(item.provider || ""),
      mediaType: type,
      title: String(item.title || item.id || "Media asset"),
      author: String(item.author || ""),
      width: numberValue(item.width),
      height: numberValue(item.height),
      thumbnailUrl: String(item.thumbnailUrl || ""),
      previewUrl: String(item.previewUrl || ""),
      downloadUrl: String(item.downloadUrl || ""),
      downloadTrackUrl: String(item.downloadTrackUrl || ""),
      sourceUrl: String(item.sourceUrl || ""),
      attribution: String(item.attribution || ""),
      authorUrl: String(item.authorUrl || ""),
      archivedAt: String(opts.archivedAt || item.archivedAt || new Date().toISOString())
    };
  }

  function normalizeMediaArchiveItems(items) {
    var seen = {};
    var output = [];
    var list = Array.isArray(items) ? items : [];
    var item;
    var normalized;
    var i;
    for (i = 0; i < list.length; i += 1) {
      item = list[i];
      normalized = normalizeMediaArchiveItem(item, { archivedAt: item && item.archivedAt });
      if (!normalized.archiveId || seen[normalized.archiveId]) {
        continue;
      }
      seen[normalized.archiveId] = true;
      output.push(normalized);
    }
    return output;
  }

  function mediaArchiveHasItem(items, result) {
    var archiveId = typeof result === "string" ? result : mediaAssetIdentity(result || {});
    return normalizeMediaArchiveItems(items).some(function (item) {
      return item.archiveId === archiveId;
    });
  }

  function addMediaArchiveItem(items, result, options) {
    var normalized = normalizeMediaArchiveItems(items);
    var item = normalizeMediaArchiveItem(result, options || {});
    var existing = normalized.filter(function (archiveItem) {
      return archiveItem.archiveId === item.archiveId;
    })[0] || null;
    if (existing) {
      return { items: normalized, item: existing, added: false };
    }
    normalized.push(item);
    return { items: normalized, item: item, added: true };
  }

  function removeMediaArchiveItem(items, result) {
    var normalized = normalizeMediaArchiveItems(items);
    var archiveId = typeof result === "string"
      ? result
      : String(result && result.archiveId || mediaAssetIdentity(result || {}));
    var removed = null;
    var remaining = normalized.filter(function (item) {
      if (item.archiveId === archiveId) {
        removed = item;
        return false;
      }
      return true;
    });
    return { items: remaining, item: removed, removed: !!removed };
  }

  function filterMediaArchiveItems(items, mediaType) {
    var type = normalizeMediaType(mediaType || "photo");
    return normalizeMediaArchiveItems(items).filter(function (item) {
      return item.mediaType === type;
    });
  }

  return {
    PROVIDERS: PROVIDERS,
    MEDIA_TYPES: MEDIA_TYPES,
    MEDIA_ORIENTATIONS: MEDIA_ORIENTATIONS,
    MEDIA_PROJECT_BIN_NAME: MEDIA_PROJECT_BIN_NAME,
    MEDIA_SEARCH_STORAGE_VERSION: MEDIA_SEARCH_STORAGE_VERSION,
    DEFAULT_MEDIA_PROJECT_KEY: DEFAULT_MEDIA_PROJECT_KEY,
    MEDIA_ARCHIVE_DIR_NAME: MEDIA_ARCHIVE_DIR_NAME,
    MEDIA_ARCHIVE_FILE_NAME: MEDIA_ARCHIVE_FILE_NAME,
    PROVIDER_LABELS: PROVIDER_LABELS,
    MEDIA_TYPE_LABELS: MEDIA_TYPE_LABELS,
    MEDIA_ORIENTATION_LABELS: MEDIA_ORIENTATION_LABELS,
    SUPPORT_MATRIX: SUPPORT_MATRIX,
    PROVIDER_MAX_PER_PAGE: PROVIDER_MAX_PER_PAGE,
    normalizeProvider: normalizeProvider,
    normalizeMediaType: normalizeMediaType,
    normalizeMediaOrientation: normalizeMediaOrientation,
    providerLabel: providerLabel,
    mediaTypeLabel: mediaTypeLabel,
    mediaOrientationLabel: mediaOrientationLabel,
    providerSupportsMediaType: providerSupportsMediaType,
    mediaProvidersForType: mediaProvidersForType,
    providerMaxPerPage: providerMaxPerPage,
    normalizeMediaApiKeys: normalizeMediaApiKeys,
    maskedMediaApiKey: maskedMediaApiKey,
    buildProviderRequest: buildProviderRequest,
    normalizeProviderResponse: normalizeProviderResponse,
    mediaResultOrientation: mediaResultOrientation,
    filterMediaResultsByOrientation: filterMediaResultsByOrientation,
    normalizePexelsPhoto: normalizePexelsPhoto,
    normalizePexelsVideo: normalizePexelsVideo,
    normalizeUnsplashPhoto: normalizeUnsplashPhoto,
    normalizePixabayImage: normalizePixabayImage,
    normalizePixabayVideo: normalizePixabayVideo,
    mediaThumbnailUrls: mediaThumbnailUrls,
    extensionFromUrl: extensionFromUrl,
    sanitizeMediaFileName: sanitizeMediaFileName,
    mediaAssetIdentity: mediaAssetIdentity,
    mediaResultFileName: mediaResultFileName,
    uniqueMediaFileName: uniqueMediaFileName,
    mediaTimelinePayload: mediaTimelinePayload,
    mediaSearchProjectKeyFromContext: mediaSearchProjectKeyFromContext,
    mediaResultSeekablePreviewUrl: mediaResultSeekablePreviewUrl,
    mediaResultHasSeekablePreview: mediaResultHasSeekablePreview,
    normalizeMediaSearchSnapshot: normalizeMediaSearchSnapshot,
    normalizeMediaSearchStorage: normalizeMediaSearchStorage,
    mediaSearchSnapshot: mediaSearchSnapshot,
    mediaSearchActiveType: mediaSearchActiveType,
    upsertMediaSearchSnapshot: upsertMediaSearchSnapshot,
    normalizeMediaArchiveItem: normalizeMediaArchiveItem,
    normalizeMediaArchiveItems: normalizeMediaArchiveItems,
    mediaArchiveHasItem: mediaArchiveHasItem,
    addMediaArchiveItem: addMediaArchiveItem,
    removeMediaArchiveItem: removeMediaArchiveItem,
    filterMediaArchiveItems: filterMediaArchiveItems
  };
});
