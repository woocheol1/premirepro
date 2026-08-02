# Original AI/PDF Timeline Insertion: Research Synthesis

## Verdict

The implementation must split AI and PDF instead of treating them as one design-preview format.

| Format | Can the original file be the Premiere ProjectItem/timeline source? | Recommended TF Agent behavior |
|---|---|---|
| `.ai` | Yes. Adobe documents direct Illustrator still-image import. Premiere rasterizes it for display but retains the Illustrator source and supports Edit Original. | Send the original `.ai` path to Premiere; use the generated PNG only for the Library card preview. |
| `.pdf` | Not through Premiere's currently documented native importers. PDF is absent from the current supported-format list and no Premiere PDF import workflow exists. | Do not claim the PDF original was inserted. Offer an explicitly labeled rendered-page workflow, or build a native C++ PDF importer if first-class PDF media is a hard requirement. |

## What the current code actually does

1. `libraryTimelinePayload` initially creates a payload from the original path and computes `TFagent/<SOURCE EXTENSION>`.
2. For both AI and PDF, `libraryDesignTimelinePayload` replaces `payload.path`, name, type, and extension with a cached PNG. It leaves the original only in `sourcePath`/`sourceExtension`.
3. `host/index.jsx` imports only `payload.path` with `project.importFiles` and inserts the returned ProjectItem.
4. The host never consumes `sourcePath`; its result returns the PNG path. The UI reports the result without an original/proxy distinction.

Consequently, the timeline and ProjectItem are currently PNG-backed. The original AI/PDF is not imported or linked. The item may sit under `TFagent/AI` or `TFagent/PDF` because the bin was computed before conversion, but that bin name does not make the item original media.

Relevant local contracts:

- `client/index.js:4300-4311`
- `client/index.js:12658-12710`
- `client/index.js:15247-15275`
- `client/index.js:15314-15321`
- `host/index.jsx:5299-5349`
- `host/index.jsx:5592-5700`
- `tests/panel-regressions.test.js:2515-2542`

## Adobe documentation findings

Adobe's current supported-format table lists `AI, EPS` as Illustrator still-image formats and does not list PDF. Adobe's Illustrator-import guide explicitly says Premiere can directly import an Illustrator still image, converts path art to pixels, preserves transparent areas as alpha, uses crop marks for rasterized dimensions, merges Illustrator layers, and supports Edit Original.

This distinction matters: `rasterized by Premiere` is not the same as `replace the original with a temporary PNG before import`. In the documented AI workflow, the ProjectItem remains backed by the `.ai` file even though Premiere renders pixels for the sequence.

Premiere's documentation does not state that `Create PDF Compatible File` is mandatory. Illustrator recommends that option for compatibility with other Adobe applications, but an app-specific requirement from After Effects or InDesign cannot be asserted for Premiere. The user's sampled AI file starts with `%PDF-1.4`, so it does contain a PDF-compatible representation.

Primary sources:

- [Premiere supported file formats](https://helpx.adobe.com/premiere/desktop/organize-media/import-files/supported-file-formats.html)
- [Import Photoshop and Illustrator files in Premiere](https://helpx.adobe.com/uk/premiere/desktop/organize-media/import-files/import-photoshop-and-illustrator-files.html)
- [Illustrator: Create PDF Compatible File](https://helpx.adobe.com/uk/illustrator/using/saving-artwork.html)

## API findings

Both legacy CEP/ExtendScript and current UXP expose `Project.importFiles`; the newer UXP method is asynchronous and available since Premiere 25.6. Neither API grants extra format support. They pass filesystem paths to Premiere, whose media importers decide whether the file is accepted. Timeline insertion is a separate operation on the resulting ProjectItem.

Adobe's official PProPanel sample follows that model: it imports original filesystem paths, locates the ProjectItem, and inserts it. It has no AI/PDF proxy convention.

Sources:

- [Current UXP Project.importFiles reference](https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/project)
- [Adobe PProPanel importFiles sample at pinned SHA](https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L444-L466)
- [Adobe PProPanel timeline insertion sample](https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L1660-L1679)
- [Legacy scripting reference: Project.importFiles](https://ppro-scripting.docsforadobe.dev/general/project/#projectimportfiles) (community-maintained reference)

## Recommended implementation contract

### AI

- Keep PDF.js/PNG generation only for thumbnail preview.
- In `addLibraryAssetToTimeline`, do not call `libraryDesignTimelinePayload` for `.ai`.
- Preserve the original AI `path`, name, extension, media type, and `TFagent/AI` target bin.
- Let the existing host call `project.importFiles([originalAiPath], ...)`, verify the returned ProjectItem, and insert it.
- Update the regression test so AI asserts original-path handoff while PDF asserts rendered-page handoff.
- On a genuine native import failure, show the Premiere import error. Do not silently substitute a proxy under an “original” label.

### PDF

Choose one of these truthful contracts:

1. **Practical default:** rename the action/result to `PDF 첫 페이지 렌더본 추가`; insert PNG and return/display both `sourcePath` and `proxyPath`.
2. **Editable intermediary:** place/link the PDF in Illustrator or Photoshop, then import AI/PSD; the Premiere source is AI/PSD, not PDF.
3. **Strict original requirement:** build and distribute a native C++ standard importer for PDF. Adobe documents C++ importers as the surface for new formats, but provides no PDF implementation. This is a separate native product with PDF rendering, page semantics, licensing, signing/notarization, and host-version maintenance.

Sources:

- [Adobe Premiere developer surfaces](https://developer.adobe.com/premiere-pro/)
- [Premiere C++ importer architecture](https://ppro-plugins.docsforadobe.dev/importers/importers/) (community-maintained SDK guide)
- [C++ importer frame APIs](https://ppro-plugins.docsforadobe.dev/importers/getting-started/) (community-maintained SDK guide)
- [After Effects PDF support is product-specific](https://helpx.adobe.com/after-effects/desktop/get-started/supported-file-formats/supported-file-formats.html)

## Confidence and limitations

- AI direct-original support: high confidence, supported by current Adobe Premiere documentation and the existing generic host path.
- PDF native support absence: high confidence for the current documented product contract, based on the authoritative format table, Help index, and 12+ counter-searches. This is not a claim about every historical build or third-party importer.
- The exact sampled AI file was not imported during research because Premiere had an open process and a live test would modify user state. Its `%PDF-1.4` header was verified read-only.
- No application source code was changed during this research; only this `.omo/ultraresearch` journal was created.
