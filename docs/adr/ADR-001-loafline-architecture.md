# ADR-001: Baseline-first local proofing comparison

- Status: accepted
- Date: 2026-12-08
- Decision owners: Loafline maintainers

## Context

Bakers often compare a new proof against a familiar successful session, but raw sensor curves confound instrument coordinate differences, elapsed-time differences, and the temptation to treat a model prediction as an absolute truth. Loafline must be a customer-facing craft application rather than a dashboard or generic analytics shell. It must work without accounts, remote services, or hidden data transfer and must keep the empirical reference visible.

## Decision

Implement a static browser application whose semantic core is Rust compiled to WebAssembly. A bounded JSON manifest contains one empirical reference session, one current session, paired calibration vectors, and calibration residuals. Rust uses ByteDance/CloudWeGo Sonic for parsing, a small auditable per-channel affine fit for sensor calibration, Ruvnet RuField for versioned typed sensor tensors, and Ruvnet Midstream for dynamic time warping. Rust prepares six validated features for a small deterministic residual model. Microsoft ONNX Runtime Web executes the repository-tracked ONNX graph through a thin TypeScript adapter. Rust re-admits the twelve model outputs, rejects incompatible/non-finite/out-of-range values, reconstructs baseline plus residual, creates conformal bands, classifies support, and hashes the receipt. IBM Carbon Charts renders a secondary accessible curve visualization; a custom animated loaf cross-section is the primary experience.

## Interfaces

1. `Manifest v1` JSON → `prepare_analysis` Rust/WASM. Bound: 256 KiB; 6–96 strictly ordered readings per session; explicit numeric and text bounds.
2. Rust `PreparedAnalysis` → TypeScript ONNX adapter. Exactly six `f32` features and twelve curve points.
3. ONNX output → `finalize_analysis` Rust/WASM. Exactly twelve finite residuals within ±40 mm.
4. Rust `Analysis v1` → presentation. TypeScript may render but may not alter status, score, support reasons, bands, hashes, or points.
5. Accepted `Analysis v1` → localStorage/export. Rust revalidates the version, point count, and receipt shape on restore.

The checked TypeScript contract mirror is under `src/generated/contracts.ts`; `scripts/check-contract.mjs` detects constant drift against Rust.

## Invariants

- Rust owns all domain models, validation, state transitions, baseline construction, feature preparation, integration orchestration, support classification, residual admission, provenance, persistence validation, and hashing.
- No TypeScript semantic fallback may run if Rust/WASM or ONNX Runtime fails.
- The reference curve remains visible beside the candidate.
- A rejected input or failed runtime attempt never replaces the last accepted analysis.
- Calibration and held-out benchmark seeds are disjoint.
- `ABSTAINED` means the observation remains visible but the residual inference is not promoted as supported.
- No network request is necessary after static assets load; the application does not transmit session data.

## Provenance and data classes

- Observed/authored: manifest readings, flour label, starter percentage, calibration pairs, residual calibration list.
- Derived: aligned feature values, normalized curves, DTW distance, conformal radius, hashes.
- Predicted: ONNX residual values and reconstructed curve.
- Decision: `SUPPORTED` or `ABSTAINED` with explicit reasons.

Identity (`session_id`, `reference_id`), timestamps as elapsed minutes, assumptions, integration revisions, schema version, source SHA-256, and receipt SHA-256 are preserved. The app does not pretend that authored sample fixtures are observations.

## Privacy and security

Inputs remain in the browser. There is no telemetry, account, cookie, API key, service worker, remote inference, or backend. Inputs are byte-bounded and structurally bounded. Unknown or malformed state fails closed. Strings rendered into HTML are escaped. The ONNX graph and runtimes are local static assets. Content Security Policy is deployment-host dependent; GitHub Pages does not permit response-header configuration, so self-hosters should add a strict CSP and immutable asset caching.

Supply-chain controls: exact Cargo crate versions with package-source revisions recorded, exact npm versions, Cargo.lock/package-lock, RustSec, production npm audit, license disclosure, and exact-SHA CI. Third-party license texts/notices remain third-party metadata and are never relabeled MIT.

## Frontier mechanism

The candidate is a baseline-decomposition contract: `prediction = empirical reference + residual`. Loafline's Rust affine fit calibrates instrument channels; RuField validates the typed sensor envelope; Midstream DTW measures curve dissimilarity; a split-conformal radius comes only from declared calibration residuals; support gates prevent an inference from being presented outside calibration, temporal, or flour-identity boundaries.

Objective and complexity are recorded in the selection report. The preregistered held-out gates are ≥25% RMSE improvement over baseline-only and ≤30% abstention across disjoint seeds 100–123. Failure of either gate blocks publication.

## Alternatives considered

- Direct end-state prediction: rejected because it hides the strong empirical comparator and makes model value impossible to inspect.
- TypeScript-only calculation: rejected because it violates the Rust-first semantic boundary and risks divergent validation.
- Server-side Rust API: rejected because it adds accounts/hosting/data transfer without customer benefit.
- RuVector or ruv-FANN: rejected because both exact projects are in active cooldown; their use would also duplicate recent mechanisms.
- Reusing Story Current or Idea Orchard scaffolding: rejected by the fresh-daily-build boundary.

## Acceptance criteria

- Canonical MIT first-party licensing everywhere.
- Three selected enterprise and two selected Ruvnet integrations execute real success and rejection paths.
- Rust format, warning-denied all-feature/all-target Clippy, all-feature tests, release, warning-free docs, package, unsafe scan, and RustSec pass.
- Frozen frontend install, strict typecheck, lint, unit tests, production build, production audit, and contract drift pass.
- Held-out frontier gates pass from disjoint fixtures.
- Production desktop/mobile happy, adversarial-preservation, and restart/restore journeys pass with zero browser errors.
- Exact clean default-branch SHA passes hosted CI, publishes evidence, deploys a no-login demo, and is verified publicly.

## Non-claims

Loafline does not measure fermentation biology, prove readiness, determine doneness, ensure food safety, replace sensory judgment, calibrate certified instruments, or generalize from its synthetic benchmark to real dough. Affine calibration does not prove sensor equivalence, and RuField's structural validation does not certify sensor accuracy. DTW does not establish causal similarity. A conformal radius built from authored residuals is not coverage evidence for real baker populations. The model is a transparent product mechanism, not a scientific foundation model.
