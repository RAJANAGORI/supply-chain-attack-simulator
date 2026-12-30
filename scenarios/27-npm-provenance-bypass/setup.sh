#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
# Scenario 27: npm trusted publishing / provenance bypass
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

set -euo pipefail

echo "================================================"
echo "Scenario 27: npm provenance bypass"
echo "  Forged trusted-publishing assertion on a lookalike release"
echo "================================================"
echo ""

command -v node >/dev/null 2>&1 || { echo "Node.js is required."; exit 1; }

mkdir -p infrastructure detection-tools victim-app packages
echo '{"captures":[]}' > infrastructure/captured-data.json
rm -f victim-app/provenance-policy.json

bash "${SCENARIO_DIR}/../_shared/plant-lookalike-secrets.sh" 27 || true

cd victim-app
npm install --ignore-scripts
cd ..

echo "Setup complete."
echo "1. node infrastructure/mock-server.js"
echo "2. cd victim-app && npm start"
echo "3. curl -s http://127.0.0.1:3027/captured-data"
echo "4. node detection-tools/provenance-check.js"
