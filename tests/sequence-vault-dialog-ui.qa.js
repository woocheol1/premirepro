const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.TF_PLAYWRIGHT_PACKAGE || 'playwright');

async function main() {
  const root = path.resolve(__dirname, '..');
  const fixtureSource = fs.readFileSync(path.join(__dirname, 'sequence_vault_ui_harness.py'), 'utf8');
  const nodeFixture = fixtureSource.match(/NODE_FIXTURE = r"""([\s\S]*?)"""/)[1]
    .replace("name === 'http' || name === 'https'", "name === 'http' || name === 'https' || name === 'zlib'");
  const hostFixture = fixtureSource.match(/HOST_FIXTURE = r"""([\s\S]*?)"""/)[1];
  const server = http.createServer((request, response) => {
    const target = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    if (!target.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    fs.readFile(target, (error, body) => {
      if (error) { response.writeHead(404).end(); return; }
      const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(target)] || 'application/octet-stream';
      response.writeHead(200, { 'Content-Type': mime }); response.end(body);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(nodeFixture);
    await page.addInitScript(() => {
      window.__pickerCalls = [];
      window.cep = { fs: { showOpenDialogEx(...args) { window.__pickerCalls.push(args); return { err: 0, data: [] }; } } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html`);
    await page.waitForSelector('body.app-ready');
    await page.evaluate('(' + hostFixture + ')()');
    await page.locator('#sequenceVaultToolButton').click();
    await page.waitForFunction(() => document.querySelector('#sequenceVaultCurrentName').textContent === '캠페인 파이널 시퀀스', null, { timeout: 5000 }).catch(async error => {
      console.error(await page.evaluate(() => ({ status: document.querySelector('#sequenceVaultStatus').textContent,
        root: document.querySelector('#sequenceVaultRootInput').value, current: document.querySelector('#sequenceVaultCurrentName').textContent })), errors);
      throw error;
    });
    assert.equal(await page.locator('#sequenceVaultRootInput').inputValue(), path.win32.join('C:/', 'QA'));
    await page.locator('#chooseSequenceVaultRootButton').click();
    assert.deepEqual(await page.evaluate(() => window.__qaSpawnCalls[0].args), [path.win32.join('C:/', 'QA')]);
    assert.equal(await page.evaluate(() => !!window.__sequenceVaultFolderDialogPending), false);
    assert.equal(await page.locator('#sequenceVaultRootInput').getAttribute('readonly'), '');
    await page.evaluate(() => {
      const old = window.__adobe_cep__.evalScript;
      window.__adobe_cep__.evalScript = (script, callback) => {
        const match = script.match(/PremiereAgent\.([A-Za-z0-9_]+)\((.*)\)$/);
        const action = match && match[1];
        if (!['captureSequenceVaultPoster', 'exportSequenceVaultProject', 'inspectSequenceVaultProject'].includes(action)) return old(script, callback);
        const payload = JSON.parse(JSON.parse(match[2]));
        let data;
        if (action === 'captureSequenceVaultPoster') {
          require('fs').writeFileSync(payload.outputPath, 'PNG');
          data = { path: payload.outputPath, timeSeconds: 2 };
        } else if (action === 'exportSequenceVaultProject') {
          const projectPath = payload.outputPath || require('path').join(payload.destinationPath, 'sequence.prproj');
          require('fs').writeFileSync(projectPath, 'project');
          data = { projectPath };
        } else data = { exportedSequenceID: 'saved-sequence' };
        callback(JSON.stringify({ ok: true, data }));
      };
      const rename = require('fs').renameSync;
      require('fs').renameSync = (from, to) => {
        if (require('fs').statSync(from).isDirectory()) throw new Error('EPERM: locked folder');
        return rename(from, to);
      };
    });
    await page.locator('#sequenceVaultMediaModeButton').click();
    await page.locator('#saveSequenceVaultButton').click();
    await page.waitForFunction(() => document.querySelector('#sequenceVaultSaveProgressLabel').textContent === '저장 완료');
    const save = await page.locator('#sequenceVaultStatus').textContent();
    assert.match(save, /저장했습니다/);
    await page.locator('#libraryToolButton').click();
    await page.locator('#chooseLibraryFolderButton').dispatchEvent('click');
    assert.equal(await page.evaluate(() => window.__pickerCalls.at(-1)[1]), true);
    assert.equal(await page.locator('#chooseLibraryFolderButton').isEnabled(), true);
    const inputs = ['frameAiReferenceFileInput', 'cutoutFileInput', 'videoAnalysisFileInput', 'videoSceneSplitFileInput', 'subtitleBackupFileInput'];
    for (const id of inputs) {
      assert.equal(await page.evaluate(id => window.tfAgentOpenFileInput(document.getElementById(id)), id), true);
    }
    assert.equal(await page.evaluate(() => window.__pickerCalls.length), 6);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ passed: true, save, automaticRoot: path.win32.join('C:/', 'QA'), browse: 'explorer.exe', cancelledPickerCount: 6,
      limitation: 'Chromium UI with CEP/Premiere fixtures; native window z-order requires Premiere QA.' }));
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
