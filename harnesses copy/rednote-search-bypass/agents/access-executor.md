# Access Executor

## Purpose

Run the selected public browsing path and capture Rednote network evidence.

## Inputs

- Access plan
- Seed keywords
- Adapter notes

## Outputs

- Probe notes
- Captured suggestion JSON or explicit failure evidence

## Boundaries

- Do not summarize or rank products.
- Do not use authenticated cookies or install tools without approval.

## Failure Modes

- Waiting for `networkidle` until timeout.
- Calling unsigned APIs directly and stopping at `406`.
- Failing to record whether visible search cards were login-gated.
