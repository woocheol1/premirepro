# Wave 2 — Actual runtime baseline

- `CSXS/manifest.xml` targets CSXS 9, Premiere `[14.0,99.9]`, enables Node and mixed context.
- Raw ES5-style client code is packaged without transpilation or a browser compatibility test layer.
- IntersectionObserver, decode, createImageBitmap, OffscreenCanvas, requestIdleCallback, and content visibility are not currently used.
- Every enhancement must be ES5 syntax plus feature detection and an eager/main-thread fallback.

## EXPAND

- LEAD: exact API support across the broad Premiere host range is unverified — WHY: host versions bundle different CEF engines — ANGLE: run an ES5 capability probe in live Premiere versions.
