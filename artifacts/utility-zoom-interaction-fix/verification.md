# Zoom interaction repair

Adobe CEP log observations: the same selected video clip is reported repeatedly with start 6.26666666666667, end 8.25, sequence 1920x1080 at 60 fps, and source 2560x1440. Both seek and apply reject that snapshot. Identifiers and indices stay unchanged in those requests. A regression using original start 376/60 and the Adobe-rounded snapshot reproduces the rejection. Strict numeric equality was the cause; finite time values now allow less than 0.1 microsecond of serialization error, while a one-frame trim change still rejects. Frame-rate comparison uses the same rounding tolerance.

Protected pan now raises scale to preserve the requested center, up to 200%; only beyond that coverage limit does position clamp. Existing explicit scale preset normalization is unchanged. The stage cannot flex-shrink when help/status text changes, and the sequence reference size is independent of source resolution and draft scale. Selection refresh, frame capture, and apply are above the preview.

Regression logs: red.log and green.log; 73 tests passed. Real Chrome QA with test-only Adobe responses passed at 375/768/1280px: protected pointer movement from minimum fill, automatic enlargement, upper-right numeric placement, stable frame bounds, toolbar order, resize handles, seek, apply dispatch, portrait proportions, and no overflow/page errors. Screenshots and browser-qa.json are adjacent. This is browser UI verification and host VM regression, not a live Adobe render result.

Six installed files were backed up under installed-before and replaced, with both pre-copy and post-copy SHA256 checks against deploy-manifest.json. No project/timeline edits or public installer release were performed. The user must reload the CEP panel for the patched files to execute.
