# Wave 1: preservation formats

- Native `.prproj` has the highest Premiere fidelity. Productions preserve native projects but are an organizational layer, not a portable sequence asset.
- FCP7 XML, AAF, EDL and OTIO are interchange/fallback formats and lose Premiere-specific effects, routing, MOGRT, captions or metadata to varying degrees.
- Primary sources: https://helpx.adobe.com/premiere/desktop/collaborate-with-others/collaborate-using-productions/about-productions.html , https://helpx.adobe.com/premiere/desktop/render-and-export/export-files/export-a-project-as-a-final-cut-pro-xml-file.html , https://helpx.adobe.com/premiere/desktop/render-and-export/export-files/export-aaf-files.html , https://helpx.adobe.com/la/premiere/desktop/render-and-export/export-files/export-a-project-as-an-edl-file.html , https://opentimelineio.readthedocs.io/en/v0.15/tutorials/adapters.html

## EXPAND

- LEAD: use a native source `.prproj` as the canonical sequence package and consider XML only as repair/interchange metadata.
- LEAD: define a representative fidelity fixture for future manual QA.
- DEAD END: no interchange format is a lossless replacement for `.prproj`.

