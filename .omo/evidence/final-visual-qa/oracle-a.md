# Final Visual Oracle A

**Verdict: PASS**  
**Confidence: 0.90**

## Evidence inspected

- `tts-cards-375.png`: exactly 3 complete cards in one column.
- `tts-cards-768.png`: exactly 6 complete cards in a 2 x 3 grid.
- `tts-cards-1280.png`: exactly 9 complete cards in a 3 x 3 grid.
- `tts-focus-selected-768.png`: one selected card has a clearly differentiated amber border, visible circular check, and an additional visible focus outline.
- `tts-{375,768,1280}.png`: provider selector, engine state, sub-tabs, current voice, preview, catalog filters, status, and catalog are arranged in a coherent top-to-bottom hierarchy. The desktop layout uses the available width without crowding; the narrow layout stacks the provider cards and primary sections without document-level horizontal spill.
- `tts-catalog-{375,768,1280}.png`: search and language/gender/age/use-case/favorites controls remain intact across breakpoints.
- `visual-qa.spec.js`: the screenshot-producing checks explicitly assert 1/2/3 computed grid columns, 3/6/9 cards per page, non-positive document/list/card overflow deltas, one selected provider, keyboard focus, ARIA state, selected check visibility, and CJK content.

## Findings

- **Responsive counts and columns:** PASS. The card captures visibly show 3/6/9 cards at 375/768/1280 and the required 1/2/3 column progression.
- **Card completeness / clipping:** PASS. Card borders, titles, metadata, preview buttons, and favorite buttons are fully contained in every capture. No card is cut at the right or bottom edge.
- **Horizontal overflow:** PASS by visual inspection. No truncated right edge, displaced controls, or horizontal scrollbar is visible in the supplied captures. The producing spec also contains direct DOM overflow assertions.
- **Selection and focus:** PASS. The selected card is unambiguous through border plus check state; keyboard focus is separately visible around the same card.
- **Filters and provider hierarchy:** PASS. Provider selection precedes engine state and task sub-tabs; the voice filter group is clearly labeled and consistently arranged for each viewport.
- **CJK rendering:** PASS. Korean labels and Typecast voice names render as intact glyphs without tofu boxes or mojibake in the PNG evidence.

## Evidence limitation

`test-results/.last-run.json` currently says `status: failed` while listing no failed test IDs, and no captured `VISUAL_METRICS` console log is present. The PNG set is internally consistent and timestamped as one refreshed run, and every requested visual condition is directly observable, so this does not change the visual PASS. It does mean this receipt should not be used as the sole proof that the Playwright process exited successfully; the command-level QA receipt should establish that separately.

