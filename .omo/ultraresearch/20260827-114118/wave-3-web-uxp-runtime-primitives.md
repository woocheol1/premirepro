# Wave 3: UXP parser runtime primitives

## Findings

- Premiere UXP is ES6/ES2015 compliant but Adobe warns it is not a standard browser.
- WebAssembly is supported at UXP-platform level.
- `DOMParser`, `DecompressionStream`, Node `zlib`, and native addon availability are not proven for Premiere 26.3.
- Proven safe parser path: read ArrayBuffer → detect gzip → bundle pure-JS inflater → bundle XML parser. Avoid eval/new Function/Node-only packages; optional WASM can be feature-tested.
- Filesystem permissions remain `plugin`, `request`, or `fullAccess`.

## EXPAND

- CLOSED FOR DESIGN: use bundled pure-JS parser baseline; runtime smoke checks are an implementation task.
- Future smoke plugin should log DOMParser/DecompressionStream/WebAssembly and read a disposable fixture.
- Validate dependency licenses/package size/Marketplace policy before shipping.

