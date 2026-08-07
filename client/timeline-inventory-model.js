(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentTimelineInventoryModel = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VERSION = 1;
  var UNSAFE_KEY = /^(?:__proto__|prototype|constructor)$/;

  function TimelineInventoryError(code, message) {
    this.name = "TFTimelineInventoryError";
    this.code = code;
    this.message = message;
    if (Error.captureStackTrace) Error.captureStackTrace(this, TimelineInventoryError);
  }
  TimelineInventoryError.prototype = Object.create(Error.prototype);
  TimelineInventoryError.prototype.constructor = TimelineInventoryError;

  function fail(code, message) {
    throw new TimelineInventoryError(code, message);
  }

  function record(value) {
    return value !== null && Object.prototype.toString.call(value) === "[object Object]";
  }

  function text(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function identity(value, code, label) {
    var result = text(value);
    if (!result || UNSAFE_KEY.test(result)) fail(code, label + " is invalid.");
    return result;
  }

  function deepFreeze(value) {
    var keys;
    var i;
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    keys = Object.keys(value);
    for (i = 0; i < keys.length; i += 1) deepFreeze(value[keys[i]]);
    return Object.freeze(value);
  }

  function cloneJson(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (error) {
      fail("TIMELINE_INVENTORY_INVALID_JSON", "Timeline inventory must contain JSON values only.");
    }
  }

  function normalizeInventory(raw) {
    var source;
    var projectKey;
    var activeSequenceKey;
    var activeSequence;
    var snapshot;
    var catalog;
    var i;
    if (!record(raw) || raw.type !== "timelineInventory") {
      fail("TIMELINE_INVENTORY_INVALID", "A timeline inventory object is required.");
    }
    if (Number(raw.schemaVersion) !== VERSION) {
      fail("TIMELINE_INVENTORY_VERSION", "Unsupported timeline inventory schema version.");
    }
    source = cloneJson(raw);
    projectKey = identity(source.projectKey, "TIMELINE_INVENTORY_PROJECT", "Project key");
    activeSequenceKey = identity(source.activeSequenceKey, "TIMELINE_INVENTORY_SEQUENCE", "Active sequence key");
    activeSequence = source.activeSequence;
    if (!record(activeSequence) || text(activeSequence.sequenceKey) !== activeSequenceKey) {
      fail("TIMELINE_INVENTORY_SEQUENCE", "Active sequence identity does not match the inventory.");
    }
    snapshot = activeSequence.snapshot;
    if (!record(snapshot) || snapshot.type !== "timelineStructureSnapshot" ||
        !record(snapshot.sequence) || text(snapshot.sequence.key) !== activeSequenceKey) {
      fail("TIMELINE_INVENTORY_SNAPSHOT", "Active sequence snapshot does not match the inventory.");
    }
    if (text(snapshot.snapshotFingerprint) !== text(activeSequence.structureFingerprint)) {
      fail("TIMELINE_INVENTORY_REVISION", "Active sequence structure fingerprint does not match its snapshot.");
    }
    catalog = Array.isArray(source.sequenceCatalog) ? source.sequenceCatalog : [];
    for (i = 0; i < catalog.length; i += 1) {
      if (!record(catalog[i])) fail("TIMELINE_INVENTORY_CATALOG", "Sequence catalog entries must be objects.");
      identity(catalog[i].sequenceKey, "TIMELINE_INVENTORY_CATALOG", "Sequence catalog key");
    }
    if (!record(source.contentPolicy) || source.contentPolicy.structureOnly !== true ||
        source.contentPolicy.clipContent !== "onDemand" || source.contentPolicy.captionText !== "onDemand") {
      fail("TIMELINE_INVENTORY_CONTENT_POLICY", "Timeline inventory content must remain on demand.");
    }
    source.projectKey = projectKey;
    source.activeSequenceKey = activeSequenceKey;
    return deepFreeze(source);
  }

  function createStore() {
    return {
      projects: Object.create(null),
      activeProjectKey: "",
      activeSequenceKey: ""
    };
  }

  function requireStore(store) {
    if (!store || !store.projects) fail("TIMELINE_INVENTORY_STORE", "Timeline inventory store is required.");
    return store;
  }

  function upsert(store, raw) {
    var target = requireStore(store);
    var inventory = normalizeInventory(raw);
    var project = target.projects[inventory.projectKey];
    if (!project) {
      project = {
        project: inventory.project,
        projectName: inventory.projectName,
        sequenceCatalog: inventory.sequenceCatalog,
        sequences: Object.create(null)
      };
      target.projects[inventory.projectKey] = project;
    }
    project.project = inventory.project;
    project.projectName = inventory.projectName;
    project.sequenceCatalog = inventory.sequenceCatalog;
    project.sequences[inventory.activeSequenceKey] = {
      sequenceKey: inventory.activeSequenceKey,
      sequenceID: inventory.activeSequence.sequenceID,
      sequenceName: inventory.activeSequence.sequenceName,
      structureFingerprint: inventory.activeSequence.structureFingerprint,
      inventoryFingerprint: inventory.inventoryFingerprint,
      snapshot: inventory.activeSequence.snapshot,
      stale: false
    };
    target.activeProjectKey = inventory.projectKey;
    target.activeSequenceKey = inventory.activeSequenceKey;
    return inventory;
  }

  function getSequence(store, projectKey, sequenceKey) {
    var target = requireStore(store);
    var project = target.projects[text(projectKey)];
    var sequence = project && project.sequences ? project.sequences[text(sequenceKey)] : null;
    return sequence && sequence.stale !== true ? sequence : null;
  }

  function getActiveSequence(store) {
    var target = requireStore(store);
    if (!target.activeProjectKey || !target.activeSequenceKey) return null;
    return getSequence(target, target.activeProjectKey, target.activeSequenceKey);
  }

  function activeSnapshot(raw) {
    return normalizeInventory(raw).activeSequence.snapshot;
  }

  function invalidateActive(store) {
    var target = requireStore(store);
    var project = target.projects[target.activeProjectKey];
    var sequence = project && project.sequences ? project.sequences[target.activeSequenceKey] : null;
    if (sequence) sequence.stale = true;
  }

  function invalidateProject(store, projectKey) {
    var target = requireStore(store);
    var project = target.projects[text(projectKey)];
    var sequenceKey;
    if (!project) return;
    for (sequenceKey in project.sequences) {
      if (Object.prototype.hasOwnProperty.call(project.sequences, sequenceKey)) {
        project.sequences[sequenceKey].stale = true;
      }
    }
  }

  return {
    VERSION: VERSION,
    TimelineInventoryError: TimelineInventoryError,
    normalizeInventory: normalizeInventory,
    createStore: createStore,
    upsert: upsert,
    getSequence: getSequence,
    getActiveSequence: getActiveSequence,
    activeSnapshot: activeSnapshot,
    invalidateActive: invalidateActive,
    invalidateProject: invalidateProject
  };
}));
