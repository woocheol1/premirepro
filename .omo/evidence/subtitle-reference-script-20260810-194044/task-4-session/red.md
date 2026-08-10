# RED evidence

Invocation: `node --test tests/subtitle-reference-script-controller.test.js`

Exit code: `1`

Observed TAP summary:

```text
tests 7
pass 1
fail 6
duration_ms 110.2718
```

Expected failure observable: each new controller/session scenario failed at the real-source extraction boundary with `AssertionError: source function subtitleReferenceOwnerKey is missing`. The pre-existing split/merge baseline passed. This establishes that the tests fail because Todo 4 session functionality is absent, before production code is edited.
