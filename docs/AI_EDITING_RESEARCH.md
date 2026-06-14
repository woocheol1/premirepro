# AI Editing Research

## Scope

TF agent remains a CEP extension, so the panel uses `CSInterface.evalScript()` to call `host/index.jsx`. The AI editing feature must therefore keep model output on the client side, validate it as data, and pass only allowlisted host actions into ExtendScript.

## Premiere API Findings

- Adobe's current Premiere extensibility direction is UXP. The UXP Premiere API exposes projects, sequences, tracks, clips, captions, markers, in/out points, player position, selection, and project items through the Premiere DOM.
- Adobe's PProPanel sample remains the main CEP/ExtendScript reference. Its README notes that CEP is superseded by UXP in Premiere Pro 25.6, but CEP extensions are still supported during the transition.
- TF agent already uses CEP safely: panel JavaScript calls `PremiereAgent.*` functions in ExtendScript through `evalScript`, and host code implements concrete actions such as markers, selection, track mute, clip disable, clip move/remove, caption import, and media import.
- Caption access is limited in this CEP codebase. Generated WhisperX subtitles are already stored client-side as processed entries; AI editing should use those entries instead of assuming native caption-track introspection is reliable from ExtendScript.
- QE DOM may expose additional edit operations, but it is unofficial/less stable. AI편집 should not depend on QE for first implementation.
- For destructive AI edits, TF agent now prefers a generated nested/subsequence work sequence. CEP host code can set sequence In/Out, call `Sequence.createSubsequence(true)`, open the generated sequence with `Project.openSequence(sequenceID)`, and then apply validated edit actions inside that work sequence.

## Action Capability Matrix

| Action | Current repo support | Risk | AI편집 policy |
| --- | --- | --- | --- |
| Analyze active sequence | `projectContext()` / `projectPromptContext()` | Low | Allowed |
| Add sequence marker | `addSequenceMarker` | Low | Allowed |
| Select clip | `selectClip` | Low | Allowed |
| Set sequence in/out or work area | `setSequenceInOut`, `setWorkArea` | Low/Medium | Allowed with range validation |
| Disable clip | `setClipDisabled` | Destructive to timeline state | Preview + confirm only |
| Move clip | `moveClip` | Destructive | Preview + confirm only |
| Remove clip | `removeClip` | Destructive | Preview + confirm only, stop on first failure |
| Remove timeline range | `removeTimelineRange` | Destructive | Preferred subtitle-time delete primitive inside the AI edit nested sequence |
| Native razor/cut | Not directly implemented | High | Deferred |
| AI edit nested sequence | `prepareAiEditNestedSequence` using `createSubsequence(true)` | Medium | Default before destructive phase |

## Codex CLI Integration

The local CLI reports `codex-cli 0.137.0`. `codex exec --help` supports non-interactive execution, stdin prompt via `-`, `--skip-git-repo-check`, `--ephemeral`, `--ignore-rules`, `--sandbox read-only`, `--output-schema <FILE>`, and `--output-last-message <FILE>`.

AI편집 uses a dedicated adapter:

- finds `codex` / `codex.cmd`
- runs one non-interactive `codex exec` job
- passes prompt through stdin
- writes the final assistant message to a local output file
- constrains the output with `client/ai-edit-plan.schema.json`
- never opens the removed generic chat bridge UI

## Data Flow

```text
Premiere active sequence
  -> host.analyzeAiEditSequence()
  -> client sequence snapshot
  -> existing WhisperX subtitle result
  -> user goal + options
  -> Codex CLI prompt
  -> JSON edit plan
  -> client schema/action/range validation
  -> preview list
  -> user confirm
  -> host.prepareAiEditNestedSequence()
  -> open generated AI edit nested sequence
  -> host.applyAiEditPlan()
  -> host action allowlist + sequence/clip validation
  -> stop on first failure
```

## Algorithm Draft

1. Collect sequence structure: sequence key, name, end time, video/audio tracks, clip indices, clip start/end.
2. Collect subtitle segments from the current processed subtitle variant.
3. Block if there are no subtitle segments; show "먼저 자막 생성이 필요합니다. 자막 탭에서 자막을 생성하세요."
4. Build a compressed prompt containing user goal, intensity, execution mode, track summary, and subtitle segments.
5. Ask Codex to output only a JSON edit plan with summary, warnings, duration estimate, and action list.
6. Validate:
   - action type is allowlisted
   - action count <= 80
   - every action has a reason
   - time values are inside sequence range
   - clip actions reference existing track/clip indices
7. Render preview with warnings and destructive labels.
8. Apply only after explicit confirmation. By default the host creates an AI edit nested sequence from the analyzed range, opens it, and applies edits there.
9. Host revalidates the nested sequence key, action count, action types, time ranges, and target clips before executing any action.

## Failure Modes And Safety

- No active sequence: analysis fails with a host error.
- No subtitle result: plan generation is blocked before Codex runs.
- Codex unavailable/login missing: panel shows Codex CLI status and next action.
- Non-JSON Codex output: client rejects and keeps timeline unchanged.
- Sequence changed after analysis: host rejects by sequence key. If nested mode is enabled, the host first validates the original key, then applies to the generated nested sequence key.
- Unsupported or out-of-range action: client and host reject.
- Partial apply failure: AI편집 uses stop-on-first-failure and reports the failed index.

## Implementation Phases

1. Implement analysis, subtitle prerequisite, Codex JSON plan generation, validation, and preview. Done in this change.
2. Expand nested-sequence edit primitives beyond range removal once host-level dry-run tests exist.
3. Add native caption-track introspection if needed, while keeping generated subtitle history as the preferred source.
4. Add higher-level edit primitives such as ripple delete ranges or rough-cut assembly only after host-level dry-run tests exist.

## Sources

- Adobe Premiere Pro UXP API Reference: https://developer.adobe.com/premiere-pro/uxp/ppro_reference/
- Adobe UXP API overview: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/apis/
- Premiere Pro scripting reference for `Sequence.createSubsequence()`: https://ppro-scripting.docsforadobe.dev/sequence/sequence/
- Premiere Pro scripting reference for `Project.openSequence()`: https://ppro-scripting.docsforadobe.dev/general/project/
- Adobe CEP PProPanel sample: https://github.com/Adobe-CEP/Samples/tree/master/PProPanel
- OpenAI Codex CLI getting started: https://help.openai.com/en/articles/11096431
- Local command check: `codex --version`, `codex exec --help`
