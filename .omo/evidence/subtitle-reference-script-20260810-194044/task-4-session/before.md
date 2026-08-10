# Todo 4 pre-edit state

- HEAD: `458a1889d579adf77cde4570ed1f7fba916f0d91`
- `client/index.js` SHA-256: `77EDC1C82E993D2FA117FD5F6A2436F11921ABA97BE5E518E52CCC299DBE36F2`
- `tests/subtitle-reference-script-controller.test.js` SHA-256: `ECCE62138BDED45AA84A1C23787BCF22914345AA2B4341B8B747D1E4270FA3BD`
- `tests/subtitle-sequence-sync.test.js` SHA-256: `06A518A46CDC4E1732E58BC52F2CAE5F3C59240B802621E7F99C07E0ADFCA3C1`
- Target status before edits: `client/index.js` modified by pre-existing shared work; controller test untracked from confirmed Todo 1; sequence-sync test clean.
- Optional `omo ulw-loop status --json`: unavailable (`omo` command not installed), so evidence uses the assigned task directory.

Scope guard: edit only narrow reference-session/controller hunks in `client/index.js`, relevant additions in the controller test, and this task evidence directory. Existing Todo 3 renderer/markup and Todo 1 baseline contracts are preserved.
