# Maintenance Verify

1. Validate all manifest source paths and internal links.
2. Rerun the ready-machine, plugin-only update, added-dependency, and failed-
   dependency samples.
3. Compare QA score and blocking findings before/after the maintenance change.
4. Confirm adapter isolation and that core rules remain tool-agnostic.
5. Record the result under `maintenance/`.

Any loss of skip, preservation, rollback, artifact-boundary, or manual surface
coverage rejects the maintenance change.
