(function (root, factory) {
  var model = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = model;
  }
  if (root) {
    root.TFAgentMulticamAudioModel = model;
  }
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULTS = {
    dominanceMarginDb: 4,
    minSnrDb: 6,
    minActivityDb: -65,
    switchHoldSeconds: 0.3,
    releaseHoldSeconds: 0.35,
    minShotSeconds: 1.2,
    frameDuration: 0.1
  };

  function numberValue(value, fallback) {
    var parsed = Number(value);
    return isFinite(parsed) ? parsed : fallback;
  }

  function rounded(value) {
    return Math.round(numberValue(value, 0) * 1000) / 1000;
  }

  function percentile(values, ratio, fallback) {
    var sorted = (values || []).filter(function (value) {
      return isFinite(Number(value));
    }).map(Number).sort(function (a, b) {
      return a - b;
    });
    var index;
    if (!sorted.length) {
      return fallback;
    }
    index = Math.max(0, Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio)));
    return sorted[index];
  }

  function parseRmsFrames(stderr, frameDuration) {
    var duration = Math.max(0.01, numberValue(frameDuration, DEFAULTS.frameDuration));
    var lines = String(stderr || "").split(/\r?\n/);
    var frames = [];
    var start = null;
    var timeMatch;
    var rmsMatch;
    var rms;
    var i;
    for (i = 0; i < lines.length; i += 1) {
      timeMatch = lines[i].match(/\bpts_time:([-+]?\d+(?:\.\d+)?)/);
      if (timeMatch) {
        start = numberValue(timeMatch[1], null);
        continue;
      }
      rmsMatch = lines[i].match(/lavfi\.astats\.Overall\.RMS_level=([^\s]+)/);
      if (rmsMatch && start !== null) {
        rms = /^-inf$/i.test(rmsMatch[1]) ? -120 : numberValue(rmsMatch[1], -120);
        frames.push({
          start: rounded(start),
          end: rounded(start + duration),
          rmsDb: rounded(rms)
        });
        start = null;
      }
    }
    return frames;
  }

  function normalizedAnalysis(source) {
    var frames = (source && source.frames ? source.frames : []).map(function (frame) {
      return {
        start: Math.max(0, numberValue(frame && (frame.start !== undefined ? frame.start : frame.timelineStart), 0)),
        end: Math.max(0, numberValue(frame && (frame.end !== undefined ? frame.end : frame.timelineEnd), 0)),
        rmsDb: numberValue(frame && frame.rmsDb, -120),
        voiceActive: frame && frame.voiceActive === false ? false : true
      };
    }).filter(function (frame) {
      return frame.end > frame.start;
    }).sort(function (a, b) {
      return a.start - b.start;
    });
    var inactiveLevels = frames.filter(function (frame) {
      return frame.voiceActive === false;
    }).map(function (frame) {
      return frame.rmsDb;
    });
    var allLevels = frames.map(function (frame) {
      return frame.rmsDb;
    });
    var noiseFloorDb = inactiveLevels.length
      ? percentile(inactiveLevels, 0.5, -60)
      : percentile(allLevels, 0.2, -60);
    return {
      speakerId: String(source && source.speakerId || ""),
      speakerLabel: String(source && source.speakerLabel || ""),
      videoTrackIndex: Math.max(0, Math.round(numberValue(source && source.videoTrackIndex, 0))),
      audioTrackIndex: Math.max(0, Math.round(numberValue(source && source.audioTrackIndex, 0))),
      frames: frames,
      noiseFloorDb: Math.max(-120, Math.min(-10, noiseFloorDb)),
      cursor: 0
    };
  }

  function frameAt(analysis, midpoint) {
    while (analysis.cursor < analysis.frames.length && analysis.frames[analysis.cursor].end <= midpoint) {
      analysis.cursor += 1;
    }
    if (analysis.cursor >= analysis.frames.length) {
      return null;
    }
    if (analysis.frames[analysis.cursor].start <= midpoint && analysis.frames[analysis.cursor].end > midpoint) {
      return analysis.frames[analysis.cursor];
    }
    return null;
  }

  function mergeRuns(runs) {
    var merged = [];
    var current;
    var item;
    var i;
    for (i = 0; i < runs.length; i += 1) {
      item = runs[i];
      current = merged.length ? merged[merged.length - 1] : null;
      if (current && current.speakerId === item.speakerId && Math.abs(current.end - item.start) < 0.002) {
        current.end = item.end;
        current.rmsDb = Math.max(current.rmsDb, item.rmsDb);
        current.snrDb = Math.max(current.snrDb, item.snrDb);
        current.leadDb = Math.max(current.leadDb, item.leadDb);
        current.confidence = Math.max(current.confidence, item.confidence);
      } else {
        merged.push(item);
      }
    }
    return merged;
  }

  function copySpeaker(target, source) {
    target.speakerId = source.speakerId;
    target.speakerLabel = source.speakerLabel;
    target.videoTrackIndex = source.videoTrackIndex;
    target.audioTrackIndex = source.audioTrackIndex;
    target.rmsDb = source.rmsDb;
    target.noiseFloorDb = source.noiseFloorDb;
    target.snrDb = source.snrDb;
    target.leadDb = source.leadDb;
    target.confidence = Math.min(source.confidence, 0.65);
    target.held = true;
  }

  function stabilizeRuns(runs, options) {
    var result = mergeRuns(runs);
    var releaseHold = Math.max(0, numberValue(options.releaseHoldSeconds, DEFAULTS.releaseHoldSeconds));
    var minimumRun = Math.max(
      Math.max(0, numberValue(options.switchHoldSeconds, DEFAULTS.switchHoldSeconds)),
      Math.max(0, numberValue(options.minShotSeconds, DEFAULTS.minShotSeconds))
    );
    var previous;
    var next;
    var duration;
    var i;
    for (i = 0; i < result.length; i += 1) {
      if (result[i].speakerId) {
        continue;
      }
      duration = result[i].end - result[i].start;
      previous = i > 0 && result[i - 1].speakerId ? result[i - 1] : null;
      next = i + 1 < result.length && result[i + 1].speakerId ? result[i + 1] : null;
      if (duration <= releaseHold && previous && (!next || next.speakerId === previous.speakerId)) {
        copySpeaker(result[i], previous);
      }
    }
    result = mergeRuns(result);
    for (i = 0; i < result.length; i += 1) {
      if (!result[i].speakerId || result[i].end - result[i].start >= minimumRun) {
        continue;
      }
      previous = i > 0 && result[i - 1].speakerId ? result[i - 1] : null;
      next = i + 1 < result.length && result[i + 1].speakerId ? result[i + 1] : null;
      if (previous) {
        copySpeaker(result[i], previous);
      } else if (next) {
        copySpeaker(result[i], next);
      }
    }
    return mergeRuns(result).filter(function (run) {
      return !!run.speakerId;
    });
  }

  function buildSpeakerSegments(sources, requestedOptions) {
    var options = requestedOptions || {};
    var analyses = (sources || []).map(normalizedAnalysis).filter(function (analysis) {
      return !!analysis.speakerId && analysis.frames.length > 0;
    });
    var boundaries = [];
    var dominanceMarginDb = Math.max(0, numberValue(options.dominanceMarginDb, DEFAULTS.dominanceMarginDb));
    var minSnrDb = Math.max(0, numberValue(options.minSnrDb, DEFAULTS.minSnrDb));
    var minActivityDb = numberValue(options.minActivityDb, DEFAULTS.minActivityDb);
    var runs = [];
    var ranked;
    var winner;
    var runnerUp;
    var frame;
    var midpoint;
    var leadDb;
    var confidence;
    var i;
    var j;
    for (i = 0; i < analyses.length; i += 1) {
      for (j = 0; j < analyses[i].frames.length; j += 1) {
        boundaries.push(analyses[i].frames[j].start, analyses[i].frames[j].end);
      }
    }
    boundaries.sort(function (a, b) {
      return a - b;
    });
    boundaries = boundaries.filter(function (value, index) {
      return index === 0 || Math.abs(value - boundaries[index - 1]) > 0.0005;
    });
    for (i = 0; i < boundaries.length - 1; i += 1) {
      if (boundaries[i + 1] <= boundaries[i]) {
        continue;
      }
      midpoint = (boundaries[i] + boundaries[i + 1]) / 2;
      ranked = [];
      for (j = 0; j < analyses.length; j += 1) {
        frame = frameAt(analyses[j], midpoint);
        if (!frame || frame.voiceActive === false || frame.rmsDb < minActivityDb) {
          continue;
        }
        ranked.push({
          analysis: analyses[j],
          rmsDb: frame.rmsDb,
          snrDb: frame.rmsDb - analyses[j].noiseFloorDb
        });
      }
      ranked = ranked.filter(function (item) {
        return item.snrDb >= minSnrDb;
      }).sort(function (a, b) {
        return b.snrDb - a.snrDb;
      });
      winner = ranked.length ? ranked[0] : null;
      runnerUp = ranked.length > 1 ? ranked[1] : null;
      leadDb = winner ? (runnerUp ? winner.snrDb - runnerUp.snrDb : 24) : 0;
      if (winner && leadDb >= dominanceMarginDb) {
        confidence = Math.max(0.5, Math.min(0.99, 0.55 + (leadDb / 24)));
        runs.push({
          start: boundaries[i],
          end: boundaries[i + 1],
          speakerId: winner.analysis.speakerId,
          speakerLabel: winner.analysis.speakerLabel,
          videoTrackIndex: winner.analysis.videoTrackIndex,
          audioTrackIndex: winner.analysis.audioTrackIndex,
          rmsDb: rounded(winner.rmsDb),
          noiseFloorDb: rounded(winner.analysis.noiseFloorDb),
          snrDb: rounded(winner.snrDb),
          leadDb: rounded(leadDb),
          confidence: rounded(confidence),
          held: false
        });
      } else {
        runs.push({
          start: boundaries[i],
          end: boundaries[i + 1],
          speakerId: "",
          speakerLabel: "",
          videoTrackIndex: 0,
          audioTrackIndex: 0,
          rmsDb: winner ? rounded(winner.rmsDb) : -120,
          noiseFloorDb: winner ? rounded(winner.analysis.noiseFloorDb) : -120,
          snrDb: winner ? rounded(winner.snrDb) : 0,
          leadDb: rounded(leadDb),
          confidence: 0,
          held: false
        });
      }
    }
    runs = stabilizeRuns(runs, options);
    return {
      segments: runs.map(function (run, index) {
        return {
          id: "multicam-loudness-" + (index + 1) + "-" + Math.round(run.start * 1000),
          start: rounded(run.start),
          end: rounded(run.end),
          timelineStart: rounded(run.start),
          timelineEnd: rounded(run.end),
          speakerId: run.speakerId,
          speakerLabel: run.speakerLabel,
          videoTrackIndex: run.videoTrackIndex,
          audioTrackIndex: run.audioTrackIndex,
          checked: true,
          confidence: run.confidence,
          rmsDb: run.rmsDb,
          noiseFloorDb: run.noiseFloorDb,
          snrDb: run.snrDb,
          leadDb: run.leadDb,
          source: "audioTrackLoudness",
          analysisMethod: "relativeTrackLoudness",
          held: !!run.held
        };
      }),
      options: {
        dominanceMarginDb: dominanceMarginDb,
        minSnrDb: minSnrDb,
        minActivityDb: minActivityDb,
        switchHoldSeconds: Math.max(0, numberValue(options.switchHoldSeconds, DEFAULTS.switchHoldSeconds)),
        releaseHoldSeconds: Math.max(0, numberValue(options.releaseHoldSeconds, DEFAULTS.releaseHoldSeconds)),
        minShotSeconds: Math.max(0, numberValue(options.minShotSeconds, DEFAULTS.minShotSeconds))
      }
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    parseRmsFrames: parseRmsFrames,
    buildSpeakerSegments: buildSpeakerSegments
  };
}));
