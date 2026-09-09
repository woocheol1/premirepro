(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PremiereSilenceRangeKeep = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function matchingIds(ranges, bounds) {
    if (!bounds || !isFinite(bounds.start) || !isFinite(bounds.end) ||
        bounds.start < 0 || bounds.end <= bounds.start) return [];
    return ranges.filter(function (range) {
      return range.timelineStart < bounds.end && range.timelineEnd > bounds.start;
    }).map(function (range) { return range.id; });
  }

  function create(ranges) {
    var manual = Object.create(null);
    var serial = 0;
    var model = { groups: [], add: add, remove: remove, setManual: setManual, setMany: setMany };
    ranges.forEach(function (range) { manual[range.id] = range.checked === true; });

    function refresh() {
      var protectedIds = Object.create(null);
      model.groups.forEach(function (group) {
        group.rangeIds.forEach(function (id) { protectedIds[id] = true; });
      });
      ranges.forEach(function (range) {
        range.checked = manual[range.id] === true || protectedIds[range.id] === true;
      });
    }

    function add(bounds) {
      var ids = matchingIds(ranges, bounds);
      var group;
      if (!ids.length) return null;
      group = model.groups.filter(function (item) {
        return item.start === bounds.start && item.end === bounds.end;
      })[0];
      if (!group) {
        group = { id: 'keep-' + (++serial), start: bounds.start, end: bounds.end, rangeIds: [] };
        model.groups.push(group);
      }
      group.rangeIds = ids;
      refresh();
      return group;
    }

    function remove(id) {
      model.groups = model.groups.filter(function (group) { return group.id !== id; });
      refresh();
    }

    function setManual(id, checked) {
      setMany([id], checked);
    }

    function setMany(ids, checked) {
      var changed = Object.create(null);
      ids.forEach(function (id) { manual[id] = checked === true; changed[id] = true; });
      if (!checked) {
        model.groups.forEach(function (group) {
          group.rangeIds = group.rangeIds.filter(function (member) { return !changed[member]; });
        });
        model.groups = model.groups.filter(function (group) { return group.rangeIds.length > 0; });
      }
      refresh();
    }

    return model;
  }

  return { matchingIds: matchingIds, create: create };
});
