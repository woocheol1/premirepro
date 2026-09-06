# Speaker Camera Cut Reliability Design

## Scope

The existing `multicam*` transport and DOM identifiers remain stable, but the visible product is named **Speaker Camera Cuts** (`화자 카메라 컷`). It analyzes file-backed microphone tracks that are already aligned with ordinary video tracks, prepares timeline edit boundaries with Premiere's QE timeline surface, and enables only the mapped speaker camera in each reviewed range.

This workflow does not create an Adobe native Multi-Camera Source Sequence and does not switch native multicam angles. The panel must state that requirement plainly. If a native multicam project item is detectable in the active sequence or its clips, analysis and application fail closed with a message directing the editor to use Adobe's Multi-Camera workflow.

## Safe application transaction

1. Normalize the reviewed segments and mapped V/A tracks.
2. Collect all internal segment boundaries, collapse frame-equivalent duplicates, and discard outer range edges.
3. For each unique boundary and mapped track, use the public track clip collection to decide whether the boundary already exists, needs a razor, or has no spanning clip and is not applicable.
4. Razor only tracks that need the boundary. A pre-existing edit is success; an idempotent QE call is success only when a boundary is observable afterward.
5. After every boundary is prepared, snapshot the `disabled` state of all affected clips.
6. Apply all reviewed speaker visibility decisions. If any assignment fails, restore the snapshot and return a top-level failure. QE edit points can remain, but the timeline must never be reported as a successful partial camera switch.

The result reports unique boundary counts, existing boundaries, razor operations, and applied segment totals. A successful result has zero failed segments.

## UI and QA

The dense existing layout and token system stay unchanged. Copy and accessible labels use `화자 카메라 컷`, while a persistent note explains the pre-aligned-track requirement and native multicam limitation. Native detection disables analyze/apply actions and surfaces the reason.

Coverage must include adjacent segments, pre-existing boundaries, video-only and video-plus-audio policies, native multicam rejection, visibility rollback, empty analyzer candidates, and responsive browser screenshots at 375, 768, and 1280 pixels.

