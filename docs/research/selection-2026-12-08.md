# 2026-12-08 concept and integration selection

This is the bounded pre-implementation record for Loafline. Discovery used the durable two-success automation ledger, the 2026-12-08 Enterprise Open-Source Radar, the 2026-12-08 Frontier Research Scout, both configured Core Memory namespaces, current authenticated-account repositories, and direct GitHub repository/tag APIs. Repository metadata below was captured 2026-12-08 America/Toronto. A current head is evidence of maintenance, not a dependency pin; selected dependencies use the exact release/revision stated in the README.

## Rotation proof

- Prior successful products in the durable ledger: Idea Orchard (2026-12-06) and Story Current (2026-12-07).
- Excluded exact enterprise projects: Automerge, petgraph, BLAKE3, React, PDF.js, FlatBuffers. Excluded enterprise organizations for the three-success organization cooldown: Meta, Mozilla, Google. Cedar and Regorus remain explicitly ineligible.
- Excluded exact Ruvnet projects: RuVector, BMSSP, ruv-FANN, sublinear-time-solver.
- Excluded twenty-success archetypes/mechanisms/visuals: creative-diversity canopy, story-momentum river, semantic-family/evidence-root workflow, attention-valley scoring, Hill-Shannon/e-means/BMSSP routing, fixed weight-space plus sparse-Neumann counterfactual.
- Loafline is a consumer craft-session comparison lens with an animated loaf cross-section. Its baseline-residual/conformal-abstention mechanism, workflow, and visualization do not occur in either prior success.

## Enterprise OSS candidate scan

All candidates are active, public, and license-compatible with distributing Loafline under MIT when their own notices are preserved. `NOASSERTION` candidates were not selected.

| Candidate | Recognizable maintainer | License | Current revision inspected | Fit judgment |
|---|---|---:|---|---|
| [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime) | Microsoft | MIT | `f149721e558285aa2d37f3f1309bb4c7b589e29a` | **Selected** browser residual execution via ONNX Runtime Web 1.31.1 tag `6af1a932e2286d5c58166085d24c68783033edee` |
| [microsoft/windows-rs](https://github.com/microsoft/windows-rs) | Microsoft | Apache-2.0 | `2c5f3ae2baf7a75f25140d3f584bf18fb5cfe976` | Eligible but not cross-platform browser capability |
| [microsoft/fast](https://github.com/microsoft/fast) | Microsoft | repository API `NOASSERTION` | `ec342177754496f625bc8a4ceffec8978ab18a1e` | Rejected at license-confidence gate |
| [carbon-design-system/carbon-charts](https://github.com/carbon-design-system/carbon-charts) | IBM Carbon | Apache-2.0 | `549bdc8316cc39a3997f42ae66b9621e318ca104` | **Selected** accessible proof-curve visualization, version 1.27.28 at this exact tag |
| [cloudwego/sonic-rs](https://github.com/cloudwego/sonic-rs) | ByteDance CloudWeGo | Apache-2.0 | `cec949bef7d4d81cd785fe727f41723fdeb20e53` | **Selected** bounded Rust JSON parse/serialize, version 0.5.12 at this exact tag |
| [cloudflare/lol-html](https://github.com/cloudflare/lol-html) | Cloudflare | BSD-3-Clause | `688644c3a38bf3a75ee0414860918c861938a363` | Eligible; HTML rewriting is not natural to sensor-session comparison |
| [cloudflare/quiche](https://github.com/cloudflare/quiche) | Cloudflare | BSD-2-Clause | `376155c73df9aa7a541a1ca5386f7c868e565587` | Eligible; network transport would violate local-only scope |
| [awslabs/aws-sdk-rust](https://github.com/awslabs/aws-sdk-rust) | Amazon Web Services | Apache-2.0 | `7c3d8b8ca68a7064750df89528e794f90a4b6b15` | Eligible; remote cloud calls are deliberately absent |
| [aws/s2n-quic](https://github.com/aws/s2n-quic) | Amazon Web Services | Apache-2.0 | `b0e7b18c04774f6dce351aa10b47d92e3db5a8b5` | Eligible; no network transport needed |
| [NVIDIA/warp](https://github.com/NVIDIA/warp) | NVIDIA | Apache-2.0 | `b7c101b83aee2e8646ae91f35d0479a303f51162` | Eligible but GPU/Python simulation is disproportionate |
| [NVIDIA/cutlass](https://github.com/NVIDIA/cutlass) | NVIDIA | repository API `NOASSERTION` | `53cf432ba9159479f80a175964ba06265c1e41a7` | Rejected at license-confidence gate |
| [apache/arrow-rs](https://github.com/apache/arrow-rs) | Apache Software Foundation | Apache-2.0 | `5ff8f6e2b54cbaffd70b0958e4f303112b504745` | Eligible but columnar IPC is unnecessary for bounded JSON |
| [apache/datafusion](https://github.com/apache/datafusion) | Apache Software Foundation | Apache-2.0 | `d97e368e5c5e33ef855a718db1dab3284c871732` | Eligible but SQL execution is not part of the product |
| [delta-io/delta-rs](https://github.com/delta-io/delta-rs) | Delta Lake / Databricks ecosystem | Apache-2.0 | `0a8c4492998b5c064f65089f00aeb27612b71804` | Eligible; durable lakehouse is unnecessary and not browser-native |
| [uber/h3](https://github.com/uber/h3) | Uber | Apache-2.0 | `9fc2bf265ee8bd816c1cf3ccccb44d6178ef7397` | Eligible; geospatial indexing is not natural here |
| [apple/swift-numerics](https://github.com/apple/swift-numerics) | Apple | Apache-2.0 | `eb58826429e1eae3a573a3a7b1a6ee3707b81b5f` | Eligible; Swift runtime does not fit Rust/WASM |
| [redhat-developer/vscode-java](https://github.com/redhat-developer/vscode-java) | Red Hat | EPL-2.0 | `7d32475d89dcb86e80d4390f4293291acff48e4e` | Eligible license but editor tooling is not product capability |

Coverage: 17 candidates across Microsoft, IBM, ByteDance, Cloudflare, AWS, NVIDIA, Apache, Delta Lake, Uber, Apple, and Red Hat (11 recognizable organizations/foundations). Three selected organizations are mutually distinct and outside the organization cooldown.

## Official Ruvnet candidate scan

| Project / family | License | Revision | Natural role judgment |
|---|---:|---|---|
| [ruvnet/LatentMesh](https://github.com/ruvnet/LatentMesh) — latent alignment / edge transport | MIT OR Apache-2.0 | `60e2080213fef6ad4fe084eb69c8de15996f6828` | Rejected at the package gate: the selected `latentmesh-align` crate is unpublished, so `cargo package` cannot reproduce the dependency from crates.io |
| [ruvnet/midstream](https://github.com/ruvnet/midstream) — temporal analysis | MIT OR Apache-2.0 | package source `519be03353bfaaf683824f2d8cca1bb4086049f7` | **Selected**: published `midstreamer-temporal-compare 0.2.3` performs bounded DTW |
| [ruvnet/ruGraph](https://github.com/ruvnet/ruGraph) — bounded workflow language | MIT | `d66d976c0ba8fa792fcf024c2a07b51480e4fbf1` | Eligible; a user-authored workflow DSL would complicate the customer task |
| [ruvnet/Quantum-Virtual-Machine](https://github.com/ruvnet/Quantum-Virtual-Machine) — QASM scheduling | MIT | `b8930802741c1680ad59dacc8d77a507836df4b9` | Eligible; no quantum workload in this concept |
| [ruvnet/RuForecast](https://github.com/ruvnet/RuForecast) — multivariate forecasting | Apache-2.0 | `16c18aa5e9b2efbab9ae6b16fca8ea9e89def93f` | Eligible but adds a second prediction system where residual decomposition is sufficient |
| [ruvnet/rufield](https://github.com/ruvnet/rufield) — multimodal field sensing | MIT | package source `509d8ae29e654a322910bd504d325b0dd1fdd895` | **Selected**: published `rufield-core 0.1.0` enforces a versioned tensor shape/axis/modality/calibration/confidence/privacy contract for every calibrated sensor triple |
| [ruvnet/PhotonLayer](https://github.com/ruvnet/PhotonLayer) — optical inference | MIT | `fe86c9fad9a1572ce46e337f118656961bdf4ebb` | Eligible; no optical input path |
| [ruvnet/ai-text-watermark](https://github.com/ruvnet/ai-text-watermark) — verifiable text watermark | MIT | `5871cf5fef6547c97626ba72d976f167562dab2a` | Eligible; text provenance does not create customer value here |

Coverage: eight official projects across alignment/transport, temporal analysis, workflow languages, quantum scheduling, forecasting, multimodal sensing, optical inference, and text provenance. Neither selected exact project appears in the ten-success Ruvnet cooldown set.

## Three concepts scored before selection

Scores are out of 100: customer value 25, originality 20, natural composition 20, feasibility 15, visual experience 10, demonstrability 10.

| Concept | Customer | Original | Composition | Feasible | Visual | Demo | Total | Decision |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **Loafline** — baseline-first proofing-session comparison for bakers | 23 | 18 | 19 | 14 | 9 | 9 | **92** | Selected; exceeds 85 gate |
| Motion Twin — compare repeatable fitness-sensor sessions | 21 | 17 | 18 | 13 | 8 | 9 | 86 | Rejected: medical/fitness interpretation boundary is harder to communicate honestly |
| Trial Prism — perturbation-trajectory explorer for bench scientists | 22 | 18 | 17 | 10 | 8 | 8 | 83 | Rejected: cannot honestly reproduce current biological model evidence within a daily browser build |

## Frontier mechanism and preregistration

Objective: reconstruct a bounded candidate proofing curve as `empirical reference + learned residual`, while preserving sensor-space alignment, temporal distance, and a split-conformal error radius. Invariants: the baseline is never hidden; calibration and held-out fixtures are disjoint; unsupported sessions abstain; non-finite/out-of-range model output is rejected; failed input cannot replace accepted state.

The authored synthetic calibration set uses seeds 0–11 to freeze six linear residual weights. Held-out evaluation uses seeds 100–123 only. Before evaluation the gates were fixed at at least 25% held-out RMSE improvement over baseline-only and at most 30% abstention. The held-out result is 4.100234 baseline RMSE versus 0.229088 candidate RMSE, 94.41% improvement, with 3/24 = 12.5% abstention. These fixtures demonstrate the mechanism and failure gates; they are not evidence of dough readiness, fermentation biology, food safety, or performance on real baker data.

Complexity: Loafline's per-channel affine calibration is `O(P×D)` for `P ≤ 32` paired examples and fixed `D = 3`; RuField tensor validation is `O(D)`. DTW is `O(C²)` time and memory for `C = 12` curve points. Linear ONNX inference is `O(F×C)` for `F = 6`, `C = 12`. Failure modes include unrepresentative references, sensor drift, sparse readings, flour/process changes, correlated calibration residuals, ONNX runtime failure, and synthetic-benchmark overfit.
