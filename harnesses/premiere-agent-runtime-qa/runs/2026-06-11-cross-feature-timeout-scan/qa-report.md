# QA Report

## Scope Checked

- AI편집/Frame AI 기준 패턴 재검증
- 자막 생성, WhisperX, subtitle Codex 보정/번역
- TTS 생성
- 유틸리티 챕터/마커 Codex 분석
- 유틸리티 자막 제거 Codex/FFmpeg
- 미디어 검색/다운로드
- 무음 스캔
- 멀티캠 분석/적용
- bridge/host action timeout 구조

## Reproduced Issues

- Static harness evidence found duplicated subtitle/utility Codex runner behavior: fixed timeout directly killed Codex and rejected without soft progress or output-file recovery.
- Static harness evidence found common `runProcess()` behavior: fixed timeout directly killed external processes, so slow-machine status could not be surfaced for TTS/WhisperX/FFmpeg.
- Potential output mismatch was confirmed by code path: TTS and WhisperX could produce output files but still surface failure if timeout rejection won.

## Fix Summary

- Kept existing timeout values as soft thresholds where possible.
- Added separate hard caps to prevent unbounded background processes.
- Added output recovery only where the output can be reasonably verified:
  - Codex text output via `--output-last-message`
  - TTS WAV via file size and RIFF/WAVE header
  - WhisperX via generated SRT discovery
- Did not apply FFmpeg timeout recovery after kill because partial video/audio files can be unsafe; instead added slow status and post-success output validation.

## Verification

- Syntax checks passed.
- Focused Node regressions passed.
- AI편집/Frame AI Playwright harness passed.
- Full Node regression suite passed: 298/298.

## Manual Coverage Needed

- Live Premiere validation for real WhisperX long clips on low-spec GPU machines.
- Live Premiere validation for long TTS generation with the installed SuperTone runtime.
- Live Premiere validation for utility subtitle-removal FFmpeg jobs on long high-resolution clips.
- Live Premiere validation for host actions with very large projects, especially project-bin organization and multicam apply.
