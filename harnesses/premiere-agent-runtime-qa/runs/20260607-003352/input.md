# Run Input

User requested a harness-managed systematic debugging and TDD pass for TF agent silence removal.

Scope:

- Debug long-video silence removal cutting non-silent sections.
- Trace silence detection through Premiere cut/ripple application.
- Detect active/current sequence frame duration/timebase and use it for snapping.
- Handle nested/current timeline safely by applying edits against the active sequence basis.
- Prevent stale scan ranges and unsafe target mismatches from deleting timeline content.

Boundaries:

- No live Premiere execution.
- No installer/uninstaller execution.
- No CEP install-location writes.
- Do not touch subtitles, TTS, library, or media features except through regression tests.
