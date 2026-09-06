const { test, expect } = require('../video-analysis-review-qa/node_modules/@playwright/test');
const path = require('path');

const evidenceDir = __dirname;

const prepared = {
  ok: true,
  result: {
    state: 'BACKEND_UNCONFIGURED',
    backendConfigured: false,
    enforcementEnabled: false,
    deviceName: 'Premiere 편집 PC',
    accountUrl: '',
    deviceManagementUrl: ''
  }
};

const active = {
  ok: true,
  result: {
    state: 'ACTIVE_ONLINE',
    backendConfigured: true,
    enforcementEnabled: false,
    deviceName: '회사 편집실',
    expiresAt: '2027-08-29T00:00:00.000Z',
    lastVerifiedAt: '2026-08-29T04:30:00.000Z',
    offlineGraceEndsAt: '2026-09-05T04:30:00.000Z',
    accountUrl: 'https://account.example.test/',
    deviceManagementUrl: 'https://account.example.test/devices'
  }
};

const offline = {
  ok: true,
  result: {
    ...active.result,
    state: 'ACTIVE_OFFLINE'
  }
};

const unpaired = {
  ok: true,
  result: {
    state: 'UNLINKED',
    backendConfigured: true,
    enforcementEnabled: false,
    deviceName: '회사 편집실',
    accountUrl: active.result.accountUrl,
    deviceManagementUrl: active.result.deviceManagementUrl
  }
};

async function openAccountSettings(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(() => {
    window.confirm = () => true;
    window.__licenseQaCalls = [];
    window.cep = { util: { openURLInDefaultBrowser: url => window.__licenseQaCalls.push({ openExternal: url }) } };
    const noop = () => {};
    const fakeFs = {
      existsSync: () => false,
      readFileSync: () => '',
      writeFileSync: noop,
      mkdirSync: noop,
      chmodSync: noop,
      unlinkSync: noop,
      statSync: () => ({ isFile: () => false, isDirectory: () => false }),
      readdirSync: () => []
    };
    const fakePath = {
      join: (...parts) => parts.filter(Boolean).join('/'),
      dirname: value => String(value).replace(/[/\\][^/\\]*$/, ''),
      basename: value => String(value).split(/[/\\]/).pop(),
      extname: value => /\.[^.]+$/.exec(String(value))?.[0] || '',
      resolve: (...parts) => parts.join('/'),
      isAbsolute: value => /^(?:[A-Za-z]:[\\/]|\/)/.test(String(value))
    };
    const fakeProcess = { platform: 'win32', env: { LOCALAPPDATA: 'C:/mock' }, execPath: 'C:/mock/node.exe' };
    window.require = name => ({
      fs: fakeFs,
      path: fakePath,
      os: { homedir: () => 'C:/mock', tmpdir: () => 'C:/mock', hostname: () => 'qa-pc' },
      http: {}, https: {}, crypto: {}, child_process: {}, buffer: { Buffer: window.Buffer || function Buffer() {} }
    }[name] || (name === 'process' ? fakeProcess : {}));
    window.process = fakeProcess;
    HTMLMediaElement.prototype.play = () => Promise.resolve();
    HTMLMediaElement.prototype.pause = noop;
  });
  await page.route('**/license-bridge-client.js', route => route.fulfill({
    contentType: 'application/javascript; charset=utf-8',
    body: `(() => {
      let current = { ok: true, status: ${JSON.stringify(prepared.result)} };
      const active = { ok: true, status: ${JSON.stringify(active.result)} };
      const offline = { ok: true, status: ${JSON.stringify(offline.result)} };
      const unpaired = { ok: true, status: ${JSON.stringify(unpaired.result)} };
      window.TFAgentLicenseBridge = {
        request(route, options) {
          window.__licenseQaCalls.push({ route, method: options && options.method, body: options && options.body });
          if (route.endsWith('/pair')) current = active;
          if (route.endsWith('/verify')) current = offline;
          if (route.endsWith('/disconnect')) current = unpaired;
          return Promise.resolve(current);
        }
      };
    })();`
  }));
  await page.goto('http://127.0.0.1:8765/client/index.html', { waitUntil: 'domcontentloaded' });
  await page.click('#settingsButton');
  await page.click('#settingsAccountTab');
  await expect(page.locator('#settingsAccountPanel')).toBeVisible();
  await expect(page.locator('#licenseStateBadge')).toHaveText('서버 준비 중');
}

test('prepared account settings remain readable in a narrow CEP panel', async ({ page }) => {
  await openAccountSettings(page, 375, 760);
  const metrics = await page.evaluate(() => {
    const root = document.getElementById('settingsAccountPanel');
    const card = document.querySelector('.license-settings-card');
    return {
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      panelOverflow: root.scrollWidth - root.clientWidth,
      cardOverflow: card.scrollWidth - card.clientWidth,
      enforcement: document.getElementById('licenseSettingsRoot').dataset.enforcement,
      pairingVisible: !document.getElementById('licensePairingForm').hidden,
      accountTabSelected: document.getElementById('settingsAccountTab').getAttribute('aria-selected')
    };
  });
  expect(metrics.documentOverflow).toBeLessThanOrEqual(0);
  expect(metrics.panelOverflow).toBeLessThanOrEqual(0);
  expect(metrics.cardOverflow).toBeLessThanOrEqual(0);
  expect(metrics.enforcement).toBe('off');
  expect(metrics.pairingVisible).toBeTruthy();
  expect(metrics.accountTabSelected).toBe('true');
  await page.screenshot({ path: path.join(evidenceDir, 'account-prepared-375.png'), fullPage: true });
});

test('pair, verify, external management, and disconnect render every state', async ({ page }) => {
  await openAccountSettings(page, 760, 900);
  await page.fill('#licensePairingCodeInput', 'PAIR-1234-SECURE');
  await page.fill('#licenseDeviceNameInput', '회사 편집실');
  await page.click('#licensePairButton');
  await expect(page.locator('#licenseStateBadge')).toHaveText('온라인 연결됨');
  await expect(page.locator('#licensePairingCodeInput')).toHaveValue('');
  await expect(page.locator('.license-pairing-code-field')).toBeHidden();
  await expect(page.locator('.license-device-name-field')).toBeHidden();
  await expect(page.locator('#licenseMetadata')).toBeVisible();
  await expect(page.locator('#licenseRefreshButton')).toBeVisible();
  await page.locator('#licenseOpenAccountButton').focus();
  await page.click('#licenseOpenAccountButton');
  await page.click('#licenseManageDevicesButton');
  await page.screenshot({ path: path.join(evidenceDir, 'account-online-760.png'), fullPage: true });

  await page.click('#licenseRefreshButton');
  await expect(page.locator('#licenseStateBadge')).toHaveText('오프라인 임시 사용');
  await page.screenshot({ path: path.join(evidenceDir, 'account-offline-760.png'), fullPage: true });

  await page.click('#licenseDisconnectButton');
  await expect(page.locator('#licenseStateBadge')).toHaveText('연결 안 됨');
  await expect(page.locator('#licensePairingForm')).toBeVisible();
  const calls = await page.evaluate(() => window.__licenseQaCalls);
  expect(calls.some(call => call.route === '/api/license/pair' && call.body.pairingCode === 'PAIR-1234-SECURE')).toBeTruthy();
  expect(calls.some(call => call.openExternal === 'https://account.example.test/')).toBeTruthy();
  expect(calls.some(call => call.openExternal === 'https://account.example.test/devices')).toBeTruthy();
  const renderedText = await page.locator('#settingsAccountPanel').textContent();
  expect(renderedText).not.toContain('PAIR-1234-SECURE');
});
