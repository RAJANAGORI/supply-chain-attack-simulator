# Complete Setup Guide

> **Workshop / full stack?** For SCAS + Elasticsearch/Kibana + Floci in one walkthrough, use **[Full-stack setup](./FULL_STACK_SETUP.md)**. This page covers **SCAS core only**.

This guide walks you through setting up the Supply Chain Attack Testbench on your local machine.

## 📋 Table of Contents

1. [System Requirements](#system-requirements)
2. [Installation](#installation)
3. [Environment Configuration](#environment-configuration)
4. [Starting Services](#starting-services)
5. [Verifying Installation](#verifying-installation)
6. [Troubleshooting](#troubleshooting)

## System Requirements

### Required Software

- **Node.js**: Version 16 or higher (project default: Node 20 via `.nvmrc`)
- **npm**: Version 7 or higher (comes with Node.js)
- **Python**: Version 3.8 or higher (project default: Python 3.11 via `.python-version`)
- **Git**: For cloning the repository

### Optional Software

- **Docker Desktop** (or Docker Engine + Compose v2) - required for [Elasticsearch/Kibana](../platform/DETECTION_AND_OBSERVABILITY.md) and [Floci](../guides/FLOCI_INTEGRATION.md); see [Full-stack setup](./FULL_STACK_SETUP.md)

### Supported Operating Systems

- macOS 10.15+
- Linux (Ubuntu 20.04+, Debian 11+, Fedora 35+)
- Windows 10/11 with WSL2

The tested-support contract (platforms, pinned runtimes, lab coverage) lives in [SUPPORT_MATRIX.md](./SUPPORT_MATRIX.md). After installing, `./scas doctor` verifies your machine against it.

**Documentation paths:** The canonical markdown guides live in `documentation/` (organized under `getting-started/`, `platform/`, `reference/`, `learning-path/`, `modules/`, and `scenario-guides/`). The `docs/` directory is the GitHub Pages root (landing page + static assets) with symbolic links mirroring this tree - not separate copies. On Windows, enable symlink support if links do not resolve (see `docs/README.md`).

### Hardware Requirements

- **RAM**: Minimum 4GB, recommended 8GB
- **Disk Space**: Minimum 2GB free space
- **CPU**: Any modern dual-core processor

## Installation

### Step 1: Install Prerequisites

#### macOS

```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Node.js
brew install node
```

#### Ubuntu/Debian Linux

```bash
# Update package list
sudo apt update

# Install Node.js and npm
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs
```

#### Windows (WSL2)

```bash
# Install WSL2 first (PowerShell as Administrator)
wsl --install

# Inside WSL2 Ubuntu, follow Ubuntu installation steps above
```

### Step 2: Clone Repository

```bash
git clone <repository-url>
cd testbench
```

### Step 3: Run Setup Script

Preferred (menu: labs / workshop / docker):

```bash
chmod +x START_HERE.sh
./START_HERE.sh
source .scas.env
```

Labs only without the menu: `./START_HERE.sh -y --core-only`. Inner helper (no npm workspaces):

```bash
chmod +x scripts/setup/setup.sh
./scripts/setup/setup.sh
```

`./START_HERE.sh` (and `setup.sh` underneath it) checks Node/npm/Python, writes `.testbench.env` with `TESTBENCH_MODE=enabled`, and creates the lab dirs. The menu path also runs the npm workspace install.

## Environment Configuration

### Environment Variables

The setup process writes a repo-local environment file:

```bash
cat .testbench.env
# export TESTBENCH_MODE=enabled
```

Use it in your current shell:

```bash
source .testbench.env
```

Optional (for future sessions), add once to your shell profile:

```bash
[ -f "/path/to/supply-chain-attack-simulator/.testbench.env" ] && source "/path/to/supply-chain-attack-simulator/.testbench.env"
```

To disable in the current shell:

```bash
unset TESTBENCH_MODE
```

### Optional npm configuration

For dependency confusion scenarios, configure npm registry scopes.

Create `.npmrc` in project root:

```bash
# Private packages from private registry
@yourcompany:registry=http://localhost:4873/

# Public packages from public registry  
registry=https://registry.npmjs.org/
```

## Starting Services

### Manual Startup (CLI)

#### Start Mock Server

```bash
cd scenarios/01-typosquatting/infrastructure
node mock-server.js &
```

## Verifying Installation

### Check Services

1. **Mock Server**: `http://localhost:3000/captured-data`
   - Should return: `{"captures": []}`

### Run Test Scenario

```bash
cd scenarios/01-typosquatting
./setup.sh
cd victim-app
npm install ../malicious-packages/request-lib
npm start
```

Check mock server for captured data:

```bash
curl http://localhost:3000/captured-data
```

If you see captured data, the installation is successful!

## Troubleshooting

### Issue: "TESTBENCH_MODE not enabled"

Solution:

```bash
export TESTBENCH_MODE=enabled
```

Or from project root:

```bash
source .testbench.env
```

### Issue: "Port already in use"

Solution:

Use the built-in script with the testbench allow-list:

```bash
./scripts/setup/kill-port.sh 3000
./scripts/setup/kill-port.sh --all
```

For a full cleanup:

```bash
./scripts/setup/teardown.sh
```

### Issue: "npm install fails"

Solution:

```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and package-lock.json
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

### Issue: "Permission denied" on scripts

Solution:

```bash
# Make scripts executable
find scripts -name '*.sh' -type f -exec chmod +x {} +
chmod +x scenarios/*/setup.sh
chmod +x detection-tools/*.sh
```

### Issue: "Need to reset the workspace between labs"

Use teardown:

```bash
./scripts/setup/teardown.sh
```

This will:

- Free known testbench ports from `scripts/setup/ports.env`
- Remove captured files (`captured-data.json`, `captured-credentials.json`)
- Remove scenario/sample-app `node_modules`

### Issue: "Mock server not receiving data"

Solution:

1. Verify mock server is running: `curl http://localhost:3000/captured-data`
2. Check TESTBENCH_MODE is enabled: `echo $TESTBENCH_MODE`
3. Review application logs for network errors
4. Check firewall settings aren't blocking localhost connections

### Issue: "Cannot find module"

Solution:

```bash
# Install dependencies in each scenario
cd scenarios/01-typosquatting/victim-app
npm install

cd ../../02-dependency-confusion/corporate-app
npm install

# Repeat for each scenario
```

## Advanced Configuration

### Custom Mock Server Port

Each scenario's mock server lives at `scenarios/<name>/infrastructure/mock-server.js` after you run that scenario's `./setup.sh`. Edit the `PORT` constant in the file you are using, for example:

```javascript
const PORT = 3001; // Change from 3000
```

Update malicious package templates or exfiltration code in that scenario to use the same port.

### Enable Debug Logging

```bash
export DEBUG=testbench:*
export NODE_ENV=development
```

## Security Notes

⚠️ **IMPORTANT**: This testbench contains intentionally vulnerable code.

- **Never** deploy to production environments
- **Never** expose services to public internet
- **Always** use in isolated environments
- **Always** set `TESTBENCH_MODE=enabled`

## Next Steps

After successful installation:

1. Read the main [README.md](../README.md)
2. Complete [Scenario 1: Typosquatting](../../scenarios/01-typosquatting/README.md)
3. Review [Best Practices](../platform/BEST_PRACTICES.md)
4. Learn about [Detection & observability](../platform/DETECTION_AND_OBSERVABILITY.md)

## Getting Help

- Check [FAQ / troubleshooting](../platform/FAQ.md)
- Review scenario-specific README files
- Open an issue on GitHub
- Check FAQ in documentation

---

**Happy Learning!** 🔐
