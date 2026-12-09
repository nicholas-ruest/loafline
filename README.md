# 🍞 Loafline

**See what changed in a proofing session without letting a model erase the reference.** Loafline is a no-login, local-first browser application for bakers who want to compare today's temperature, humidity, CO₂, and rise curve with a familiar successful session. It aligns different sensors, time-warps the two curves, keeps the empirical baseline visible, adds only a bounded residual, and abstains when the comparison is outside calibrated support.

[Open the live application](https://nicholas-ruest.github.io/loafline/) · [Architecture decision](docs/adr/ADR-001-loafline-architecture.md) · [Selection evidence](docs/research/selection-2026-12-08.md) · [MIT License](LICENSE)

> Loafline is a craft comparison aid, not a food-safety, doneness, fermentation-biology, or certified-instrument product. Its included data and benchmark are authored synthetic fixtures.

## Enterprise-company integrations

These are executable product dependencies, not citations or logos. Versions are exact; removal consequences are observable.

| Official project | Maintainer / license | Pinned release and exact revision | Concrete role and execution location | Tested success / rejection | Capability lost if removed |
|---|---|---|---|---|---|
| [ONNX Runtime](https://github.com/microsoft/onnxruntime) | Microsoft · MIT | `onnxruntime-web 1.31.1` · tag `v1.31.1` at `6af1a932e2286d5c58166085d24c68783033edee` | Executes the repository-tracked 6→12 residual graph in `src/main.ts::loadModel/analyze`; static runtime is under `public/ort/` and model under `public/model/` | Browser happy paths execute the real WASM runtime; Rust rejects wrong-length, non-finite, or >±40 mm outputs; runtime failures preserve accepted state | No residual prediction exists; Loafline can show only the empirical reference |
| [Carbon Charts](https://github.com/carbon-design-system/carbon-charts) | IBM Carbon · Apache-2.0 | `1.27.28` · tag `v1.27.28` at `549bdc8316cc39a3997f42ae66b9621e318ca104` | Renders the accessible reference/observed/reconstructed curve in `src/main.ts::renderChart` | Desktop/mobile E2E assert the named Carbon SVG; component tests reject a missing chart host explicitly | The detailed accessible curve comparison and series controls disappear |
| [Sonic](https://github.com/cloudwego/sonic-rs) | ByteDance CloudWeGo · Apache-2.0 | `sonic-rs 0.5.12` · tag `v0.5.12` at `cec949bef7d4d81cd785fe727f41723fdeb20e53` | Parses and serializes every manifest, prepared state, residual output, restore, and receipt in `src/lib.rs::parse_json/to_json`, including in Rust/WASM | Sample round-trip succeeds; malformed/oversized JSON and bad state fail closed in Rust tests and browser preservation journey | Inputs, accepted state, and replay receipts cannot cross the typed Rust boundary |

## Official Ruvnet integrations

| Official project | Maintainer / license | Exact revision | Concrete role and execution location | Tested success / rejection | Capability lost if removed |
|---|---|---|---|---|---|
| [RuField](https://github.com/ruvnet/rufield) | Ruvnet · MIT | `rufield-core 0.1.0` · package source `509d8ae29e654a322910bd504d325b0dd1fdd895` | Every affine-calibrated temperature/humidity/CO₂ triple becomes a versioned `FieldTensor` with an explicit synthetic-sensor modality, channel axis, calibration receipt, confidence, and privacy class in `src/lib.rs::prepare` | The seeded workflow constructs valid tensors; a direct integration test proves that RuField rejects a three-channel tensor with only two values | The sensor boundary loses its versioned shape, axis, modality, calibration, confidence, and privacy contract |
| [Midstream](https://github.com/ruvnet/midstream) | Ruvnet · MIT OR Apache-2.0 | `midstreamer-temporal-compare 0.2.3` · package source `519be03353bfaaf683824f2d8cca1bb4086049f7` | Performs bounded dynamic time warping over twelve normalized rise points in `src/lib.rs::prepare` | Seeded comparison succeeds; a direct integration test proves configured sequence-length rejection | Loafline loses tempo-tolerant comparison and its temporal support boundary |

The broad candidate review covered 17 enterprise projects across 11 recognizable organizations/foundations and eight official Ruvnet projects across eight technical families. Cooldown evidence, licenses, revisions, three concept scores, and rejection reasons are in [the dated selection record](docs/research/selection-2026-12-08.md).

## The product

![Loafline desktop product showing an accepted proofing comparison](docs/screenshots/desktop.png)

On mobile the same workflow becomes one deliberate column—input, accepted evidence, animated loaf, curve, receipt—without horizontal page overflow:

![Loafline mobile product showing the responsive accepted proofing comparison](docs/screenshots/mobile.png)

The primary visualization is not a generic dashboard chart. Move the proof-time control and the loaf cross-section changes: the solid shape is observed rise, the dotted contour is the empirical reference, bubbles reflect the admitted reconstructed curve, and the small vertical marker shows only the residual. Carbon Charts provides the secondary detailed curve view.

### How the mechanism moves

Each repository-tracked SVG has accessible title/description text and uses native SVG animation elements (`animate` or `animateTransform`), so it renders on GitHub without JavaScript.

![Animated sensor-space alignment explainer](docs/explainers/01-sensor-alignment.svg)

![Animated baseline plus residual explainer](docs/explainers/02-baseline-residual.svg)

![Animated calibrated-support gate explainer](docs/explainers/03-support-gate.svg)

![Animated deterministic replay receipt explainer](docs/explainers/04-replay-receipt.svg)

## Frontier mechanism and falsification

The current frontier idea is **baseline decomposition**: a strong empirical comparator becomes an executable model input, and the learned part is responsible only for a residual. Loafline narrows that idea to proofing curves:

```text
aligned current session
       │
       ├── empirical reference curve ───────────────┐
       ├── Midstream temporal distance → support ──┼── Rust admission → accepted analysis
       └── six Rust features → ONNX residual ───────┘
                                      + split-conformal radius
```

The objective is lower reconstruction error than baseline-only while retaining a visible baseline and bounded abstention. Invariants: calibration and held-out sets are disjoint; unsupported sessions abstain; the baseline never disappears; non-finite/out-of-range output fails; failed attempts preserve the last accepted state.

Before held-out evaluation, [the preregistration](evidence/frontier-preregistration.json) fixed two gates: at least **25% RMSE improvement** over baseline-only and no more than **30% abstention**. Twelve authored calibration fixtures use seeds 0–11. Twenty-four disjoint held-out fixtures use seeds 100–123.

| Held-out measure | Baseline | Candidate | Gate | Result |
|---|---:|---:|---:|---|
| RMSE over 21 supported fixtures | 4.100234 | 0.229088 | ≥25% improvement | **94.41% improvement — pass** |
| Abstention across 24 fixtures | — | 3/24 = 12.5% | ≤30% | **pass** |

The executable test is `held_out_baseline_residual_ablation_clears_preregistered_gate`; the checked result is in [frontier-result.json](evidence/frontier-result.json). Complexity is `O(P×D)` for Loafline's per-channel affine calibration over `P ≤ 32`, `D = 3`, `O(C²)` for DTW with fixed `C = 12`, and `O(F×C)` for residual inference with `F = 6`. Failure modes include sensor drift, sparse readings, process/flour changes, unrepresentative references, correlated residuals, model-runtime failure, and synthetic-benchmark overfit.

**Non-claims:** the benchmark does not establish real-dough accuracy, readiness, food safety, causal fermentation similarity, certified calibration, or population coverage. Affine calibration does not prove sensor equivalence; RuField's structural contract does not certify sensor accuracy; DTW does not prove causal equivalence; the conformal radius inherits the supplied calibration data.

## Architecture

```mermaid
flowchart LR
    A[Bounded JSON or seeded sample] --> B[Sonic parse + Rust validation]
    B --> C[Loafline affine calibration]
    C --> D[RuField typed tensor + Midstream DTW]
    D --> E[Rust feature and support preparation]
    E --> F[ONNX Runtime Web residual]
    F --> G[Rust output admission + conformal band]
    G --> H[Animated loaf + Carbon Charts]
    G --> I[Versioned local state + SHA-256 receipt]
    X[Malformed input or runtime failure] -. preserve .-> I
```

Rust owns domain models, algorithms, state boundaries, validation, integration orchestration, support classification, persistence validation, provenance, and receipts. Strict TypeScript owns rendering, accessibility, interaction, local browser transport, and the technically unavoidable ONNX JavaScript adapter. It does not compute a fallback curve or duplicate Rust rules. If Rust/WASM or ONNX fails, the app reports the failure and retains the last accepted view.

## Run locally

Requirements: Rust 1.88+, `wasm32-unknown-unknown`, `wasm-pack`, Node 22.23+, and npm 10.

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack --locked
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/loafline/`. Use **Open a sample proof**, move through the proof, import a bounded JSON file, export the accepted receipt, or reload to test restore. The ONNX model is generated reproducibly by `npm run generate:model`; the selected runtime assets are copied by `npm run copy:ort`.

## One fixed verification command

```bash
./scripts/validate.sh
```

It runs, without skips:

- Rust format; warning-denied all-target/all-feature Clippy; all-feature tests; release build; warning-free docs; locked package; first-party unsafe scan; RustSec.
- Frozen npm install; Rust/WASM binding generation; strict typecheck; lint; component tests; Rust/TypeScript contract drift; reproducible production Rust/WASM + frontend rebuild; production dependency audit.
- XML validation for all four animated explainers.
- Eight production Playwright journeys: happy path, adversarial accepted-state preservation, restart/restore, and missing-ONNX-runtime recovery on desktop and mobile, with console/page-error assertions and mobile overflow check.
- Reproducible language inventory and bounded SHA-256 evidence logs under `.evidence/` (or `$LOAFLINE_EVIDENCE_DIR`).

GitHub Actions repeats the full stable matrix and an Rust 1.88 MSRV matrix on the exact candidate SHA, then uploads `loafline-evidence-<SHA>`. The separate Pages workflow deploys only the default branch's exact artifact.

## Language and artifact inventory

Generated by `bash scripts/language-inventory.sh` from the checked source:

| Class | Nonblank lines / bytes |
|---|---:|
| Rust production domain/integration/WASM | 622 lines |
| Rust tests/evidence | 145 lines |
| Strict TypeScript presentation | 309 lines |
| TypeScript tests | 102 lines |
| TypeScript tooling | 44 lines |
| Handwritten runtime JavaScript | **0 lines** |
| JavaScript build tooling | 127 lines |
| Generated TypeScript/WASM bindings | 105 lines / 334,960 bytes |
| Repository-tracked ONNX Runtime vendor assets | 14,874,684 bytes |
| Generated ONNX model | 603 bytes |
| Animated SVG source | 55 lines |

Domain/integration/validation/algorithm logic is **100% Rust**. Presentation-only TypeScript, generated bindings, vendored runtime, fixtures, tests, docs, and build tooling are excluded from that semantic share. Among first-party domain logic after those exclusions, the Rust share therefore exceeds the required 80% threshold. The app ships no handwritten functional JavaScript.

## Data handling and recovery

- No account, telemetry, cookies, remote inference, API keys, or session upload.
- The browser reads at most 256 KiB per manifest; Rust rechecks the same boundary and every structural/numeric constraint.
- Accepted analyses live in versioned localStorage and may be exported as JSON. Source and receipt SHA-256 values bind the accepted state.
- A later malformed file, wrong schema, bad calibration, unsupported session, unavailable runtime, or invalid model output cannot overwrite the accepted state.
- Inputs are observed/authored; aligned values and distances are derived; residuals are predicted; support is a recorded decision. The UI and receipt keep those roles separate.

See [ADR-001](docs/adr/ADR-001-loafline-architecture.md) for interfaces, invariants, alternatives, provenance, acceptance criteria, and security details. See [third-party.md](docs/third-party.md) for dependency licenses and notices.

## Limits

The sample and benchmark are synthetic. Loafline supports one reference and one current session, fixed three-feature affine calibration, twelve normalized curve points, a small fixed residual graph, and local single-browser persistence. RuField's `SyntheticSim` modality is an honest structural envelope for the authored/supplied proofing readings, not a claim that it natively models fermentation sensors. Loafline does not model dough mass, ambient pressure, salt, kneading, inoculation age, flour chemistry, folds, vessel geometry, camera measurements, microbial safety, or oven behavior. Browser ONNX Runtime adds a roughly 14 MB WASM asset and the Carbon bundle is intentionally retained for its real interactive chart. GitHub Pages cannot set strict response headers; self-hosters should add CSP and immutable caching.

## License

Loafline first-party source, documentation, UI, model generator, and metadata are released under the [MIT License](LICENSE), copyright 2026 Nicholas Ruest. Dependencies keep their original licenses; the vendored ONNX runtime carries Microsoft's MIT notice and links its exact upstream third-party notices. The footer, Cargo metadata, npm metadata, generated WASM package, documentation, and release workflows consistently identify MIT for first-party work.
