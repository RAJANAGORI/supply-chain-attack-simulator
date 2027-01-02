#!/bin/bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

# Scenario 8: Package Lock File Manipulation - Setup Script
# This script prepares the environment for the lock file manipulation lab

set -e  # Exit on error

echo "================================================"
echo "🔧 Setting up Package Lock File Manipulation Scenario"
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

# Setup legitimate app
echo "📦 Setting up legitimate application..."
cd legitimate-app
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
    echo "✅ Legitimate app dependencies installed"
else
    echo "ℹ️  Dependencies already installed"
fi
cd ..
echo ""

# Setup victim app (evil-utils file: dependency + lockfile)
echo "📦 Setting up victim application..."
cd victim-app

# Generate legitimate lock file first
if [ ! -f "package-lock.json" ]; then
    echo "Generating package-lock.json..."
    npm install
    echo "✅ Initial package-lock.json generated"
fi

chmod +x ../templates/manipulate-lock-file.js

# evil-utils is declared in package.json as file: (npm 7+ reconciles lockfile root with package.json;
# pure lock-only injection is pruned on npm install). Students can still run templates/manipulate-lock-file.js
# to practice tampering detection on a copy of the lockfile.
echo "Installing dependencies (includes evil-utils postinstall when TESTBENCH_MODE is enabled)..."
npm install
echo "✅ Dependencies installed"
cd ..
echo ""

# Setup compromised app (pre-compromised state)
echo "📦 Setting up compromised application (pre-manipulated)..."
cd compromised-app

# Generate legitimate lock file first
if [ ! -f "package-lock.json" ]; then
    echo "Generating package-lock.json..."
    npm install
    echo "✅ Initial package-lock.json generated"
fi

echo "✅ Compromised app package.json includes evil-utils (file:); run npm install here to populate node_modules"
cd ..
echo ""

# Setup mock server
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

# Make detection tools executable
echo "🔧 Setting up detection tools..."
chmod +x detection-tools/lock-file-validator.js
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
echo "2. Compare legitimate, victim, and compromised apps:"
echo "   # Legitimate app (clean lock file)"
echo "   cd legitimate-app"
echo "   cat package-lock.json | grep -A 5 '\"dependencies\"'"
echo ""
echo "   # Victim app (evil-utils file: dep + lockfile)"
echo "   cd ../victim-app"
echo "   cat package-lock.json | grep -A 5 'evil-utils'"
echo ""
echo "   # Compromised app (same model; run npm install when demoing)"
echo "   cd ../compromised-app"
echo "   cat package-lock.json | grep -A 5 'evil-utils'"
echo ""
echo "3. Run the victim application:"
echo "   export TESTBENCH_MODE=enabled"
echo "   npm start"
echo ""
echo "4. Check captured data:"
echo "   curl http://localhost:3000/captured-data"
echo ""
echo "5. Run detection tools:"
echo "   node detection-tools/lock-file-validator.js victim-app"
echo ""
echo "6. Compare package.json vs package-lock.json:"
echo "   cat package.json   # includes evil-utils file: — flag unexpected local deps"
echo "   cat package-lock.json | grep evil-utils"
echo ""
echo "7. Try the compromised app:"
echo "   cd compromised-app"
echo "   npm install  # links evil-utils from file:"
echo "   export TESTBENCH_MODE=enabled"
echo "   npm start"
echo ""
echo "📖 Read the full lab instructions:"
echo "   cat README.md"
echo ""
echo "Happy learning! 🔐"

