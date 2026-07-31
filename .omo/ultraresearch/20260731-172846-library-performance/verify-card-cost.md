# Verification — card construction and media queue cost

Verdict: **CONFIRMED**

- Exact current `client/index.js` functions executed under Node 24.18.0 with a counting DOM shim.
- Source SHA-256: `6B6982EA6B622D3CF1418C02F96A0576AFBA829E2A18F1398D58428A88C66A1E`.

Representative 120-card mix (24 each folder, PNG, GIF, MP4, MOGRT):

- 1,562 immediate element constructions;
- 696 `addEventListener` registrations;
- 24 eager GIF `Image` loads;
- 24 video and 24 MOGRT queued jobs;
- one video capture and one MOGRT resolution start immediately.

All-video worst ordinary page:

- 2,160 card elements plus 240 transient video/canvas elements;
- up to 120 poster images;
- 960 card listeners plus 360 media handler-property assignments;
- up to 600 seek/draw/encode attempts;
- 240 thumbnail-cache writes.

These are executed/source-bounded construction counts, not browser timing estimates. Live CEP heap/decode timing remains a host verification gap.
