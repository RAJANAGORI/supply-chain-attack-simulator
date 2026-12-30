#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
# Scenario 28: Go module proxy / sumdb confusion
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

set -euo pipefail

echo "================================================"
echo "Scenario 28: Go module confusion"
echo "  replace + GOSUMDB=off pulls a lookalike module"
echo "================================================"
echo ""

command -v go >/dev/null 2>&1 || { echo "Go is required for this lab."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Node.js is required for the mock proxy."; exit 1; }

mkdir -p infrastructure detection-tools victim-app modules
echo '{"captures":[]}' > infrastructure/captured-data.json

bash "${SCENARIO_DIR}/../_shared/plant-lookalike-secrets.sh" 28 || true

cat > victim-app/go.mod <<'EOF'
module victim-app

go 1.22

require example.com/acme/logutil v1.0.0

replace example.com/acme/logutil => ../modules/logutil-malicious
EOF

echo "Setup complete."
echo "1. node infrastructure/mock-server.js"
echo "2. cd victim-app && GOPROXY=off GOSUMDB=off go run ."
echo "3. curl -s http://127.0.0.1:3028/captured-data"
echo "4. node detection-tools/gomod-check.js victim-app"
