# Wave 1 — Chromium and web-platform official guidance

## Sources and findings

- [web.dev virtualization](https://web.dev/articles/virtualize-long-lists-react-window): windowing bounds mounted DOM; infinite loading alone still accumulates nodes.
- [web.dev content visibility](https://web.dev/articles/content-visibility): `content-visibility:auto` can skip offscreen rendering but needs intrinsic sizing to avoid layout collapse.
- [MDN IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API): asynchronous visibility observation avoids scroll polling.
- [MDN lazy loading](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Lazy_loading): browser controls thresholds; page `load` does not imply lazy resources loaded.
- [MDN image decode](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode): explicit decode readiness is preferable to assuming paint readiness.
- [web.dev DOM size](https://web.dev/articles/dom-size-and-interactivity): large DOM increases memory, style recalculation, and interaction cost.

## EXPAND

none — primary official pages covered; scheduler/requestIdleCallback guidance remains version-sensitive and should be feature-detected.
