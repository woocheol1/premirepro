# Wave 1 — Official media pipeline guidance

## Sources and findings

- [web.dev image performance](https://web.dev/learn/performance/image-performance): defer offscreen images, use appropriately sized sources, and treat decode hints as hints.
- [WHATWG media](https://html.spec.whatwg.org/dev/media.html) and [web.dev video performance](https://web.dev/learn/performance/video-performance): use posters and `preload=none`/`metadata` according to the interaction.
- [Chrome efficient animated content](https://developer.chrome.com/docs/lighthouse/performance/efficient-animated-content): video formats are generally more efficient than animated GIF.
- [MDN revokeObjectURL](https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static): release object URLs after use.
- [MDN OffscreenCanvas 2D](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvasRenderingContext2D): worker-side thumbnail work is possible where supported.
- [FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html): `thumbnail`, `scale`, and related filters can precompute small poster assets.

## EXPAND

- Test target CEP support for video lazy loading and OffscreenCanvas.
- Instrument long tasks, FPS, memory, network, and tune visibility margin/concurrency.
- Verify canvas CORS behavior for any remote media source.
