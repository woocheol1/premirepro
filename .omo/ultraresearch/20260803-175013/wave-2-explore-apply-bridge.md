# Wave 2: Apply Bridge Envelope

- `PremiereAgent.applyActions` returns `{ok:true,data:{applied,failed,errors,results}}`.
- The audio action output is `parsed.data.results[0]`; its nested `applied/skipped/results` are per-clip outcomes.
- `client/index.js:19431-19445` already contains `audioApplyActionResult()` to extract the nested result, despite the UI having no Apply handler.
- Existing tests explicitly enforce absence of the Apply button/handler.

## EXPAND

none — the bridge/result shape is fully traced.

