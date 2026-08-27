# Wave 1: 25/26 regressions

- Premiere 26.0 reset custom Transform easing after value changes; Adobe confirmed fix in 26.2.
- 25.6 beta/26.0 mask-path edits often appeared static because the redesigned UI defaulted to Clip mode; Frame mode records per-frame edits.
- Object Mask tracking had initialization, multicam, short-clip, write, and export failures across early 26.x builds, with several fixes in 26.0.2/26.3.
- Sources: https://community.adobe.com/bug-reports-728/in-the-new-version-26-the-transform-effect-keyframes-reset-when-adjusting-values-1552624 ; https://community.adobe.com/bug-reports-733/mask-path-keyframes-not-animating-in-premiere-pro-beta-v25-6-0-906758/index1.html ; https://helpx.adobe.com/premiere/desktop/troubleshooting/limitations-and-known-issues/known-and-fixed-issues.html
- EXPAND: stable fix status for Clip/Frame semantics; separate API writes from UI regressions; nested/multicam matrix.

