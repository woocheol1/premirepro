# Claim ledger

| claim | risk | domains | counter-search | primary? | status |
|---|---|---|---|---|---|
| Requires Premiere Pro 26.0+ | normal/time-sensitive | lucamotive.com, youtube.com | older hosts explicitly stated unsupported; no stronger contrary source | yes: LucaMotive product/manual | verified |
| Object Mask is unsupported; use Ellipse/Rectangle/Pen | normal | lucamotive.com, youtube.com, adobe.com | searched for Object Mask support; vendor and video explicitly reject it | yes: LucaMotive manual | verified |
| Project must be saved before Import Mask analysis | normal operational | lucamotive.com, youtube.com | no contrary workflow found | yes: LucaMotive manual | verified |
| Existing target-range keyframes are replaced/removed | high operational | lucamotive.com, youtube.com | video demonstrates repeated conversion overwrites; no contrary mode documented | yes: LucaMotive manual | verified |
| Conversion is at least 3× faster | high marketing | lucamotive.com | independent review/benchmark search found no methodology or measurement | vendor claim only | unresolved |
| Conversion takes about 10 seconds | high marketing | lucamotive.com | independent benchmark search found no methodology | vendor claim only | unresolved |
| Exact Mask To Motion launch/publication date | high dated | lucamotive.com, adobe.com | Marketplace route did not hydrate; “Launch special” is not a date | none | unresolved |
| Current observed price is US$19.99 one-time | normal/time-sensitive | lucamotive.com, youtube.com | Marketplace metadata inaccessible; video says about US$20 | yes: vendor FAQ | verified as of 2026-08-27 |
| Plugin parses saved `.prproj` to obtain regular mask tracking | high causal/implementation | lucamotive.com, adobe.com, github.com | save requirement + Project.path/fullAccess + gzip XML support inference; exact schema/sample absent | no direct vendor disclosure | unresolved |
| Public Premiere UXP API exposes no mask-path/tracker geometry API | high technical | adobe.com, github.com | official docs/types/samples searched at pinned SHAs; no contrary symbol found | yes: Adobe docs/repos | verified |
| UXP can discover `Project.path` and read it with localFileSystem fullAccess | normal technical | adobe.com | request mode still requires picker/token; no prohibition found | yes: Adobe docs | verified |
| Public regular tracked-mask `.prproj` specimen was found | normal | adobe.com | strongest Adobe tutorial project contained no mask structure | yes: downloaded Adobe artifact | refuted |

