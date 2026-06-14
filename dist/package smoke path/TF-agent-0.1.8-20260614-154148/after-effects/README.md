# TF Typo Motion MOGRT Generator

This folder contains an After Effects script that creates editable typography motion templates for Premiere Pro and TF agent.

## Files

- `typomotion-mogrt-generator.jsx` — After Effects script. Run it from After Effects to generate Essential Graphics-ready comps.

## What It Creates

The script creates a project folder named `TF Typo Motion Pack` and adds typography comps named with the `TF_Typo_` prefix. Each comp is 1920x1080, 30 fps, and 5 seconds long.

Preset families:

- Keyword Pop
- Shorts Punch
- Lower Third
- Big Word Hit
- Typewriter
- Mask Reveal
- Line Swipe
- Number Price
- Warning Banner
- Letter Bounce
- Glitch Shake
- Speech Bubble

## Install

You can run the script directly without installing it:

1. Open After Effects.
2. Choose `File > Scripts > Run Script File...`.
3. Select `typomotion-mogrt-generator.jsx`.

Optional permanent install:

1. Copy `typomotion-mogrt-generator.jsx` into the After Effects `Scripts` folder for your installed AE version.
2. Restart After Effects.
3. Run it from `File > Scripts`.

Use the After Effects application folder or Adobe's user scripts folder for your machine. Do not hard-code a user profile path when sharing this script.

## Run

The script opens a small dialog.

- `Random presets and options` creates varied presets, colors, text, font scale, animation strength, and timing values.
- `Count` controls how many comps to create in one run.
- `Preset` is used when random mode is off.
- `Try automatic export to .mogrt` attempts to export generated comps to a selected folder.

The script never deletes existing project items. If a name already exists, it appends a suffix.

## Editable MOGRT Controls

The generated comps attempt to expose these controls in Essential Graphics:

- Main Text
- Sub Text
- Main Color
- Accent Color
- Background Color
- Background Opacity
- Font Size
- Position Offset
- Animation Strength
- Box On/Off
- Alignment
- In/Out Speed

After export, Premiere Pro users can edit the exposed controls in the Essential Graphics workflow. TF agent can later connect the MOGRT folder through the library and reuse the files on the timeline.

## Export Motion Graphics Template

Automatic export uses After Effects scripting APIs when available:

- `canAddToMotionGraphicsTemplate()`
- `addToMotionGraphicsTemplateAs()`
- `exportAsMotionGraphicsTemplate()`

Automatic export depends on the After Effects version and local project state. Some versions return false or fail even after creating valid Essential Graphics controls. If automatic export fails, the comps are still prepared for manual export.

Manual export flow:

1. Open a generated `TF_Typo_...` comp.
2. Open the Essential Graphics panel.
3. Confirm the editable controls are visible.
4. Click `Export Motion Graphics Template`.
5. Save the `.mogrt` file to a folder you will connect in TF agent.

## TF agent Reuse

Recommended folder layout:

```text
MOGRT_LIBRARY/
  typography/
    TF_Typo_KeywordPop_001.mogrt
    TF_Typo_LowerThird_001.mogrt
    TF_Typo_WarningBanner_001.mogrt
```

In TF agent, connect that folder through the library/media asset flow, filter for `.mogrt`, then add the selected template to the Premiere timeline.

## Troubleshooting

- If no editable controls appear, check whether the After Effects version supports adding that property type to Essential Graphics.
- If automatic export fails, use the manual `Export Motion Graphics Template` flow.
- If Premiere shows blank controls, save the AE project and export again manually.
- If Korean text uses an unexpected font, change the font in After Effects before export. The script avoids a hard dependency on a specific font.
- If a template is too large or slow in Premiere, reduce the generated count and avoid stacking many MOGRT instances at once.

## Limitations

- The script creates editable template comps. It does not modify existing MOGRT files.
- Automatic export is best-effort because After Effects version behavior varies.
- Only properties exposed through Essential Graphics are editable in Premiere.
- Internal AE layer structure and animation design are not editable from Premiere unless exposed as controls.
