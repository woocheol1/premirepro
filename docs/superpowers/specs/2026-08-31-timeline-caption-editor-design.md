# Timeline Caption Editor Design

## Scope

The subtitle tab must let editors choose between two independent review sources:

1. **분석 생성 자막**: subtitles created by the existing WhisperX/UI analysis workflow.
2. **타임라인 캡션**: caption items already present in the connected Premiere sequence.

Both sources use the existing subtitle preview, text edit, split, merge, correction, translation, and export controls. Switching sources must not discard unsaved edits from either source. The selected Premiere sequence remains the ownership boundary for both sources; a sequence change invalidates timeline-caption data and blocks apply until the editor refreshes it.

Premiere's public caption APIs expose caption tracks and readable track items but do not provide a supported in-place caption-text update operation. Applying edits from the timeline source therefore creates a new caption track and leaves the original track unchanged.

## Review source controls

Add a compact source selector at the top of the review stage, before the existing preview variant tabs:

- `분석 생성 자막` shows the latest generated or history-loaded subtitle result.
- `타임라인 캡션` loads caption tracks from the connected sequence.
- Each option shows a short status and caption count so the active source is unambiguous.
- The timeline source exposes a refresh action and a track selector when more than one readable caption track exists.
- Empty, unsupported, busy, and sequence-conflict states appear in the same source area and never replace a valid generated result.

The existing editor remains the only editing surface. Its heading, accessible label, status copy, and final apply button reflect the active source. For the timeline source, the delivery action reads `수정본 캡션 트랙 생성` and explains that the original track is preserved.

## State and data flow

The client stores generated and timeline results separately and makes the selected result the active `state.subtitleResult` only while rendering or running an existing subtitle action. Each cached object remains reference-stable so text edits, split/merge changes, corrected variants, and translations survive source switching.

Generated-result ownership continues to follow the existing generation and history flows. Timeline-caption loading follows this sequence:

1. Verify that the selected subtitle sequence is still the active Premiere sequence.
2. Call `readSequenceCaptions` without a time-range filter so the full connected sequence is available.
3. Return track metadata and per-track caption entries while retaining the existing flattened response for current callers.
4. Select the first readable track by default, or retain the previously selected track when it still exists.
5. Convert only the selected track into the existing subtitle-result shape through `captionResultFromSequence`.
6. Preserve original caption timing exactly; do not run automatic reflow merely because captions were loaded.
7. Cache the result under the connected sequence key and selected caption-track index.

Existing analysis-only callers of `readSequenceCaptions` keep their current behavior. Timeline-source loading is a distinct explicit action and must not silently replace the generated result or write a generated-subtitle history record.

## Host response contract

`readSequenceCaptions` adds a `tracks` collection. Each readable track contains:

- stable track index and readable track name when available;
- caption count;
- ordered caption entries with start, end, text, track index, and item index.

The top-level `captions` array remains available for backward compatibility with title/description analysis and existing tests. A track with no readable items is reported in `errors` but does not prevent another readable track from loading.

No host method attempts undocumented caption-item mutation. Applying a timeline edit uses the existing SRT import and `createCaptionTrack` path. The new track name includes the source track name when available and a `수정본` suffix.

## Apply and safety behavior

Before creating a replacement track, the client revalidates all three identities:

- the source result's sequence;
- the sequence selected in the subtitle panel;
- Premiere's currently active sequence.

If they differ, apply fails closed and asks the editor to reconnect and refresh. If the source track disappeared or changed after loading, refresh is required before apply. The original caption track is never deleted, muted, renamed, or overwritten.

An apply success reports the new track name and caption count. Import or host errors identify the failing stage and leave both cached UI sources intact for retry or file export.

## Non-goals

- Editing caption style, font, color, position, or track format.
- Deleting or muting the original caption track.
- Live two-way synchronization while the editor types.
- Merging entries from multiple Premiere caption tracks into one editing list.
- Changing installer packaging or offline-runtime contents.

## Verification

Automated coverage must prove:

- the two review sources are visibly distinct and keyboard accessible;
- switching sources preserves edits independently;
- timeline loading selects one caption track and does not mix multiple tracks;
- generated history behavior remains unchanged;
- timeline results do not run automatic reflow on load;
- sequence changes and stale track selections block apply;
- applying a timeline result creates a new named track and never requests removal of the original;
- existing `readSequenceCaptions` consumers continue to receive the flattened caption list;
- empty and unsupported caption APIs show actionable states without erasing generated work.

Manual QA uses the real subtitle panel at 375, 768, and 1280 pixel widths. It exercises generated-to-timeline switching, multiple caption-track selection, text editing, split/merge, source switching with edit retention, corrected-track creation, empty captions, and active-sequence changes. Premiere-host QA must observe that the original caption track remains unchanged and the edited copy appears at the same timeline positions.
