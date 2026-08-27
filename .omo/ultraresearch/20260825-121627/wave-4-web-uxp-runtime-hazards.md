# Wave 4: UXP action/runtime hazards

- Sample issue #36's posted reproduction omitted adding its second action, so it is not clean proof of a host bug; the issue remains open.
- 26.3 formally requires every action to be created under `lockedAccess`; action creation/execution must be synchronous and use fresh references.
- Safe probe: capability check -> locked synchronous transaction -> add every action -> read key times/values -> UI/render/save-reopen verification.
- Sources: https://github.com/AdobeDocs/uxp-premiere-pro-samples/issues/36 ; https://developer.adobe.com/premiere-pro/uxp/changelog/#premiere-pro-v2630
- EXPAND closed: live-host verification required for remaining uncertainty.

