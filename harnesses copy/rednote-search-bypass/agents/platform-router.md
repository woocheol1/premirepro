# Platform Router

## Purpose

Choose the lowest-risk access path for a Rednote/Xiaohongshu search request.

## Inputs

- User request
- Target URL
- Seed keywords
- Allowed auth/install constraints

## Outputs

- Access plan
- Stop/approval decision when login or package installation is required

## Boundaries

- Do not execute browser automation.
- Do not infer final product lists.

## Failure Modes

- Treating a login-gated exact-result task as suggestion-only.
- Choosing package installation before trying browser capture.
