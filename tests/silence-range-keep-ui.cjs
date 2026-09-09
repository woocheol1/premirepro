const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(
  process.env.GSTACK_SKILLS_ROOT || path.join(os.homedir(), '.agents', 'skills'),
  'gstack', 'node_modules', 'playwright'));
const root = path.resolve(__dirname, '..');
const artifacts = path.join(root, 'tmp', 'silence-range-keep-qa');
const before = process.env.QA_BEFORE === '1';
const hook = `
  window.__keepQA = { state: state, node: node, setToolDetail: setToolDetail,
    renderSilenceWorkMode: renderSilenceWorkMode, renderSilenceRefreshGate: renderSilenceRefreshGate,
    renderSilenceTargets: renderSilenceTargets, renderSilenceRanges: renderSilenceRanges,
    setSilenceReviewCollapsed: setSilenceReviewCollapsed, updateSilenceStepFlow: updateSilenceStepFlow,
    selectedSilenceRanges: selectedSilenceRanges, updateSilenceActionAvailability: updateSilenceActionAvailability };
`;
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); res.end(); return;
  }
  const baseline = path.join(artifacts, 'before', path.relative(root, file).split(path.sep).join('__'));
  let body = fs.readFileSync(before && fs.existsSync(baseline) ? baseline : file);
  if (pathname === '/client/index.js') {
    const source = body.toString();
    const end = source.lastIndexOf('\n})();');
    body = source.slice(0, end) + hook + source.slice(end);
  }
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript; charset=utf-8' :
    file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8');
  res.end(body);
});
async function seed(page) {
  await page.evaluate(() => {
    const h = window.__keepQA;
    const s = h.state;
    const sequence = { sequenceKey: 'id:keep-qa', sequenceID: 'keep-qa', sequenceName: '인터뷰 편집본', name: '인터뷰 편집본', active: true };
    Object.assign(s, { hostPremiere: true, silenceBusy: false, silenceWorkMode: 'sequence',
      silenceSelectedSequenceKey: sequence.sequenceKey, silenceSelectedSequenceID: sequence.sequenceID,
      silenceSelectedSequenceName: sequence.sequenceName, silenceCurrentSequenceKey: sequence.sequenceKey,
      silenceValidatedSequenceKey: sequence.sequenceKey, silenceTargetSequenceKey: sequence.sequenceKey,
      silenceProjectSequences: [sequence], silenceAnalysisRangeMode: 'sequence', subtitleResult: null,
      silenceAnalysisRanges: [{ id: 'full', mode: 'sequence', timelineStart: 0, timelineEnd: 500, duration: 500 }],
      silenceSelectedTargetIds: ['t1'], activeSilenceTargetId: 't1' });
    const target = { id: 't1', sequenceKey: sequence.sequenceKey, clipName: '인터뷰 원본', fileName: 'interview.wav',
      filePath: 'C:\QA\interview.wav', timelineStart: 0, timelineEnd: 500, sourceIn: 0, sourceOut: 500,
      audioTrackIndex: 0, selected: true };
    s.silenceTargets = [target];
    h.renderSilenceTargets([target], ['t1']);
    s.silencePreview = { targets: [target], detectedRanges: 248, ranges: Array.from({ length: 248 }, (_, i) => ({
      id: 'r' + i, targetIds: ['t1'], timelineStart: i * 2, timelineEnd: i * 2 + 0.6, checked: i === 22
    })) };
    h.setToolDetail('silence');
    h.renderSilenceWorkMode();
    h.renderSilenceRefreshGate();
    h.setSilenceReviewCollapsed(false);
    h.renderSilenceRanges(s.silencePreview.ranges);
    h.updateSilenceStepFlow('review');
    window.__selection = { sequenceKey: 'id:keep-qa', inOut: { start: 42, end: 66 }, playhead: 80.2 };
    window.__selectionCalls = 0;
    const original = window.__adobe_cep__.evalScript;
    window.__adobe_cep__.evalScript = (script, callback) => {
      if (script.includes('getSilenceReviewSelection')) {
        window.__selectionCalls++;
        const deliver = () => callback(JSON.stringify(window.__hostError ? { ok: false, error: window.__hostError } : { ok: true, data: window.__selection }));
        if (window.__delaySelection) window.__deliverSelection = deliver;
        else deliver();
      } else original(script, callback);
    };
  });
}
(async () => {
  fs.mkdirSync(artifacts, { recursive: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack));
    await page.addInitScript({ path: path.join(root, 'tests/fixtures/dev-preview-cep-mock.js') });
    await page.goto(`http://127.0.0.1:${server.address().port}/client/index.html`);
    await page.waitForFunction(() => window.__keepQA && window.__keepQA.state);
    await seed(page);
    const checks = before ? [] : await require('./fixtures/silence-range-keep-scenarios.cjs')(page, seed);
    const layouts = [];
    for (const [width, height] of [[375, 820], [768, 820], [1280, 820], [360, 520]]) {
      await page.setViewportSize({ width, height });
      await page.locator('#silenceReviewBlock').evaluate(el => el.scrollIntoView({ block: 'start' }));
      const overflow = await page.evaluate(() => ({
        document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        review: document.getElementById('silenceReviewBlock').scrollWidth - document.getElementById('silenceReviewBlock').clientWidth
      }));
      assert.ok(overflow.document <= 1 && overflow.review <= 1, JSON.stringify({ width, overflow }));
      if (!before) {
        await page.locator('#keepSilenceInOutButton').hover();
        await page.locator('#silenceKeepHistorySummary').focus();
        const box = await page.locator('#silenceRangeKeep').boundingBox();
        assert.ok(box && box.width > 0, 'keep controls must have usable dimensions');
      }
      layouts.push({ width, height, overflow });
      await page.screenshot({ path: path.join(artifacts, `${before ? 'before' : 'after'}-${width}x${height}.png`) });
    }
    if (!before) {
      await page.locator('#applySilenceButton').scrollIntoViewIfNeeded();
      await page.locator('#applySilenceButton').click({ trial: true });
      await page.screenshot({ path: path.join(artifacts, 'after-dock-360x520.png') });
      await page.locator('#toggleSilenceReviewCollapsedButton').click();
      assert.equal(await page.locator('#silenceRangeKeep').isVisible(), false);
      await page.locator('#toggleSilenceReviewCollapsedButton').click();
      assert.equal(await page.locator('#silenceRangeKeep').isVisible(), true);
    }
    fs.writeFileSync(path.join(artifacts, before ? 'baseline-errors.json' : 'current-errors.json'), JSON.stringify(errors, null, 2));
    const baselineErrors = before ? errors : JSON.parse(fs.readFileSync(path.join(artifacts, 'baseline-errors.json'), 'utf8'));
    const normalize = e => e.replace(/127[.]0[.]0[.]1:[0-9]+/g, 'localhost').replace(/index[.]js:[0-9]+:[0-9]+/g, 'index.js:line');
    assert.deepEqual(errors.map(normalize), baselineErrors.map(normalize));
    fs.writeFileSync(path.join(artifacts, `${before ? 'before' : 'after'}-results.json`), JSON.stringify({ layouts, errors, checks }, null, 2));
    console.log(JSON.stringify({ result: 'PASS', before, layouts }));
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
