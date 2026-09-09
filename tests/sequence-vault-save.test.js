const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const model = require('../client/sequence-vault-model.js');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-save-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const elements = {};
  for (const id of ['sequenceVaultDetail', 'sequenceVaultRootInput', 'chooseSequenceVaultRootButton', 'saveSequenceVaultButton', 'sequenceVaultStatus']) {
    elements[id] = { value: '', handlers: {}, classList: { toggle() {} }, setAttribute() {}, addEventListener(name, fn) { this.handlers[name] = fn; } };
  }
  const sandbox = { module: { exports: {} }, process, require, console,
    localStorage: { getItem: () => path.join(root, 'stale-appdata'), setItem() {} },
    document: { getElementById: id => elements[id] || null } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../client/sequence-vault-controller.js'), 'utf8'), sandbox);
  const context = { projectPath: path.join(root, 'source.prproj'), sequence: { name: '시퀀스 01', sequenceID: 'source', durationSeconds: 10, frameRate: 30, width: 1080, height: 1920 }, playheadTime: 2 };
  const opened = [];
  const exports = [];
  const adapter = Object.create(fs);
  adapter.renameSync = (from, to) => {
    if (fs.statSync(from).isDirectory()) throw Object.assign(new Error('EPERM: directory handle is locked'), { code: 'EPERM' });
    fs.renameSync(from, to);
  };
  let failInspection = false;
  let pickerCalls = 0;
  const controller = sandbox.module.exports.create({ fs: adapter, path, model,
    chooseFolder() { pickerCalls++; return new Promise(() => {}); },
    openFolder(value, status) { opened.push(value); status('opened'); },
    async hostCall(name, payload) {
      if (name === 'getSequenceVaultContext') return { ok: true, data: context };
      if (name === 'captureSequenceVaultPoster') {
        fs.writeFileSync(payload.outputPath, 'poster');
        return { ok: true, data: { path: payload.outputPath, timeSeconds: 2 } };
      }
      if (name === 'exportSequenceVaultProject') {
        const output = payload.outputPath || path.join(payload.destinationPath, 'sequence.prproj');
        fs.mkdirSync(path.dirname(output), { recursive: true });
        fs.writeFileSync(output, 'project');
        exports.push(output);
        return { ok: true, data: { projectPath: output } };
      }
      if (name === 'inspectSequenceVaultProject') return failInspection
        ? { ok: false, error: 'inspection failed' }
        : { ok: true, data: { exportedSequenceID: 'exported' } };
      throw new Error(name);
    }
  });
  return { root, elements, controller, context, opened, exports, pickerCalls: () => pickerCalls,
    failInspection() { failInspection = true; },
    click(id) { return elements[id].handlers.click(); } };
}

test('location follows saved project and ignores stale global settings', async t => {
  const f = fixture(t);
  await f.controller.open();
  assert.equal(f.controller.state.root, f.root);
  assert.equal(fs.existsSync(path.join(f.root, 'stale-appdata')), false);
  f.context.projectPath = path.join(f.root, 'other', 'new.prproj');
  await f.controller.open();
  assert.equal(f.controller.state.root, path.join(f.root, 'other'));
});

test('Browse opens the automatic location without a blocking Premiere picker', async t => {
  const f = fixture(t);
  await f.controller.open();
  const action = f.click('chooseSequenceVaultRootButton');
  assert.equal(f.pickerCalls(), 0);
  await action;
  assert.deepEqual(f.opened, [f.root]);
  assert.equal(f.controller.state.busy, false);
});

for (const mode of ['project', 'media']) test(`save ${mode} publishes a verified package without renaming a locked directory`, async t => {
  const f = fixture(t);
  await f.controller.open();
  f.controller.state.saveMode = mode;
  await f.click('saveSequenceVaultButton');
  assert.equal(f.controller.state.saveProgressStep, 7, f.elements.sequenceVaultStatus.textContent);
  assert.equal(f.controller.state.packages.length, 1);
  const item = f.controller.state.packages[0];
  assert.equal(item.verified, true);
  assert.equal(item.resolvedProjectPath, f.exports[0]);
  assert.equal(path.dirname(path.dirname(item.packagePath)), f.root);
  assert.equal(fs.existsSync(path.join(item.packagePath, 'manifest.json.tmp')), false);
});

test('failed inspection never publishes a catalog item', async t => {
  const f = fixture(t);
  await f.controller.open();
  f.failInspection();
  await f.click('saveSequenceVaultButton');
  f.controller.refresh();
  assert.equal(f.controller.state.packages.length, 0);
  assert.match(f.elements.sequenceVaultStatus.textContent, /inspection failed/);
});

test('unsaved project clears the previous location and disables saving', async t => {
  const f = fixture(t);
  await f.controller.open();
  f.context.projectPath = '';
  await f.controller.open();
  assert.equal(f.controller.state.root, '');
  assert.equal(f.elements.saveSequenceVaultButton.disabled, true);
});
