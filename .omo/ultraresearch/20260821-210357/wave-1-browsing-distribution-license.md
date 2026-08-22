# Wave 1: Distribution and licenses

## Key findings

- FFmpeg licensing is exact-build dependent; prefer an identified LGPL-only build unless GPL obligations are intentionally accepted.
- Codec patents are separate from FFmpeg copyright licensing and remain a counsel/review item.
- Python/Node redistribution is feasible with full license and third-party notices; each wheel/model remains separately auditable.
- Public output remains installer-only. Large runtimes/models belong in a separate hashed, versioned optional runtime pack.
- Model weights should not be bundled unless their exact model-card terms permit it.

## Sources

- https://ffmpeg.org/legal.html
- https://www.python.org/psf/summary/
- https://github.com/nodejs/node/blob/main/LICENSE
- https://huggingface.co/docs/hub/models-gated
- https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation

## EXPAND

- LEAD: verify actual FFmpeg build configuration - WHY: license/capability cannot be inferred from filename - ANGLE: local command output.
- LEAD: audit current package inventory/notices - WHY: adding runtimes can expand obligations - ANGLE: repository inventory.
- DEAD END: codec patent conclusions require qualified legal review and target-market facts.

