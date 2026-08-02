# Ultraresearch Expansion Log

Core question: Can Premiere Pro import and place original Adobe Illustrator (`.ai`) and PDF (`.pdf`) files directly on a timeline through the CEP/ExtendScript path used by TF Agent, and what implementation preserves originals correctly?

## Research axes

1. Client payload and host import/insert call chain in this repository.
2. Historical intent and tests around AI/PDF proxy behavior.
3. Adobe official Premiere Pro supported still-image and document formats.
4. Adobe official Premiere Pro scripting APIs for `Project.importFiles`, `ProjectItem`, and timeline insertion.
5. Adobe official Illustrator/PDF compatibility semantics that affect `.ai` importability.
6. Real-world Premiere scripting implementations and compatibility reports.
7. Design alternatives when the original can be imported but cannot behave as a timeline clip.

## Wave 1

- Status: complete
- Workers: repository payload chain; repository history/contracts; Adobe supported-format documentation; Premiere scripting API; Illustrator PDF-compatible-file semantics; real-world compatibility; Adobe sample/OSS implementations.
- Leads opened: PDF official counter-search; non-PDF-compatible AI behavior; current UXP API parity; downstream dual-import/result contracts.
- Leads closed: repository history (no earlier native AI/PDF-specific path); Adobe sample repo (generic import only, no AI/PDF special case); host API call chain (format validation is delegated to Premiere's importer).

## Wave 2

- Status: complete
- Expansion workers: `pdf_official_countersearch`, `dual_import_contract`, `ai_compat_countersearch`, `uxp_current_api`.
- Entry evidence: current Adobe format documentation lists `.ai` but not `.pdf`; current TF Agent replaces AI/PDF payload paths with cached PNG paths before host import.
- Leads closed: current official Premiere PDF path (none found after 12+ counter-searches); Premiere-specific PDF-compatible-AI requirement (undocumented); UXP format-expansion hypothesis (refuted); downstream `sourcePath` consumer (none).
- Leads opened: C++ importer feasibility for first-class PDF media; source/proxy truthfulness in current UI; official indirect PDF workflows.

## Wave 3

- Status: complete
- Expansion workers: `cpp_importer_pdf_feasibility`, `source_proxy_semantics`, `premiere_pdf_workarounds`.
- Entry evidence: UXP and ExtendScript expose the same path-import boundary; adding new codecs/formats belongs to the C++ SDK surface, while the existing PDF PNG path is a derived-media workflow.
- Leads closed: first-class PDF is architecturally possible only through a maintained native media importer; the present result UI cannot represent source-versus-proxy truthfully; Adobe's indirect workflows all make PSD/AI/AEP/rendered media the Premiere item rather than PDF.
- Residual empirical lead: live Premiere 2025 import of the user's exact AI file could be tested in a disposable project, but was not performed because this research task did not authorize mutating the open Premiere project.
- Convergence: achieved after two expansion waves. No unresolved lead changes the AI-direct/PDF-unsupported split.
