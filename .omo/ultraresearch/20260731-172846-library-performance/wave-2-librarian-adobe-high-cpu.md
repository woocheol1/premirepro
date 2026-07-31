# Wave 2 — Adobe CEPHtmlEngine high CPU

- [Adobe HelpX](https://helpx.adobe.com/x-productkb/global/high_cpu_usage_cephtmlengine.html) targets attribution and replacement of a specific Adobe Design Libraries extension plus log-directory permissions; it is not generic JS optimization advice.
- [Pinned CEP 12 Cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/ab5e4e3e53a42fad08e1225a22a991bb1ffe73f6/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md#L2974-L2977) says multiple processes are not inherently problematic when extensions are well implemented.
- CEP logs encode extension identity; use them to attribute CPU. Higher CSXS log levels slow loading.

## EXPAND

none — official and community sources did not produce an app-code tuning prescription for that named Adobe incident.
