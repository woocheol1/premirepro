const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.GSTACK_SKILLS_ROOT || path.join(os.homedir(), '.agents', 'skills'), 'gstack', 'node_modules/playwright'));
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'tmp/remove-unsplash-qa');
const before = process.env.QA_BEFORE === '1';
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  const baseline = path.join(dir, 'before', path.relative(root, file).split(path.sep).join('__'));
  let body = fs.readFileSync(before && fs.existsSync(baseline) ? baseline : file);
  if (pathname === '/client/index.js') {
    const source = body.toString(), at = source.lastIndexOf('\n})();');
    body = source.slice(0, at) + '\nwindow.__mediaQA = { state: state, resolveMediaDownloadUrl: resolveMediaDownloadUrl };\n' + source.slice(at);
  }
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8');
  res.end(body);
});
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
    const errors = [], calls = [], checks = [], layouts = [];
    page.on('pageerror', e => errors.push(e.stack));
    await page.addInitScript({ path: path.join(root, 'tests/fixtures/dev-preview-cep-mock.js') });
    await page.addInitScript(() => {
      localStorage.setItem('premiereAgent.mediaApiKeys', JSON.stringify({ pexels: 'qa-pexels', unsplash: 'qa-retired', pixabay: 'qa-pixabay' }));
      localStorage.setItem('premiereAgent.mediaSearch', JSON.stringify({ type: 'photo', providerFilter: 'unsplash', query: 'legacy forest', results: [{ id: 'legacy', provider: 'unsplash', mediaType: 'photo' }] }));
    });
    for (const host of ['api.pexels.com', 'pixabay.com', 'api.unsplash.com']) {
      await page.route('https://' + host + '/**', route => {
        calls.push({ host, path: new URL(route.request().url()).pathname });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ photos: [], videos: [], hits: [], results: [] }) });
      });
    }
    await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html`);
    await page.waitForFunction(() => document.body.classList.contains('app-ready') && window.__mediaQA);
    await page.locator('#mediaToolButton').click();
    if (!before) {
      await page.waitForFunction(() => !window.__mediaQA.state.mediaBusy && window.__mediaQA.state.mediaResults.length === 0);
      assert.ok(calls.every(c => c.host !== 'api.unsplash.com'));
      assert.match(await page.locator('#mediaSearchInput').inputValue(), /legacy forest/);
      assert.deepEqual(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('premiereAgent.mediaApiKeys')))), ['pexels', 'pixabay']);
      for (const id of ['mediaProviderFilter', 'sentenceClipProviderFilter']) {
        assert.deepEqual(await page.locator('#' + id + ' option').evaluateAll(options => options.map(o => o.value)), ['all', 'pexels', 'pixabay']);
      }
      assert.equal(await page.locator('#mediaProviderFilter').inputValue(), 'all');
      assert.equal(await page.locator('[id*="unsplash"], [data-api-key-management="unsplash"]').count(), 0);
      await page.locator('#mediaSearchInput').fill('forest');
      calls.length = 0;
      await page.locator('#searchMediaButton').click();
      await page.waitForFunction(() => !window.__mediaQA.state.mediaBusy);
      assert.deepEqual(calls.map(c => c.host).sort(), ['api.pexels.com', 'pixabay.com']);
      checks.push('legacy keys and filter migrated; manual photo search requests exactly Pexels and Pixabay');
      await page.locator('#mediaSentenceWorkspaceTab').click();
      await page.locator('[data-sentence-clip-type="photo"]').click();
      await page.locator('#sentenceClipSearchInput').fill('forest scene');
      calls.length = 0;
      await page.locator('#searchSentenceClipsButton').click();
      await page.waitForFunction(() => !window.__mediaQA.state.sentenceClipBusy);
      assert.deepEqual(calls.map(c => c.host).sort(), ['api.pexels.com', 'pixabay.com']);
      assert.match(await page.locator('#sentenceClipCapacity').innerText(), /Pexels 80.*Pixabay 200/);
      assert.equal(await page.evaluate(async () => {
        try { await window.__mediaQA.resolveMediaDownloadUrl({ provider: 'unsplash', downloadUrl: 'https://images.unsplash.com/retired.jpg' }); return false; }
        catch (e) { return e.message.includes('지원하지'); }
      }), true);
      checks.push('sentence photo search requests both remaining providers; retired download rejected without network');
    }
    for (const width of [375, 768, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      await page.locator('#mediaManualWorkspaceTab').click();
      await page.screenshot({ path: path.join(dir, `${before ? 'before' : 'after'}-search-${width}.png`) });
      await page.locator('#settingsButton').click();
      await page.locator('#settingsApiTab').click();
      await page.locator('.media-api-settings').scrollIntoViewIfNeeded();
      const overflow = await page.locator('.media-api-settings').evaluate(el => el.scrollWidth - el.clientWidth);
      assert.ok(overflow <= 1);
      if (!before) {
        assert.equal(await page.locator('.media-api-settings .media-api-provider-row').count(), 2);
        await page.locator('#pexelsApiKeyInput').focus();
        await page.locator('[data-api-key-management="pixabay"]').hover();
      }
      await page.screenshot({ path: path.join(dir, `${before ? 'before' : 'after'}-settings-${width}.png`) });
      layouts.push({ width, settingsOverflow: overflow });
      if (!before && width === 1280) {
        calls.length = 0;
        await page.locator('#testMediaApiKeysButton').click();
        await page.waitForFunction(() => !document.getElementById('mediaSettingsStatus').textContent.includes('연결 테스트 중'));
        assert.deepEqual(calls.map(c => c.host).sort(), ['api.pexels.com', 'pixabay.com']);
        checks.push('API connection test checks only the remaining two providers');
      }
      await page.locator('#closeSettingsButton').click();
    }
    const norm = e => e.replace(/127[.]0[.]0[.]1:[0-9]+/g, 'localhost').replace(/index[.]js:[0-9]+:[0-9]+/g, 'index.js:line');
    if (!before) assert.deepEqual(errors.map(norm), JSON.parse(fs.readFileSync(path.join(dir, 'before-results.json'))).errors.map(norm));
    fs.writeFileSync(path.join(dir, `${before ? 'before' : 'after'}-results.json`), JSON.stringify({ checks, layouts, errors }, null, 2));
    console.log(JSON.stringify({ result: 'PASS', before, checks, layouts }));
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
