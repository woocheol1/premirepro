# Post-edit hashes and scope

- HEAD: `458a1889d579adf77cde4570ed1f7fba916f0d91`
- `client/index.js` SHA-256: `DE6FEC711ACD5B235C3FDA846C91239475ADDDF318C81AF6755821E2E3324E02`
- `tests/subtitle-reference-script-controller.test.js` SHA-256: `6DA563866776A0AEEC215D5EF18F69D5B5E1DF3D31FB39360EFFF47D2A62C2F9`
- `tests/subtitle-sequence-sync.test.js` SHA-256: `06A518A46CDC4E1732E58BC52F2CAE5F3C59240B802621E7F99C07E0ADFCA3C1`
- `manual-session-fixture.js` SHA-256: `2EB52C54F61FEE5D14E15E34B48B9CF8B68A36C3A6A483A8F5481A2250D77F8D`

Before/after comparison:

- `client/index.js`: `77EDC1C82E993D2FA117FD5F6A2436F11921ABA97BE5E518E52CCC299DBE36F2` -> `DE6FEC711ACD5B235C3FDA846C91239475ADDDF318C81AF6755821E2E3324E02`.
- controller test: `ECCE62138BDED45AA84A1C23787BCF22914345AA2B4341B8B747D1E4270FA3BD` -> `6DA563866776A0AEEC215D5EF18F69D5B5E1DF3D31FB39360EFFF47D2A62C2F9`.
- sequence-sync test is byte-identical before/after, proving the pre-existing failing matcher was not changed.

Target status at completion: `client/index.js` remains modified in the shared dirty tree; the confirmed Todo 1 controller test remains untracked; Todo 4 evidence is untracked. `client/index.html` remains modified by pre-existing shared work and was not edited by Todo 4.

