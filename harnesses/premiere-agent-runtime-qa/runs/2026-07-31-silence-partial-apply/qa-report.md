# QA report

Status: pass for the requested silence-removal path

## Automated

- Focused silence/client regression: 213 passed, 0 failed.
- Full repository regression: 481 total, 476 passed, 4 failed, 1 skipped.
- The four failures are pre-existing missing-file references to
  `setup-tf-agent.cmd` and `setup-tf-agent.ps1`.
- Client syntax: passed.
- Host syntax: passed through the host VM/syntax regression.
- Whitespace validation: passed.
- Workspace LSP diagnostics were unavailable because the repository does not
  install a TypeScript language service; executable syntax and regression checks
  were used instead.

## Manual Premiere

The clean copy installer removed the existing
`com.dnal.premiereagent` folder before copying. The installed folder was created at
`2026-07-31T02:31:07.8144894+09:00`. Premiere PID 34424 started at
`02:31:30.3771539`, and the extension CEP renderer tree started at
`02:31:42.4554550` or later, proving the final installed files were loaded after
installation.

After QA evidence capture, the same byte-identical source set was clean-installed
again at `2026-07-31T02:51:09.3211309+09:00`. That run again reported the existing
folder removed, one extension folder deleted, copy mode used, and optional Python,
WhisperX, and TTS setup skipped. Premiere still had an unsaved `*`, so it was not
restarted or saved after this final copy. The 02:31 QA-loaded and 02:51 installed
core hashes are identical.

Core source/install SHA-256 values match:

| File | SHA-256 |
| --- | --- |
| `host/index.jsx` | `5101CB2BEA9C04CABF0F6FAF9E6916B308021489D63C5B6203C7AEB4858D29AE` |
| `client/index.js` | `35F1D0BF10F255E8BE515666DD5135C77FC36BA532C0C2BECB09315EEE5AD146` |
| `CSXS/manifest.xml` | `F5DCAD5745DEC315B3E0D6B8BB742F8BD708F027348284207945DAFDA2E83EAD` |

Final same-project transaction `silence-1785432855121-1`:

```text
apply: requested 125, removed 125, razored 125, gap fixes 125
apply: resumed cuts 0, DOM misses 0, retry payload 0, failures 0, errors 0
commit: committed true, verified true, requested 125, remaining 0
commit: remaining IDs 0, alignment issues 0, errors 0
```

The promoted sequence is `20260703_1654360037`; the preserved baseline is
`20260703_1654360037 [TF silence original]`. Final A1 and V1 each contain 125 clips
with identical boundary signatures:

```text
first: 0-821319493966 ticks, source 1769647157102-2590966651068
last:  77491917616256-77991483081658 ticks,
       source 123303764235875-123803329701277
```

The original sequence remains one A/V clip at `0-125386698210263` ticks. Premiere
was left open and unsaved. The title still contains `*`; the project file stayed
15,154 bytes with last-write time `2026-07-30T11:59:11.9934390+09:00`.
Observed result screenshot:
`C:\Users\PC\AppData\Local\Temp\tf-final-fixed-result.png`.

## Acceptance ledger

| Requirement | Status | Evidence |
| --- | --- | --- |
| Multi-range delayed DOM retry | Pass | 36/36 mock runtime ranges removed |
| 60fps QE boundary flooring | Pass | 36/36 removed with zero source tails |
| Linked A/V remains aligned | Pass | identical A/V boundary signatures |
| Two checked clips and gap | Pass | gap preserved after every ripple |
| Unchecked source untouched | Pass | sentinel source remains one `0-10` clip |
| Failure is atomic | Pass | staging sequence deleted and baseline unchanged |
| Real Premiere same-project run | Pass | 125 requested, 125 removed, 0 remaining |
