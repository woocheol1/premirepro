# Wave 1: Local/offline video AI

## Key findings

- CPU-first practical stack: FFmpeg + scene detection + Whisper + CLIP/SigLIP + OCR; it yields metadata, scenes, transcript, and semantic retrieval without a large VLM.
- Qwen2.5-VL 3B/7B is a strong optional local reasoning tier, but desktop latency/VRAM depends heavily on quantization and frame budget.
- PySceneDetect is a preprocessing tool, not semantic understanding; it can reduce VLM calls dramatically.
- Florence-2 is frame-level caption/OCR/grounding, not temporal reasoning.
- Windows support should avoid hard dependency on decord and use FFmpeg/torchvision paths.
- Model weights must remain optional and license-audited; source repository license does not automatically cover every checkpoint.

## Sources

- https://github.com/QwenLM-corp/Qwen2.5-VL/blob/96588727e44c78b25ba03ea03b8e12f7e64fd0da/README.md
- https://github.com/Breakthrough/PySceneDetect/blob/131c5f60c9d40dd8fd281941d9b10a6a44fed4cc/README.md
- https://github.com/openai/CLIP/blob/d05afc436d78f1c48dc0dbf8e5980a9d471f35f6/README.md
- https://github.com/openai/whisper/blob/5f86d1d86363843179951550570367b37c5d6f78/README.md

## EXPAND

none - model-specific latency/VRAM requires target-hardware benchmarking.

