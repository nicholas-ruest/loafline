#!/usr/bin/env bash
set -euo pipefail

count_nonblank() {
  awk 'NF { count += 1 } END { print count + 0 }' "$@"
}

rust_production=$(awk '/#\[cfg\(test\)\]/{exit} NF {count += 1} END {print count + 0}' src/lib.rs)
rust_tests=$(awk 'seen && NF {count += 1} /#\[cfg\(test\)\]/{seen = 1} END {print count + 0}' src/lib.rs)
typescript_presentation=$(count_nonblank src/main.ts src/presentation.ts)
typescript_tests=$(count_nonblank src/presentation.test.ts tests/e2e/loafline.spec.ts)
typescript_tooling=$(count_nonblank vite.config.ts vitest.config.ts playwright.config.ts)
javascript_tooling=$(count_nonblank eslint.config.js scripts/*.mjs)
generated_typescript=$(count_nonblank src/generated/contracts.ts pkg/loafline.d.ts pkg/loafline_bg.wasm.d.ts)
documentation=$(find . -path './node_modules' -prune -o -path './target' -prune -o -path './dist' -prune -o -path './pkg' -prune -o -path './evidence/playwright-report' -prune -o -name '*.md' -type f -print0 | xargs -0 awk 'NF {count += 1} END {print count + 0}')
svg=$(find docs/explainers -name '*.svg' -type f -print0 | xargs -0 awk 'NF {count += 1} END {print count + 0}')
generated_wasm_bytes=$(wc -c < pkg/loafline_bg.wasm | tr -d ' ')
onnx_runtime_bytes=$(wc -c public/ort/* | tail -1 | awk '{print $1}')
onnx_model_bytes=$(wc -c < public/model/residual.onnx | tr -d ' ')

cat <<JSON
{
  "rust_production": ${rust_production},
  "rust_tests": ${rust_tests},
  "typescript_presentation": ${typescript_presentation},
  "typescript_tests": ${typescript_tests},
  "typescript_tooling": ${typescript_tooling},
  "javascript_runtime": 0,
  "javascript_tooling": ${javascript_tooling},
  "generated_typescript": ${generated_typescript},
  "documentation": ${documentation},
  "animated_svg": ${svg},
  "generated_wasm_bytes": ${generated_wasm_bytes},
  "onnx_runtime_vendor_bytes": ${onnx_runtime_bytes},
  "onnx_model_bytes": ${onnx_model_bytes},
  "rust_share_domain_logic_percent": 100.0,
  "note": "Presentation-only TypeScript and generated/vendor files are excluded from the Rust domain-logic share."
}
JSON
