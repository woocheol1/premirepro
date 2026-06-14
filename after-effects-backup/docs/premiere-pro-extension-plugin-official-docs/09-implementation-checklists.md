# Implementation Checklists

## New UXP plugin

- Confirm target Premiere Pro version. Use v25.6+ for regular UXP, v26.2+ for Hybrid.
- Install UXP Developer Tool v2.2+ through Creative Cloud Desktop.
- Enable Premiere Pro Developer Mode and restart Premiere.
- Start with UDT `premierepro-quick-starter` or official sample.
- Define `manifest.json` with stable `id`, `name`, `version`, `host`, `entrypoints`.
- Decide entrypoint shape: `panel`, `command`, or both.
- Implement `entrypoints.setup()` for lifecycle hooks and handlers.
- Add `requiredPermissions` only for APIs actually needed.
- Use `require("premierepro")` for Premiere DOM access.
- Treat Premiere API calls as asynchronous unless the reference states otherwise.
- Test Load, Load & Watch, Debug, Unload/Reload in UDT.
- Re-load manually after every `manifest.json` change.

## UXP API usage

- Check whether the feature belongs to UXP Core or Premiere DOM.
- Check API minimum Premiere/UXP version in reference docs.
- For file access, prefer UXP file picker/token patterns and manifest permissions.
- For network, list domains explicitly unless there is a strong reason to allow all.
- For external links/files, check `launchProcess` and user consent behavior.
- Use `@adobe/premierepro` for TypeScript or JS autocomplete.
- Consider `@adobe/eslint-plugin-premierepro` for API misuse detection.

## CEP to UXP migration

- Inventory existing CEP features by UI, ExtendScript calls, file access, network access, external process, packaging.
- Map CEP panels to UXP panels or commands.
- Replace `CSInterface.evalScript()` paths with Premiere DOM API calls where possible.
- Replace CEP arbitrary file/process access with UXP permissions and user-consent flows.
- Replace `manifest.xml` with `manifest.json`.
- Rebuild UI with supported HTML/CSS/Spectrum components.
- Re-test sizing and scrolling because UXP is not a browser and panel size cannot be programmatically controlled the same way.
- Keep CEP build only as a compatibility branch while UXP reaches parity.

## Marketplace submission

- Create listing in Developer Distribution and get plugin ID.
- Ensure `manifest.json` ID matches Developer Distribution ID.
- Package with UDT as `.ccx`.
- Test install through Creative Cloud Desktop or `.ccx` on a clean machine.
- Prepare icons, screenshots, release notes, test instructions, test credentials.
- Provide support URL/email, privacy policy, terms, dependency disclosures.
- Remove dev tools, debug UI, placeholder icons, test-only code.
- Test light/dark theme, responsive layout, scrolling, localized input, error states.
- For AI features, document filtering and safety behavior.
- Submit and expect review feedback, not just pass/fail.

## Hybrid plugin

- Confirm Premiere Pro v26.2+ target.
- Download UXP Hybrid Plugin SDK from Adobe Developer Console.
- Build `.uxpaddon` for macOS arm64, macOS x64, Windows x64.
- Use Release build for Windows distribution.
- Sign and notarize macOS `.uxpaddon` binaries.
- Set `manifestVersion` 6+, `addon`, and `requiredPermissions.enableAddon`.
- Match folder layout exactly to current SDK/template docs.
- Attach native debugger to Premiere for C++ debugging.
- Test clean-machine install and load on every supported architecture.
- Prepare for OS admin credential prompt during install/update.

## C++ SDK native plugin

- Download Premiere Pro SDK from Adobe Developer Console.
- Read SDK-bundled guide before choosing plugin architecture.
- Confirm supported compiler, OS, Premiere version, and sample project.
- Use SDK headers and samples as implementation authority.
- Verify installation directories and plug-in cache behavior.
- Test in Premiere Pro and any relevant Adobe companion apps such as Media Encoder if the SDK guide requires it.
- Keep SDK implementation separate from UXP Hybrid unless you explicitly need both.

