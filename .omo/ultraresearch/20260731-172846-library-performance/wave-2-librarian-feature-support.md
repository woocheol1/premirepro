# Wave 2 — Chromium 88/99 feature support

- IntersectionObserver, `content-visibility`, image lazy loading, `img.decode()`, createImageBitmap, OffscreenCanvas, requestIdleCallback, long-task PerformanceObserver, and AbortController exist in the target-era Chromium with feature detection.
- `contain-intrinsic-size` is unsafe to assume on Chromium 88; gate it with `CSS.supports`.
- Native `video loading=lazy` is not available in Chromium 88/99; use IntersectionObserver-driven `src`/`preload`.
- requestIdleCallback needs a timeout and `setTimeout` fallback.

## EXPAND

none — the proposed API matrix and Chromium 88/99 caveats were covered.
