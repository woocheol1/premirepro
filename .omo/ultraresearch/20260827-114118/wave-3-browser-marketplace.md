# Wave 3: Adobe Exchange rendered listing

## Findings

- URL: https://exchange.adobe.com/apps/cc/4c70ef27/mask-to-motion
- HTTP 200 returned a 1,272-byte SPA shell. Browser rendered Exchange chrome/footer but no product body; the route did not hydrate.
- Version, publish date, price, publisher, ratings/reviews, permissions and compatibility were not exposed on this surface.
- Screenshot: `assets/adobe-exchange-4c70ef27.png`.

## EXPAND

- CLOSED AS INACCESSIBLE: twelve extraction variants reached the same SPA shell; no login/purchase was attempted.
- No further structured product facts can be safely recorded.

