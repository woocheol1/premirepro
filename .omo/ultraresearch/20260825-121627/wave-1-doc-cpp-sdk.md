# Wave 1: native C++ SDK

- A Premiere effect can render its own matte from its own parameters, but no official host-mask read/write surface was found.
- AE AEGP Mask Suites are After Effects-only evidence. Effect-owned arbitrary data can hold tracked geometry and custom interpolation, subject to Premiere validation.
- UXP Hybrid (26.2+) is the likely split: UXP orchestration plus native tracking/rendering.
- Sources: https://developer.adobe.com/premiere-pro/ ; https://ae-plugins.docsforadobe.dev/aegps/aegp-suites/ ; https://ae-plugins.docsforadobe.dev/effect-details/arbitrary-data-parameters/
- EXPAND: inspect exact Premiere SDK headers and run an arb-parameter proof.

