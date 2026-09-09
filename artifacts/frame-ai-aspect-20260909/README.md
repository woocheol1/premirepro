# Frame AI ratio and concurrency evidence

2026-09-09. Source change only; no installer or installed CEP payload was rebuilt or updated.

- Landscape 16:9 and portrait 9:16 selection controls both preview canvases and single/batch generation prompts, including legacy fallback. YouTube thumbnail requests remain landscape.
- Source and output previews use contained images with definite positioning; canvas width is bounded to a 58vh height budget so portraits remain visible.
- Candidate authorization failure now rejects instead of entering successful results as null.
- Real Chrome: 375/768/1280 px, both ratios, full top/bottom portrait fixture, count-toggle enablement and busy-state locking passed. See browser-evidence.json and six PNGs. Browser licensing and media are isolated QA fixtures; no live licensing behavior changed.
- 20 targeted Frame AI/image-generation tests pass (including 13 focused ratio/concurrency/layout tests). Deferred adapter tests confirm 2/3 starts before completion, unique paths under a frozen timestamp, ordered selection, partial/all failure handling and per-candidate 9:16 propagation.
- Combined suite: 101/102 passed; unrelated auto-edit inventory extraction assertion uses LF-only matching against CRLF source (readTimelineInventory is present). Recorded unchanged assertion failure in combined-tests.log. The auto-edit HTML assertion was scoped to autoEditDetail, avoiding accidental inspection of the new Frame AI select.
- No actual remote image generation or Premiere timeline insertion was executed. Exact AI-produced pixel dimensions are unverified; tests establish requested ratio, UI behavior and local concurrency scheduling, not server execution overlap.
- Reproduce browser QA with node artifacts/frame-ai-aspect-20260909/browser-qa.cjs from repository root; requires existing Chrome and Playwright under the canonical global gstack skills root.
