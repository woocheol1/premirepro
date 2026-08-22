# Wave 2: Pinned Adobe API evidence

## Key findings

- Public ExtendScript: app.project.importFiles and app.sourceMonitor.openFilePath/openProjectItem/play/getPosition/close operations.
- Source Monitor can open a filesystem path directly without project import.
- CEP showOpenDialogEx supports multiple files or directory selection and is the safer CEP picker variant.
- QE scrubbing methods shown in Adobe samples remain internal/unsupported.
- UXP offers analogous async APIs from Premiere 25.6; setPosition is 26.3+, but this repository remains CEP.

## Sources

- https://ppro-scripting.docsforadobe.dev/general/project/#projectimportfiles
- https://ppro-scripting.docsforadobe.dev/general/sourcemonitor/
- https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L2847-L2858
- https://github.com/Adobe-CEP/CEP-Resources/blob/ab5e4e3e53a42fad08e1225a22a991bb1ffe73f6/CEP_7.x/Samples/CEP_HTML_Test_Extension-7.0/html/NativeFunction.html#L2531-L2568
- https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/sourcemonitor

## EXPAND

none.

