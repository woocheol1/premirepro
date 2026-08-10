# Todo 6 TDD RED record

- Invocation: `node --test tests/subtitle-reference-suggestion-controller.test.js`
- Initial exit code: `1`
- Initial binary result: `tests 4`, `pass 0`, `fail 4`
- Failing scenarios: accessible suggestion surface; processed Apply/Ignore; non-processed guidance; stale validation matrix.
- Failure boundary: the Todo 6 panel markup and review/apply controller functions did not exist yet.

This records the initial RED run observed in the executor session before the product implementation. The console stream was not tee-captured at that moment, so this file is an honest contemporaneous result record rather than a post-hoc rerun. The final rerunnable GREEN output is `focused-tests.log`.
