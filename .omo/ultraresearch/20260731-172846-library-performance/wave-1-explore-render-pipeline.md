# Wave 1 — Render and media pipeline

## Key findings

- `client/index.js:10130-10190` tears down and recreates up to 120 cards per page, then starts thumbnail/MOGRT hydration.
- Each card creates roughly 9–14 DOM nodes and 2–7 listeners depending on type; 120 cards therefore create hundreds of nodes and listeners per render.
- GIF posters decode the full local GIF into an intrinsic-size canvas with no dimension cap.
- Video thumbnail generation seeks as many as five timestamps, reads pixels for brightness, and stores JPEG data URLs indefinitely.
- MOGRT preview proxies persist on disk and in unbounded state; its async queue lacks generation cancellation.
- No virtualization, IntersectionObserver, cache eviction, or page-level visibility hydration exists.

## EXPAND

none — all scoped leads were investigated.
