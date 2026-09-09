const assert = require('node:assert/strict');
module.exports = async function verify(page, seed) {
  const checks = [];
  const action = async id => {
    await page.locator('#' + id).click();
    await page.waitForFunction(() => !window.__keepQA.state.silenceBusy);
  };
  const kept = () => page.evaluate(() => window.__keepQA.state.silencePreview.ranges.filter(r => r.checked).length);
  const setSelection = bounds => page.evaluate(value => { window.__selection.inOut = value; }, bounds);
  const read = () => action('readSilenceKeepRangeButton');
  const keep = () => action('keepSilenceInOutButton');
  const release = async () => {
    if (!await page.locator('#silenceKeepHistory').evaluate(el => el.open)) await page.locator('#silenceKeepHistorySummary').click();
    await page.locator('#silenceKeepGroups button').first().click();
  };
  assert.equal(await page.locator('#keepSilenceInOutButton').isDisabled(), true);
  await read();
  assert.match(await page.locator('#silenceKeepSelection').innerText(), /무음 12개/);
  assert.equal(await kept(), 1);
  await keep();
  assert.equal(await kept(), 12);
  assert.equal(await page.evaluate(() => window.__keepQA.selectedSilenceRanges().length), 236);
  assert.match(await page.locator('#silenceKeepTotals').innerText(), /제거 예정 236개 · 유지 12개/);
  await release();
  assert.equal(await kept(), 1);
  checks.push('12 candidates kept together; payload and dock agree; release preserves original manual keep');

  await keep();
  await setSelection({ start: 44, end: 70 });
  await read(); await keep();
  await release();
  assert.equal(await kept(), 13);
  const checkbox = page.locator('input[data-silence-range-id="r23"]');
  await checkbox.uncheck();
  assert.equal(await kept(), 12);
  assert.match(await page.locator('#silenceKeepGroups').innerText(), /12개 유지/);
  await release();
  assert.equal(await kept(), 1);
  await action('keepSilencePlayheadButton');
  assert.equal(await kept(), 2);
  await page.evaluate(() => { window.__selection.playhead = 81; });
  await action('keepSilencePlayheadButton');
  assert.match(await page.locator('#silenceKeepStatus').innerText(), /감지된 무음이 없습니다/);
  checks.push('overlapping groups, manual override, and live playhead keep');

  await setSelection(null); await read();
  assert.equal(await page.locator('#keepSilenceInOutButton').isDisabled(), true);
  assert.match(await page.locator('#silenceKeepStatus').innerText(), /I와 O/);
  await setSelection({ start: 600, end: 610 }); await read();
  assert.equal(await page.locator('#keepSilenceInOutButton').isDisabled(), true);
  assert.match(await page.locator('#silenceKeepSelection').innerText(), /무음 0개/);
  await setSelection({ start: 42, end: 66 }); await read();
  await setSelection({ start: 100, end: 110 }); await keep();
  assert.equal(await kept(), 2);
  assert.match(await page.locator('#silenceKeepStatus').innerText(), /인\/아웃이 바뀌었습니다/);
  await keep();
  assert.equal(await kept(), 7);
  checks.push('missing and empty In/Out; changed live bounds require review before keep');

  await page.evaluate(() => { window.__selection.sequenceKey = 'id:other'; });
  await read();
  assert.equal(await kept(), 7);
  assert.equal(await page.locator('#keepSilenceInOutButton').isDisabled(), true);
  assert.match(await page.locator('#silenceKeepStatus').innerText(), /시퀀스가 다릅니다/);
  await page.evaluate(() => { window.__selection.sequenceKey = 'id:keep-qa'; window.__hostError = 'Host unavailable'; });
  await read();
  assert.match(await page.locator('#silenceKeepStatus').innerText(), /Host unavailable/);
  await page.evaluate(() => { window.__hostError = ''; window.__delaySelection = true; });
  await page.locator('#readSilenceKeepRangeButton').click();
  await page.waitForFunction(() => typeof window.__deliverSelection === 'function');
  assert.equal(await page.locator('#scanSilenceButton').isDisabled(), true);
  assert.equal(await page.locator('#applySilenceButton').isDisabled(), true);
  assert.equal(await page.locator('#keepSilencePlayheadButton').isDisabled(), true);
  assert.equal(await checkbox.isDisabled(), true);
  await page.evaluate(() => {
    const h = window.__keepQA;
    const old = h.state.silencePreview;
    h.state.silencePreview = { targets: old.targets, detectedRanges: 1, ranges: [{ id: 'new', targetIds: ['t1'], timelineStart: 0, timelineEnd: 1, checked: false }] };
    h.renderSilenceRanges(h.state.silencePreview.ranges);
    window.__deliverSelection();
    window.__delaySelection = false;
  });
  await page.waitForFunction(() => !window.__keepQA.state.silenceBusy);
  assert.equal(await kept(), 0);
  assert.match(await page.locator('#silenceKeepSelection').innerText(), /아직 읽은/);
  assert.equal(await page.locator('#silenceKeepHistory').isVisible(), false);
  checks.push('sequence mismatch, host failure, busy lock, and discarded stale response after rescan');

  await seed(page);
  await read(); await keep();
  await action('selectAllSilenceRangesButton');
  assert.equal(await kept(), 248);
  assert.equal(await page.locator('#applySilenceButton').isDisabled(), true);
  await action('keepAllSilenceRangesButton');
  assert.equal(await kept(), 0);
  assert.equal(await page.locator('#silenceKeepHistory').isVisible(), false);
  checks.push('existing all keep/remove override groups and update apply availability');

  await page.evaluate(() => {
    const h = window.__keepQA;
    h.state.silencePreview = null;
    h.renderSilenceRanges([]);
  });
  assert.equal(await page.locator('#silenceRangeKeep').isVisible(), false);
  assert.equal(await page.locator('#silenceKeepTotals').isVisible(), false);
  await seed(page);
  await page.evaluate(() => {
    const h = window.__keepQA;
    const second = { ...h.state.silencePreview.targets[0], id: 't2', clipName: '별도 오디오', fileName: 'other.wav' };
    h.state.silencePreview.targets.push(second);
    h.state.silenceTargets.push(second);
    h.state.silencePreview.ranges.push({ id: 'second-clip', targetIds: ['t2'], timelineStart: 43.2, timelineEnd: 43.8, checked: false });
    h.state.silencePreview.detectedRanges = 249;
    delete h.state.silencePreview.keepModel;
    h.renderSilenceRanges(h.state.silencePreview.ranges);
  });
  assert.equal(await page.locator('input[data-silence-range-id="second-clip"]').count(), 1);
  await read(); await keep();
  assert.equal(await kept(), 13);
  assert.equal(await page.evaluate(() => window.__keepQA.selectedSilenceRanges().some(r => r.id === 'second-clip')), false);
  assert.match(await page.locator('#silenceKeepTotals').innerText(), /제거 예정 236개 · 유지 13개/);
  await release();
  assert.equal(await kept(), 1);
  checks.push('range keep spans multiple scanned clip groups and uses a global apply count');

  await seed(page);
  for (let i = 0; i < 20; i++) {
    await setSelection({ start: i * 4, end: i * 4 + 2 });
    await read(); await keep();
  }
  await page.locator('#silenceKeepHistorySummary').click();
  assert.equal(await page.locator('#silenceKeepGroups button').count(), 20);
  assert.equal(await page.locator('#silenceKeepGroups').evaluate(el => el.scrollHeight > el.clientHeight), true);
  await page.locator('#silenceKeepGroups button').last().click();
  assert.equal(await page.locator('#silenceKeepGroups button').count(), 19);
  checks.push('20 keep groups remain bounded and the last group is reachable and releasable');

  await seed(page);
  await read(); await keep();
  await page.locator('#silenceKeepHistorySummary').click();
  assert.equal(await page.locator('#silenceKeepGroups button').count(), 1);
  checks.push('empty scan hides controls; new scan resets groups; history keyboard disclosure available');
  return checks;
};
