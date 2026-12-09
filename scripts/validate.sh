#!/usr/bin/env bash
set -euo pipefail

evidence_dir="${LOAFLINE_EVIDENCE_DIR:-.evidence}"
mkdir -p "$evidence_dir"
sha=$(git rev-parse HEAD 2>/dev/null || echo uncommitted)
dirty=$(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')
started=$(date -u +%Y-%m-%dT%H:%M:%SZ)

run() {
  name="$1"
  shift
  echo "==> $name"
  "$@" 2>&1 | tee "$evidence_dir/$name.log"
}

run rust-fmt cargo fmt --check
run rust-clippy cargo clippy --all-targets --all-features -- -D warnings
run rust-test cargo test --all-features
run rust-release cargo build --release --all-features
run rust-doc env RUSTDOCFLAGS=-Dwarnings cargo doc --all-features --no-deps
run rust-package cargo package --locked --allow-dirty
if rg -n '\bunsafe\s*\{' src > "$evidence_dir/unsafe-scan.log"; then
  echo "first-party unsafe block found" >&2
  exit 1
else
  echo "no first-party unsafe blocks" | tee "$evidence_dir/unsafe-scan.log"
fi
run rustsec cargo audit --deny warnings
run frontend-install npm ci
run wasm-bindings npm run build:wasm
run frontend-typecheck npm run typecheck
run frontend-lint npm run lint
run frontend-test npm test
run contract-drift node scripts/check-contract.mjs
run frontend-build npm run build
run frontend-audit npm run audit:prod
run svg-xml bash -c 'for file in docs/explainers/*.svg; do xmllint --noout "$file"; done'
run browser-e2e npm run test:e2e
run language-inventory bash scripts/language-inventory.sh
bash scripts/language-inventory.sh > "$evidence_dir/language-inventory.json"

finished=$(date -u +%Y-%m-%dT%H:%M:%SZ)
find "$evidence_dir" -type f -maxdepth 1 -print0 | sort -z | xargs -0 shasum -a 256 > "$evidence_dir/SHA256SUMS"
cat > "$evidence_dir/manifest.json" <<JSON
{"sha":"$sha","dirty_entries_at_start":$dirty,"started":"$started","finished":"$finished","result":"PASS"}
JSON
echo "validation PASS for $sha (dirty entries at start: $dirty)"
