# Expansion Log

## Phase 0

- Core question: Why does the TF agent Library tab stutter or freeze when it renders a large folder and mixed-media catalog, and which evidence-backed optimizations should be implemented first?
- Axis 1 — current scan/data pipeline: filesystem traversal, sorting, filtering, pagination, metadata work, and synchronous main-thread operations.
- Axis 2 — current rendering/media pipeline: DOM volume, image decoding, GIF/video/MOGRT preview preparation, event listeners, rerenders, and cache behavior.
- Axis 3 — Chromium platform guidance: lazy loading, decoding, scheduling, DOM virtualization, containment, and visibility primitives from official documentation.
- Axis 4 — Adobe CEP constraints: embedded Chromium/CEF versioning, Node integration, panel lifecycle, and compatibility limits.
- Axis 5 — real-world implementations: virtualized file/media grids and thumbnail pipelines in mature open-source applications.
- Axis 6 — empirical verification: count expensive operations in the current implementation and benchmark representative rendering/scheduling strategies.
- Codebase relevant: yes.
- External research: yes.
- Browser-only territory: yes, for dynamic or blocked official pages.
- Verification likely: yes.
- Requested report: cited research synthesis and recommendations.

## Wave 1

- Seven independent lanes opened simultaneously: two codebase, three official/external documentation, one dynamic browsing, and one open-source repository deep dive.
- New leads opened for Wave 2:
  - startup auto-refresh duplication;
  - missing MOGRT generation cancellation;
  - actual CEP manifest/runtime feature baseline;
  - synchronous filesystem throughput and UI blocking;
  - blocked Adobe CEPHtmlEngine high-CPU guidance;
  - Immich timeline jump-scroll implementation;
  - PhotoPrism shared virtualization helpers;
  - target-runtime support for media lazy loading and worker canvas.

## Wave 2

- Seven expansion lanes completed.
- Closed: startup sequence, Chromium feature support, Adobe high-CPU guidance, Immich timeline, PhotoPrism shared views.
- New unchecked leads for Wave 3:
  - unified MOGRT invalidation across source changes;
  - MOGRT manifest/path validation;
  - live host capability-probe design;
  - empirical synchronous scan/event-loop measurement.

## Wave 3

- MOGRT integrity and capability-probe design lanes closed the remaining code/design leads.
- Three executed verification lanes confirmed scan blocking and high card/media construction cost, and refuted filtering as a primary bottleneck.
- Remaining live-host questions require running a developer probe inside actual Premiere/CEP versions; recorded as a verification gap rather than an unchecked research lead.
- Convergence reached: all research leads are investigated, closed, refuted, or explicitly bounded to unavailable live-host execution.
