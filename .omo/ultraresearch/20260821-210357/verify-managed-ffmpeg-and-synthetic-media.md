# Verification: Managed FFmpeg and synthetic media

## Managed runtime

- Resolved path: C:\Users\PC\AppData\Local\TFAgent\tools\ffmpeg\8.0.1\ffmpeg-8.0.1-essentials_build\bin\ffmpeg.exe
- Version: 8.0.1-essentials_build-www.gyan.dev
- Build flags include --enable-gpl, --enable-version3, --enable-static, libx264, libx265, libaom, libvpx, CUDA/NVENC/NVDEC/D3D acceleration.
- ffprobe at the same managed bin path reports matching versions.

## Synthetic execution

- Generated a two-second H.264/yuv420p MP4 and a two-second ProRes/yuv422p10le MOV with the managed binary.
- ffprobe returned format, codec, dimensions, pixel format, frame rate, duration, and size for both.
- One frame at 1.0 seconds was extracted successfully from both.
- H.264 frame SHA-256: FEFBE47D31D5B518EA4CF343CADE57122B64C511539BEE4D3723CB5F6FCDF1C7
- ProRes frame SHA-256: 8A69C570497C19A38F2DF59C415F9CB1F2F21DD625CE79DEEC42C88A8E74FDAC

## Targeted tests

- library preview/audio, card hover playback, and MOV-to-H.264 proxy tests: 3 passed.
- Library-supported video-extension host classification: 1 passed.

## Limits

- No real Premiere/CEP session was launched.
- No representative camera/VFR/HDR/MXF/corrupt corpus exists in the repository, so broad media compatibility and browser playback remain implementation QA gates.

