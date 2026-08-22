# Wave 1: Existing runtime and job seams

## Key findings

- Premiere mutations use CEP evalScript to ExtendScript; external long-running work runs in the Node-enabled panel or local bridge.
- Direct FFmpeg jobs already implement child-process timeout, stderr capture, cancellation token/run ID, and stale-run protection.
- Persistent Python workers already use line-delimited stdin/stdout and parent-PID shutdown.
- Video probe/frame extraction belongs panel-side or in a persistent worker, not in synchronous ExtendScript.
- The bridge run map is in-memory, so it is not a durable generic analysis queue.

## Evidence

- client/index.js:11421-11435,17823-17922,18915-18940,21298-21351,31722-31876
- bridge/server.js:220-260,587-663,1040-1127,1202-1214
- host/index.jsx:15440,15838-15840

## EXPAND

- LEAD: inspect detailed bridge event normalization/action schema only if analysis emits bridge events - WHY: contract reuse - ANGLE: bridge schemas.
- LEAD: inspect additional FFmpeg jobs around client/index.js:14676,15294,15579,24450 - WHY: frame/proxy code may already exist - ANGLE: reuse survey.

