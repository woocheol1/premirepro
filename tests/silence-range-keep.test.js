const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const keep = require('../client/silence-range-keep-model.js');

function candidates() {
  return [
    { id: 'a', timelineStart: 1, timelineEnd: 2, checked: true },
    { id: 'b', timelineStart: 3, timelineEnd: 4, checked: false },
    { id: 'c', timelineStart: 5, timelineEnd: 6, checked: false },
    { id: 'd', timelineStart: 7, timelineEnd: 8, checked: false }
  ];
}

test('range keep includes partial overlap but excludes touching endpoints', () => {
  const ranges = candidates();
  assert.deepEqual(keep.matchingIds(ranges, { start: 2, end: 5.5 }), ['b', 'c']);
  assert.deepEqual(keep.matchingIds(ranges, { start: 3, end: 3 }), []);
  assert.deepEqual(keep.matchingIds(ranges, { start: NaN, end: 6 }), []);
  assert.deepEqual(keep.matchingIds(ranges, { start: -1, end: 6 }), []);
});

test('releasing an overlapping group preserves manual keeps and other groups', () => {
  const ranges = candidates();
  const model = keep.create(ranges);
  const first = model.add({ start: 0, end: 4 });
  model.add({ start: 3, end: 6 });
  model.remove(first.id);
  assert.deepEqual(ranges.map(r => r.checked), [true, true, true, false]);
  model.remove(model.groups[0].id);
  assert.deepEqual(ranges.map(r => r.checked), [true, false, false, false]);
});

test('individual removal overrides protection and updates group counts', () => {
  const ranges = candidates();
  const model = keep.create(ranges);
  model.add({ start: 0, end: 6 });
  model.setManual('b', false);
  assert.deepEqual(model.groups[0].rangeIds, ['a', 'c']);
  assert.equal(ranges[1].checked, false);
  model.setManual('c', true);
  model.remove(model.groups[0].id);
  assert.deepEqual(ranges.map(r => r.checked), [true, false, true, false]);
});

test('repeated range keep is idempotent and can restore a manually removed member', () => {
  const ranges = candidates();
  const model = keep.create(ranges);
  model.add({ start: 0, end: 4 });
  model.setManual('b', false);
  model.add({ start: 0, end: 4 });
  assert.equal(model.groups.length, 1);
  assert.deepEqual(model.groups[0].rangeIds, ['a', 'b']);
  assert.equal(ranges[1].checked, true);
  assert.equal(model.add({ start: 10, end: 20 }), null);
});

function hostFixture() {
  const sequence = {
    sequenceID: 'review-sequence', name: 'Review', timebase: '8467200000',
    getInPoint: () => 42, getOutPoint: () => 68,
    getPlayerPosition: () => ({ seconds: 50 }),
    setInPoint() { throw new Error('must remain read-only'); },
    setOutPoint() { throw new Error('must remain read-only'); },
    setPlayerPosition() { throw new Error('must remain read-only'); }
  };
  const sandbox = { app: { project: { activeSequence: sequence } } };
  vm.runInNewContext(fs.readFileSync('host/index.jsx', 'utf8'), sandbox);
  return { sequence, api: sandbox.PremiereAgent };
}

test('host reads current In/Out and playhead without editing the sequence', () => {
  const { api } = hostFixture();
  const result = JSON.parse(api.getSilenceReviewSelection('{"sequenceKey":"id:review-sequence"}'));
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data, {
    sequenceKey: 'id:review-sequence', inOut: { start: 42, end: 68 }, playhead: 50
  });
});

test('host rejects a different sequence and reports absent In/Out without a full-sequence fallback', () => {
  const { api, sequence } = hostFixture();
  assert.equal(JSON.parse(api.getSilenceReviewSelection('{"sequenceKey":"id:other"}')).ok, false);
  sequence.getInPoint = () => -400000;
  sequence.getOutPoint = () => 68;
  assert.equal(JSON.parse(api.getSilenceReviewSelection('{"sequenceKey":"id:review-sequence"}')).data.inOut, null);
  sequence.getInPoint = () => 42;
  sequence.getOutPoint = () => 42;
  assert.equal(JSON.parse(api.getSilenceReviewSelection('{"sequenceKey":"id:review-sequence"}')).data.inOut, null);
});

test('large batch overrides apply once across all candidates and remove empty groups', () => {
  const ranges = Array.from({ length: 10000 }, (_, i) => ({ id: 'r' + i, timelineStart: i * 2, timelineEnd: i * 2 + 1, checked: false }));
  const model = keep.create(ranges);
  model.add({ start: 0, end: 20000 });
  model.setMany(ranges.map(r => r.id), false);
  assert.equal(ranges.some(r => r.checked), false);
  assert.equal(model.groups.length, 0);
  model.setMany(['r0', 'r9999'], true);
  assert.deepEqual(ranges.filter(r => r.checked).map(r => r.id), ['r0', 'r9999']);
});

test('CEP mixed Node/browser context exposes the model on window and module exports', () => {
  const sandbox = { window: {}, module: { exports: {} } };
  vm.runInNewContext(fs.readFileSync('client/silence-range-keep-model.js', 'utf8'), sandbox);
  assert.equal(typeof sandbox.window.PremiereSilenceRangeKeep.create, 'function');
  assert.equal(sandbox.module.exports, sandbox.window.PremiereSilenceRangeKeep);
});

test('host returns null for unavailable marks or playhead instead of treating them as zero', () => {
  const { sequence, api } = hostFixture();
  sequence.getInPoint = () => null;
  sequence.getPlayerPosition = () => null;
  const result = JSON.parse(api.getSilenceReviewSelection('{"sequenceKey":"id:review-sequence"}'));
  assert.equal(result.data.inOut, null);
  assert.equal(result.data.playhead, null);
});
