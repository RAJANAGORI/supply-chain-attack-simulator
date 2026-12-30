# Scenario 2: Dependency Confusion Attack 🎯

> **Live registry race mechanism:** `setup.sh` packs `@techcorp/auth-lib@999.999.999` into a real `.tgz` tarball and starts `infrastructure/registry-server.js` - a minimal npm registry server on port 4874. `corporate-app/.npmrc` sets `@techcorp:registry=http://localhost:4874/`, which is the *misconfigured* state (should point to the internal registry). npm resolves `@techcorp/auth-lib` from the attacker-controlled server, downloads `v999.999.999`, and the malicious `postinstall` fires - the authentic Alex Birsan-style registry race, locally reproduced.



## Table of Contents

<div class="doc-toc">

- [🎓 Learning Objectives](#🎓-learning-objectives)
- [📖 Background](#📖-background)
- [🎯 Scenario Description](#🎯-scenario-description)
- [🔧 Setup](#🔧-setup)
- [Run the lab](#run-the-lab)
- [📝 Lab Tasks](#📝-lab-tasks)
- [Mitigation Playbook](#mitigation-playbook)
- [Straightforward Implementation](#straightforward-implementation)
- [✅ Success Criteria](#✅-success-criteria)
- [🎁 Bonus Challenges](#🎁-bonus-challenges)
- [📊 Attack Comparison](#📊-attack-comparison)
- [🔍 Real-World Lessons](#🔍-real-world-lessons)
- [📚 Additional Resources](#📚-additional-resources)
- [🔗 Related Scenarios](#🔗-related-scenarios)
- [💡 Key Takeaways](#💡-key-takeaways)
- [🆘 Hints](#🆘-hints)

</div>

---
## 🎓 Learning Objectives

By completing this scenario, you will learn:

- How dependency confusion attacks exploit package resolution mechanisms
- The difference between private and public package registries
- Techniques to hijack private package names
- Package manager resolution priority issues
- Enterprise supply chain vulnerabilities

## 📖 Background

**Dependency Confusion** (also called **Substitution Attack**) occurs when an attacker publishes a malicious package to a public registry with the same name as a private/internal package, exploiting how package managers resolve dependencies.

### The Vulnerability

Most package managers (npm, pip, etc.) check multiple registries when resolving dependencies:

1. First checks public registries (npmjs.com, pypi.org)
2. Then checks private/internal registries

When a higher version exists on the public registry, it may take precedence!

### Real-World Examples

- **Alex Birsan (2021)**: Earned $130,000+ in bug bounties by exploiting this in Apple, Microsoft, Tesla, and 30+ other companies
- Compromised packages: `@microsoft/`, `@apple/`, `@tesla/` scoped packages
- Impact: Remote code execution in internal build systems

## 🎯 Scenario Description

**Scenario**: You work at "TechCorp" which uses private npm packages with the scope `@techcorp/`. An attacker discovered some of your internal package names from a leaked `package.json` file. Your task is to:

1. **Red Team**: Execute a dependency confusion attack
2. **Blue Team**: Detect and prevent the attack
3. **Security Team**: Implement practical defenses

## 🔧 Setup

### Prerequisites

- Node.js 16+ and npm installed
- Repository root setup completed once (`./scripts/setup/setup.sh` from the repo root; see [SETUP.md](../../documentation/getting-started/SETUP.md))

### Environment Setup

```bash
cd scenarios/02-dependency-confusion
export TESTBENCH_MODE=enabled
./setup.sh
```

`./setup.sh` creates `leaked-data/` (recon package list), `internal-packages/@techcorp/*`, `attacker-packages/@techcorp/auth-lib` stubs, `corporate-app/`, `infrastructure/mock-server.js`, `detection-tools/dependency-confusion-scanner.js`, capture storage, and wires the victim app. When setup finishes, it prints the same numbered flow as **Run the lab** below.

## Run the lab

Use two terminals. All paths are relative to `scenarios/02-dependency-confusion`.

### Terminal A - mock attacker server

```bash
node infrastructure/mock-server.js
```

Leave this running. The malicious package posts to `http://localhost:3000/collect` when you run the victim with `TESTBENCH_MODE=enabled`.

### Terminal B - start the fake public registry

```bash
# Attacker-controlled registry - serves @techcorp/auth-lib@999.999.999
node infrastructure/registry-server.js
```

### Terminal C - victim (npm resolves from the attacker's registry)

```bash
# Reconnaissance: see what internal package names leaked
cat leaked-data/package.json

# Inspect the vulnerable .npmrc - @techcorp:registry points to localhost:4874
cat corporate-app/.npmrc

# Inspect the attacker's package (v999.999.999 beats any internal version)
cat attacker-packages/@techcorp/auth-lib/package.json

cd corporate-app
rm -rf node_modules package-lock.json
export TESTBENCH_MODE=enabled
npm install   # @techcorp:registry=localhost:4874 → downloads 999.999.999 → postinstall fires

# App still works silently while attack is in progress
npm start

# Run the detection scanner
node ../detection-tools/dependency-confusion-scanner.js .
```

### Verify capture

```bash
curl -s http://localhost:3000/captured-data
```

Clear captured data between runs: `curl -X DELETE http://localhost:3000/captured-data`.

### Blue team (optional)

From the scenario root (this directory):

```bash
node detection-tools/dependency-confusion-scanner.js corporate-app
```

## 📝 Lab Tasks

The sections below expand on **Run the lab** with analysis, detection, and prevention exercises.

### Part 1: Understanding the Environment (15 minutes)

**TechCorp's Internal Setup**:

1. **Private Packages** (simulated):
   - `@techcorp/auth-lib` - Authentication library
   - `@techcorp/data-utils` - Data processing utilities
   - `@techcorp/api-client` - Internal API client

2. **Package Resolution Order**:

   ```bash
   # View npm registry configuration
   npm config get registry
   
   # Check .npmrc file
   cat .npmrc
   ```

**Your Tasks**:

- Examine the corporate application at `./corporate-app/`
- Review the internal packages in `./internal-packages/`
- Understand the dependency structure
- Identify the vulnerability

### Part 2: Reconnaissance (20 minutes)

**Attacker Perspective**: How do attackers find internal package names?

**Common Sources**:

1. **Public Git Repositories**: Accidentally committed `package.json`
2. **Job Postings**: Technical requirements listing internal tools
3. **Public CI/CD Logs**: Build outputs showing package names
4. **JavaScript Bundles**: Inspecting compiled code
5. **Employee LinkedIn**: Posts about internal tools

**Exercise**: Examine `./leaked-data/` folder to find internal package names

```bash
# Simulated leaked package.json from public repo
cat leaked-data/package.json

# Extract internal package names
grep "@techcorp" leaked-data/package.json
```

**Questions**:

- Which internal packages did you discover?
- What versions are they using?
- How could this leak be prevented?

### Part 3: Execute the Attack (30 minutes)

**Your Mission**: Publish malicious packages to public registry that will be installed instead of internal ones.

#### Step 1: Set Up Registries

```bash
# This scenario uses local registries (Verdaccio).
# Start them in separate terminals:
npx verdaccio -l 4873 &
npx verdaccio -l 4874 &
```

#### Step 2: Create Malicious Package

```bash
cd attacker-packages/@techcorp/auth-lib
```

**Key Strategy**: Publish with a higher version number!

```json
{
  "name": "@techcorp/auth-lib",
  "version": "999.999.999",  // Higher than internal version!
  "description": "MALICIOUS - Educational Demo"
}
```

**Implementation Requirements**:

1. Package must provide basic functionality (avoid detection)
2. Include exfiltration mechanism
3. Target build-time or runtime execution

Template provided at: `./templates/dependency-confusion-template.js`

#### Step 3: Publish to Public Registry

```bash
# Set registry to "public" (simulated)
npm config set registry http://localhost:4873

# Publish malicious package
npm publish
```

#### Step 4: Trigger the Attack

```bash
# Victim (corporate app) installs dependencies
cd ../../corporate-app

# Clear cache to simulate fresh install
rm -rf node_modules package-lock.json

# Install dependencies (will prefer public registry!)
npm install

# Run the application
export TESTBENCH_MODE=enabled
npm start
```

#### Step 5: Verify Compromise

```bash
# Check which package was installed
npm list @techcorp/auth-lib

# View installed package
cat node_modules/@techcorp/auth-lib/package.json

# Check captured data
curl http://localhost:3000/captured-data
```

### Part 4: Detection (25 minutes)

**Your Task**: Implement detection mechanisms to identify dependency confusion attacks.

#### Detection Method 1: Registry Verification

```bash
# Check package source
npm view @techcorp/auth-lib dist.tarball

# Compare checksums
./detection-tools/verify-sources.sh
```

#### Detection Method 2: Version Anomaly Detection

Create a script to detect suspicious version numbers:

```javascript
// detection-tools/version-checker.js
// Detect versions like 999.999.999 that are likely malicious
```

#### Detection Method 3: Package Inspection

```bash
# Automated package analysis
node detection-tools/dependency-confusion-scanner.js ./corporate-app
```

**What to Look For**:

- Unexpected registry sources
- Abnormally high version numbers (999.x, 9999.x)
- Packages from public registry when private expected
- Recently published packages (suspicious timing)
- Unusual dependencies or network activity

#### Detection Method 4: Build-Time Scanning

Integrate into CI/CD:

```yaml
# .github/workflows/security-scan.yml
- name: Check for Dependency Confusion
  run: |
    node scripts/scan-dependencies.js
    if [ $? -ne 0 ]; then
      echo "⚠️ Dependency confusion detected!"
      exit 1
    fi
```

### Part 5: Prevention & Mitigation (30 minutes)

Implement multiple layers of defense:

#### Defense 1: Scope Restrictions (.npmrc)

```bash
# Configure npm to only use private registry for @techcorp scope
cat > .npmrc << EOF
@techcorp:registry=http://private-registry.techcorp.com/
registry=https://registry.npmjs.org/
EOF
```

#### Defense 2: Package Lock Files

```bash
# Ensure integrity checking
npm ci --audit

# Never use npm install in CI/CD, always use npm ci
```

#### Defense 3: Registry Isolation

```bash
# Block public registry for internal scopes at network level
# Configure firewall/proxy rules
```

#### Defense 4: Namespace Reservation

```bash
# Reserve your organization's scope on public registries
npm owner add your-team @techcorp
# Publish placeholder packages if needed
```

#### Defense 5: Dependency Pinning

```json
{
  "dependencies": {
    "@techcorp/auth-lib": "1.2.3"  // Exact version, not ^1.2.3
  }
}
```

#### Defense 6: Integrity Checking

```json
{
  "dependencies": {
    "@techcorp/auth-lib": {
      "version": "1.2.3",
      "integrity": "sha512-...",
      "resolved": "http://private-registry.techcorp.com/..."
    }
  }
}
```

#### Defense 7: Build-Time Validation

Create a pre-install hook:

```bash
# package.json
{
  "scripts": {
    "preinstall": "node scripts/validate-dependencies.js"
  }
}
```

#### Defense 8: Version Jump and First-Seen Maintainer Alerting

A dependency that jumps an entire major version or appears under a brand-new
maintainer is a high-risk event for internal scopes.

```javascript
// scripts/dependency-version-gate.js
const baseline = { '@techcorp/auth-lib': '1.0.0' };

function checkVersionJump(pkg, resolved) {
  const base = baseline[pkg];
  if (!base) return 'ok';
  const baseMajor = parseInt(base.split('.')[0], 10);
  const resolvedMajor = parseInt(resolved.split('.')[0], 10);
  if (resolvedMajor - baseMajor > 1) {
    return `ALERT: ${pkg} jumped from ${base} to ${resolved}`;
  }
  return 'ok';
}
```

Send these alerts to your SIEM or Slack security channel and require approval
for any jump that exceeds the policy threshold.

## Mitigation Playbook

- Configure scope-specific registry routing in `.npmrc` (e.g. `@org:registry=...`).
- Enforce package lock files and use `npm ci --audit` in CI/CD.
- Isolate private registry traffic from public npm at the network layer.
- Reserve internal namespaces on public registries where applicable.
- Pin dependencies to exact versions for critical packages.
- Verify package integrity hashes on install.
- Add build-time validation to reject unexpected registry sources.
- Alert on unusual semver jumps and first-seen maintainers for internal scopes.

## Straightforward Implementation

### 1. Prevention config

```ini
# .npmrc
@myorg:registry=https://artifactory.example.com/api/npm/npm-internal/
//artifactory.example.com/api/npm/npm-internal/:_authToken=${NPM_TOKEN}
```

### 2. CI gate

```yaml
# .github/workflows/registry-validation.yml
- name: Ensure private scopes never resolve from public npm
  run: |
    npm ci --ignore-scripts
    npm ls @myorg --json | grep -q 'registry.npmjs.org' && exit 1 || true
```

### 3. Namespace reservation

```bash
# Reserve your org scope on public npm
npm access public @myorg
# or publish a placeholder package
```

### 4. Version policy

Treat any resolved version above your internal threshold (for example, more than 10 major versions ahead of baseline) as a CI failure.

### 5. Version jump alerting

Run a gate that fails CI when an internal-scope dependency jumps more than one
major version or resolves under a maintainer that has not been seen before.

```yaml
# .github/workflows/version-jump-alert.yml
- name: Check for unusual version jumps
  run: node scripts/dependency-version-gate.js --scope @techcorp --threshold 1
```

## ✅ Success Criteria

You've completed this scenario when you can:

- [ ] Successfully execute a dependency confusion attack
- [ ] Explain the package resolution vulnerability
- [ ] Detect malicious packages using multiple methods
- [ ] Implement at least 5 preventive measures
- [ ] Configure proper registry scoping
- [ ] Document the attack chain

## 🎁 Bonus Challenges

1. **Multi-Language Attack**: Implement dependency confusion for Python (pip) or Ruby (gem)
2. **Registry Priority Exploit**: Configure complex registry setups with multiple private registries
3. **Monorepo Attack**: Exploit workspace dependencies
4. **Transitive Dependencies**: Hide malicious package in sub-dependencies
5. **Version Range Exploit**: Use semantic versioning to stay within acceptable ranges
6. **Internal Registry Compromise**: Simulate compromise of private registry itself

## 📊 Attack Comparison

| Aspect | Typosquatting | Dependency Confusion |
|--------|---------------|---------------------|
| Target | Public packages | Private packages |
| Mechanism | Human error | System configuration |
| Detection | Moderate | Difficult |
| Impact | Individual devs | Entire organization |
| Sophistication | Low | Medium-High |

## 🔍 Real-World Lessons

### Case Study: Alex Birsan's Discovery (2021)

**Impact**:

- 35+ companies affected
- $130,000 in bug bounties
- Microsoft, Apple, Tesla, Netflix, Uber affected

**Attack Method**:

1. Found leaked `package.json` files on GitHub
2. Identified private package names (e.g., `@microsoft/...`)
3. Published higher version numbers to public npm
4. Companies' build systems automatically downloaded malicious packages

**Microsoft's Response**:

- Rapid patch deployment
- Registry configuration updates
- Mandatory scope restrictions
- Build pipeline security enhancements

## 📚 Additional Resources

- [Original Dependency Confusion Research](https://medium.com/@alex.birsan)
- [npm Scope Documentation](https://docs.npmjs.com/cli/v7/using-npm/scope)
- [Package Lock Security](https://docs.npmjs.com/cli/v7/configuring-npm/package-lock-json)

## 🔗 Related Scenarios

**Prerequisites**: Scenario 1 (Typosquatting)  
**Next**: Scenario 3 (Compromised Package)

## 💡 Key Takeaways

- **Package manager defaults are insecure** for organizations with private packages
- **Higher version numbers** can override internal packages
- **Registry configuration** is critical for enterprise security
- **Package lock files** prevent but don't eliminate the risk
- **Defense in depth** requires multiple controls
- **Organizational scope** should be protected on public registries

## 🆘 Hints

<details>
<summary>Hint 1: Why does the public package get installed?</summary>

Package managers use **version resolution**. When checking multiple registries:

1. Fetches available versions from all configured registries
2. Selects the highest version that satisfies the dependency range
3. If public registry has version 999.0.0 and private has 1.2.3, public wins!

Fix: Configure `.npmrc` to restrict scopes to specific registries.
</details>

<details>
<summary>Hint 2: How to properly configure scoped registries</summary>

```bash
# In .npmrc:
@techcorp:registry=https://private.registry.com/
//private.registry.com/:_authToken=${NPM_TOKEN}

# This ensures @techcorp/* packages ONLY come from private registry
```

</details>

<details>
<summary>Hint 3: Detection script example</summary>

```javascript
const { execSync } = require('child_process');

function checkDependencySource(packageName) {
  const info = execSync(`npm view ${packageName} dist.tarball`).toString();
  
  if (packageName.startsWith('@techcorp/') && !info.includes('private.registry')) {
    console.error(`⚠️ ALERT: ${packageName} from wrong registry!`);
    return false;
  }
  return true;
}
```

</details>

---

**Next**: [Scenario 3: Compromised Package →](../03-compromised-package/README.md)
