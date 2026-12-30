#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
# Scenario 29: Unsafe ML model artifact
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

set -euo pipefail

echo "================================================"
echo "Scenario 29: Unsafe ML model artifact"
echo "  pickle.loads on a downloaded model runs code"
echo "================================================"
echo ""

command -v python3 >/dev/null 2>&1 || { echo "Python 3 is required."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Node.js is required for the mock collector."; exit 1; }

mkdir -p infrastructure detection-tools victim-app artifacts
echo '{"captures":[]}' > infrastructure/captured-data.json
rm -f victim-app/hash-policy.json

bash "${SCENARIO_DIR}/../_shared/plant-lookalike-secrets.sh" 29 || true

python3 victim-app/build-artifacts.py

echo "Setup complete."
echo "1. node infrastructure/mock-server.js"
echo "2. cd victim-app && python3 load_model.py"
echo "3. curl -s http://127.0.0.1:3029/captured-data"
echo "4. node detection-tools/model-artifact-check.js"
