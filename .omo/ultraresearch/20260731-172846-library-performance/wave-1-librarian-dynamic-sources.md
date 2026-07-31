# Wave 1 — Dynamic sources and field reports

## Sources and findings

- [Chromium Anatomy of Jank](https://www.chromium.org/developers/how-tos/trace-event-profiling-tool/anatomy-of-jank/) confirms renderer-main work can block input and animation.
- [Chromium issue 40362695](https://issues.chromium.org/40362695) historically recorded image decode tasks causing janky fast scrolling.
- [Aalto image case study](https://aaltodoc.aalto.fi/server/api/core/bitstreams/38f99ec9-b4e7-4794-9fb5-d432eacd0047/content) measured main-thread `HTMLImageElement` decode and worker-pool behavior with `createImageBitmap`.
- [WebKit bug 263521](https://bugs.webkit.org/show_bug.cgi?id=263521) is cross-engine evidence that repeated offscreen lazy-image creation/removal can retain nodes and memory; it is not Chromium proof.
- Adobe Community blank-panel, disappearing-panel, and large-upload reload reports are anecdotal leads, not causal evidence.

## EXPAND

- Adobe's high-CPU CEPHtmlEngine page and some Chromium/Reddit pages were blocked and need browser escalation for exact extraction.
- No source directly proves synchronous Node `fs` is the root cause; verify it empirically in this project.
