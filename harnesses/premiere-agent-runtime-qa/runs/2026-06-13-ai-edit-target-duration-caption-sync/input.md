# Input

## Request

Fix AI edit plan application so a 40 second target duration is not accepted when executable deletion actions cannot meet it, and ensure captions move with explicit clip movement.

## Scope

- AI edit target duration input and validation flow.
- AI edit host `moveClip` execution and native caption track synchronization.
- Runtime QA harness coverage for the target-duration failure path.

## Safety

- No installer or live Premiere mutation requested.
- Automated checks run against local tests and the browser-testable UI harness only.
