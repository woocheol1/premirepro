const { test, expect } = require('@playwright/test');
const path = require('path');

const evidenceDir = __dirname;

function voices(provider) {
  return Array.from({ length: 14 }, (_, i) => ({
    id: `${provider}-${i + 1}`,
    label: `${provider === 'typecast' ? '타입캐스트' : '일레븐랩스'} 음성 ${i + 1}`,
    description: i === 0 ? '검색표적 따뜻한 내레이션' : `샘플 ${i + 1}`,
    languages: i % 4 === 0 ? ['ko-KR'] : i % 4 === 1 ? ['en-US'] : i % 4 === 2 ? ['multilingual'] : ['xx'],
    gender: i % 3 === 0 ? 'female' : i % 3 === 1 ? 'male' : 'neutral',
    age: ['child', 'teenager', 'young_adult', 'middle_age', 'elder'][i % 5],
    use_cases: [i % 2 ? 'education' : 'narration'],
    tags: i === 0 ? ['검색표적'] : [],
    emotions: provider === 'typecast' ? ['normal', 'happy'] : [],
    source: provider === 'elevenlabs' && i === 0 ? 'shared' : 'saved',
    public_owner_id: provider === 'elevenlabs' && i === 0 ? 'owner-1' : '',
    serverFavorite: i === 1
  }));
}

const MOCK_API = `(() => {
  const catalogs = ${JSON.stringify({ typecast: voices('typecast'), elevenlabs: voices('elevenlabs') })};
  const state = window.__ttsMock = { catalogCalls: [], previewCalls: [], cancelCount: 0, generateCalls: [], saveCalls: [], sharedRejects: 0, nextCatalogError: '', nextPreviewError: '', nextCatalogEmpty: false, saved: false };
  function failure(code) { return { code, message: code }; }
  window.TFAgentTtsProviderApi = { createClient() {
    let generation = 0;
    return {
      catalog(provider) {
        state.catalogCalls.push(provider);
        if (state.nextCatalogError) { const code = state.nextCatalogError; state.nextCatalogError = ''; return Promise.reject(failure(code)); }
        const list = state.nextCatalogEmpty ? [] : catalogs[provider]; state.nextCatalogEmpty = false;
        return Promise.resolve({ version: 1, ok: true, result: { provider, voices: list } });
      },
      preview(provider, payload) {
        const token = ++generation; state.previewCalls.push({ provider, payload, token });
        if (state.nextPreviewError) { const code = state.nextPreviewError; state.nextPreviewError = ''; return Promise.reject(failure(code)); }
        return new Promise(resolve => setTimeout(() => resolve(token === generation ? { result: { path: 'C:/mock/audio.mp3' } } : { cancelled: true }), 80));
      },
      generate(provider, payload) {
        state.generateCalls.push({ provider, payload });
        if (provider === 'elevenlabs' && payload.source === 'shared' && !state.saved) { state.sharedRejects++; return Promise.reject(failure('SHARED_VOICE_SAVE_REQUIRED')); }
        return Promise.resolve({ result: { provider, path: 'C:/mock/output.mp3', bytes: 100 } });
      },
      saveShared(provider, payload) { state.saved = true; state.saveCalls.push({ provider, payload }); return Promise.resolve({ result: { voice_id: 'saved-new' } }); },
      cancel() { generation++; state.cancelCount++; return true; },
      providerChanged() { return this.cancel(); }, stopPreview() { return this.cancel(); }
    };
  }};
})();`;

async function openTts(page, width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(() => {
    const noop = () => {};
    const fakeFs = { existsSync: () => true, readFileSync: () => '', writeFileSync: noop, mkdirSync: noop, chmodSync: noop, unlinkSync: noop, statSync: () => ({ isFile: () => true }), readdirSync: () => [] };
    const fakePath = { join: (...parts) => parts.filter(Boolean).join('/'), dirname: p => String(p).replace(/[/\\][^/\\]*$/, ''), basename: p => String(p).split(/[/\\]/).pop(), extname: p => /\.[^.]+$/.exec(String(p))?.[0] || '', resolve: (...p) => p.join('/') };
    const fakeProcess = { platform: 'win32', env: { LOCALAPPDATA: 'C:/mock' }, execPath: 'C:/mock/node.exe' };
    window.require = name => ({ fs: fakeFs, path: fakePath, os: { homedir: () => 'C:/mock', tmpdir: () => 'C:/mock' }, http: {}, https: {}, crypto: {}, child_process: {}, buffer: { Buffer: window.Buffer || function Buffer() {} } }[name] || (name === 'process' ? fakeProcess : {}));
    window.process = fakeProcess;
    window.confirm = () => true;
    HTMLMediaElement.prototype.play = () => Promise.resolve();
    HTMLMediaElement.prototype.pause = noop;
  });
  await page.route('**/tts-provider-api.js', route => route.fulfill({ contentType: 'application/javascript; charset=utf-8', body: MOCK_API }));
  await page.goto('http://127.0.0.1:8765/client/index.html', { waitUntil: 'domcontentloaded' });
  await page.click('#ttsToolButton');
  await expect(page.locator('#ttsDetail')).toBeVisible();
}

for (const width of [375, 768, 1280]) {
  test(`responsive catalog ${width}px`, async ({ page }) => {
    await openTts(page, width);
    await page.click('[data-tts-provider="typecast"]');
    const expected = width < 640 ? 3 : width < 1024 ? 6 : 9;
    await expect(page.locator('.tts-catalog-card')).toHaveCount(expected);
    const metrics = await page.evaluate(() => ({
      columns: getComputedStyle(document.querySelector('.tts-catalog-grid')).gridTemplateColumns.split(' ').length,
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      listOverflow: { x: document.querySelector('#ttsVoiceList').scrollWidth - document.querySelector('#ttsVoiceList').clientWidth, y: document.querySelector('#ttsVoiceList').scrollHeight - document.querySelector('#ttsVoiceList').clientHeight },
      cards: [...document.querySelectorAll('.tts-catalog-card')].map(card => ({ x: card.scrollWidth - card.clientWidth, y: card.scrollHeight - card.clientHeight })),
      selectedProviders: [...document.querySelectorAll('[data-tts-provider]')].filter(card => card.getAttribute('aria-pressed') === 'true').length
    }));
    console.log(`VISUAL_METRICS ${width} ${JSON.stringify(metrics)}`);
    await page.screenshot({ path: path.join(evidenceDir, `tts-${width}.png`), fullPage: true });
    await page.locator('#ttsRemoteCatalog').screenshot({ path: path.join(evidenceDir, `tts-catalog-${width}.png`) });
    await page.locator('#ttsVoiceList').screenshot({ path: path.join(evidenceDir, `tts-cards-${width}.png`) });
    if (width === 768) {
      await page.locator('body').click({ position: { x: 2, y: 2 } });
      for (let i = 0; i < 80; i += 1) {
        await page.keyboard.press('Tab');
        if (await page.evaluate(() => document.activeElement?.classList.contains('tts-catalog-card'))) break;
      }
      await page.keyboard.press('Enter');
      await expect(page.locator('.tts-catalog-card.active')).toHaveCount(1);
      await expect(page.locator('.tts-catalog-card')).toHaveCount(6);
      await page.waitForTimeout(120);
      await page.locator('.tts-catalog-card.active').focus();
      await expect(page.locator('.tts-catalog-card.active')).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('.tts-catalog-card.active .tts-selected-check')).toBeVisible();
      expect(await page.locator('.tts-catalog-card.active').evaluate(el => el.matches(':focus-visible'))).toBeTruthy();
      await page.locator('#ttsVoiceList').screenshot({ path: path.join(evidenceDir, 'tts-focus-selected-768.png') });
    }
    expect(metrics.columns).toBe(width < 640 ? 1 : width < 1024 ? 2 : 3);
    expect(metrics.documentOverflow).toBeLessThanOrEqual(0);
    expect(metrics.listOverflow.x).toBeLessThanOrEqual(0);
    expect(metrics.listOverflow.y, `paged catalog is vertically clipped: ${JSON.stringify(metrics.listOverflow)}`).toBeLessThanOrEqual(0);
    expect(metrics.cards.every(card => card.x <= 0 && card.y <= 0), JSON.stringify(metrics.cards)).toBeTruthy();
    expect(metrics.selectedProviders).toBe(1);
  });
}

test('independent catalogs, combined facets, paging, favorites and storage synchronization', async ({ page }) => {
  await openTts(page);
  await page.click('[data-tts-provider="typecast"]');
  await expect(page.locator('.tts-catalog-card')).toHaveCount(9);
  await page.fill('#ttsVoiceSearchInput', '검색표적');
  await expect(page.locator('.tts-catalog-card')).toHaveCount(1);
  await page.fill('#ttsVoiceSearchInput', '');
  await page.selectOption('#ttsLanguageFilter', 'english');
  await page.selectOption('#ttsGenderFilter', 'male');
  await page.selectOption('#ttsAgeFilter', 'teenager');
  await expect(page.locator('.tts-catalog-card')).toHaveCount(1);
  await page.selectOption('#ttsAgeFilter', 'all');
  await page.selectOption('#ttsGenderFilter', 'all');
  await page.selectOption('#ttsUseCaseFilter', 'education');
  expect(await page.locator('.tts-catalog-card').count()).toBeGreaterThan(0);
  await page.selectOption('#ttsLanguageFilter', 'all'); await page.selectOption('#ttsUseCaseFilter', 'all');
  const first = page.locator('.tts-catalog-card').first();
  await first.locator('.tts-voice-actions button').nth(1).click();
  expect(await page.evaluate(() => localStorage.getItem('typecast-favorites'))).toContain('typecast-1');
  await page.check('#ttsFavoriteOnlyInput'); await expect(page.locator('.tts-catalog-card')).toHaveCount(2);
  await page.evaluate(() => { localStorage.setItem('typecast-favorites', JSON.stringify(['typecast-1', 'typecast-3'])); window.dispatchEvent(new StorageEvent('storage', { key: 'typecast-favorites' })); });
  await expect(page.locator('.tts-catalog-card')).toHaveCount(3);
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.click('#ttsToolButton'); await page.click('[data-tts-provider="typecast"]'); await page.check('#ttsFavoriteOnlyInput');
  await expect(page.locator('.tts-catalog-card')).toHaveCount(3);
  await page.uncheck('#ttsFavoriteOnlyInput'); await page.click('#ttsNextPageButton'); await expect(page.locator('#ttsPageStatus')).toContainText('2 / 2'); await expect(page.locator('.tts-catalog-card')).toHaveCount(5);
  await page.click('[data-tts-provider="elevenlabs"]'); await expect(page.locator('.tts-catalog-card')).toHaveCount(9); await expect(page.locator('#ttsPageStatus')).toContainText('1 / 2');
  expect(await page.locator('.tts-catalog-card strong').first().textContent()).toContain('일레븐랩스');
  expect(await page.evaluate(() => window.__ttsMock.catalogCalls)).toEqual(['typecast', 'elevenlabs']);
});

test('selection, preview single-flight, stop on provider change and Supertonic regression', async ({ page }) => {
  await openTts(page);
  await page.click('[data-tts-provider="typecast"]');
  const first = page.locator('.tts-catalog-card').first(); await first.click();
  await expect(first).toHaveClass(/active/); await expect(first).toHaveAttribute('aria-selected', 'true');
  const preview = first.locator('.tts-voice-actions button').first(); await preview.click(); await preview.click();
  await page.click('[data-tts-provider="elevenlabs"]');
  const lifecycle = await page.evaluate(() => window.__ttsMock);
  expect(lifecycle.previewCalls).toHaveLength(2); expect(lifecycle.cancelCount).toBeGreaterThanOrEqual(3);
  await page.click('[data-tts-provider="supertonic"]');
  await expect(page.locator('#ttsRemoteCatalog')).toBeHidden(); await expect(page.locator('#ttsSupertonicEngine')).toBeVisible();
});

test('loading, empty and provider error states are distinguishable', async ({ page }) => {
  await openTts(page);
  for (const [provider, code, pattern] of [
    ['typecast', 'API_KEY_MISSING', /API key/i],
    ['elevenlabs', 'RATE_LIMITED', /요청|한도/],
    ['typecast', 'QUOTA_EXCEEDED', /사용량|소진/]
  ]) {
    await page.evaluate(value => { window.__ttsMock.nextCatalogError = value; }, code);
    await page.click(`[data-tts-provider="${provider}"]`);
    await expect(page.locator('#ttsCatalogStatus')).toContainText(pattern);
    await page.click('[data-tts-provider="supertonic"]');
  }
});

test('empty catalog and sample failure are visible without cross-provider fallback', async ({ page }) => {
  await openTts(page);
  await page.evaluate(() => { window.__ttsMock.nextCatalogEmpty = true; });
  await page.click('[data-tts-provider="typecast"]');
  await expect(page.locator('.tts-catalog-card')).toHaveCount(0); await expect(page.locator('#ttsCatalogStatus')).not.toHaveText('');
  await page.click('[data-tts-provider="elevenlabs"]'); await expect(page.locator('.tts-catalog-card')).toHaveCount(9);
  await page.evaluate(() => { window.__ttsMock.nextPreviewError = 'RATE_LIMITED'; });
  await page.locator('.tts-catalog-card').first().locator('.tts-voice-actions button').first().click();
  await expect(page.locator('#ttsStatus')).toContainText(/실패|RATE_LIMITED/);
});

test('provider generation options, payloads and explicit shared save once', async ({ page }) => {
  await openTts(page); await page.click('[data-tts-provider="elevenlabs"]');
  await page.locator('.tts-catalog-card').filter({ has: page.locator('strong', { hasText: / 1$/ }) }).click();
  await page.click('[data-tts-subtab="generate"]');
  await expect(page.locator('#ttsElevenLabsOptions')).toBeVisible(); await expect(page.locator('#ttsTypecastOptions')).toBeHidden();
  await page.fill('#ttsScriptInput', '테스트 생성 문장입니다.');
  await page.click('#generateTtsButton');
  await expect.poll(() => page.evaluate(() => window.__ttsMock.generateCalls.length)).toBe(1);
  expect(await page.evaluate(() => ({ provider: window.__ttsMock.generateCalls[0].provider, source: window.__ttsMock.generateCalls[0].payload.source, saved: window.__ttsMock.saved, rejects: window.__ttsMock.sharedRejects }))).toEqual({ provider: 'elevenlabs', source: 'shared', saved: false, rejects: 1 });
  await expect.poll(() => page.evaluate(() => document.querySelector('#ttsSaveSharedVoiceButton').hidden)).toBe(false);
  await expect(page.locator('#ttsSaveSharedVoiceButton')).toBeVisible();
  await expect(page.locator('#ttsSaveSharedVoiceButton')).toBeEnabled();
  await expect(page.locator('#generateTtsButton')).toBeEnabled();
  await page.click('#ttsSaveSharedVoiceButton');
  await expect.poll(() => page.evaluate(() => window.__ttsMock.generateCalls.length)).toBe(2);
  const result = await page.evaluate(() => ({ generate: window.__ttsMock.generateCalls, save: window.__ttsMock.saveCalls }));
  expect(result.save).toHaveLength(1); expect(result.generate[0].payload.voice_id).toBe('elevenlabs-1'); expect(result.generate[1].payload.voice_id).toBe('saved-new');
});

test('ARIA, keyboard focus, CJK rendering and no clipping', async ({ page }) => {
  await openTts(page); await page.click('[data-tts-provider="typecast"]');
  const a11y = await page.evaluate(() => ({
    listRole: document.querySelector('#ttsVoiceList').getAttribute('role'),
    options: [...document.querySelectorAll('.tts-catalog-card')].every(card => card.getAttribute('role') === 'option' && card.hasAttribute('aria-selected') && card.tabIndex === 0),
    buttons: [...document.querySelectorAll('.tts-catalog-card button')].every(button => !!button.getAttribute('aria-label')),
    nav: document.querySelector('#ttsVoicePager')?.getAttribute('aria-label') || '',
    cjk: document.querySelector('.tts-catalog-card strong')?.textContent || ''
  }));
  expect(a11y.listRole).toBe('listbox'); expect(a11y.options).toBeTruthy(); expect(a11y.buttons).toBeTruthy(); expect(a11y.nav).not.toBe(''); expect(a11y.cjk).toContain('타입캐스트');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  let keyboardFocused = false;
  for (let i = 0; i < 80 && !keyboardFocused; i += 1) {
    await page.keyboard.press('Tab');
    keyboardFocused = await page.evaluate(() => document.activeElement?.classList.contains('tts-catalog-card') && document.activeElement.matches(':focus-visible'));
  }
  expect(keyboardFocused).toBeTruthy();
});
