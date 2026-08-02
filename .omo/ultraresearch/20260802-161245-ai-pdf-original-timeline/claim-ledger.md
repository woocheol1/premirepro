# Claim Ledger

| claim | risk | domains | counter-search | primary? | status |
|---|---|---|---|---|---|
| Premiere Pro can directly import original `.ai` files through the documented import workflow | high | Adobe supported-formats page + Illustrator import workflow + local host call chain | 10+ AI compatibility searches; no authoritative contrary Premiere evidence | Adobe-owned docs + local source | verified |
| Premiere Pro can directly import original `.pdf` files through the documented import workflow | high | current Adobe supported-formats page + workflow search + scripting API | 12+ targeted PDF counter-searches across Premiere and adjacent Adobe products | Adobe-owned docs + local source | refuted for supported/documented native workflow |
| TF Agent currently imports the generated PNG rather than `sourcePath` | normal | local runtime + source | confirmed by host call chain | yes, local source | verified |
| `Project.importFiles` itself grants no extra AI/PDF format support; acceptance is determined by Premiere's media importers | high | legacy and current UXP API docs + official Adobe PProPanel sample + format table | UXP 25.6+ parity search completed | Adobe-owned UXP docs/sample + secondary legacy reference | verified |
| Premiere rasterizes AI vector paths internally while retaining the Illustrator file as source media and supporting Edit Original | normal | current Adobe Illustrator import workflow | AI compatibility counter-search completed | Adobe-owned docs | verified |
| Premiere requires `Create PDF Compatible File` for every AI import | high | Premiere and Illustrator docs | Adobe Premiere docs omit requirement; InDesign requirement isolated as app-specific | Adobe-owned docs | unresolved; must not state as requirement |
| Current UXP APIs add PDF support compared with CEP/ExtendScript | high | current UXP Project API + Adobe developer overview | 10+ UXP/API/sample searches | Adobe-owned docs | refuted |
| A native C++ importer could make the original PDF a first-class Premiere media source | high | Adobe developer surface + Premiere C++ importer guide | PDF-specific sample search; none found | Adobe-owned landing page + community-maintained SDK guide | architecturally verified, implementation unavailable |
| Current TF Agent can truthfully say a PDF original was placed when it inserts its PNG preview | high | client payload, host result, UI formatter | source/proxy consumer audit | local source | refuted |
