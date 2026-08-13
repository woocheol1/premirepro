# Ultraresearch Synthesis: 선택된 Premiere 시퀀스 라이브러리

Workers: 27 · Waves: 4 · Sources: 38+ · Verifications: 2 static/local, live Premiere fixture deferred

## Executive summary

기능은 구현 가능하다. 현재 TF-agent의 CEP/ExtendScript 구조에서도 선택된 현재 시퀀스를 네이티브 `.prproj`로 내보내는 `Sequence.exportAsProject(outputPath)`와 다른 프로젝트의 선택 시퀀스를 가져오는 `Project.importSequences(path, sequenceIDs)`가 존재한다. 현재 저장소에는 이 두 호출의 제품 래퍼만 없다. [Adobe scripting reference](https://ppro-scripting.docsforadobe.dev/sequence/sequence/#sequenceexportasproject) [Adobe CEP sample](https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/TypeScript/PProPanel-vscode/dom_app/src/Premiere.jsx#L95-L116)

다만 “시퀀스가 온전히 보존된다”와 “모든 원본 미디어/프록시/MOGRT/폰트/플러그인/Dynamic Link 파일까지 이동 가능한 폴더로 복사된다”는 별개의 약속이다. Adobe는 `exportAsProject`의 구성 미디어 범위나 실제 파일 복사를 정의하지 않는다. 레거시 CEP에는 `app.projectManager.options`와 `process()` 자동화 샘플이 있지만, 현재 UXP에는 동등 API가 없고 CEP transcode 실패 보고도 있어 기본 경로가 아닌 빌드별 실험 기능으로 취급해야 한다. 휴대 가능한 기본 패키지는 TF-agent가 별도의 의존성 그래프, 복사·해시 검증, 특수 의존성 경고/복구를 제공해야 한다. [Adobe Project Manager](https://helpx.adobe.com/uk/premiere/desktop/organize-media/transfer-files/copy-transcode-or-archive-project.html) [Pinned Adobe CEP Project Manager sample](https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L1800-L1847) [Adobe UXP reference](https://developer.adobe.com/premiere-pro/uxp/ppro-reference/)

## Recommended product contract

### 1. Sequence card package: high confidence

Each item is a folder containing `sequence.prproj`, `manifest.json`, `poster.png`, optional `media/`, and a machine-readable verification receipt. Preserve the source project unchanged. Store sequence name/ID, duration, frame rate, dimensions, created Premiere build, structure fingerprint, poster ticks, dependency summary, package status and size.

### 2. Save modes

- `Project only`: native project subset and poster. Fast; media may remain linked to original paths.
- `Project + used media`: copy ordinary discovered source media with relative paths and SHA-256; explicitly flag unsupported/unknown dependencies.
- `Reference only` later: link a project shortcut instead of copying.
- `Trim/transcode/archive` later: do not claim this until live fidelity testing proves Project Manager/collector parity.

### 3. UI

Reuse the existing filesystem library catalog and card/list views (`client/index.html:709-833`, `client/index.js:10745-15365`). Default to poster cards, allow “current playhead” or an explicit timeline indicator time, and show duration, resolution/frame rate, media/dependency status, Premiere version and last verification. Poster-frame cards match Premiere's own Project Panel convention. [Adobe poster frames](https://helpx.adobe.com/in/premiere/desktop/get-started/customize-the-project-panel/customize-icon-view-in-project-panel.html)

### 4. Import receipt

Do not assume the source sequence's pre-export `sequenceID` survives `exportAsProject`. Immediately after export, open the emitted `.prproj`, enumerate its actual sequences/GUIDs, match the intended sequence using name plus independent metadata/fingerprint, record those exported-project GUIDs in the manifest, restore the original project by exact path/document identity, and close only the verified exported project. Before later import, snapshot destination identities; call `importSequences` with the discovered exported-project GUIDs; then verify the before/after delta and structural fingerprint. Adobe's UXP sample demonstrates open → enumerate GUIDs → restore → import, while the CEP sample demonstrates exact-path restore/close. [Pinned UXP sequence-import flow](https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/f924f04d0983e06b8126c2486d6c37bb8e52fb42/sample-panels/premiere-api/index.ts#L2496-L2532) [Pinned CEP restore flow](https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L821-L832) [Adobe selected sequence import](https://helpx.adobe.com/premiere/desktop/organize-media/import-files/import-selected-premiere-sequences.html)

## Codebase fit

- Sequence identity/list/open: `host/index.jsx:94-180, 1289-1447`.
- Full active timeline inventory and fingerprints: `host/index.jsx:10885-12397`, `client/timeline-inventory-model.js:1-184`.
- Existing library shell, persistence and thumbnails: `client/index.html:709-833`, `client/index.js:10745-15365`.
- Existing import/bin dedupe: `host/index.jsx:5921-6485`.
- Node filesystem/AppData/FFmpeg capabilities: `client/index.js:572-579, 4523-4562, 13706-15080`.
- Missing: sequence package model, `exportAsProject`/`importSequences` host wrappers, recursive nest graph, proxy/MOGRT dependency extraction, native sequence poster backend, package integrity/recovery and fidelity harness.

## Dependency policy

- Ordinary media: copy/hash/relink candidate.
- Nested and multicam sequences: recursively traverse by stable ProjectItem/sequence identity with cycle guards.
- Proxies: separate external references; copy master and proxy only when discoverable, never assume attachment survives. [Adobe proxy workflow](https://helpx.adobe.com/premiere/desktop/organize-media/ingest-proxy-workflow/create-proxies.html)
- MOGRT/graphics: record package/font/source requirements; render/flatten fallback when source cannot be transferred. [Adobe MOGRT workflow](https://helpx.adobe.com/premiere/desktop/add-text-images/use-motion-graphics-templates/add-motion-graphic-templates-to-a-sequence.html)
- Dynamic Link: copy `.aep` and its dependencies only through an explicit policy; otherwise render-and-replace. [Adobe Dynamic Link](https://helpx.adobe.com/premiere/desktop/use-premiere-with-other-apps/working-with-other-adobe-applications/share-assets-between-after-effects-and-premiere-using-dynamic-link.html)
- Merged clips, fonts, LUTs and third-party plug-ins: requirements/warnings; do not redistribute unlicensed binaries/fonts. [Adobe font licensing](https://helpx.adobe.com/in/fonts/using/font-licensing.html) [Adobe plug-ins](https://helpx.adobe.com/premiere/desktop/use-premiere-with-other-apps/plug-ins.html)

## Poster backend

- UXP 25.6+: `Exporter.exportSequenceFrame` at exact `TickTime`; explicit dimensions and awaitable completion. [Adobe Exporter](https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/exporter)
- Current CEP: Media Encoder still preset fallback, exact timebase-derived one-frame duration, serialized job, completion/file-size verification and in/out restoration. Do not copy Adobe sample's fixed `0.033` seconds. [Pinned CEP sample](https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L128-L165)
- External FFmpeg is not an equivalent thumbnail source because it cannot reproduce the edited/composited timeline.

## Package integrity

Write into a staging directory; stream-copy and SHA-256 each file; verify size/hash; atomically rename; write `manifest.json` and the completion marker last. Use package-relative `/` paths, reject traversal/duplicates, keep absolute source URI only as provenance, and never overwrite committed content silently. [Git LFS spec](https://github.com/git-lfs/git-lfs/blob/af13aa8f259f958049d3703252068e125b412d5e/docs/spec.md#L217-L223) [rclone partial-file model](https://github.com/rclone/rclone/blob/cfdc9d05584f4bc97e6279394a3e2e8a207988a9/docs/content/docs.md#L1070-L1089)

## Compatibility

Core save/import can ship in CEP after target-version tests. UXP 25.6+ should become the primary adapter; 26.2 adds project validation/converters and 26.3 adds optional APIs. Feature-detect every newer API. Preserve the original `.prproj`; create an upgrade copy because backward compatibility is not guaranteed. [Adobe UXP Project](https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/project) [Adobe project compatibility](https://helpx.adobe.com/premiere/desktop/organize-media/create-projects/backward-compatibility-of-projects.html)

## Implementation phases

1. V1: project-only sequence card, manifest, poster, import receipt, offline/unsupported preflight.
2. V1.5: ordinary used-media copy with streaming hashes, progress, cancel/recovery, relink assistance.
3. V2: recursive special dependencies, package repair, multi-version UXP adapter.
4. Optional experimental CEP collector: enable `app.projectManager` copy mode only on exact Premiere builds that pass live source/destination/relink postconditions; enable transcode only after codec and relink verification.
5. Later: trim/transcode/object-pool dedupe and production-grade archive parity.

## Contradictions resolved

- Some sources call `exportAsProject` a project containing sequence/media; none proves a self-contained byte-level archive. Resolution: project serialization is guaranteed, media copying is test-gated.
- Adobe UI docs call selected-project import complete, while the scripting method documents only input/return. Resolution: use API plus a structural post-import receipt, not return code alone.
- Earlier research incorrectly characterized Project Manager automation as absent. Resolution: legacy CEP exposes it; current UXP does not. CEP mode remains optional because its completion/cancellation contract is weak and transcode failures are reported.
- The original and exported sequence GUIDs were initially treated as a possible handoff. Resolution: never assume equality; open and enumerate the emitted project, then store its actual GUIDs.
- CEP sunset timing is described as a plan while current portals still document CEP. Resolution: no exact removal-date claim; implement UXP migration without assuming a date.

## Gaps and manual QA gate

Installed local Premiere is 25.6.3, but no disposable sentinel `.prproj` or non-interactive live-project harness exists. Live execution was therefore not performed in this read-only research turn. Before release, the specified fixture must test GUID discovery/restore, nests, captions, MOGRT, proxies, multicam/merged clips, Dynamic Link, LUT/fonts/plugins, Project Manager copy/transcode, collisions, invalid IDs, offline media and exact thumbnail frames across supported Premiere versions. These are empirical product gates, not unresolved research searches.

## Expansion trace

- Wave 1: 14 axes mapped codebase, Adobe APIs, media collection, formats, thumbnails, compatibility and precedents.
- Wave 2: 8 lead families resolved schema reuse, supported CEP calls, dependency policy, integrity, UX, compatibility and QA.
- Wave 3: 3 remaining leads examined import semantics, export fidelity boundary and V1 scope; final audit reopened two assumptions.
- Wave 4: 2 corrective leads proved the open/enumerate/restore GUID workflow and legacy CEP Project Manager surface/UXP gap.
- Convergence: zero unchecked research leads; remaining questions are explicitly live-test-only because the public contract is silent or reliability is version-shaped.
