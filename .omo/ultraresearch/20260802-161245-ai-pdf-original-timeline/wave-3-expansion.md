# Wave 3 Expansion Findings

## First-class PDF feasibility

- Adobe positions the Premiere C++ SDK as the low-level surface for adding new file formats and codecs.
- The standard importer architecture can read a source file from disk and provide still/video frames to Premiere; the guide distinguishes resolution-dependent `imGetSourceVideo` from resolution-independent `imImportImage`.
- Therefore a native PDF importer could, in principle, register `.pdf`, keep the disk file as the ProjectItem's media source, and rasterize a selected page for frames.
- No Adobe PDF importer or PDF-specific sample exists. PDF parsing, page selection, color/alpha, caching, duration semantics, licensing, Windows/macOS native builds, signing, and host-version regression testing would all be product work.
- UXP/CEP alone cannot register that media importer.

## Truthful source/proxy semantics

- The present host imports only the derived PNG and returns that PNG path.
- The status formatter displays the imported result name/time/track without identifying it as a proxy.
- `sourcePath` is metadata that stops at the CEP-to-host boundary; it neither creates a ProjectItem nor links the original.
- The PNG is placed in the precomputed `TFagent/AI` or `TFagent/PDF` bin, because `targetBinPath` is computed from the source extension before the path/extension fields are replaced. The bin label does not change the underlying media identity.
- A truthful derivative UI must say `Rendered proxy inserted (source: …)` and return both paths. It must not say the PDF or AI original is the timeline item.

## Official indirect PDF workflows

- PDF -> Photoshop -> PSD -> Premiere: the PDF page is opened/rasterized or nested as a Smart Object; Premiere links to PSD, not PDF.
- PDF -> Illustrator -> AI -> Premiere: Illustrator can place/link a PDF page; Premiere's ProjectItem is AI and Premiere rasterizes it, though Edit Original opens Illustrator.
- PDF/AI/PSD -> After Effects -> Dynamic Link: Premiere links to an AEP composition, not PDF.
- Adobe Media Encoder creates rendered output media and no editable PDF link.

## Local empirical facts

- `D:\Motion Bro\1.프리미어\@AI\IT_tid305t002837.ai` exists, is 2,370,298 bytes, and starts with `%PDF-1.4`, indicating an embedded PDF-compatible representation.
- Adobe Premiere Pro 2025 was running during the research.
- No live import was invoked, so the open user project was not modified. The exact file's native-import behavior remains an unexecuted empirical check, while current Adobe docs support the general AI path.

Sources:

- https://developer.adobe.com/premiere-pro/
- https://ppro-plugins.docsforadobe.dev/importers/importers/
- https://ppro-plugins.docsforadobe.dev/importers/getting-started/
- https://helpx.adobe.com/uk/premiere/desktop/organize-media/import-files/import-photoshop-and-illustrator-files.html
- https://helpx.adobe.com/photoshop/using/placing-files.html
- https://helpx.adobe.com/illustrator/desktop/add-and-import-files/import-other-file-types/adobe-pdf-placement-options.html
- https://helpx.adobe.com/after-effects/desktop/work-with-other-applications/work-with-dynamic-link/dynamic-link-effects.html

## Expansion result

No remaining lead changes the recommended split: import original AI; treat PDF as an explicitly derived workflow unless a native importer is commissioned.
