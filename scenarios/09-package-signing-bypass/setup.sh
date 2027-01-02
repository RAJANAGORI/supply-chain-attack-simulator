#!/bin/bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

# Scenario 9: Package Signing Bypass - Setup Script

set -e

echo "================================================"
echo "🔧 Setting up Package Signing Bypass Scenario"
echo "================================================"
echo ""

echo "📋 Checking prerequisites..."
echo ""

command -v node >/dev/null 2>&1 || { echo "❌ Node.js is not installed"; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "❌ npm is not installed"; exit 1; }

echo "✅ Node.js version: $(node --version)"
echo "✅ npm version: $(npm --version)"
echo ""

echo "📦 Setting up victim application..."
cd victim-app
if [ ! -d "node_modules" ]; then
    npm install
else
    echo "ℹ️  Dependencies already installed"
fi
cd ..
echo ""

echo "📝 Using committed mock server..."
if [ ! -f infrastructure/mock-server.js ]; then
    echo "Missing infrastructure/mock-server.js"
    exit 1
fi

chmod +x infrastructure/mock-server.js
echo '{"captures": []}' > infrastructure/captured-data.json
echo "✅ Mock server ready"
echo ""

chmod +x detection-tools/signature-validator.js
echo "✅ Detection tools ready"
echo ""

echo "🔑 Generating real Ed25519 keypair..."
node infrastructure/keygen.js
echo ""

echo "✍️  Signing legitimate package (v1.0.0)..."
node infrastructure/sign-package.js \
    legitimate-package/secure-utils \
    "secure-utils v1.0.0 [LEGITIMATE — signed by Secure Tools Inc.]"

echo "✍️  Signing compromised package with the SAME stolen key (v1.0.1)..."
node infrastructure/sign-package.js \
    compromised-package/secure-utils \
    "secure-utils v1.0.1 [ATTACKER — signed with the stolen key]"
echo ""

echo "================================================"
echo "✅ Setup Complete!"
echo "================================================"
echo ""
echo "🎯 Next Steps (two terminals):"
echo ""
echo "Terminal A — mock attacker server:"
echo "  node infrastructure/mock-server.js"
echo ""
echo "Terminal B — run the attack and detection:"
echo ""
echo "  # Verify BOTH packages — both show ✅ VALID (key compromise!)"
echo "  node infrastructure/verify-signature.js legitimate-package/secure-utils"
echo "  node infrastructure/verify-signature.js compromised-package/secure-utils"
echo ""
echo "  # Install the compromised package (signature passes; postinstall fires)"
echo "  cd victim-app && npm install"
echo "  export TESTBENCH_MODE=enabled && npm start"
echo ""
echo "  # Deep-scan the installed package (catches malicious postinstall)"
echo "  node ../detection-tools/signature-validator.js node_modules/secure-utils"
echo ""
echo "  # Check exfiltrated data"
echo "  curl -s http://localhost:3000/captured-data"
echo ""
echo "📖 Read README.md for full instructions"

