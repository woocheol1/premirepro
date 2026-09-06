# CEP License Connection Design

Date: 2026-08-29

## Goal

Prepare the current Premiere CEP plugin for Trend Finder account and product-license pairing without connecting Cloudflare yet. The settings UI, local bridge boundary, state model, secure session storage, API seam, and tests must be complete enough that the later server integration only supplies an HTTPS base URL and the two documented pairing endpoints.

The current plugin remains usable while the server is not configured. License enforcement is an explicit later rollout step and must never become active accidentally because a URL is missing.

## Current architecture and constraint

This repository ships a CEP extension through `CSXS/manifest.xml`. It is not the separate UXP project assumed by `PREMIERE_UXP_PLUGIN_IMPLEMENTATION_GUIDE.md`. UXP-only APIs such as `require("uxp").storage.secureStorage` cannot run in the current panel.

The current trusted boundary is:

```text
CEP panel
  -> authenticated HTTP on 127.0.0.1
  -> Node bridge
  -> operating-system credential protection
  -> future Trend Finder HTTPS license API
```

The CEP panel owns presentation only. The bridge owns all session material, license decisions, persistence, and future server communication.

The browser-side seam is implemented in `client/license-bridge-client.js`. It reads the existing bridge token from the bridge data root, health-checks the authenticated localhost service, and starts the existing `bridge/server.js` through CEP Node `require` only when the bridge is absent. This avoids adding an external Node executable dependency or placing the bridge credential in panel storage.

In connected states, the pairing-code and editable device-name fields are hidden while online refresh and local disconnect remain reachable. The pairing form itself stays mounted so its event contract does not change across states.

## Scope

This change includes:

- an `계정` settings tab;
- pairing-code and device-name inputs;
- connection, refresh, and disconnect commands;
- a complete license state renderer;
- bridge routes that never return the session token;
- an isolated license manager and backend interface;
- Windows DPAPI CurrentUser storage for the eventual session;
- an explicitly unconfigured backend used until Cloudflare is connected;
- dependency-injected fake backends and stores for automated tests;
- documentation of the later Cloudflare integration point.

This change does not include:

- Cloudflare Workers, D1, KV, migrations, or deployment;
- an actual production API domain;
- email/password login in the plugin;
- Cloudflare API tokens in the plugin;
- feature locking while the backend is unconfigured;
- installer or bundled-runtime changes;
- a new UXP plugin project.

## Alternatives considered

### Direct CEP storage and network requests

This is rejected. CEP `localStorage` and ordinary files are not appropriate for a device session. Direct requests would also expose the session to panel code and broaden the cross-origin and logging surface.

### Inline implementation in `bridge/server.js`

This would work but would add storage, state, transport, and policy logic to an already large routing file. It would also make contract testing harder.

### Modular bridge-owned license subsystem

This is selected. Small CommonJS modules isolate state, persistence, transport, and routing. The browser controller receives only a public status projection.

## User interface

The settings drawer gains an `계정` tab before the existing API tab. It contains one license card with these states:

- `BOOTING`: local license service status is loading;
- `UNLINKED`: pairing code and editable device name are available;
- `PAIRING`: controls are disabled to prevent duplicate claims;
- `ACTIVE_ONLINE`: connected status and expiry metadata are shown;
- `ACTIVE_OFFLINE`: the offline deadline is emphasized;
- entitlement, date, suspension, revocation, device-limit, replacement-limit, session-expiry, clock, and service-error states: the action required by the user is shown;
- `BACKEND_UNCONFIGURED`: the prepared UI explains that the license server has not been connected yet and existing plugin features remain available.

The UI exposes:

- pairing code input;
- device name input;
- `현재 PC 연결`;
- `지금 다시 확인`;
- `연결 해제`;
- status title, explanation, expiry, last verification, and offline deadline;
- future website and device-management actions only when safe HTTPS URLs are configured.

No email, password, Cloudflare token, or stored session value is displayed. Pairing input is cleared after every submission attempt. Status uses text in addition to color and remains usable at the current narrow settings width.

## Browser-to-bridge contract

All routes continue to require the existing `X-Premiere-Agent-Token` bridge credential.

### `GET /api/license/status`

Returns a public projection:

```json
{
  "state": "BACKEND_UNCONFIGURED",
  "backendConfigured": false,
  "enforcementEnabled": false,
  "deviceName": "Windows Premiere PC",
  "expiresAt": null,
  "lastVerifiedAt": null,
  "offlineGraceEndsAt": null,
  "message": "라이선스 서버 연결을 준비 중입니다."
}
```

It never returns a pairing code, device hash, device ID, or session token.

### `POST /api/license/pair`

Accepts `{ pairingCode, deviceName }`. The bridge validates input length, sends the claim through the backend adapter, persists the returned session, clears transient references, and returns only public status.

When no backend is configured, it returns a structured `LICENSE_BACKEND_UNCONFIGURED` response. The panel translates this into guidance rather than a generic network error.

### `POST /api/license/verify`

Validates a stored session through the backend adapter and returns public status. Server rejections and network failures remain distinct so a later online implementation cannot incorrectly fall back to offline use.

### `POST /api/license/disconnect`

Clears the locally protected session idempotently. It does not claim to revoke a server-side device; that remains a website operation.

## Bridge modules

The subsystem lives under `bridge/license/`:

- `license-state.js`: state constants and server-code mapping;
- `license-errors.js`: typed configuration, protocol, API, network, storage, and validation errors;
- `license-config.js`: product code, optional API/website URLs, timeouts, enforcement flag, and validation;
- `license-store.js`: storage interface and Windows DPAPI CurrentUser implementation;
- `license-backend.js`: unconfigured and HTTP backend implementations behind one interface;
- `license-manager.js`: pairing, verification, offline decision, disconnection, and public projection;
- `license-routes.js`: route matching and bounded JSON handling for `bridge/server.js`.

Production code uses real time through an injected clock. Tests inject a fixed clock, fake backend, and memory store. Verification requests are coalesced so concurrent settings refreshes do not duplicate server calls.

## Storage and secrets

The future device session is stored outside the extension payload under the existing bridge data root. On Windows, the serialized session is encrypted with DPAPI CurrentUser before it is written. The plaintext exists only in bridge memory for the duration of the relevant request.

The encrypted envelope may contain only non-secret format metadata plus the protected payload. Writes use a temporary file followed by replacement. Reads that cannot decrypt or validate return a storage error and never fall back to plaintext.

The implementation must not:

- write a session token to `settings.json`, CEP `localStorage`, logs, errors, or HTTP responses;
- accept a secret in a URL query;
- log request bodies for license routes;
- silently use an unprotected storage fallback;
- put a production domain placeholder into shipped network policy.

On unsupported operating systems, the store reports `SECURE_STORAGE_UNAVAILABLE`. The backend is currently unconfigured, so no real session is created in this phase. A macOS Keychain implementation can be added before macOS license rollout without changing UI or manager contracts.

## Backend seam and later Cloudflare work

The HTTP backend follows the guide's two plugin endpoints:

- `POST /api/products/premiere-plugin/pairing/claim`;
- `POST /api/products/premiere-plugin/pairing/verify`.

Configuration comes from the bridge environment or a release-time public configuration file, not from a user-entered Cloudflare administrator token. Only an allowlisted HTTPS origin is accepted.

Later Cloudflare integration consists of:

1. deploying the existing Trend Finder license endpoints and D1 migrations;
2. setting the production HTTPS base URL and website management URLs;
3. exercising the API contract tests against staging;
4. enabling enforcement only after server, D1, and end-to-end QA pass;
5. adding guards to every paid feature entry point in a separately reviewed rollout.

## State and offline policy

The manager preserves the guide's explicit states rather than using one `isLicensed` boolean. A server JSON rejection immediately maps to a locked state. Only a typed network failure may use a stored offline deadline. Protocol failures never enable offline mode.

Offline allowance requires a valid stored session, a previous successful online verification, a current time before both the offline deadline and entitlement expiry, and no clock rollback beyond tolerance.

The current pre-backend state is separate from licensing failure. `BACKEND_UNCONFIGURED` is non-enforcing and cannot be mistaken for a valid paid entitlement once enforcement is enabled.

## Error handling

The bridge returns stable public codes and Korean user guidance. It bounds request bodies, normalizes device names, validates pairing-code length, applies an eight-second timeout to future HTTP requests, bounds response size, and rejects non-JSON or contract-invalid responses as protocol errors.

Secrets are removed from exception messages. UI errors describe the next action and do not display raw server responses.

## Testing

Automated coverage includes:

- state mapping and unknown-code fallback;
- public projection secret exclusion;
- pairing input validation and clearing behavior;
- pair success with a fake backend and memory store;
- unconfigured backend behavior;
- verify server rejection versus network failure;
- offline allowance, expiry, entitlement expiry, and clock rollback;
- idempotent disconnect;
- DPAPI encrypted round trip on Windows with a sentinel and proof that plaintext is absent from the file;
- bridge route authentication and bounded payloads;
- settings DOM presence, accessibility, narrow-layout rules, and controller rendering;
- regression checks that existing settings tabs and plugin features remain available while enforcement is disabled.

Manual QA loads the actual settings panel, opens the account tab, observes the unconfigured state, enters a code, receives the specific prepared-server message, confirms the input is cleared, and verifies that no existing feature becomes locked.

## Rollout safety

Two independent conditions are required before feature guards can lock anything:

1. the backend configuration is valid;
2. the explicit enforcement flag is enabled in a reviewed release.

Missing or invalid configuration never silently enables enforcement. Conversely, once enforcement is enabled, backend failure does not become a permanent fail-open path; only the documented offline grace decision can allow use.

## Completion criteria

- The account tab is present and functional in the current CEP settings drawer.
- CEP code never receives or stores a session token.
- Bridge license routes return public status only.
- Windows storage uses DPAPI CurrentUser and has no plaintext fallback.
- Backend-unconfigured status is explicit and non-enforcing.
- Existing plugin behavior remains available.
- Automated tests and real settings-panel QA pass.
- A detailed implementation document identifies every changed file, contract, security decision, test, and Cloudflare follow-up step.
