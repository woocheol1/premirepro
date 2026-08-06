// Disabled: intentionally not evaluated by host/index.jsx.
  function scanUtilityCaptionMarkers(payload) {
    var result = readSequenceCaptions(payload || {});
    result.type = "scanUtilityCaptionMarkers";
    result.source = "timelineCaptions";
    if (result.supported === false) {
      result.status = "captionApiUnavailable";
    } else {
      result.status = result.captionCount ? "captionsReady" : "noCaptions";
    }
    return result;
  }

  function utilityChapterMarkerColor(payload) {
    return integerNumber(firstValue(payload || {}, ["markerColor", "colorIndex"], 0), 0, 0, 15);
  }

  function normalizeUtilityChapterMarkers(payload) {
    var chapters = payload && isArray(payload.reviewedChapters) ? payload.reviewedChapters : [];
    var result = [];
    var chapter;
    var start;
    var end;
    var title;
    var description;
    var refs;
    var i;
    if (!chapters.length) {
      throw new Error("Chapter marker payload requires reviewedChapters.");
    }
    for (i = 0; i < chapters.length; i += 1) {
      chapter = chapters[i] || {};
      start = numeric(firstValue(chapter, ["start", "time", "seconds"], NaN), NaN);
      end = numeric(firstValue(chapter, ["end", "out"], start), start);
      title = trimText(firstValue(chapter, ["title", "name"], ""));
      description = trimText(firstValue(chapter, ["description", "comment", "comments"], ""));
      refs = isArray(chapter.captionRefs) ? chapter.captionRefs : [];
      if (isNaN(start) || start < 0) {
        throw new Error("Chapter marker " + (i + 1) + " has invalid start time.");
      }
      if (isNaN(end) || end <= start) {
        end = start + 0.1;
      }
      if (!title) {
        throw new Error("Chapter marker " + (i + 1) + " requires a title.");
      }
      result.push({
        index: i,
        start: Math.round(start * 1000) / 1000,
        end: Math.round(end * 1000) / 1000,
        duration: Math.max(0.05, Math.round((end - start) * 1000) / 1000),
        title: title.slice(0, 120),
        description: description.slice(0, 700),
        captionRefs: refs,
        confidence: numeric(firstValue(chapter, ["confidence"], 0), 0)
      });
    }
    return result;
  }

  function previewUtilityChapterMarkers(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var reviewedChapters = normalizeUtilityChapterMarkers(payload || {});
    return {
      type: "previewUtilityChapterMarkers",
      previewOnly: true,
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      analysisRange: firstValue(payload || {}, ["analysisRange"], {}),
      markerColor: utilityChapterMarkerColor(payload || {}),
      includeDescription: booleanValue(firstValue(payload || {}, ["includeDescription"], true), true),
      reviewedChapters: reviewedChapters,
      sourceAnalysisMetadata: firstValue(payload || {}, ["sourceAnalysisMetadata"], {})
    };
  }

  function applyUtilityChapterMarkers(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var targetSequenceKey = String(firstValue(payload || {}, ["sequenceKey"], ""));
    var markers = safeValue(function () { return sequence.markers; }, null);
    var reviewedChapters = normalizeUtilityChapterMarkers(payload || {});
    var includeDescription = booleanValue(firstValue(payload || {}, ["includeDescription"], true), true);
    var markerColor = utilityChapterMarkerColor(payload || {});
    var created = 0;
    var failed = 0;
    var failures = [];
    var marker;
    var chapter;
    var comments;
    var createResult;
    var i;
    if (targetSequenceKey && identity.sequenceKey && targetSequenceKey !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Scan captions and preview chapter markers again.");
    }
    if (!markers || !markers.createMarker) {
      throw new Error("Active sequence does not support marker creation.");
    }
    for (i = 0; i < reviewedChapters.length; i += 1) {
      chapter = reviewedChapters[i];
      try {
        marker = markers.createMarker(chapter.start);
        marker.name = chapter.title.slice(0, 120);
        comments = "TF_AGENT_CHAPTER\n" +
          "Start: " + chapter.start + "\n" +
          "End: " + chapter.end + "\n" +
          "CaptionRefs: " + chapter.captionRefs.join(", ");
        if (includeDescription && chapter.description) {
          comments += "\nDescription: " + chapter.description;
        }
        marker.comments = comments.slice(0, 1000);
        setMarkerDuration(marker, chapter.start, chapter.duration);
        if (markerColor && marker.setColorByIndex) {
          safeValue(function () { marker.setColorByIndex(markerColor); return true; }, false);
        }
        created += 1;
      } catch (error) {
        failed += 1;
        failures.push({
          index: chapter.index,
          title: chapter.title,
          start: chapter.start,
          error: String(error)
        });
      }
    }
    createResult = {
      type: "applyUtilityChapterMarkers",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      created: created,
      failed: failed,
      total: reviewedChapters.length,
      failures: failures,
      markerColor: markerColor
    };
    if (!created && failed) {
      throw new Error("Chapter marker application failed for every reviewed chapter.");
    }
    return createResult;
  }
