# Verification: public Premiere mask tutorial project

- Artifact: https://learndownload.adobe.com/pub/learn/premiere/create-clip-masks.zip
- ZIP SHA-256: `7FD923E071168D60E6332C72F668C8112113F23944E70585EAD8AB5D0F16B017`
- Project SHA-256: `97B812D974B1DEC1F541B43E4D4D78F0E2736F1D182ADE6BD42AE610BC7AC680`
- Container: gzip magic `1F 8B`
- Decompressed: 3,151,554-byte XML, root `<PremiereData Version="3">`
- Search result: no mask geometry, Bezier path, feather/expansion, tracked keyframes or mask effect structures; “mask” hits were names/paths only.
- Verdict: REFUTED as a tracked-mask serialization fixture. CONFIRMED as evidence of `.prproj` gzip/XML container format.

