# Wave 1: Adobe Premiere 26 masking

## Findings

- Official workflow/source: https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/track-masks.html
- Premiere 26 moves Object/Ellipse/Rectangle/Pen mask tools into the Toolbar. Tracker controls cover one-frame and range tracking in both directions.
- AI Object Mask is distinct from regular vector shape masks, downloads models on first use, and stores object-mask data beside the project in `<Project Name> Masks`.
- Product-relevant correction: Mask To Motion does not support Object Mask. Its input is the regular tracked vector mask even though the UI overhaul arrived with Premiere 26.
- Mask tracker settings can include Position, Scale, Rotation, Perspective; the video visually confirms these in the wrench menu.
- 26.x mask defects/limits include object-mask external data, Team Project Smooth-mask restrictions, short-clip/write failures, Windows ARM lag, and prior Media Encoder omissions. These concern Object Mask unless a regular-mask issue is explicitly named.

## EXPAND

- Verify exact 26.0/26.0.1/26.0.2/26.1/26.2/26.3 build numbers from Adobe release-note sections; the current page mixes LTS and current-release headings.
- Check the full Adobe technical-requirements page for any Object Mask-specific GPU/CPU/model constraints beyond general Premiere requirements.
- Investigate Adobe’s “Object Mask Updates” beta announcement for mask-offline notifications and any changed external-folder behavior: https://community.adobe.com/announcements-732/new-updates-coming-to-object-mask-1636788
- Reconcile the Object Mask help page’s “beta” URL/title with release notes and staff confirmation that the feature shipped in 26.0.
- Test/confirm the short-clip (<4 frames), Windows ARM freeze, Team Project Smooth-mask loss, NAS/external-project-folder, and Media Encoder export issues against the latest 26.3 patch notes.

