# Wave 2 Expansion Findings

## PDF counter-search

- The current Adobe Premiere supported-formats table lists Illustrator (`AI`, `EPS`) and other still-image formats, but contains no `PDF` entry.
- The Premiere Help import index documents still images, image sequences, Photoshop/Illustrator, and the supported-format table; it provides no PDF import workflow.
- More than 12 targeted Adobe searches found no current Premiere PDF import or PDF timeline documentation.
- Adobe does explicitly document PDF support in After Effects, where only the first page is imported and continuously rasterized, and in InDesign through Place. Those are product-specific features and do not establish Premiere support.
- Adobe Community advice to rasterize PDF pages to PNG is secondary evidence consistent with the official format table.

## AI compatibility counter-search

- Current Premiere documentation directly supports AI import as one rasterized still clip, with layers merged and crop marks controlling rasterized dimensions.
- Premiere documentation does not mention `Create PDF Compatible File`, and no authoritative Premiere-specific failure rule for its absence was found.
- Illustrator documentation recommends that option for compatibility with other Adobe applications, but an explicit InDesign requirement is not transferable to Premiere.
- Multi-artboard selection or automatic one-clip-per-artboard behavior is undocumented. Relying on it requires empirical testing; the documented safe control is crop marks and separately saved artboards.

## Current UXP API

- UXP `Project.importFiles(...)` is available since Premiere 25.6 and returns a `Promise<boolean>`.
- UXP adds asynchronous calls and action-based sequence editing, plus media-path and proxy APIs.
- Adobe's developer overview separates UXP automation from the C++ SDK used for low-level new file-format/codec support.
- No evidence indicates that UXP accepts a media format rejected by Premiere's importer.

## Repository downstream contract

- `sourcePath` and `sourceExtension` have no host consumer.
- Import/reuse identity and returned result paths are keyed solely by `payload.path`.
- Sending the original AI path would therefore create/reuse a real AI-backed ProjectItem and return that original path.
- Sending an original PDF path would surface `Premiere Pro could not import file: <path>` when `project.importFiles` returns false; no fallback is performed in the host.
- The smallest truthful split is AI direct-original, PDF explicitly rendered/converted.

Sources:

- https://helpx.adobe.com/premiere/desktop/organize-media/import-files/supported-file-formats.html
- https://helpx.adobe.com/uk/premiere/desktop/organize-media/import-files/import-photoshop-and-illustrator-files.html
- https://helpx.adobe.com/after-effects/desktop/get-started/supported-file-formats/supported-file-formats.html
- https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/project
- https://developer.adobe.com/premiere-pro/

## Expansion leads

1. Determine whether a C++ importer plug-in could make original PDF a supported Premiere ProjectItem.
2. Distinguish original-source preservation from truthful timeline-media identity in the current result UI.
3. Identify official indirect PDF workflows and whether any preserves the PDF itself as editable timeline media.
