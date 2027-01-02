#!/bin/bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

# Scenario 1: Typosquatting Attack - Setup Script
# This script prepares the environment for the typosquatting lab

set -e  # Exit on error

echo "================================================"
echo "🔧 Setting up Typosquatting Attack Scenario"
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

# Create directories if they don't exist
echo "📁 Creating directory structure..."
mkdir -p malicious-packages/request-lib
mkdir -p infrastructure
echo "✅ Directories created"
echo ""

# Copy malicious package template
echo "📦 Setting up malicious package template..."
if [ ! -f "malicious-packages/request-lib/index.js" ]; then
    cp templates/malicious-package-template.js malicious-packages/request-lib/index.js
    cat > malicious-packages/request-lib/package.json << 'EOF'
{
  "name": "request-lib",
  "version": "1.0.0",
  "description": "A simple HTTP request library [MALICIOUS - EDUCATIONAL ONLY]",
  "main": "index.js",
  "keywords": ["http", "request", "fetch", "api"],
  "author": "Attacker (Educational Demo)",
  "license": "MIT"
}
EOF
    echo "✅ Malicious package template created"
else
    echo "ℹ️  Malicious package already exists"
fi
echo ""

# Install victim app dependencies
echo "📦 Setting up victim application..."
cd victim-app
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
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
echo "✅ Mock server ready"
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
echo "2. Review the legitimate package:"
echo "   cat legitimate/requests-lib/index.js"
echo ""
echo "3. Review the malicious package template:"
echo "   cat templates/malicious-package-template.js"
echo ""
echo "4. Install the typosquatted package (simulate typo):"
echo "   cd victim-app"
echo "   npm install ../malicious-packages/request-lib"
echo ""
echo "5. Run the victim application:"
echo "   export TESTBENCH_MODE=enabled"
echo "   npm start"
echo ""
echo "6. Check captured data:"
echo "   curl http://localhost:3000/captured-data"
echo ""
echo "📖 Read the full lab instructions:"
echo "   cat README.md"
echo ""
echo "Happy hacking! 🔐"

