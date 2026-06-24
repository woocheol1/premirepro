# Failure Taxonomy

## Output Defects

- Overclaims suggestion data as exact Rednote posts.
- Drops the Chinese search terms needed for follow-up.
- Returns raw Chinese without Korean interpretation.
- Provides a generic kitchen gadget list with no captured Rednote evidence.

## Harness Defects

- Workflow omits the `406` fallback from direct API to page-driven capture.
- QA rubric does not catch unsupported exact claims.
- Template has no field for source type or confidence.

## Scope Defects

- User requires exact note content but authenticated browsing is not approved.
- Platform changes remove the public recommendation response.
- Task requires private/account-specific Rednote data.
