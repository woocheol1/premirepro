# Wave 1 — Adobe CEP / CEF official sources

## Sources and findings

- [CEP 11.1 Cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_11.x/Documentation/CEP%2011.1%20HTML%20Extension%20Cookbook.md): CEP 11.1 maps to approximately Chromium 88 and Node 15.9; APIs and security defaults are version-sensitive.
- [CEP 12 Cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md): CEP 12 maps to Chromium 99 and Node 17.7.1.
- [CEF general usage](https://chromiumembedded.github.io/cef/general_usage.html): CEF is multi-process and IPC-oriented; host/runtime specifics must be tested.
- Adobe remote debugging via `.debug` and CEPHtmlEngine logs provide supported measurement surfaces.
- Native Node addons are not a safe portable path across CEP's bundled V8/Node combinations.

## EXPAND

- Pin Adobe-CEP documentation to a commit SHA.
- Run a Premiere/CEP host matrix for filesystem throughput, long tasks, and feature detection.
- Verify current project startup refresh duplication and synchronous filesystem impact.
- Track Adobe CEP issues #533, #538, #548, and #553.
