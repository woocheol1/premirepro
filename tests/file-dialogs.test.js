const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../client/file-dialogs.js');

test('CEP folder dialog focuses the panel before opening and returns cancel normally', () => {
  const calls = [];
  const dialogs = create({ focus() { calls.push('focus'); }, cepFs: { showOpenDialogEx(...args) { calls.push(args); return { err: 0, data: [] }; } } });
  assert.deepEqual(dialogs.choose({ folder: true, title: '보관 폴더' }), []);
  assert.equal(calls[0], 'focus');
  assert.equal(calls[1][1], true);
});

test('selected files reach existing input handlers without reading media content', () => {
  const errors = [];
  let selected;
  const input = { accept: '.mp4,.mov', multiple: true, dispatchEvent() { selected = this.files; } };
  const dialogs = create({ focus() {}, cepFs: { showOpenDialogEx() { return { err: 0, data: ['C:/영상/a.mov'] }; } },
    fs: { statSync() { return { size: 123, mtimeMs: 10 }; } }, path: { basename: () => 'a.mov' },
    changeEvent: () => ({}), onError: (target, error) => errors.push(error) });
  assert.equal(dialogs.openInput(input), true);
  assert.equal(selected[0].path, 'C:/영상/a.mov');
  assert.equal(selected[0].size, 123);
  assert.equal(Object.hasOwn(input, 'files'), false);
  assert.deepEqual(errors, []);
});

test('CEP errors are reported and never fall through to a second hidden dialog', () => {
  const errors = [];
  const dialogs = create({ focus() {}, cepFs: { showOpenDialogEx() { return { err: 3 }; } }, onError: (input, error) => errors.push(error.message) });
  assert.equal(dialogs.openInput({ accept: '.json' }), true);
  assert.match(errors[0], /3/);
});
