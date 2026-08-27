# Expansion Log

## Phase 0

- Core question: Premiere Pro 25/26의 최신 마스크 기능을 이 플러그인에서 어디까지 제어할 수 있는지, 기존 키프레임 감속/가속 실패를 어떻게 개선할지, 추가 가능한 제어를 공식 문서와 실사용 근거로 확정한다.
- Axis A: 현재 저장소의 CEP/ExtendScript 마스크·효과·키프레임 경로
- Axis B: 저장소의 Zoom/In 보간 구현과 25/26 호환성 실패 지점
- Axis C: UXP 전환 준비와 기존 속도 프로브
- Axis D: 컷아웃/AI 마스크 파이프라인과 Premiere 네이티브 마스크 연결 가능성
- Axis E: Adobe 공식 Premiere Pro UXP DOM의 마스크/ComponentParam/키프레임 API
- Axis F: Adobe 공식 ExtendScript DOM과 QE 비공개 API
- Axis G: Premiere Pro 25.x/26.x 마스킹·Object Mask·tracking 변경점
- Axis H: 시간/공간 보간, ease-in/ease-out, velocity/tangent 제어 한계
- Axis I: C++ SDK/AEGP/Premiere 효과 SDK를 통한 마스크·파라미터 제어
- Axis J: 서드파티 플러그인/스크립트 실사용 사례와 한계
- Axis K: 버전 탐지·capability matrix·fallback 설계
- Axis L: 공개 샘플과 OSS 구현의 실제 호출 패턴
- Axis M: 사용자 워크플로 관점의 추가 제어 후보
- Axis N: 한국어/커뮤니티의 25/26 회귀·버그 증언
- Codebase relevant: yes
- External: yes
- Browsing: yes
- Verification likely: yes
- Report requested: no; Markdown synthesis is the deliverable

## Wave 1

- Spawn target: 14 distinct research lanes (4 codebase, 6 documentation/web, 2 browser-oriented, 2 repo deep-dives).
- Status: opening.

### Returns journaled

- repo-mask-paths: closed, no new lead.
- repo-keyframe-ease: opened runtime interpolation probe and real Effect Controls observation.
- repo-uxp-transition: opened version matrix, mask classification, write probe, Hybrid smoke.
- repo-cutout-bridge: opened raster matte vs vectorization architecture.
- official-uxp-dom: opened package declaration/SHA pin check.
- official-extendscript: opened QE isolation and supported alternatives.
- official-mask-releases: opened beta-build chronology and later beta sweep.
- keyframe-math: opened enum discovery, UI round-trip, persistence probes.
- cpp-sdk: opened exact header inspection and arb-parameter proof.
- third-party: opened presets/custom-effect/Mocha/shortcut comparison.
- browser-mask-ui: opened public mutation API recheck.
- browser-regressions: opened stable fix and version-specific regression matrix.
- repo-official-samples: pinned Adobe sample and opened npm declarations only.
- repo-community: closed; real implementations stop at values + interpolation enum.

## Wave 2

- Spawned: enum/type declarations; mask mutation API recheck; regression matrix; architecture comparison; local SDK inspection; executable repo verification; Clip-vs-Frame semantics.
- Leads opened: runtime symbolic constants; unsupported Object Mask mutation; 26.0 easing reset/fix boundary; exact fallback architecture; native arb-data support; mock-vs-host verification gap; redesigned mask coordinate mode.

### Returns journaled

- enum-types: opened declaration-generator/history audit.
- mask-mutation: closed; no supported mutation surface found.
- regression-matrix: opened distinct 26.2.3 inheritance issue.
- architecture: opened independent final capability/design audits.
- local-sdk: external SDK inspection cannot be completed from current workspace.
- clip-frame: closed supported API lane; UI-only mode selection remains.

## Wave 3

- Spawned: declaration history; 26.2.3 inheritance status; independent 25/26 capability matrix; rigorous design review.
- Convergence target: close all public/documented leads and isolate remaining work that requires an actual Premiere installation or externally downloaded SDK.

### Returns journaled

- types-history: contradiction resolved; runtime host Constants are authoritative; closed.
- ease-inheritance: confirmed unresolved upstream distinct from 26.0 reset; closed.
- capability-matrix: public/version cells audited; per-build legacy guarantee remains an explicit gap.
- design-review: REVISE; opened four final validation lanes.

## Wave 4

- Spawned: live-matrix feasibility; UXP write/action runtime hazards; true Track Matte Key route; native curve limits/reporting.
- Convergence target: close all leads that can be resolved without modifying a live user project or downloading external SDKs.

### Returns journaled and closed

- live-matrix: blocked by running user session, stale 25.6.3 UXP binding, and absence of a disposable project; closed as an external/manual validation gap.
- UXP runtime hazards: action-scope rule resolved; open sample issue is not clean host proof; remaining behavior requires live validation.
- Track Matte: feasible only after runtime match-name/parameter discovery; closed as a future prototype, not a current capability.
- native limits: source/test limits and metadata bug fully mapped; closed for research.

### Convergence

- Four waves completed, including three expansion waves after the initial saturation wave.
- No unchecked public-documentation or repository leads remain.
- Remaining leads require one of: an explicitly disposable live Premiere project/session, external Adobe SDK downloads, or a product architecture decision. They are recorded as validation gaps rather than asserted capabilities.
