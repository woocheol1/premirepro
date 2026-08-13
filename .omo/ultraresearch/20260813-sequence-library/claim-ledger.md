# Claim ledger

| claim | risk | domains | counter-search | primary? | status |
|---|---|---|---|---|---|
| CEP can export one sequence as a native project and import selected sequence IDs | normal | ppro-scripting.docsforadobe.dev, github.com/Adobe-CEP | searched for UI-only/QE alternatives; official sample agrees | yes, Adobe sample/reference | verified |
| UXP 25.6+ can import sequences and export arbitrary sequence frames | normal | developer.adobe.com, github.com/AdobeDocs | checked changelog/version gates and forum bugs | yes | verified |
| `exportAsProject` physically copies every media dependency into a portable folder | high | ppro-scripting.docsforadobe.dev, helpx.adobe.com | explicit search found no copy/dependency contract | partial | unresolved |
| Project Manager has a legacy CEP automation surface | high | github.com/Adobe-CEP, ppro-scripting.docsforadobe.dev, adobe.com forums | official sample proves the surface; bug counter-search shows unreliable transcode behavior; UXP parity absent | yes, Adobe sample | verified with test gate |
| Project Manager has current UXP automation parity | high | developer.adobe.com, github.com/AdobeDocs | API/sample/changelog counter-search found no parity | yes | refuted |
| The sequence ID in an exported project equals the pre-export source sequence ID | high | github.com/Adobe-CEP, github.com/AdobeDocs | official samples never assert equality and instead open/enumerate source projects | yes | unresolved; must discover actual exported GUID |
| Native `.prproj` is the highest-fidelity reusable container | normal | helpx.adobe.com, opentimelineio.readthedocs.io, aafassociation.org | compared FCP XML/AAF/EDL/OTIO limitations | yes | verified |
| Fonts, plug-ins, LUTs, Dynamic Link and proxies are automatically portable | high | helpx.adobe.com, developer.adobe.com | official dependency/compatibility searches found external/reference behavior | yes | refuted |
| CEP is removed at a specific Premiere 26.6 date | high | github.com/Adobe-CEP, developer.adobe.com | current portal still documents CEP; language is a plan | partial | unresolved |
