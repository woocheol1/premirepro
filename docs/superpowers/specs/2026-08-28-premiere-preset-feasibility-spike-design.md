# Premiere Personal Preset Feasibility Spike Design

Date: 2026-08-28

## Purpose

Prove or refute that TF agent can apply a real Premiere Pro personal effect preset without building or exposing any user interface.

The proof must use a preset exported by the locally installed Premiere Pro 2026 runtime and must be observed on a disposable test clip inside Premiere. Passing parser mocks or simulated QE objects does not count.

## Decision

Build a new, isolated preset reconstruction spike. Do not enable, call, extend, or treat the hidden `host/effects.jsx` implementation as evidence. The spike may read neutral repository utilities only when their behavior is independently verified and they do not route through the hidden Effects feature.

## Success criterion

The spike passes only when all of the following are observed in a disposable Premiere project:

1. A simple personal effect preset is exported from Premiere to a dedicated fixture path.
2. A headless parser reads that exact `.prfpset` and produces an ordered intermediate representation containing the preset name, effect identity, parameter values, and keyframes when present.
3. A new host probe applies the represented effect and values to one explicitly selected disposable clip without invoking guessed preset APIs such as `applyPreset`, `addPreset`, or `importPreset`.
4. Premiere Effect Controls shows the expected effect, parameter values, and keyframe positions.
5. Evidence records the source preset, parsed representation, host result, and before/after observation.

One successful simple preset proves the reconstruction path is technically viable. It does not claim universal compatibility.

## Non-goals

- No Effects palette, search window, shortcut, menu, settings, or production navigation.
- No release packaging or installer changes.
- No attempt to support every `.prfpset` variant.
- No Lumetri, Essential Sound, third-party plug-in, multi-effect, or advanced interpolation support in the first proof.
- No coordinate-based Premiere UI automation as the primary application engine.
- No modification of an existing user project or timeline.

## Approaches considered

### A. Probe undocumented preset methods

Rejected. The hidden implementation already guesses method names such as `applyPreset`, `addEffectPreset`, and `importPreset`. Production disables that code, file-scanned presets are marked unsupported, and mock tests do not prove the methods exist in Premiere.

### B. Automate the Effects panel

Rejected for the first proof. Native UI automation could ask Premiere to perform an exact preset application, but it is sensitive to application version, locale, panel layout, focus, Accessibility permissions, and screen geometry. It can be evaluated later as an explicit fallback.

### C. Parse and reconstruct the preset

Selected. Parse the actual preset payload, resolve its underlying effect by stable host identity, add that effect to the selected clip, and set the represented values/keyframes. This directly tests the only path that can work without a public apply-preset API.

## Architecture

The spike consists of four isolated parts.

### 1. Fixture acquisition

A dedicated scratch Premiere project contains one disposable media clip. The fixture is the built-in Crop effect with Left set to 17%, the other edges left at 0%, Zoom disabled, and no keyframes. It is saved as the personal preset `TF Feasibility Crop 17` and exported by Premiere into the spike evidence directory.

The parser and executor use the stable identity stored in the preset rather than treating the localized `Crop` label as identity. If the installed Premiere runtime cannot create or export this exact built-in preset, the spike ends as `effect_unavailable`; it does not silently substitute another effect.

### 2. Offline preset parser

A new parser at `tools/preset-feasibility/preset-parser.js` reads one explicit fixture path. It does not recursively scan Documents, AppData, or the user's complete Premiere profile. Its fixture test lives at `tests/preset-feasibility-parser.test.js`, and the exported fixture is copied to `tests/fixtures/preset-feasibility/tf-feasibility-crop-17.prfpset` only after confirming that it contains no unrelated personal preset data.

The parser emits a JSON-safe intermediate representation:

```text
Preset
  name
  timeMode
  ordered filters
    mediaType
    matchName or stable component identity
    ordered parameters
      identity
      static value or keyframe sequence
      interpolation metadata when represented
```

Unknown or opaque fields remain explicit unsupported variants. They are never silently ignored in a passing feasibility result.

### 3. Premiere host probe

A new standalone `host/preset-feasibility-probe.jsx` receives the parsed representation and operates only on the active disposable sequence and its explicitly selected clip.

It resolves the underlying built-in effect through the runtime effect catalog, adds it with the real Premiere component API available in that host, resolves the newly added component, and sets the parsed parameter values. If the fixture contains keyframes, it creates them using the clip-relative time represented by the preset.

The host probe must not import or call `host/effects.jsx`. It must not enumerate speculative preset method names. It returns structured results for each requested operation and stops on an unsupported field before partially mutating the clip whenever that can be determined in advance.

### 4. Headless driver and evidence

The existing running TF agent CEP context is used only as a transport. Browser automation evaluates `window.__adobe_cep__.evalScript` in that context to load the standalone JSX probe and invoke it with the fixture representation. No production host registration, menu, panel, or visible control is added. A development-only driver at `tools/preset-feasibility/run-preset-feasibility.js` saves the structured response under a dedicated `.omo/evidence/preset-feasibility-<timestamp>/` directory.

Manual verification records Effect Controls before and after application. The evidence must show the selected scratch clip, effect identity, parameter values, and keyframes if the fixture contains them.

## Data flow

```text
Premiere-exported .prfpset
  -> offline parser
  -> explicit Preset IR
  -> preflight compatibility decision
  -> standalone JSX host probe
  -> selected scratch clip
  -> Effect Controls observation and evidence
```

## Safety boundaries

- Use a new scratch project, sequence, and test clip.
- Do not apply to a user production project.
- Read only the explicitly exported fixture path.
- Do not enable the hidden Effects feature.
- Do not change installer or public release assets.
- Do not claim success from mocks, static parsing alone, or a host call that reports success without an observable Effect Controls change.
- If Premiere exposes no reliable writable parameter identity for the selected built-in effect, stop and record the exact boundary instead of adding UI automation.

## Error model

The spike reports one of these terminal outcomes:

- `confirmed`: the real preset was reconstructed and observed correctly.
- `partial`: the effect was added but one or more represented values or keyframes could not be reproduced.
- `unsupported_preset_data`: required preset fields were opaque or unrecognized.
- `effect_unavailable`: the referenced effect could not be resolved in the live Premiere runtime.
- `host_write_unavailable`: the component exists but Premiere exposes no working write path for the required parameter.
- `invalid_test_surface`: no scratch project, sequence, or explicit selected clip was available.

## Test strategy

Implementation follows red-green-refactor.

1. Parser unit test using the real exported fixture: initially fails because no parser exists, then locks effect identity, parameter values, and keyframe data.
2. Compatibility test: unsupported required fields must prevent an apply attempt.
3. Host integration probe in real Premiere: applies to the scratch clip and returns structured per-operation results.
4. Manual QA: Effect Controls visually and numerically matches the fixture expectation.

Existing Effects tests are not accepted as coverage because they replace the disabled feature flag and use simulated QE objects.

## Expansion gate

Only after the simple-preset proof is `confirmed` should a separate design expand coverage in this order:

1. one keyframed built-in effect;
2. a multi-effect preset;
3. Motion/Opacity intrinsic components;
4. Scale, Anchor To In Point, and Anchor To Out Point timing modes;
5. Lumetri and installed third-party plug-in presets;
6. optional native UI automation fallback for unsupported cases.

No production UI work begins until the feasibility artifact is confirmed and the supported subset is explicitly chosen.
