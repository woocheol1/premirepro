# Managed Timeline Caption SRT Design

Date: 2026-09-01

## Objective

Replace the unsupported CEP caption-track read attempt with a repeatable managed-SRT workflow. A user reviewing the active Premiere sequence can export its captions to a predictable SRT beside the saved `.prproj`, overwrite the same file on later refreshes, and load either the existing file or a newly overwritten version into the subtitle review surface.

## Platform Constraint

The installed panel supports Premiere Pro 14.0 and later through CEP. CEP exposes caption-track creation but does not expose a supported API for enumerating and reading existing caption tracks or exporting one directly to SRT. The panel must not claim that it can perform a headless Premiere caption export, invoke undocumented QE APIs, or automate localized Premiere menus and native dialogs.

The managed workflow automates path selection, overwrite detection, loading, validation, and review. The user still performs Premiere's native caption export to the displayed path.

## Managed File Identity

The managed file lives beside the saved Premiere project:

```text
<project-directory>/<project-base>__<sequence-name>__timeline-captions.srt
```

- Project and sequence components use the existing filename sanitizer.
- The active sequence identity is part of the result ownership contract.
- Different sequences in one project receive different files.
- Repeated refreshes of the same sequence reuse the same path.
- An unsaved project is rejected before any file or watcher is created.

## User Flow

### Selecting the timeline source

Selecting `타임라인 캡션` no longer calls the unsupported `readSequenceCaptions` CEP route. The source card becomes active and explains that `타임라인 캡션 새로고침` manages a project-side SRT.

### Pressing refresh

The panel resolves the current project and active sequence again before showing any action. It then presents an accessible modal containing:

- project and sequence names;
- the exact managed SRT path;
- whether the file currently exists;
- its last modified time and byte size when it exists;
- a clear statement that Premiere's native caption export must target this path.

When no managed file exists, actions are:

1. `내보내기 대기 시작` — starts watching the exact path for the first valid SRT;
2. `프로젝트 폴더 열기` — opens the destination folder without starting a watcher;
3. `취소`.

When a managed file exists, actions are:

1. `기존 파일 불러오기` — immediately validates and loads the current file;
2. `덮어쓰기 대기 시작` — snapshots the current file signature and waits for a newer replacement;
3. `프로젝트 폴더 열기`;
4. `취소`.

The overwrite action is not destructive by itself. It waits for Premiere to replace the same file and never deletes or truncates the existing SRT.

### Waiting for export

The waiting state shows the target filename, elapsed state, and a `대기 취소` action. It uses a bounded file watcher owned by the timeline-caption flow:

- missing-file mode completes when a non-empty file appears;
- overwrite mode completes only when size or modification time changes from the captured signature;
- the watcher stops after two minutes, on explicit cancellation, on sequence change, when leaving the subtitle tool, and after success or error;
- only the exact managed path is observed.

On detection, the panel reads and validates the file, then transitions directly to the review state.

## SRT Loading Contract

The loader:

1. confirms the active project and sequence still match the modal snapshot;
2. reads the exact managed file as UTF-8 and tolerates a UTF-8 BOM;
3. parses it through the existing subtitle SRT parser;
4. rejects an empty or malformed result without replacing the current review result;
5. creates a timeline-owned review result with one source track labelled `관리 SRT`;
6. records the managed path, file signature, active sequence key, and load time;
7. preserves the existing generated-caption result in the source store;
8. activates the timeline source without writing it into generated-subtitle history.

Edits made in the review surface remain panel-side edits. They do not silently overwrite the managed source SRT. The existing delivery action may create a new Premiere caption track from the edited result.

## Status And Error Copy

Status copy distinguishes these states:

- no managed export yet;
- an existing export is available;
- waiting for first export;
- waiting for overwrite;
- export detected and loading;
- loaded with caption count and timestamp;
- cancelled;
- timed out;
- project or sequence changed;
- file missing, empty, malformed, unreadable, or outside the expected project folder.

The previous unsupported-CEP error is removed from the normal timeline source flow. Errors remain explicit and preserve the last valid review result.

## UI And Accessibility

- Reuse the existing panel modal visual language and design tokens.
- The modal has a labelled dialog, descriptive text, keyboard focus containment, Escape cancellation, and focus return to the refresh button.
- Paths wrap without causing horizontal overflow at 375px.
- Buttons stack at the narrow breakpoint and remain at least the existing compact control height.
- Waiting and result messages use the existing live status region.

## Tests

### Unit and contract tests

- deterministic managed filename for project and sequence names;
- unsaved project rejection;
- first-export and overwrite modal copy;
- existing-file load versus overwrite-wait behavior;
- unchanged signature does not load;
- changed signature loads once and disposes the watcher;
- timeout, cancellation, sequence change, malformed SRT, and read failure preserve the previous result;
- loaded timeline results remain outside generated history;
- the unsupported `readSequenceCaptions` route is not called by the timeline-source UI.

### Browser QA

Use real Chrome at 375, 768, and 1280 pixels to exercise:

- missing file;
- existing file;
- waiting;
- timeout/error;
- successful load;
- keyboard focus and Escape;
- long Korean project, sequence, and path text.

### Premiere QA

With a saved test project containing a caption track:

1. select the timeline source and start first-export waiting;
2. export from Premiere to the displayed managed path;
3. observe automatic loading;
4. edit a caption in Premiere;
5. choose overwrite waiting and overwrite the same SRT;
6. observe the refreshed text and caption count;
7. switch sequences and verify a separate managed filename;
8. cancel waiting and verify no watcher or file mutation remains.

## Release Impact

This change adds no bundled dependency, model, executable, installer component, or public artifact. It only writes user-authorized generated media beside the user's saved project. Installer packaging remains unchanged, so this is not a new public installer candidate.

## Non-goals

- Headless export of Premiere caption tracks from CEP.
- Undocumented QE DOM caption access.
- Keyboard or menu automation of Premiere's export dialog.
- Automatic replacement of the original Premiere caption track.
- Deleting prior managed SRT files.
