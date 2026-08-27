# Wave 2: local SDK assets

- Checked-in native effect has 12 scalar float PiPL parameters and BGRA rendering only.
- No mask/path/arb-data/Hybrid interface or SDK headers are in the repo; `PremiereSdkPath` is unset.
- Local evidence cannot substantiate native arbitrary-data/path control without downloading the exact Adobe SDK.
- Main evidence: `native/zoom-effect/TFZoomEffect.cpp:1-208`, `.r:11-59`, `.vcxproj:24-40`.
- EXPAND: exact SDK-header probe remains external and unverified.

