# AE Agent Implementation Guide

## Source References

- Adobe Help: parenting makes child transforms relative to the parent, null objects are useful controllers, and a layer can have only one parent.
  https://helpx.adobe.com/ca/after-effects/using/layer-properties.html
- Adobe Learn: parenting multiple layers is the standard way to build a hierarchy for grouped animation.
  https://www.adobe.com/learn/after-effects/web/animating-with-parenting
- After Effects Scripting Guide: `app.beginUndoGroup()` groups script changes into one undo step.
  https://ae-scripting.docsforadobe.dev/general/application/
- After Effects Scripting Guide: shape layers are created with `LayerCollection.addShape()` and can be accessed by index or name.
  https://ae-scripting.docsforadobe.dev/layer/shapelayer/
- After Effects Scripting Guide: `Property.setValueAtTime()` sets keyframes by seconds and property-appropriate values.
  https://ae-scripting.docsforadobe.dev/property/property/
- After Effects Scripting Guide: `PropertyGroup.addProperty()` accepts effect display names and match names; match names are preferred for localization-safe scripts.
  https://ae-scripting.docsforadobe.dev/property/propertygroup/
- After Effects Scripting Guide: first-party effect match names include `ADBE Gaussian Blur 2`, `ADBE Glo2`, `ADBE Drop Shadow`, `ADBE Fill`, and Expression Controls.
  https://ae-scripting.docsforadobe.dev/matchnames/effects/firstparty/
- Adobe Help: shape paths are made from vertices and segments; Bezier shape paths are vertex-based rather than footage-based.
  https://helpx.adobe.com/after-effects/using/overview-shape-layers-paths-vector.html
- After Effects Scripting Guide: `Shape.vertices`, `Shape.inTangents`, and `Shape.outTangents` are matching point arrays, so generated path shapes must never start from empty vertex arrays.
  https://ae-scripting.docsforadobe.dev/other/shape/
- Adobe Help: Expression Controls are useful on null layers as shared sliders, colors, points, checkboxes, angles, dropdowns, and layer references.
  https://helpx.adobe.com/after-effects/using/expression-controls.html

## Agent Action Rules

- The panel has two distinct modes. Chat mode is a read-only project analyst: it uses the full project context to discuss compositions, layers, sources, text, effects, parenting, timing, and risks. Agent mode is the only mode that should produce executable actions and change the AE project.
- Use `createComp` when the user asks for a new composition. Use `setCompSettings` when the user asks to change composition width, height, duration, frame rate, pixel aspect, background color, work area, display start time, or name.
- Create before targeting. Any `setParent`, `setLayerTransform`, `addEffect`, or `setKeyframes` action must target a layer that already exists in the current AE context or was created earlier in the same action list.
- Be explicit across compositions. Actions apply to the active composition unless `comp` or `compName` is provided; when a request names another composition, include its exact context name.
- Use stable names. Creation actions should set `name`; follow-up actions should target that exact name in `layer`.
- Prefer null rigs for grouped motion. Create a named null, create visible child layers, set child transforms, parent children to the null, then animate the null for whole-object movement.
- Keep transforms AE-shaped. Use position and anchor point as `[x,y]`, scale as `[x,y]` for 2D layers, and rotation/opacity as numbers or one-item arrays.
- Prefer match-name-safe effects. Use the allowlisted built-in effects in `host/index.jsx`; include common settings in `settings`, but avoid heavy stacked effects unless requested.
- Keep keyframes sparse and intentional. Use `keyframes: [{ time, value }]` for most work; use matching first/last keyframes for loops.

## Built-In Skills

The bridge exposes `GET /api/skills`. The client shows these in the Skills panel and also accepts slash commands:

- `/character-rig`
- `/kinetic-text`
- `/logo-reveal`
- `/lower-third`
- `/motion-bg`
- `/effect-polish`

If no slash command is provided, the bridge scores prompt keywords and injects the most relevant skill guidance automatically.
