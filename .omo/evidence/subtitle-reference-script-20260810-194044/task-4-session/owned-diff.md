# Todo 4 owned hunk diff

The repository began with a heavily modified shared `client/index.js`, so the aggregate Git diff (`2013` insertions / `358` deletions versus HEAD) is not attributable to Todo 4. The before hash is recorded in `before.md`; these are the only owned production hunks:

```diff
@@ controller memory state
+ var subtitleReferenceSessionByOwner = Object.create(null);
+ // Per-owner values have exactly: enabled, text, analysis, runToken.

@@ Todo 3 renderer integration
+ subtitleReferenceOwnerKey / createSubtitleReferenceSessionState
+ subtitleReferenceSessionForOwner / invalidate run helpers
+ captureSubtitleReferenceScriptInput / restoreSubtitleReferenceScriptSession
+ snapshotSubtitleReferenceRun / publishSubtitleReferenceRunAnalysis
+ clearSubtitleReferenceScriptSessions
~ syncSubtitleReferenceScriptUi updates only the current in-memory session;
  when OFF it never reads the textarea and retains the prior draft.
~ clearSubtitleReferenceScript resets OFF + empty + null analysis/run token.
+ one textarea input listener; the existing Todo 3 checkbox/change renderer
  and clear/click handler remain single and unchanged.
~ initial wire restores the current owner's session before rendering.

@@ lifecycle integration
~ cleanupSubtitleRuntimeState clears all reference sessions.
~ cancelSubtitleGeneration invalidates only the matching run token while
  retaining the UI draft.
~ setSubtitleSelectedSequence captures the prior draft, invalidates a run
  on exact-owner change, then restores the new exact owner.
~ generateSubtitleFromSelection creates one frozen snapshot immediately
  after the cancel token and invalidates it on the error path.
```

Test-only owned additions in `tests/subtitle-reference-script-controller.test.js`:

- actual-controller VM exposure for the new session functions;
- localStorage/history capture and frozen Generate snapshot capture;
- four scenarios at lines 728, 785, 830, and 862 covering the complete requested lifecycle and privacy boundary.

Explicitly untouched: `subtitlePayload()` still returns only `language`, `model`, and `split`; no worker/CLI, settings, backup, result/history, or Premiere payload schema was changed; `tests/subtitle-sequence-sync.test.js` stayed byte-identical.

