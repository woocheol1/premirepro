# Failure Taxonomy

## Output Defect

The current result is weak, but the harness structure is sound. Fix the run output and record a run note.

## Harness Defect

The failure will repeat unless the harness changes. Patch one of:

- `workflow.md`
- `agents/`
- `rules/`
- `templates/`
- `qa/`

## Scope Defect

The request is too broad, missing required inputs, or not testable. Update `intake.md`, split the harness, or ask one blocking question.

## Common Root Causes

- Missing role
- Weak rule
- Vague template
- Wrong workflow order
- Missing gate
- Noisy success output
- Missing context
- Tool limitation
- Safety issue
- Stale instruction
- Product capability overlap
