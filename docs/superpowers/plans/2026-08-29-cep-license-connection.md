# CEP License Connection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a secure, bridge-owned Trend Finder license pairing surface to the current CEP plugin while keeping existing features available until the Cloudflare backend is configured and enforcement is explicitly enabled.

**Architecture:** The CEP settings controller sends pairing commands to the authenticated localhost bridge and receives public license status only. Focused CommonJS bridge modules own configuration, state decisions, future HTTPS transport, and Windows DPAPI CurrentUser persistence; dependency injection keeps every decision testable without Cloudflare.

**Tech Stack:** CEP HTML/CSS/ES5 browser JavaScript, Node.js CommonJS bridge, Windows PowerShell DPAPI, Node built-in `fetch`/HTTP APIs and `node:test`.

---

## Execution result

Implemented on 2026-08-29 for the current CEP architecture.

- [x] Bridge state, errors, configuration, HTTPS adapter, DPAPI store, manager, and routes implemented.
- [x] Authenticated browser bridge bootstrap implemented in `client/license-bridge-client.js`.
- [x] Account settings tab, state renderer, responsive layout, i18n, and connected-state actions implemented.
- [x] `bridge/server.js` integration completed after existing localhost/origin/token authentication.
- [x] Eight license test files added; 40 license tests pass including real DPAPI and bridge E2E.
- [x] Actual Chrome QA passes at 375x760 and 760x900 for prepared, online, offline, and disconnect flows.
- [x] Detailed implementation and Cloudflare follow-up guide written to `docs/CEP_LICENSE_IMPLEMENTATION.md`.

The executed design differs from the initial file map in one intentional way: the isolated settings controller does not receive the large `client/index.js` API helper. It uses the smaller `client/license-bridge-client.js`, which owns bridge token lookup, health check, startup, and bounded localhost requests. `client/index.js` only dispatches the existing settings-open lifecycle event.

---

## File map

- Create `bridge/license/license-state.js`: state constants, server-code mapping, public action guidance.
- Create `bridge/license/license-errors.js`: typed errors that preserve network/API/protocol/storage distinctions without secrets.
- Create `bridge/license/license-config.js`: parse and validate public URLs, timeouts, product code, and enforcement flag.
- Create `bridge/license/license-store.js`: memory test store and Windows DPAPI CurrentUser file store.
- Create `bridge/license/license-backend.js`: unconfigured backend plus bounded HTTPS claim/verify client.
- Create `bridge/license/license-manager.js`: pair, verify, offline decision, disconnect, coalescing, and public status.
- Create `bridge/license/license-routes.js`: four localhost route handlers and safe response mapping.
- Modify `bridge/server.js`: create the license subsystem and delegate matching routes after existing bridge authentication.
- Create `client/license-settings.js`: isolated ES5-compatible settings controller.
- Modify `client/index.html`: load the controller and add the account tab/panel.
- Modify `client/index.js`: expose the existing authenticated `apiFetch` to the isolated controller and refresh on settings open.
- Modify `client/styles.css`: account-card, state, metadata, and narrow-panel styles.
- Modify `client/i18n.js`: Korean, English, and Japanese strings for tab, controls, states, and actions.
- Create `tests/license-state.test.js`: mapping and offline-policy tests.
- Create `tests/license-store.test.js`: validation, DPAPI round trip, and plaintext exclusion.
- Create `tests/license-manager.test.js`: fake-backend workflow and secret-projection tests.
- Create `tests/license-routes.test.js`: route contract and error-shape tests.
- Create `tests/license-settings-ui.test.js`: DOM/controller/accessibility and enforcement regression tests.
- Create `docs/CEP_LICENSE_IMPLEMENTATION.md`: detailed implementation and later Cloudflare connection guide.

## Task 1: Domain state and error types

**Files:**
- Create: `bridge/license/license-state.js`
- Create: `bridge/license/license-errors.js`
- Test: `tests/license-state.test.js`

- [ ] Write failing tests asserting that every guide error code maps to a distinct public state, unknown codes map to `SERVICE_ERROR`, and typed errors never include `pairingCode` or `sessionToken` fields in their public form.
- [ ] Run `node --test tests/license-state.test.js`; expect failures because the modules do not exist.
- [ ] Implement immutable `LicenseState`, `mapServerCode(code)`, and `LicenseError` subclasses `LicenseConfigurationError`, `LicenseValidationError`, `LicenseApiError`, `LicenseNetworkError`, `LicenseProtocolError`, and `LicenseStorageError`.

```js
function mapServerCode(code) {
  return SERVER_CODE_TO_STATE[code] || LicenseState.SERVICE_ERROR;
}

class LicenseApiError extends Error {
  constructor(status, code, message) {
    super(safeMessage(message));
    this.status = Number(status || 0);
    this.code = code || "PROTOCOL_ERROR";
  }
}
```

- [ ] Re-run `node --test tests/license-state.test.js`; expect all tests to pass.

## Task 2: Configuration and backend boundary

**Files:**
- Create: `bridge/license/license-config.js`
- Create: `bridge/license/license-backend.js`
- Test: `tests/license-backend.test.js`

- [ ] Write failing tests for an empty configuration, HTTPS-only origins, exact claim/verify paths, an eight-second abort, a 512 KiB response limit, JSON contract validation, and API/network/protocol error separation.
- [ ] Run `node --test tests/license-backend.test.js`; expect module-not-found failure.
- [ ] Implement `loadLicenseConfig(env)`, `createUnconfiguredBackend()`, and `createHttpLicenseBackend(config, dependencies)`.

```js
const config = Object.freeze({
  productCode: "premiere-plugin",
  apiBaseUrl: normalizeHttpsOrigin(env.TF_LICENSE_API_BASE_URL),
  accountUrl: normalizeOptionalHttpsUrl(env.TF_LICENSE_ACCOUNT_URL),
  deviceManagementUrl: normalizeOptionalHttpsUrl(env.TF_LICENSE_DEVICES_URL),
  requestTimeoutMs: 8000,
  enforcementEnabled: env.TF_LICENSE_ENFORCEMENT === "1"
});
```

- [ ] Ensure request bodies are never interpolated into errors and only `{ success, data, code, message }` contract fields are read.
- [ ] Re-run `node --test tests/license-backend.test.js`; expect all tests to pass.

## Task 3: Protected session storage

**Files:**
- Create: `bridge/license/license-store.js`
- Test: `tests/license-store.test.js`

- [ ] Write failing tests for session schema validation, atomic file replacement, idempotent clearing, unsupported-platform refusal, and memory-store behavior.
- [ ] Add a Windows-only DPAPI test using a unique sentinel. It must assert that the restored session equals the input and the ciphertext file does not contain the sentinel or JSON key `sessionToken`.
- [ ] Run `node --test tests/license-store.test.js`; expect module-not-found failure.
- [ ] Implement `createMemoryLicenseStore()` and `createProtectedLicenseStore({ file, platform, spawnCapture })`.

```js
async function writeSession(session) {
  const serialized = JSON.stringify(normalizeSession(session));
  const protectedValue = await protectCurrentUser(serialized);
  await atomicWrite(file, JSON.stringify({ version: 1, protectedValue }));
}
```

- [ ] Invoke PowerShell with `-NoProfile -NonInteractive` and pass plaintext through stdin, not a command-line argument. Use `[System.Security.Cryptography.ProtectedData]` with `DataProtectionScope.CurrentUser`.
- [ ] Do not implement plaintext fallback. Re-run `node --test tests/license-store.test.js`; expect all tests to pass on Windows and the platform-specific test to skip elsewhere.

## Task 4: License manager

**Files:**
- Create: `bridge/license/license-manager.js`
- Test: `tests/license-manager.test.js`

- [ ] Write failing tests for unconfigured status, pair success, input validation, secret-free projection, verify success, server rejection, network-only offline allowance, expiry, entitlement expiry, clock rollback, request coalescing, and disconnect.
- [ ] Run `node --test tests/license-manager.test.js`; expect module-not-found failure.
- [ ] Implement `createLicenseManager({ config, backend, store, clock, platform })` with `status()`, `pair()`, `verify()`, and `disconnect()`.

```js
function publicStatus(state, session, config, details) {
  return {
    state,
    backendConfigured: !!config.apiBaseUrl,
    enforcementEnabled: !!config.enforcementEnabled,
    deviceName: session ? session.deviceName : defaultDeviceName(platform),
    expiresAt: session ? session.expiresAt : null,
    lastVerifiedAt: session ? session.lastVerifiedAt : null,
    offlineGraceEndsAt: session ? session.offlineGraceEndsAt : null,
    message: publicMessage(state, details)
  };
}
```

- [ ] Clear the local variable holding a pairing code in `finally`, persist only normalized session fields, and never expose `sessionToken`, `deviceHash`, or `deviceId` from `publicStatus`.
- [ ] Re-run `node --test tests/license-manager.test.js`; expect all tests to pass.

## Task 5: Authenticated bridge routes

**Files:**
- Create: `bridge/license/license-routes.js`
- Modify: `bridge/server.js`
- Test: `tests/license-routes.test.js`

- [ ] Write failing route tests for `GET /api/license/status`, `POST /api/license/pair`, `POST /api/license/verify`, `POST /api/license/disconnect`, method rejection, 16 KiB input bound, and secret-free responses.
- [ ] Run `node --test tests/license-routes.test.js`; expect module-not-found or missing-route failures.
- [ ] Implement `createLicenseRouteHandler({ manager, readJsonBody, writeJson })` returning `true` only when a route was handled.
- [ ] In `bridge/server.js`, construct configuration, backend, protected store at `path.join(DATA_DIR, "license-session.v1.json")`, and manager once. Delegate routes after localhost/origin/bridge-token checks and before unrelated routes.

```js
if (await handleLicenseRoute(req, res, parsed)) {
  return;
}
```

- [ ] Map errors to bounded public responses and ensure raw bodies are never logged. Re-run `node --test tests/license-routes.test.js`; expect all tests to pass.

## Task 6: Account settings controller and markup

**Files:**
- Create: `client/license-settings.js`
- Modify: `client/index.html`
- Modify: `client/index.js`
- Modify: `client/i18n.js`
- Test: `tests/license-settings-ui.test.js`

- [ ] Write failing tests for the `계정` tab, tabpanel relationships, status live region, labeled code/device inputs, connection/refresh/disconnect buttons, absent email/password fields, and external URL absence from data attributes.
- [ ] Add controller tests with a fake `apiFetch` for initial status, unconfigured response, pair submission, immediate code clearing, disabled busy controls, refresh, disconnect confirmation, and no status secret leakage.
- [ ] Run `node --test tests/license-settings-ui.test.js`; expect failures because the UI does not exist.
- [ ] Implement the isolated ES5/CEP-compatible controller factory:

```js
createController({
  document: document,
  request: function (path, options) { return window.TFAgentBridgeApi.request(path, options); },
  confirm: window.confirm
});
```

- [ ] Add `window.TFAgentBridgeApi = Object.freeze({ request: apiFetch })` after bridge initialization and dispatch `tf-agent:settings-opened` when the settings drawer opens.
- [ ] Add a settings account tab and panel with only account/license controls. Load `license-settings.js` after `index.js` so the shared bridge request surface exists.
- [ ] Add all user copy in `client/i18n.js`; unknown states use a safe service-error message.
- [ ] Re-run `node --test tests/license-settings-ui.test.js`; expect all tests to pass.

## Task 7: Responsive visual treatment

**Files:**
- Modify: `client/styles.css`
- Test: `tests/license-settings-ui.test.js`

- [ ] Add failing style assertions for a token-backed license card, semantic state marker, metadata grid, focus-visible treatment, busy/disabled state, and a `max-width: 620px` single-column layout.
- [ ] Run `node --test tests/license-settings-ui.test.js`; expect style failures.
- [ ] Implement styles using existing settings tokens and control sizes; do not introduce a new visual system or animated panel transition.
- [ ] Re-run the UI test; expect all tests to pass.

## Task 8: Regression and security verification

**Files:**
- Modify only if a test exposes a defect in files already listed.

- [ ] Run targeted tests:

```text
node --test tests/license-state.test.js tests/license-backend.test.js tests/license-store.test.js tests/license-manager.test.js tests/license-routes.test.js tests/license-settings-ui.test.js
```

Expected: exit code 0.

- [ ] Run existing settings and panel regressions:

```text
node --test tests/api-key-management-links.test.js tests/panel-regressions.test.js tests/runtime-settings-ui.test.js tests/tts-credential-settings.test.js
```

Expected: exit code 0 or an explicitly identified pre-existing failure unrelated to the changed paths.

- [ ] Run a secret scan over changed source and tests. Sentinel values may appear only in test fixtures; no session token values, Cloudflare credentials, or production domains may appear in source.
- [ ] Start the bridge with an isolated temporary data directory and token file, call the four routes with the real bridge token, and record redacted HTTP evidence.

## Task 9: Manual settings-panel QA

**Files:**
- Create evidence under `.omo/evidence/cep-license-connection-20260829/` only if the existing QA harness supports this settings surface.

- [ ] Load the real `client/index.html` in the repository's supported browser/CEP QA surface.
- [ ] Open Settings and select `계정` using the actual tab control.
- [ ] Observe `라이선스 서버 준비 중`, enter a disposable pairing-code sentinel and device name, submit, and verify the specific unconfigured guidance.
- [ ] Confirm the pairing input is empty after submission, keyboard focus remains usable, 280px-equivalent width has no horizontal overflow, and existing settings tabs still work.
- [ ] Confirm existing feature controls remain enabled because `enforcementEnabled` is false.

## Task 10: Detailed implementation record

**Files:**
- Create: `docs/CEP_LICENSE_IMPLEMENTATION.md`

- [ ] Document the final file map, public HTTP contract, state transitions, DPAPI data flow, error mapping, environment variables, enforcement safety switch, automated test commands/results, manual QA evidence, known macOS storage limitation, and exact Cloudflare connection steps.
- [ ] Include a redacted example configuration and curl-style request shapes without any real account, token, API key, or production domain.
- [ ] Verify the document contains no `TBD`, ambiguous placeholders, or claim that Cloudflare is already connected.
- [ ] Run the complete relevant Node test suite once after final inputs stop changing and reconcile this plan's checkboxes with actual results.

## Execution note

The user requested full inline implementation in this session. No Git commit is part of this plan because the user did not request a history write and the worktree contains unrelated user changes. Each edit must preserve those changes and be reported separately.
