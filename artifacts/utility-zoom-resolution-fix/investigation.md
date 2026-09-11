# Resolution mismatch investigation
User case: source2560x1440, sequence1920x1080; also HD/4K required.
Hypotheses: H1 exact-size guard rejects valid media; H2 missing private metadata is mislabeled as mismatch; H3 pixel-aspect parsing rejects ratio strings. H1 confirmed by existing VM behavior and exact thrown error; H2/H3 reproducible through fixture variations below.
Work: reproduce actual size mismatch, implement source-to-sequence affine and metadata fallbacks, verify real host code in VM plus browser UI. No temporary probes inserted in production. Persistent artifacts are regression/evidence only.
Runtime: Premiere process exists, but CEP remote debugger8099 unavailable and no callable host inspector; localhost17456 is application bridge, not an ExtendScript endpoint. Do not claim live Premiere rendering verification.

Outcome: source-resolution equality gate removed; source and sequence pixel spaces separated; metadata fallbacks distinguish missing information. Red27pass/12fail -> combined64pass/0fail. Chrome QHDfixture375/768/1280 passed. Independent review APPROVE/no blockers (WATCH for no live render proof and implicit Scale-to-Frame-Size state). No temporary instrumentation or process changes remain.

Final bidirectional extension:66/66 tests;196 landscape/portrait source-sequence pairs and10,584 transform/guard cases pass. Code remains the reviewed generic affine; additional change is regression coverage only.
