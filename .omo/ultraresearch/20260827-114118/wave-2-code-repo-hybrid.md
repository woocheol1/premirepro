# Wave 2: Repository hybrid architecture

## Findings

- Three variants were compared: CEP-only writer; CEP UI + regular UXP writer; full UXP + 26.2 native addon.
- Smallest research spike is not a native addon. Existing Zoom host code already proves Transform keyframe writing, and UXP sample fixtures prove component/keyframe inspection.
- Recommended production direction after mask extraction is proven: keep current CEP UI initially, use a narrow UXP command for 26.x project/component transactions, exchange versioned local JSON, then migrate UI later.
- A native `.uxpaddon` raises min host to 26.2, manifest v6, signing/platform binaries and installer complexity; unjustified for MVP.
- Bridge agent actions should not be the first write path because their contract currently forbids arbitrary effects/keyframes.

## EXPAND

- `client/index.js:~1142` adapter insertion point.
- `client/effect-palette.js:~497` command serialization precedent.
- `host/index.jsx:15754+` legacy fallback export point.
- `tests/zoom-in.test.js:85+` host-contract test precedent.
- `tests/fixtures/premiere-uxp-speed-probe/manifest.json` base regular-UXP manifest.
- `docs/.../05-hybrid-plugins.md:51-100` native-addon requirements.

