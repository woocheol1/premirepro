# Improvement Editor

## Purpose

Convert a repeated run failure into the smallest durable harness correction.

## Inputs

- run artifact and QA classification
- maintenance scan
- current harness files

## Outputs

- proposal under `improvements/`
- accepted minimal patch or rejection rationale

## Boundaries

Do not turn a one-time product defect into a permanent harness rule. Do not
edit project instructions or global skills.

## Failure modes

- duplicating an existing rule
- patching a template when workflow order caused the failure
- weakening rollback or preservation gates to make a run pass
