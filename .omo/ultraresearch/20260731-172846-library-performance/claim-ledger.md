# Claim Ledger

| claim | risk | domains | counter-search | primary? | status |
|---|---|---|---|---|---|
| CEP 11.1/12 use materially older Chromium runtimes than current Chrome, so proposed APIs require feature detection | high | github.com/Adobe-CEP, chromium.org | searched later CEP/issues and contradictory community version claims | yes | verified |
| Native video lazy loading is unavailable in Chromium 88/99 | high | chromium.org, developer.mozilla.org | checked WHATWG semantics and current Chromium implementation timing | yes | verified |
| Virtualization bounds DOM work while infinite loading alone does not | normal | web.dev, github.com/photoprism, github.com/immich-app | searched virtualization failure reports and jump-scroll issues | yes | verified |
| Adobe's named CEPHtmlEngine high-CPU remedy is a Design Libraries/log-folder repair, not generic extension-JS tuning | normal | adobe.com, github.com/Adobe-CEP | searched Adobe community and cookbook counterexamples | yes | verified |
| Synchronous filesystem scanning is the root cause of every observed freeze | high | local executed benchmark only | external sources do not prove app-specific causality; media work is independently heavy | no | unresolved |
| Repeated filtering is a meaningful current bottleneck at 1,200 assets | normal | local executed benchmark | benchmarked legacy/fused/indexed variants | yes (execution) | refuted |
