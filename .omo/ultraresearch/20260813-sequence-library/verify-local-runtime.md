# Verification: local runtime and repository surface

- Environment: Windows, Node `v24.18.0`.
- Installed Premiere executable: `C:\\Program Files\\Adobe\\Adobe Premiere Pro 2025\\Adobe Premiere Pro.exe`.
- File/product version: `25.6.3.2` / `25.6.3`.
- Static repository verification at SHA `aa46605a3bbcb581b63c1f8e22de527beb995fb9` found sequence list/open and timeline inventory functions, but no `exportAsProject` or `importSequences` production wrapper.
- Verdict: CONFIRMED for local host/version availability and implementation gap.
- Live behavioral verdict: NOT RUN. There is no disposable Premiere fixture project or supported non-interactive project-driving harness in the repository, and launching/editing a user's live project would violate the read-only research scope. The implementation-time fidelity fixture is specified in `wave-2-librarian-qa-fixture.md`.
- Final research gate: APPROVED after correcting exported-project GUID discovery and acknowledging the optional legacy CEP `app.projectManager` surface. Evidence: `.omo/evidence/sequence-library-research-corrected-gate-review.md`.
