# Wave 1: Existing input and playback seams

## Key findings

- The Library already selects a folder, scans assets, normalizes path/name/ext/kind metadata, hydrates video thumbnails, plays hover previews, and renders a selected-video preview.
- Single/multiple file selection is the main missing input mode; the existing bridge already accepts multi-file import arrays.
- Existing host actions import an asset into a managed bin and can insert/overwrite it on selected timeline tracks.
- Lowest-change seam: add a file-source input beside the existing Library directory input, normalize selected files into the current asset shape, and reuse card/inspector/import flows.

## Evidence

- client/index.html:826-928,2268-2281
- client/index.js:12414-12628,13006-13283,13751-13920,14970-15120,15778-16222
- host/index.jsx:6800-6885,6988-7003,7105-7165
- bridge/server.js:1355-1375

## EXPAND

- LEAD: reuse Library source controls, canonical asset shape, selected preview, and host import/timeline actions - WHY: minimal architectural change - ANGLE: synthesis/implementation plan.

