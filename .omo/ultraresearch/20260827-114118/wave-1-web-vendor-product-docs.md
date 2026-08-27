# Wave 1: Vendor product/docs

## Findings

- Primary sources: https://lucamotive.com/en/products/mask-to-motion/ · https://lucamotive.com/en/products/mask-to-motion/manual/ · https://lucamotive.com/en/support/faq/
- Requires Premiere Pro 26.0+, Windows/macOS. It converts Premiere's regular mask tracking into Motion/Transform/Corner Pin keyframes.
- Supported input masks: Ellipse, Rectangle, Pen. Object Mask is explicitly unsupported.
- Workflow: save project → select tracked source clip → Import Mask → select mask when multiple exist → select target clip → select Applied Items → Convert to Motion.
- Operational warnings: do not move/retime tracked clip after import; target-range keyframes are removed; target duration should match; anchor point often needs adjustment.
- Price observed 2026-08-27: US$19.99 one-time Adobe Marketplace purchase. Speed claims lack benchmark methodology.

## EXPAND

- LEAD: Korean `/kr` product/manual/FAQ — WHY: direct browser fetch blocked — ANGLE: retry with a normal browser or inspect hreflang/source.
- LEAD: Adobe Marketplace listing — WHY: may expose package version, release date, metadata, and reviews — ANGLE: follow the Adobe link from the product page.
- LEAD: Changelog/release notes — WHY: no indexed first-party history found — ANGLE: inspect robots/sitemap/static assets or Adobe listing update metadata.

