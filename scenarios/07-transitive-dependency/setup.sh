#!/bin/bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

# Scenario 7: Transitive Dependency Attack - Setup Script
# This script prepares the environment for the transitive dependency attack lab

set -e  # Exit on error

echo "================================================"
echo "🔧 Setting up Transitive Dependency Attack Scenario"
echo "================================================"
echo ""

# Check prerequisites
echo "📋 Checking prerequisites..."
echo ""

command -v node >/dev/null 2>&1 || { echo "❌ Node.js is not installed. Please install Node.js 16+"; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "❌ npm is not installed. Please install npm"; exit 1; }

echo "✅ Node.js version: $(node --version)"
echo "✅ npm version: $(npm --version)"
echo ""

# Create mock server
echo "📝 Using committed mock server..."
if [ ! -f infrastructure/mock-server.js ]; then
    echo "Missing infrastructure/mock-server.js"
    exit 1
fi

chmod +x infrastructure/mock-server.js
echo "✅ Mock server ready"
echo ""

# Initialize captured data file
echo "📝 Initializing captured data file..."
echo '{"captures": []}' > infrastructure/captured-data.json
echo "✅ Captured data file initialized"
echo ""

# Setup victim app
echo "📦 Setting up victim application..."
cd victim-app
echo "Installing dependencies (web-utils → file: data-processor)..."
rm -rf node_modules
npm install
cd ..
chmod +x swap-transitive.sh
echo ""

# Make detection tools executable
echo "🔧 Setting up detection tools..."
chmod +x detection-tools/dependency-tree-scanner.js
echo "✅ Detection tools ready"
echo ""

echo "================================================"
echo "✅ Setup Complete!"
echo "================================================"
echo ""
echo "🎯 Next Steps:"
echo ""
echo "1. Start the mock attacker server:"
echo "   node infrastructure/mock-server.js &"
echo ""
echo "2. Review the legitimate packages:"
echo "   cat legitimate-packages/web-utils/index.js"
echo "   cat legitimate-packages/data-processor/index.js"
echo ""
echo "3. Review the compromised package:"
echo "   cat compromised-packages/data-processor/postinstall.js"
echo ""
echo "4. Install the compromised transitive dependency:"
echo "   cd victim-app"
echo "   rm -rf node_modules package-lock.json"
echo "   npm install"
echo "   # Replace legitimate data-processor with compromised version"
echo "   # (In real attack, this would come from npm registry)"
echo "   cp -r ../compromised-packages/data-processor node_modules/data-processor"
echo "   # Reinstall to trigger postinstall script"
echo "   npm install"
echo ""
echo "5. Run the victim application:"
echo "   export TESTBENCH_MODE=enabled"
echo "   npm start"
echo ""
echo "6. Check captured data:"
echo "   curl http://localhost:3000/captured-data"
echo ""
echo "7. Run detection tools:"
echo "   node detection-tools/dependency-tree-scanner.js victim-app"
echo ""
echo "📖 Read the full lab instructions:"
echo "   cat README.md"
echo ""
echo "Happy learning! 🔐"

