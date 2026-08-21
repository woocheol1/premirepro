# Sentence Clip Finder Design

## Goal

Replace the unfinished script-analysis workspace with a direct sentence search that uses the existing media providers and existing downstream clip actions.

This design supersedes the earlier media script analysis and scene grouping documents.

## User Flow

1. Open `사진/미디어` and choose `문장 클립 찾기`.
2. Enter one natural-language sentence in Korean or English.
3. Choose a media type and an optional provider filter.
4. Press `최대 검색` or press Enter after Korean IME composition completes.
5. The panel calls every enabled provider once at that provider's maximum page size and immediately renders the combined results as a list.
6. Use the existing actions on any row: add to sequence, save to archive, import for editing, or open attribution source.

## Provider Limits

| Provider | Supported types | One-request maximum |
| --- | --- | ---: |
| Pexels | photo, video | 80 |
| Unsplash | photo | 30 |
| Pixabay | photo, video, GIF, sticker mapping | 200 |

With `전체`, photo search can return up to 310 normalized rows and video search can return up to 280 rows before response-size or provider-result shortages. GIF and sticker use Pixabay only and can return up to 200 rows.

## Layout

- Keep the existing `일반 검색` tab and its behavior unchanged.
- Rename the second tab to `문장 클립 찾기`.
- Use one compact search row: sentence input and `최대 검색` button.
- Use one compact filter row: four media-type tabs, source selector, and calculated provider-capacity text.
- Put a live result/provider count directly above the list.
- Render one flat result list. Each row contains a fixed 16:9 thumbnail, title and source metadata, then the four existing actions.
- Do not show analysis progress, extracted keywords, match percentages, scene groups, sentence groups, recommendation cards, or load-more controls.

## States

- Empty: explain that one sentence searches each enabled source once.
- Busy: disable conflicting controls, keep a visible inline loading status, and show list skeleton rows.
- Partial success: show successful results and name providers that failed.
- Error: preserve the query and filters; show the exact provider error without replacing the general-search state.
- Populated: announce total count and per-provider counts through the live status region.

## Responsive Behavior

- Desktop/tablet: thumbnail, metadata, and actions share one row.
- Below 760px: action buttons may wrap while metadata keeps the remaining width.
- Below 620px: thumbnail and metadata stay together; actions occupy a second full-width row.
- Images stay lazy-loaded and offscreen rows use content containment so a 310-row result does not stall the panel.

## Visual Reference

`artifacts/media-sentence-search/sentence-clip-finder-ui.png` was generated with the built-in image-generation tool and is the implementation reference for hierarchy, density, spacing, and action placement.
