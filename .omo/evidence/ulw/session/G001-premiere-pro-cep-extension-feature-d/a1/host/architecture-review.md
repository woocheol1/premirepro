COMMAND: PowerShell pure-LOC measurement and git diff --check -- host/index.jsx
STARTED: 2026-07-31T22:42:28.6830413+09:00
FINISHED: 2026-07-31T22:42:28.9511448+09:00
HOST_PURE_LOC: 10391 (pre-existing monolith; inherited file remains over the 250-line smell threshold)
TEST_PURE_LOC: 186 (healthy below 250)
GIT_DIFF_CHECK_EXIT_CODE: 0
GIT_DIFF_CHECK_OUTPUT:
warning: in the working copy of 'host/index.jsx', LF will be replaced by CRLF the next time Git touches it

ARCHITECTURE_REVIEW:
1. Single responsibility: the added block owns one read-only project-media projection; the existing host monolith is pre-existing and out of scope for refactoring.
2. Boundary purity: item reads are guarded through existing safeValue/helpers; output is a fixed primitive JSON contract and no raw host object escapes.
3. Freshness: listProjectMedia walks the current active root recursively on every call and carries bin names from parent-child structure; utility traversal remains untouched.
4. Variant discrimination: existing media-kind vocabulary is filtered explicitly; the video table matches the Library set including 3gp, ogv, and ogm.
5. Escape hatches: no new any/unwrap/ignore escape hatch, undocumented duration, or hasVideo field was added.
6. Defensive layer: per-item guards are required because ExtendScript ProjectItem methods may be absent or throw; one bad item cannot abort the list.
7. Tests: VM tests cover same-sandbox bin mutation/addition refresh, dynamic bin paths, all 13 Library video extensions, recursion, filtering, schema, status, duration, limits, empty/error paths, and export.
8. Parameter bloat: every new helper has at most three parameters.
9. Redundant verification: no mutating action or post-action verification is present.
10. Naming: new names are positive and describe the media projection boundary.
11. Logging: no logging setup or log line was changed.
12. Documented flags: candidate filtering probes isMulticamClip() and isMergedClip(); fixtures use method-true excluded items and assert included false flags.
