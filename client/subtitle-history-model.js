(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSubtitleHistoryModel = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  function trimText(value) {
    return String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "");
  }

  function sequenceIdentity(source) {
    var data = source && typeof source === "object" ? source : {};
    var sequenceID = trimText(data.sequenceID || "");
    var sequenceKey = trimText(data.sequenceKey || "");
    return {
      sequenceID: sequenceID,
      sequenceKey: sequenceKey,
      ownerKey: sequenceID ? "id:" + sequenceID : (sequenceKey ? "key:" + sequenceKey : "")
    };
  }

  function sequenceOwnerKey(source) {
    return sequenceIdentity(source).ownerKey;
  }

  function recordSequenceIdentity(record) {
    var source = record && typeof record === "object" ? record : {};
    var identities = [
      sequenceIdentity(source),
      sequenceIdentity(source.target),
      sequenceIdentity(source.activeSequence)
    ];
    var i;
    for (i = 0; i < identities.length; i += 1) {
      if (identities[i].sequenceID) {
        return identities[i];
      }
    }
    for (i = 0; i < identities.length; i += 1) {
      if (identities[i].ownerKey) {
        return identities[i];
      }
    }
    return identities[0];
  }

  function recordSequenceOwnerKey(record) {
    return recordSequenceIdentity(record).ownerKey;
  }

  function recordMatchesSequence(record, sequence) {
    var recordKey = recordSequenceOwnerKey(record);
    var sequenceKey = sequenceOwnerKey(sequence);
    return !!recordKey && !!sequenceKey && recordKey === sequenceKey;
  }

  function recordTimestamp(record) {
    return trimText(record && (record.updatedAt || record.createdAt));
  }

  function collapseRecordsBySequence(records) {
    var source = Array.isArray(records) ? records.map(function (record, index) {
      return { record: record, index: index };
    }) : [];
    var seen = {};
    var kept = [];
    var skipped = 0;
    var ownerKey;
    var i;
    source.sort(function (left, right) {
      var timestampOrder = recordTimestamp(right.record).localeCompare(recordTimestamp(left.record));
      return timestampOrder || left.index - right.index;
    });
    for (i = 0; i < source.length; i += 1) {
      ownerKey = recordSequenceOwnerKey(source[i].record);
      if (!ownerKey) {
        skipped += 1;
      } else if (!seen[ownerKey]) {
        seen[ownerKey] = true;
        kept.push(source[i].record);
      }
    }
    return { records: kept, skipped: skipped };
  }

  function replaceRecordForSequence(records, record) {
    var ownerKey = recordSequenceOwnerKey(record);
    var source = Array.isArray(records) ? records : [];
    if (!ownerKey) {
      return source.slice();
    }
    return [record].concat(source.filter(function (item) {
      return recordSequenceOwnerKey(item) !== ownerKey;
    }));
  }

  function recordForSequence(records, sequence) {
    var ownerKey = sequenceOwnerKey(sequence);
    var source = Array.isArray(records) ? records : [];
    var i;
    if (!ownerKey) {
      return null;
    }
    for (i = 0; i < source.length; i += 1) {
      if (recordSequenceOwnerKey(source[i]) === ownerKey) {
        return source[i];
      }
    }
    return null;
  }

  function buildSequenceSlots(records) {
    var collapsed = collapseRecordsBySequence(records).records;
    var slots = {};
    var identity;
    var record;
    var i;
    for (i = 0; i < collapsed.length; i += 1) {
      record = collapsed[i];
      identity = recordSequenceIdentity(record);
      slots[identity.ownerKey] = {
        sequenceID: identity.sequenceID,
        sequenceKey: identity.sequenceKey,
        recordId: trimText(record && (record.id || record.resultId)),
        runDir: trimText(record && (record.historyRunDir || record.runDir)),
        updatedAt: recordTimestamp(record)
      };
    }
    return slots;
  }

  function buildIndex(projectKey, records, updatedAt) {
    return {
      version: 2,
      projectKey: trimText(projectKey),
      updatedAt: trimText(updatedAt),
      recordsBySequence: buildSequenceSlots(records)
    };
  }

  return {
    sequenceIdentity: sequenceIdentity,
    sequenceOwnerKey: sequenceOwnerKey,
    recordSequenceIdentity: recordSequenceIdentity,
    recordSequenceOwnerKey: recordSequenceOwnerKey,
    recordMatchesSequence: recordMatchesSequence,
    collapseRecordsBySequence: collapseRecordsBySequence,
    replaceRecordForSequence: replaceRecordForSequence,
    recordForSequence: recordForSequence,
    buildIndex: buildIndex
  };
});
