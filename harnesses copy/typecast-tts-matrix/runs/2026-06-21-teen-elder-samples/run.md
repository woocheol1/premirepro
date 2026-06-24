# Typecast Teen/Elder Korean Sample Run

Date: 2026-06-21

## Scope

- Provider: Typecast
- Model: `ssfm-v30`
- Ages queried: `teenager`, `elder`
- Sample text: `트파 스튜디오입니다. 음성을 테스트합니다`
- Output pattern: `backend/static/voice_samples/typecast_voice_{voice_id}_sample_v2.mp3`

## Source Flow

- Voice inventory: Typecast `/v2/voices` with `age=teenager|elder` and `model=ssfm-v30`
- Audio generation: existing `TypecastService.generate_speech(..., language="kor")`
- Runtime URL: `/static/voice_samples/typecast_voice_{voice_id}_sample_v2.mp3`
- Korean verified routing: `backend/data/voice_metadata.json` with `language=kor`, `default_language=kor`, and `recommended_languages=["kor"]`
- Install packaging: `build_test_noconsole.py` copies `backend/static` to `static` and `backend/data/voice_metadata.json` to `data/voice_metadata.json`; `runtime_resource_manifest.py` audits Typecast Korean sample files from metadata.

## Results

| Group | Count | Generated | Failed |
| --- | ---: | ---: | ---: |
| `teenager` | 25 | 25 | 0 |
| `elder` | 26 | 26 | 0 |
| Total | 51 | 51 | 0 |

## Metadata Promotion

- Created metadata rows: 49
- Updated existing metadata rows: 2 (`tc_67ad583c7848a19031f798f7`, `tc_6731b292d944a485bc406efb`)
- Target age values retained from Typecast API: `teenager`, `elder`
- Sample URL values use forward slashes.

## QA Notes

- The previous harness run showed provider failures when the test script passed corrupted text through the shell path.
- This run constructed the sample sentence as Unicode code points before calling `TypecastService.generate_speech`, and the generated status file records the exact text.
- Non-target pre-existing untracked samples for child/young-adult voices were not promoted into metadata.

## Evidence

- Generation status: `.gstack/qa-reports/typecast-teen-elder-sample-status.json`
- Official Typecast docs checked:
  - `https://typecast.ai/docs/api-reference/voices/list-voices`
  - `https://typecast.ai/docs/api-reference/text-to-speech/text-to-speech`
  - `https://typecast.ai/docs/api-reference/voices/get-voice-details`
