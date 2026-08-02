# Wave 1: Official Documentation Evidence

## Premiere format support

- Adobe's current supported-file-formats page (updated 2026-01-21) lists `.ai` and `.eps` as Adobe Illustrator still-image formats.
- Adobe's current Illustrator import workflow (updated 2026-01-22) says an Illustrator still-image file can be imported directly into a Premiere project.
- That workflow says Premiere rasterizes Illustrator paths to pixels, anti-aliases them, converts transparent areas to alpha, uses Illustrator crop marks for dimensions, merges Illustrator layers, and supports Edit Original.
- PDF is absent from the current Premiere supported-format list and from the documented still-image import workflow.

## Illustrator file structure

- Adobe Illustrator documentation explains that an `.ai` file can contain native PGF data plus a PDF representation when `Create PDF Compatible File` is enabled.
- Adobe says the embedded PDF representation improves compatibility with other Adobe applications.
- Premiere's own documentation does not state that PDF compatibility is a hard prerequisite, so applying an After Effects-specific rule to Premiere would be inference, not an official Premiere guarantee.

## API boundary

- Legacy `Project.importFiles(filePaths, suppressUI, targetBin, importAsNumberedStills)` accepts path strings and returns success/failure; it does not document extension-specific allowances.
- Adobe's PProPanel sample passes original filesystem paths to `app.project.importFiles(...)` and then inserts the resulting `ProjectItem`; it contains no AI/PDF conversion or `sourcePath` convention.
- The official sample therefore demonstrates the transport, not that every extension is supported.

## Primary sources

- https://helpx.adobe.com/uk/premiere/desktop/organize-media/import-files/supported-file-formats.html
- https://helpx.adobe.com/uk/premiere/desktop/organize-media/import-files/import-photoshop-and-illustrator-files.html
- https://helpx.adobe.com/in/illustrator/kb/optimize-native-pdf-file-sizes.html
- https://helpx.adobe.com/uk/illustrator/using/saving-artwork.html
- https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L444-L466

## Expansion lead

Counter-search current Adobe documentation for any Premiere PDF import path and for explicit non-PDF-compatible AI behavior.
