# Runtime QA input

- Surface: Premiere Pro CEP extension, silence removal
- Project: `1강.prproj`
- Sequence: `20260703_1654360037`
- Sequence rate: approximately 60.01 fps
- Required outcome: all selected silence ranges are removed, or the entire
  operation is automatically restored to its pre-run timeline state.
- Scope guard: only user-checked source clips may be scanned and changed.
- Final QA selection: one explicitly checked source row; no sequence-wide fallback.
- Safety guard: do not save or force-close an unsaved Premiere project.
