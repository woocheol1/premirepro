# Wave 1 — OSS virtual media repositories

## Pinned implementations

- PhotoPrism `7b668f0eb67f9120c033e28496bf2a55151d3bf3`:
  - [visibility-range helper](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/common/virtualization-tools.js#L1-L52)
  - [cards virtualization and placeholders](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/component/photo/view/cards.vue#L344-L407)
  - [bounded model cache and adjacent prefetch](https://github.com/photoprism/photoprism/blob/7b668f0eb67f9120c033e28496bf2a55151d3bf3/frontend/src/model/photo.js#L1388-L1443)
- Immich `fe5c8ed0fb80a741a12338b6e14dede5d5add457`:
  - [adaptive image quality loader and teardown](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/lib/utils/adaptive-image-loader.svelte.ts#L34-L165)
  - [destroy-safe image loader](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/lib/actions/image-loader.svelte.ts#L3-L22)
  - [service-worker thumbnail routing](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/service-worker/index.ts#L8-L31)
- PhotoView `517072890629c20ff9a0484703833799a70eed7a` was less transferable because its strongest caching paths are server-side/framework-heavy.

## Transferable patterns

- Keep placeholders for offscreen items and maintain a bounded visible range with modest overscan.
- Start low-quality thumbnails first; trigger higher quality only on visibility/interaction.
- Every async load owns a destroy/cancel callback and ignores stale completion.
- Use bounded keyed caches and opportunistic adjacent prefetch.
- Jump scrolling and stale requests are known failure modes; correctness must accompany virtualization.

## EXPAND

- Immich timeline may contain a separate virtual-scroll implementation.
- PhotoPrism mosaic/list views may share additional virtualization helpers.
- React Photo Album clone was incomplete and is not cited.
