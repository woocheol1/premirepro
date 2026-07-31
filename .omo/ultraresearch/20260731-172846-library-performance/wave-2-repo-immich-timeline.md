# Wave 2 — Immich timeline expansion

- [Timeline rendering](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/lib/components/timeline/Timeline.svelte#L628-L649) keeps absolute-positioned month skeletons and mounts only near-viewport months.
- [Cancelable month loading](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/lib/managers/timeline-manager/timeline-manager.svelte.ts#L359-L377) checks abort state before mutation.
- [Jump-scroll safeguards](https://github.com/immich-app/immich/blob/fe5c8ed0fb80a741a12338b6e14dede5d5add457/web/src/lib/components/timeline/Timeline.svelte#L128-L190) reconcile layout and target position.

## EXPAND

none — timeline virtualization, cancellation, overscan, jump scrolling, and linked issues were inspected.
