# Wave 2 — PhotoPrism view expansion

- [Mosaic virtualization](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/component/photo/view/mosaic.vue#L182-L235) and [list virtualization](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/component/photo/view/list.vue#L218-L281) share one observer, sparse sentinels, persistent shells, and overscan.
- [ModelCache](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/model/model-cache.js#L94-L205) combines bounded LRU, request coalescing, expiry, eviction, and epoch rejection of stale responses.

## EXPAND

none — all requested views and cache paths were inspected in the pinned commit.
