# Wave 3: Public tracked-mask project artifacts

## Findings

- Adobe sample: https://learndownload.adobe.com/pub/learn/premiere/create-clip-masks.zip
- ZIP SHA-256: `7FD923E071168D60E6332C72F668C8112113F23944E70585EAD8AB5D0F16B017`.
- `Pr_03_Precise clip masks_CS.prproj` is gzip (`1F 8B`), SHA-256 `97B812D974B1DEC1F541B43E4D4D78F0E2736F1D182ADE6BD42AE610BC7AC680`, decompressing to 3,151,554-byte `<PremiereData Version="3">` XML.
- Despite its tutorial name, it contains no serialized regular mask geometry/tracking; mask hits are only names/paths.
- No verified public Premiere 25/26 `.prproj` with a saved regular tracked mask was located after GitHub/Adobe/tutorial/archive searches.

## EXPAND

- CLOSED AS UNAVAILABLE: exact regular-mask XML nodes require a project saved after tracking Ellipse/Rectangle/Pen; no public specimen was found.
- Object Mask samples are unsuitable because the target product explicitly rejects Object Mask.

