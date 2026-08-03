# Claim Ledger

| claim | risk | domains | counter-search | primary? | status |
|---|---|---|---|---|---|
| Current Premiere Pitch Shifter exposes Semi-tones, Cents, Ratio, Precision, and Pitch Settings, not Formant controls | normal | adobe.com | searched current/legacy Formant references | yes | verified |
| Component displayName is localized and matchName uniquely identifies the loaded plug-in | normal | docsforadobe.dev | searched locale-independent QE lookup counterexamples | yes (Adobe guide) | verified |
| ExtendScript has no documented arbitrary effect-insertion method; repository uses undocumented QE | normal | docsforadobe.dev, adobe.com | searched TrackItem/component insertion APIs | yes | verified |
| UXP 25.6+ provides AudioFilterFactory and AudioComponentChain insertion actions | normal | adobe.com, github.com/AdobeDocs | searched minimum-version and sample implementation | yes | verified |
| Current official Korean effect label is `피치 변환`, with controls `반음`, `센트`, `비율` | normal | adobe.com, two Korean tutorial domains | counter-searched `피치 시프터` and screenshots | yes | verified |
| Exact current Korean application parent-group label is `피치 전치` rather than HelpX `피치 바꾸기` | normal | 2022 screenshots vs 2026 HelpX | current application screenshot searched | partial | unresolved |
| A public static Pitch Shifter matchName/property index exists | normal | Adobe docs, GitHub, forums | direct SDK/matchName searches | no | unresolved |
| Repository current raw ratio write is valid for Semi-tones/Cents | normal | local execution | unit matrix and source audit | local proof refutes | refuted |
