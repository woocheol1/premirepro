# Wave 3: Progressive scene-graph precedent

## Key findings

- A timestamped SceneGraph with scenes/transcript/entities/actions/OCR/keyframes/warnings/provenance is a useful output shape.
- Tagged JSONL events allow incremental UI updates and cache-hit replay.
- Bounded per-scene concurrency and Promise.allSettled allow optional stages to fail without discarding basic results.
- The examined repo lacks true cancellation propagation, durable stage states, atomic cache writes, schema validation, and resumable checkpoints.
- Premiere adaptation needs a separate job record plus final validated scene graph.

## Sources

- https://github.com/vonzelle-vzt/vzt-video-intel/blob/5f06020822528244f8e4f059acb70bc4b2dd5200/src/schema/types.ts#L8-L107
- https://github.com/vonzelle-vzt/vzt-video-intel/blob/5f06020822528244f8e4f059acb70bc4b2dd5200/src/pipeline/orchestrator.ts#L20-L51
- https://github.com/vonzelle-vzt/vzt-video-intel/blob/5f06020822528244f8e4f059acb70bc4b2dd5200/src/runtime/graph-cache.ts#L27-L90

## EXPAND

none.

