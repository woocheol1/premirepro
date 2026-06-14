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
  var MEDIA_PROJECT_BIN_NAME = "TF agent Media";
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
  var SUPPORT_MATRIX = {
    photo: ["pexels", "unsplash", "pixabay"],
    video: ["pexels", "pixabay"],
    gif: ["pixabay"],
    sticker: ["pixabay"]
  };

  function normalizeProvider(provider) {
    return String(provider || "").trim().toLowerCase();
  }

  function normalizeMediaType(type) {
    var value = String(type || "").trim().toLowerCase();
    return MEDIA_TYPES.indexOf(value) >= 0 ? value : "photo";
  }

  function providerLabel(provider) {
    return PROVIDER_LABELS[normalizeProvider(provider)] || String(provider || "");
  }

  function mediaTypeLabel(type) {
    return MEDIA_TYPE_LABELS[normalizeMediaType(type)] || String(type || "");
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

  function buildProviderRequest(provider, mediaType, query, page, perPage, apiKeys) {
    var source = normalizeProvider(provider);
    var type = normalizeMediaType(mediaType);
    var keys = normalizeMediaApiKeys(apiKeys);
    var search = String(query || "").trim();
    var requestPage = clampPage(page);
    var requestPerPage = clampPerPage(source, perPage);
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
      url = type === "video"
        ? "https://api.pexels.com/v1/videos/search?" + queryString(params)
        : "https://api.pexels.com/v1/search?" + queryString(params);
      return { provider: source, mediaType: type, method: "GET", url: url, headers: { Authorization: keys.pexels } };
    }
    if (source === "unsplash") {
      params = { query: search, page: requestPage, per_page: requestPerPage };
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
    if (type === "video") {
      url = "https://pixabay.com/api/videos/?" + queryString(params);
      return { provider: source, mediaType: type, method: "GET", url: url, headers: {} };
    }
    params.image_type = type === "sticker" ? "vector" : type === "photo" ? "photo" : "all";
    if (type === "sticker") {
      params.colors = "transparent";
    }
    url = "https://pixabay.com/api/?" + queryString(params);
    return { provider: source, mediaType: type, method: "GET", url: url, headers: {} };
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
    if (source === "pixabay" && type === "video") {
      items = payload.hits || [];
      return items.map(normalizePixabayVideo).filter(Boolean);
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
      previewUrl: video.url || "",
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
      previewUrl: hit.largeImageURL || hit.webformatURL || hit.previewURL || download,
      downloadUrl: download,
      sourceUrl: hit.pageURL || "",
      attribution: attributionText("pixabay", hit.user || ""),
      authorUrl: hit.user && hit.user_id ? "https://pixabay.com/users/" + encodeURIComponent(hit.user) + "-" + String(hit.user_id) + "/" : ""
    };
  }

  function normalizePixabayVideo(hit) {
    var file = choosePixabayVideoFile(hit && hit.videos ? hit.videos : {});
    if (!hit || !hit.id || !file || !file.url) {
      return null;
    }
    return {
      id: "pixabay-video-" + String(hit.id),
      provider: "pixabay",
      mediaType: "video",
      title: hit.tags || "Pixabay video " + String(hit.id),
      author: hit.user || "Pixabay",
      width: numberValue(file.width),
      height: numberValue(file.height),
      thumbnailUrl: file.thumbnail || "",
      previewUrl: hit.pageURL || "",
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

  function attributionText(provider, author) {
    var label = providerLabel(provider);
    return author ? label + " " + author : label;
  }

  function numberValue(value) {
    var number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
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

  return {
    PROVIDERS: PROVIDERS,
    MEDIA_TYPES: MEDIA_TYPES,
    MEDIA_PROJECT_BIN_NAME: MEDIA_PROJECT_BIN_NAME,
    PROVIDER_LABELS: PROVIDER_LABELS,
    MEDIA_TYPE_LABELS: MEDIA_TYPE_LABELS,
    SUPPORT_MATRIX: SUPPORT_MATRIX,
    normalizeProvider: normalizeProvider,
    normalizeMediaType: normalizeMediaType,
    providerLabel: providerLabel,
    mediaTypeLabel: mediaTypeLabel,
    providerSupportsMediaType: providerSupportsMediaType,
    mediaProvidersForType: mediaProvidersForType,
    normalizeMediaApiKeys: normalizeMediaApiKeys,
    maskedMediaApiKey: maskedMediaApiKey,
    buildProviderRequest: buildProviderRequest,
    normalizeProviderResponse: normalizeProviderResponse,
    normalizePexelsPhoto: normalizePexelsPhoto,
    normalizePexelsVideo: normalizePexelsVideo,
    normalizeUnsplashPhoto: normalizeUnsplashPhoto,
    normalizePixabayImage: normalizePixabayImage,
    normalizePixabayVideo: normalizePixabayVideo,
    extensionFromUrl: extensionFromUrl,
    sanitizeMediaFileName: sanitizeMediaFileName,
    mediaAssetIdentity: mediaAssetIdentity,
    mediaResultFileName: mediaResultFileName,
    uniqueMediaFileName: uniqueMediaFileName,
    mediaTimelinePayload: mediaTimelinePayload
  };
});
