# Ultraresearch Synthesis: Dagger and personal/imported Premiere effects

Workers: 13 · Waves: 3 · Sources/artifacts: 25+ · Verifications: 3

## Executive summary

**No. If “personal imported effects” means user-created or imported Premiere effect presets (`.prfpset`), Dagger does not list, search, import, or directly apply them.** Dagger's documented and demonstrated catalog contains individual `VIDEO EFFECTS` and `AUDIO EFFECTS`; the creator explicitly states that effect presets are unavailable/unsupported in Dagger and assigns preset support to Excalibur. [Source 1] [Source 3] [Source 6] [Source 7]

The official overview video shows individual effect search/application and says video/audio effects are listed in Spell Book. The product GIFs likewise expose only effect categories, favorites, and hidden effects. No preset category or import workflow appears. [Source 1] [Source 8] [Verification A]

There is one important terminology split. A separately installed third-party plug-in effect may plausibly appear if Premiere loads it as an ordinary effect, because installed plug-ins expand Premiere's available effect set. However, Dagger never explicitly guarantees named third-party plug-ins, and this could not be runtime-tested locally. Even when the plug-in effect appears, its internal presets or a user's imported `.prfpset` preset remain outside Dagger's documented catalog. [Source 14] [Source 1] [Verification C]

## Findings by theme

### 1. Dagger's supported unit is an effect, not an effect preset

- Product copy: search/apply video/audio effects; favorite/hide effects; assign shortcuts/control surfaces. [Source 1]
- Search Bar manual: type an effect name, choose it, press Enter. [Source 2]
- Spell Book manual: command groups are `VIDEO EFFECTS` and `AUDIO EFFECTS`, with no Presets group. [Source 3]
- Settings manual: Favorites and Hidden lists operate on effects. [Source 4]

Verified: yes.

### 2. Personal/imported presets are explicitly excluded

- The creator's Adobe Community announcement states that effect presets are not accessible with Dagger. [Source 6]
- The creator's Reddit launch thread says effect presets are unsupported and contrasts `Dagger — effects only` with Excalibur's effect-preset support. A user later reported that saved presets did not appear; the creator answered that Dagger has effects only. [Source 7]
- Adobe itself documents effect presets as a separate Presets-bin asset and documents import/export separately from ordinary effects. [Source 10] [Source 11]

Verified: yes. This directly answers the core question.

### 3. What the videos actually show

- Promo video: narrative marketing; no technical preset claim. [Source 9]
- Overview 00:03-00:20: apply effects through search/shortcut. [Source 8]
- Overview 00:37-00:45: video/audio effects are listed in Spell Book; individual effects can receive shortcuts. [Source 8]
- Overview about 01:18: first-letter search `v r` selects and applies Volumetric Rays. [Source 8]
- Site GIFs demonstrate Warp Stabilizer search/application, individual-effect shortcuts, and Favorites/Hidden effect lists. [Source 1] [Verification A]

Verified: yes for individual effects; no evidence of preset support.

### 4. Why preset support is a different technical problem

Adobe's public APIs expose effects/components but do not document a preset-catalog enumeration or apply-preset-by-name API. The vendor explains that Premiere has no direct command to apply presets, so Excalibur reconstructs effects and parameter values with limitations for keyframes and Lumetri presets. [Source 12]

A pinned open-source analogue independently demonstrates the distinction: it obtains ordinary effects from QE lists but separately discovers/parses `.prfpset` files and reconstructs each preset's effects/parameters. [Source 15]

Verified: yes as technical context; it explains why an ordinary effect search does not automatically inherit preset support.

### 5. Third-party plug-in effects

Adobe says installed compatible plug-ins expand Premiere's effect availability. Dagger says it searches video/audio effects, so it is reasonable to expect many installed plug-in effects to appear if Premiere exposes them normally. [Source 14] [Source 1]

But no examined Dagger page/video names Sapphire, BCC, Universe, Twixtor, Neat Video, or another clearly third-party effect. The local machine has Premiere but not Dagger/Spell Book or the named test plug-ins, so a real integration test was unavailable. [Verification C]

Verified: partial/inference only. Do not treat universal third-party plug-in compatibility as guaranteed.

## Codebase findings

Not applicable: the question concerns an external closed-source product. Research artifacts are stored under `F:\CursorDevelopment\app\premirepro\.omo\ultraresearch\20260828-001129`.

## Sources (ranked)

1. https://knightsoftheeditingtable.com/dagger — official current product page and GIFs.
2. https://manuscript.knightsoftheeditingtable.com/extensions/dagger/search-bar.md — official search workflow.
3. https://manuscript.knightsoftheeditingtable.com/extensions/dagger/spell-book-shortcuts.md — official command taxonomy.
4. https://manuscript.knightsoftheeditingtable.com/extensions/dagger/settings.md — official favorites/hidden behavior.
5. https://manuscript.knightsoftheeditingtable.com/extensions/dagger/change-log.md — official current changelog through 1.0.3.
6. https://community.adobe.com/feature-requests-730/keyboard-shortcut-for-effects-presets-pleeeeease-1329819/index1.html — creator's explicit Dagger preset exclusion.
7. https://www.reddit.com/r/premiere/comments/1qonsig/dagger_free_extension_to_apply_effects_with_the/ — creator launch thread, product boundary, and user follow-up.
8. https://www.youtube.com/watch?v=3F9oI8fbNbI — official overview video and native captions.
9. https://www.youtube.com/watch?v=enEpuLCjo5Q — official promo video and native captions.
10. https://helpx.adobe.com/premiere/desktop/add-video-effects/apply-video-effects/effect-presets.html — Adobe's effect-preset model.
11. https://helpx.adobe.com/premiere/desktop/organize-media/import-files/import-and-export-presets.html — Adobe preset import/export workflow.
12. https://forum.knightsoftheeditingtable.com/d/484-extendscript-api-to-add-presets — vendor technical explanation and limitations.
13. https://manuscript.knightsoftheeditingtable.com/extensions/excalibur — vendor's separate preset-capable product.
14. https://helpx.adobe.com/au/premiere/desktop/add-video-effects/types-of-effects/types-of-effects.html — Adobe plug-in/effect availability model.
15. https://github.com/DanielGutierrezB/FX-Premiere/tree/aa7736e6a9b77fc51d60cfefa5f2125ed52ac3fb — pinned open-source analogue separating effect enumeration from `.prfpset` parsing.

Access date for web sources: 2026-08-28 KST.

## Verified claims

| Claim | Verdict | Evidence |
|---|---|---|
| Dagger searches/applies individual video/audio effects | CONFIRMED | Sources 1-4, 8; Verification A |
| Dagger lists/applies personal imported effect presets | REFUTED | Sources 6-7, 10-11; Verification A |
| Dagger 1.0.3 added preset support | REFUTED | Source 5; Verification B |
| Named third-party plug-in effects universally work in Dagger | UNRESOLVED | Sources 1, 14; Verification C unavailable |

### Verification artifacts

- Verification A: `verify-video-and-ui.md`
- Verification B: `verify-current-changelog.md`
- Verification C: `wave-3-explorer-local-install-check.md`

## Contradictions

- Some stale search/HTML results stopped at Dagger 1.0.2. A direct HTTP 200 fetch of the official Markdown changelog showed 1.0.3 dated 2026-07-26, resolving the version discrepancy. [Source 5] [Verification B]
- Generic “all video and audio effects” wording could be read to include third-party plug-ins, but no named plug-in proof exists. This remains a qualified inference rather than a guarantee. [Source 1] [Source 14]

## Gaps

- No local Dagger/Spell Book installation and named third-party test plug-in were available, so named plug-in behavior was not empirically tested.
- The public download is email-mediated; no gated installer was obtained or inspected.
- These gaps do not affect the core preset conclusion because the creator explicitly excludes effect presets.

## Expansion trace

- Wave 1: seven independent axes mapped official product/docs, videos, Adobe's preset model, user reports, version history, technical artifacts, and dynamic UI. Ten leads surfaced.
- Wave 2: direct Manuscript/sitemap crawl closed all docs/version leads; adversarial audit found no preset-support counterexample; public installer metadata was exhausted; third-party effects produced one local-test lead.
- Wave 3: the local-test lead closed as unavailable due to missing Dagger/test plug-ins; final audit found no unchecked preset-support leads. The 1.0.3 discrepancy was resolved against the live primary Markdown source.
- Convergence reason: zero unchecked leads remain for the core question.
