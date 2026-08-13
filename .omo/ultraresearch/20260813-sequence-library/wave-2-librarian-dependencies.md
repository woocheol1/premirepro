# Wave 2: dependency classes

- Dependency policy must distinguish sequence references (nests/multicam), external media (masters/proxies/caption sidecars), synthetic items (merged clips), templates (MOGRT), cross-app links (AE/Dynamic Link), and environment requirements (LUTs/fonts/plugins).
- Adobe primary sources confirm reference-based behavior for nested sequences and Dynamic Link; other classes have incomplete public Project Manager guarantees.
- Sources: https://helpx.adobe.com/premiere/desktop/edit-projects/edit-nested-sequences/nest-a-sequence-in-another-sequence.html , https://helpx.adobe.com/premiere/desktop/use-premiere-with-other-apps/working-with-other-adobe-applications/share-assets-between-after-effects-and-premiere-using-dynamic-link.html , https://helpx.adobe.com/uk/premiere/desktop/organize-media/ingest-proxy-workflow/attach-proxies-to-full-resolution-media.html , https://helpx.adobe.com/premiere/desktop/correct-color/add-color-effects/install-custom-look-up-table-files.html , https://helpx.adobe.com/uk/premiere/desktop/add-video-effects/types-of-effects/types-of-effects.html
- Every node needs class, path/identity, embedded/copied/reference status, requirements, and transfer safety. Unknowns must remain explicit.

## EXPAND

- LEAD: empirical target-version QA is required for nested, multicam, MOGRT, caption and LUT closure.
- DEAD END: no complete public Adobe dependency-closure matrix exists.

