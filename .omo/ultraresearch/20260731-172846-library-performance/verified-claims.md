# Verified Claims

- CEP host Chromium versions vary materially; all modern APIs must be feature-detected.
- Native video lazy loading cannot be relied on in Chromium 88/99.
- Virtualization plus stable placeholders and bounded overscan is the mature implementation pattern.
- Adobe's named CEPHtmlEngine high-CPU support article is not a generic extension optimization prescription.
- Executed benchmark confirms the current sync filesystem pattern blocks the event loop.
- Executed benchmark refutes filtering/indexing as a primary bottleneck at the 1,200-asset cap.
- Executed instrumentation confirms high per-page DOM/listener/media-job construction.
