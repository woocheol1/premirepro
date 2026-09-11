# Subtitle full-view implementation — 2026-09-09

Status: requested UI behavior implemented; scoped installed-panel update applied.

| Before | After | Why |
| --- | --- | --- |
| Preview capped at 144–200px | 280–560px standard preview; full-panel expanded editor | More readable editing space |
| Correction block below preview | Preview / Words / Review-Correction / Titles-Description tabs | One task surface at a time |
| No expanded edit surface | Same editor DOM moved into accessible dialog | Preserves edits, mode, handlers and scroll |

Full view has a visible close button, Escape handling, keyboard focus containment and return focus. Focused text edits persist before moving the editor. Hidden background attributes are restored on close. Tool/stage/subtab changes close expanded view. No transition animates the layout change. Correction diff remains available within the correction tab.

Validation:
- focused-tests.log: 61/61 subtitle model, gap-persistence and new workspace contracts passed.
- layout-tests.log: 10/10 affected layout/tab contracts passed.
- browser.log and installed-browser.log: actual Chrome rendering at 375×640, 533×820, 980×820, 1280×900. All three modes, text edit + history capture, split/merge, tab isolation, Escape, focus return, focus after blur, and tool-change cleanup passed. Exactly one preview element remains.
- In the 533×820 fixture, standard list height=344.39px and full-view list height=593.66px. Narrow formatting controls remain usable.
- Browser QA used mock CEP/file/license adapters; native Premiere timeline mutation was not performed. Installed-source browser QA serves the exact installed client files. Premiere restart is needed to reload the panel.
- Syntax checks passed for index.js, i18n.js and subtitle-preview-workspace.js. No build step is needed for this CEP source UI.

Broader panel/sequence suite: 246/256 passed. The following failures remain in separate existing/concurrently edited areas; they were not changed to force this task green:
- audio tool is moved into utility subtabs and exposes speed pitch controls
- subtitle correction language selection drives Codex prompt and corrected metadata
- detected silence review starts collapsed after sequence or clip selection
- silence removal closes gaps with Premiere ripple removal instead of manual clip shifting
- caption payload uses processed subtitle entries without NG filtering
- subtitle creation and timeline-caption loading require a validated selected sequence
- subtitle sequence ranges normalize Premiere tick-string times before building targets
- subtitle tab can load a managed SRT exported beside the Premiere project
- project media explorer exposes an ordered accessible host-backed inventory
- subtitle delivery stage exclusively exposes caption and file export controls

Deployment:
- Exact preview workspace HTML region, controller wiring, preview sizing and labels updated in installed client files.
- New subtitle-preview-workspace.js copied. Final keyboard-focus correction applied with a previous-content guard.
- Prior installed files retained in this directory. Source and unrelated installed changes preserved.
- No installer build, release distribution or user project data change.
