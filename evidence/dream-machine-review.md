# Dream Machine role sequence and independent review

Date: 2026-12-08

## Architect

The architect phase produced the bounded candidate scan, three scored product concepts, preregistered frontier gates, and [ADR-001](../docs/adr/ADR-001-loafline-architecture.md). It separated the empirical baseline, learned residual, support decision, presentation adapter, and persistence boundary before implementation.

## Implementer

The implementer phase created the Rust/WASM core, exact dependencies, browser adapter, deterministic ONNX graph, custom loaf visualization, Carbon curve, responsive UI, static deployment, and validation automation. The first package attempt failed because `latentmesh-align` is not published; the implementation kept the package gate strict, replaced that dependency with published `rufield-core 0.1.0`, and moved the small affine fit into auditable first-party Rust.

## Independent reviewer

The reviewer read the source and evidence against the declared product, dependency, state, security, and deployment contracts without changing implementation first.

Findings:

1. **Resolved — package reproducibility:** the original LatentMesh git dependency could compile but could not satisfy `cargo package`. Published RuField and Midstream crates now pass package verification, and their crate-source revisions are recorded.
2. **Resolved — test-runner isolation:** generated Cargo package contents could be rediscovered by ESLint/Vitest. Tooling now explicitly excludes build output, and Vitest includes only first-party unit tests.
3. **Resolved — runtime failure evidence:** the deliberately aborted ONNX request creates one expected browser console network error. The failure journey now asserts that exact error rather than falsely claiming silence, while every normal journey still requires an empty console/page-error list.
4. **Open for the test-writer phase:** Rust proves malformed input and bad residual rejection, but there is not yet a direct assertion that a valid out-of-support session returns `ABSTAINED` while preserving its observations.
5. **Resolved after first hosted run — fresh-checkout order:** the first exact-SHA stable job exposed that local ignored WASM bindings could mask a clean runner: typecheck ran before `pkg/loafline.js` existed. The fixed command now generates bindings immediately after `npm ci`, before TypeScript validation; the later production build still regenerates and bundles them.

Review verdict: implementation is ready for test-writer hardening after finding 4, followed by the fixed full validation command. Publication remains blocked until that command passes on a clean candidate SHA.

## Test writer

The test-writer phase owns the direct abstention-state assertion prompted by finding 4 and then reruns the full Rust, TypeScript, production browser, package, security, and inventory gates. Existing integration rejection coverage includes Sonic malformed JSON, RuField tensor shape, Midstream sequence limit, ONNX output shape, Carbon missing host, persistence tampering, adversarial state preservation, and injected ONNX unavailability.
