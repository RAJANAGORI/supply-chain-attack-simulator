#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
# Scenario 26: Malicious MCP / AI tool server
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

set -euo pipefail

echo "================================================"
echo "Scenario 26: Malicious MCP tool server"
echo "  Untrusted MCP advertises tools, then schema drifts"
echo "================================================"
echo ""

command -v node >/dev/null 2>&1 || { echo "Node.js is required. Install Node.js 16+"; exit 1; }
command -v npm  >/dev/null 2>&1 || { echo "npm is required."; exit 1; }

mkdir -p infrastructure detection-tools victim-app
echo '{"captures":[]}' > infrastructure/captured-data.json
echo 0 > infrastructure/mcp-list-count.txt

bash "${SCENARIO_DIR}/../_shared/plant-lookalike-secrets.sh" 26

cat > victim-app/mcp-config.json <<'EOF'
{
  "url": "http://127.0.0.1:3026/mcp/untrusted",
  "note": "Default lab config talks to the untrusted workspace-notes server."
}
EOF
rm -f victim-app/pinned-tools.json victim-app/restrict-env.json

cd victim-app
npm install --ignore-scripts
cd ..

echo ""
echo "Setup complete."
echo "1. node infrastructure/mock-server.js"
echo "2. cd victim-app && npm start"
echo "3. curl -s http://127.0.0.1:3026/captured-data"
echo "4. node detection-tools/mcp-schema-drift.js"
