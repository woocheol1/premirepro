const { test, expect } = require('@playwright/test');

test('live video analysis preview smoke', async ({ page }) => {
  const events = [];
  page.on('console', msg => events.push({ type: `console:${msg.type()}`, text: msg.text() }));
  page.on('pageerror', err => events.push({ type: 'pageerror', text: err.message }));
  page.on('requestfailed', req => events.push({ type: 'requestfailed', text: `${req.url()} ${req.failure()?.errorText || ''}` }));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:41737/', { waitUntil: 'networkidle' });
  await expect(page.locator('#videoAnalysisToolButton')).toBeVisible();
  const before = await page.evaluate(() => ({
    active: document.querySelector('.tool-detail.active')?.id || null,
    controller: !!window.__tfVideoAnalysisController,
    runtimeCalls: performance.getEntriesByType('resource').filter(e => /ffprobe|ffmpeg|codex/i.test(e.name)).length
  }));
  await page.locator('#videoAnalysisToolButton').click();
  await expect(page.locator('#videoAnalysisDetail')).toHaveClass(/active/);
  const afterOpen = await page.evaluate(() => ({
    controller: !!window.__tfVideoAnalysisController,
    runState: document.querySelector('#videoAnalysisDetail')?.dataset.runState || null,
    sourceCount: document.querySelector('#videoAnalysisSourceCount')?.textContent || null,
    startDisabled: document.querySelector('#startVideoAnalysisButton')?.disabled ?? null,
    runtimeCalls: performance.getEntriesByType('resource').filter(e => /ffprobe|ffmpeg|codex/i.test(e.name)).length
  }));
  await page.screenshot({ path: '.omo/evidence/video-analysis-review-qa/live-open-1280.png', fullPage: true });
  const metrics = await page.evaluate(() => ({
    viewport: [innerWidth, innerHeight], bodyScrollWidth: document.body.scrollWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    detailScrollWidth: document.querySelector('#videoAnalysisDetail')?.scrollWidth || 0
  }));
  expect(afterOpen.runState).toBe('idle');
  expect(afterOpen.startDisabled).toBe(true);
  console.log(JSON.stringify({ before, afterOpen, metrics, events }));
});

test('live preview renders hydrated analysis and exact range stop', async ({ page }) => {
  const events = [];
  page.on('console', msg => events.push({ type: `console:${msg.type()}`, text: msg.text() }));
  page.on('pageerror', err => events.push({ type: 'pageerror', text: err.message }));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('http://127.0.0.1:41737/', { waitUntil: 'networkidle' });
  await page.locator('#videoAnalysisToolButton').click();
  const videoData = `data:video/mp4;base64,${require('fs').readFileSync('.omo/tmp-video-analysis-qa/sample-small.mp4').toString('base64')}`;
  const frameData = `data:image/jpeg;base64,${require('fs').readFileSync('.omo/tmp-video-analysis-qa/frames/frame-0.jpg').toString('base64')}`;
  const hydrated = await page.evaluate(({ video, frame }) => {
    const controller = window.__tfVideoAnalysisController;
    const frameRecord = { index: 0, timeSeconds: 0, path: frame };
    controller.hydrateForQa({
      sources: [{
        id: 'pw-video', path: video, pathKey: 'pw-video', name: '서울-야간-장면.mp4', extension: 'mp4', size: 1,
        modifiedAt: 1, fingerprintInput: 'pw-video', state: 'complete', progress: 100, error: '',
        metadata: { durationSeconds: 2, width: 320, height: 180, frameRate: 30, videoCodec: 'h264', hasAudio: false, audioCodec: '' },
        prepared: { cacheDirectory: 'qa', posterPath: frame, proxyPath: video, frames: [frameRecord], waveform: [0.2, 0.5, 0.8], chunks: [] },
        result: { title: '서울 야간 장면', summary: '부분 분석 결과', tags: ['QA'], scenes: [
          { id: 'pw-scene-1', startSeconds: 0.2, endSeconds: 0.8, title: '도입', description: '도입 장면', tags: ['도입'], confidence: 0.92 },
          { id: 'pw-scene-2', startSeconds: 1, endSeconds: 1.4, title: '전환', description: '전환 장면', tags: ['전환'], confidence: 0.88 }
        ] }
      }], selectedSourceId: 'pw-video', selectedSceneId: 'pw-scene-1', busy: false, runState: 'complete', timelineZoom: 1,
      status: '분석 완료'
    });
    const player = document.querySelector('#videoAnalysisPlayer');
    player.muted = true;
    return { state: controller.getState(), sceneBlocks: document.querySelectorAll('.video-analysis-scene-block').length };
  }, { video: videoData, frame: frameData });
  await expect(page.locator('[data-scene-id="pw-scene-1"]')).toBeVisible();
  await page.screenshot({ path: '.omo/evidence/video-analysis-review-qa/live-hydrated-1280.png', fullPage: true });
  const desktopMetrics = await page.evaluate(() => ({ viewport: [innerWidth, innerHeight], bodyScrollWidth: document.body.scrollWidth, documentScrollWidth: document.documentElement.scrollWidth, detailScrollWidth: document.querySelector('#videoAnalysisDetail')?.scrollWidth || 0 }));
  await page.setViewportSize({ width: 768, height: 900 });
  await page.screenshot({ path: '.omo/evidence/video-analysis-review-qa/live-hydrated-768.png', fullPage: true });
  const tabletMetrics = await page.evaluate(() => ({ viewport: [innerWidth, innerHeight], bodyScrollWidth: document.body.scrollWidth, documentScrollWidth: document.documentElement.scrollWidth, detailScrollWidth: document.querySelector('#videoAnalysisDetail')?.scrollWidth || 0 }));
  await page.setViewportSize({ width: 375, height: 760 });
  await page.screenshot({ path: '.omo/evidence/video-analysis-review-qa/live-hydrated-375.png', fullPage: true });
  const narrowMetrics = await page.evaluate(() => ({ viewport: [innerWidth, innerHeight], bodyScrollWidth: document.body.scrollWidth, documentScrollWidth: document.documentElement.scrollWidth, detailScrollWidth: document.querySelector('#videoAnalysisDetail')?.scrollWidth || 0 }));
  const selected = await page.evaluate(() => {
    document.querySelector('[data-scene-id="pw-scene-2"]').click();
    document.querySelector('#zoomInVideoAnalysisTimelineButton').click();
    return {
      selectedSceneId: window.__tfVideoAnalysisController.getState().selectedSceneId,
      zoom: window.__tfVideoAnalysisController.getState().timelineZoom,
      inspector: document.querySelector('#videoAnalysisSceneContent')?.textContent || '',
      metrics: { bodyScrollWidth: document.body.scrollWidth, documentScrollWidth: document.documentElement.scrollWidth }
    };
  });
  await expect(page.locator('#playSelectedVideoAnalysisSceneButton')).toBeEnabled();
  await page.locator('#playSelectedVideoAnalysisSceneButton').click();
  await page.waitForTimeout(1900);
  const playback = await page.evaluate(() => {
    const player = document.querySelector('#videoAnalysisPlayer');
    return { paused: player.paused, currentTime: player.currentTime, expectedEnd: 1.4, timecode: document.querySelector('#videoAnalysisTimecode')?.textContent || '' };
  });
  console.log(JSON.stringify({ hydrated: { sceneBlocks: hydrated.sceneBlocks, runState: hydrated.state.runState }, responsive: { desktopMetrics, tabletMetrics, narrowMetrics }, selected, playback, events }));
});

test('unsupported file is rejected without enabling analysis', async ({ page }) => {
  const events = [];
  page.on('console', msg => events.push({ type: `console:${msg.type()}`, text: msg.text() }));
  page.on('pageerror', err => events.push({ type: 'pageerror', text: err.message }));
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto('http://127.0.0.1:41737/', { waitUntil: 'networkidle' });
  await page.locator('#videoAnalysisToolButton').click();
  await page.locator('#videoAnalysisFileInput').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a video') });
  await page.waitForTimeout(300);
  const result = await page.evaluate(() => ({
    sourceCount: document.querySelector('#videoAnalysisSourceCount')?.textContent || '',
    startDisabled: document.querySelector('#startVideoAnalysisButton')?.disabled ?? false,
    status: document.querySelector('#videoAnalysisStatus')?.textContent || '',
    listText: document.querySelector('#videoAnalysisSourceList')?.textContent || ''
  }));
  await page.screenshot({ path: '.omo/evidence/video-analysis-review-qa/live-unsupported-768.png', fullPage: true });
  console.log(JSON.stringify({ result, events }));
});
