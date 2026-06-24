# Typecast Middle-Age Korean Sample Run

Date: 2026-06-21

## Scope

- Provider: Typecast
- Model: `ssfm-v30`
- Age queried: `middle_age`
- Promotion limit: first 20 unverified voices, sorted by `voice_name`, then `voice_id`
- Sample text: `트파 스튜디오입니다. 음성을 테스트합니다`
- Output pattern: `backend/static/voice_samples/typecast_voice_{voice_id}_sample_v2.mp3`

## Source Flow

- Voice inventory: Typecast `/v2/voices` with `age=middle_age` and `model=ssfm-v30`
- Existing Korean verified exclusion: `backend/data/voice_metadata.json` rows with `language=kor` or `recommended_languages` containing `kor`
- Audio generation: existing `TypecastService.generate_speech(..., language="kor")`
- Runtime URL: `/static/voice_samples/typecast_voice_{voice_id}_sample_v2.mp3`
- Korean verified routing: `backend/data/voice_metadata.json` with `language=kor`, `default_language=kor`, and `recommended_languages=["kor"]`
- Install packaging: `build_test_noconsole.py` copies `backend/static` to `static` and `backend/data/voice_metadata.json` to `data/voice_metadata.json`; `runtime_resource_manifest.py` audits Typecast Korean sample files from metadata.

## Results

| Group | API Count | Already Korean Verified | Unverified | Selected | Generated | Failed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `middle_age` | 146 | 10 | 136 | 20 | 20 | 0 |

## Selected Voices

| Voice ID | Voice Name | Gender |
| --- | --- | --- |
| `tc_5d01a52c63338e00072b8c9f` | Ae-ran | female |
| `tc_66178f0a3ed12f31b61c45fd` | Alessandra | female |
| `tc_642f9d2775cffa2644e0ecc8` | Amber | female |
| `tc_5feb213228b7247f8c8eb6d9` | Anchor Hwa | female |
| `tc_62ce5451b130717df10ea36e` | Antonio | male |
| `tc_699d27c4b4af39da12bfff46` | Bboddo | male |
| `tc_63350626a4d11d74fc90e06c` | Ben | male |
| `tc_672c5f873e4ac3afd2c02019` | Bruce | male |
| `tc_694395d43f2c8d9d43e9a897` | Byunghun | male |
| `tc_69a8e49d2e36ab42260be475` | Callum | male |
| `tc_6513e3e95ea8304ce7602956` | Captain Bill | male |
| `tc_6777666645604e14c7ff8ee5` | Carl | male |
| `tc_6620ee743bc61e2f6b79fdd1` | Carol | female |
| `tc_67c90d6244cf859417f2fff5` | Chad | male |
| `tc_685cdfad4027aeec7d097a28` | Cheolhoon | male |
| `tc_603fa172a669dfd23f450abd` | Classic Narrator | male |
| `tc_628d9dac4b8771d984874644` | Daegil | male |
| `tc_644a05b537254553823492fb` | Dohee | female |
| `tc_68f04250d96385a3aa5e8865` | Donatella | female |
| `tc_67edd8ff659e800a322a5877` | Doug | male |

## Metadata Promotion

- Created metadata rows: 20
- Updated metadata rows: 0
- Target age value retained from Typecast API: `middle_age`
- Sample URL values use forward slashes.

## Evidence

- Generation status: `.gstack/qa-reports/typecast-middle-age-sample-status.json`
- Runtime source sample count after promotion: 105 Typecast Korean sample files expected and present.
- `dist_test_noconsole` sample count after sync: 105 Typecast Korean sample files expected and present.
