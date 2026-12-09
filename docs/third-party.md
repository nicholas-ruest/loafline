# Third-party licenses and notices

Loafline's first-party code is MIT licensed. Dependencies retain their own licenses; nothing below is relicensed by this repository.

- Microsoft ONNX Runtime Web 1.31.1: MIT, source tag [`v1.31.1`](https://github.com/microsoft/onnxruntime/tree/v1.31.1), exact tag revision `6af1a932e2286d5c58166085d24c68783033edee`. The copied browser runtime carries the upstream MIT text in `public/ort/LICENSE`. Upstream bundled-component notices are maintained in the exact source tree's [`ThirdPartyNotices.txt`](https://github.com/microsoft/onnxruntime/blob/v1.31.1/ThirdPartyNotices.txt).
- IBM Carbon Charts 1.27.28: Apache-2.0, exact tag revision `549bdc8316cc39a3997f42ae66b9621e318ca104`; its package includes `node_modules/@carbon/charts/LICENSE.md` and its transitive packages remain represented in `package-lock.json`.
- ByteDance CloudWeGo Sonic 0.5.12: Apache-2.0, exact tag revision `cec949bef7d4d81cd785fe727f41723fdeb20e53`.
- Ruvnet RuField `rufield-core 0.1.0`, package source revision `509d8ae29e654a322910bd504d325b0dd1fdd895`: MIT.
- Ruvnet Midstream `midstreamer-temporal-compare 0.2.3`, package source revision `519be03353bfaaf683824f2d8cca1bb4086049f7`: MIT OR Apache-2.0.

`Cargo.lock` and `package-lock.json` are the authoritative complete dependency inventories. `cargo audit` and `npm audit --omit=dev` are fixed validation gates; license compatibility is reviewed separately because vulnerability scanners do not establish licensing.
