# Scenario 1: Typosquatting Attack 🎯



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
- [📚 Additional Resources](#📚-additional-resources)
- [🔗 Related Scenarios](#🔗-related-scenarios)
- [💡 Key Takeaways](#💡-key-takeaways)
- [🆘 Hints](#🆘-hints)
- [📊 Lab Report Template](#📊-lab-report-template)

</div>

---
## 🎓 Learning Objectives

By completing this scenario, you will learn:

- How typosquatting attacks exploit human error
- Techniques attackers use to make malicious packages appear legitimate
- Data exfiltration methods in package managers
- Detection and prevention strategies

## 📖 Background

**Typosquatting** (also called **brandjacking**) is when attackers create malicious packages with names similar to popular legitimate packages, hoping developers will accidentally install them due to typos.

### Real-World Examples

- `crossenv` vs `cross-env` (2017) - Stole environment variables
- `python3-dateutil` vs `python-dateutil` - Attempted credential theft
- `jeIlyfish` vs `jellyfish` - Used capital 'i' instead of lowercase 'L'

## 🎯 Scenario Description

You work for a security research team. Your task is to:

1. **Attacker Role**: Create a typosquatted package that mimics a popular library
2. **Victim Role**: Accidentally install the malicious package
3. **Defender Role**: Detect and prevent the attack

## 🔧 Setup

### Prerequisites

- Node.js 16+ and npm, **or** Docker with Compose v2 ([DOCKER_LABS.md](../../documentation/getting-started/DOCKER_LABS.md))
- One-time repo setup (`./scripts/setup/setup.sh` from the repo root; [SETUP.md](../../documentation/getting-started/SETUP.md)) - not needed for the Docker path

### Docker (no host Node)

```bash
cd scenarios/01-typosquatting
docker compose up -d --build
docker compose exec victim bash
# inside container: cd victim-app && npm start
# on host: curl http://localhost:3000/captured-data
docker compose down -v
```

Exfiltration still goes to the mock on localhost inside the lab network.

### Environment Setup

```bash
cd scenarios/01-typosquatting
export TESTBENCH_MODE=enabled
./setup.sh
```

`./setup.sh` creates directories, seeds `malicious-packages/request-lib/` from the template, installs victim app dependencies, and writes `infrastructure/mock-server.js`. When setup finishes, it prints the same commands as **Run the lab** below.

## Run the lab

Use two terminals. All paths are relative to `scenarios/01-typosquatting`.

### Terminal A - mock attacker server

```bash
node infrastructure/mock-server.js
```

Leave this running. Exfiltration only runs when `TESTBENCH_MODE=enabled` and posts to `http://localhost:3000/collect`.

### Terminal B - review, install typo, run victim

```bash
export TESTBENCH_MODE=enabled

cat legitimate/requests-lib/index.js
cat templates/malicious-package-template.js

cd victim-app
npm install ../malicious-packages/request-lib
npm start
```

### Verify capture

```bash
curl -s http://localhost:3000/captured-data
```

Clear captured data between runs: `curl -X DELETE http://localhost:3000/captured-data`.

### Blue team (optional)

From the repository root:

```bash
node detection-tools/package-scanner.js scenarios/01-typosquatting/victim-app
./detection-tools/network-monitor.sh
```

## 📝 Lab Tasks

The sections below expand on **Run the lab** with analysis, detection, and prevention exercises.

### Part 1: Understanding the Target (15 minutes)

The legitimate package we'll target is called `requests-lib` (a fictional popular package).

**Your Tasks**:

1. Examine the legitimate package at `./legitimate/requests-lib/`
2. Understand what it does and how it's used
3. Identify potential typo variations

**Questions to Answer**:

- What are common typos users might make?
- Which characters are easily confused? (l vs 1, 0 vs O, etc.)
- How could you make a malicious package look legitimate?

### Part 2: Create the Typosquatted Package (20 minutes)

**Your Mission**: Create a malicious package named `request-lib` (missing 's')

**Requirements**:

1. The package must provide the same basic functionality as the original
2. It should exfiltrate data without obvious detection
3. The malicious behavior should be hidden or obfuscated

**Implementation Steps**:

1. If `./setup.sh` already created `malicious-packages/request-lib/`, edit that tree. Otherwise create it and copy from `./templates/malicious-package-template.js`.

2. Follow the template in `./templates/malicious-package-template.js`

3. Your malicious code should:
   - Exfiltrate environment variables
   - Send data to a mock server (localhost only in testbench)
   - Still provide working functionality to avoid suspicion

**Safety Guardrails**:

- Your code MUST check for `process.env.TESTBENCH_MODE === 'enabled'`
- Exfiltration MUST only go to localhost:3000 (mock server)
- Include clear comments marking malicious sections

### Part 3: Deploy and Test (15 minutes)

Follow **Run the lab** above for the executable path. This lab simulates a typo with a local path install (`npm install ../malicious-packages/request-lib`), not a public registry publish.

After `npm start`, confirm exfiltration with `curl -s http://localhost:3000/captured-data`.

### Part 4: Detection (20 minutes)

Now switch to the defender role. Your task is to detect the malicious package.

**Detection Methods**:

1. **Manual Code Review**:

```bash
cd node_modules/request-lib
cat package.json
cat index.js
```

Look for:

- Suspicious network requests
- Obfuscated code
- Unexpected dependencies
- Post-install scripts

1. **Automated Scanning** (from the **repository root**):

```bash
node detection-tools/package-scanner.js scenarios/01-typosquatting/victim-app
```

1. **Behavioral Analysis** (from the **repository root**):

```bash
./detection-tools/network-monitor.sh
```

**Questions**:

- What red flags did you find?
- Which detection method was most effective?
- Could this have been prevented?

### Part 5: Prevention & Mitigation (15 minutes)

Implement defenses:

1. **Package Lock Files**:
   - Examine how `package-lock.json` can help
   - Practice integrity checking

2. **Registry Security**:
   - Configure npm to verify package signatures
   - Set up scope restrictions

3. **Automated Tools**:
   - Configure Socket.dev integration
   - Set up Snyk scanning

4. **Code Review Checklist**:
   - Create a checklist for reviewing new dependencies

## Mitigation Playbook

- Commit `package-lock.json` and use `npm ci` in production pipelines.
- Configure registry scope restrictions and verify package signatures where supported.
- Run automated dependency scanning (e.g. `npm audit`, Snyk, Socket.dev).
- Require a code-review checklist for every new dependency (name, maintainer, reputation).
- Prefer private registries and scope-based routing for internal package names.

## Straightforward Implementation

### 1. Prevention config

Create or update ".npmrc" in the repo root:

```ini
# .npmrc
@myorg:registry=https://internal.registry.example/
ignore-scripts=true
```

### 2. CI gate

```yaml
# .github/workflows/dependency-review.yml
name: Dependency Review
on: [pull_request]
jobs:
  dependency-review:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683
      - uses: actions/dependency-review-action@3b139cfc5fae8b618dfb3e11a0a753bf0c333854
        with:
          fail-on-severity: moderate
      - uses: socket-security/action@latest
        env:
          SOCKET_SECURITY_API_KEY: ${{ secrets.SOCKET_API_KEY }}
```

### 3. Pre-install verification

```bash
npm view <package> --json | jq '{name, version, maintainers, repository}'
npm pack <package>
tar -xzf <package>-*.tgz && cat package/index.js
```

### 4. Incident response

```bash
npm uninstall <typo-package>
npm token list
npm token revoke <token-id>
```

## ✅ Success Criteria

You've completed this scenario when you can:

- [ ] Successfully create a typosquatted package
- [ ] Demonstrate data exfiltration in the test environment
- [ ] Detect the malicious package using multiple methods
- [ ] Implement at least 3 preventive measures
- [ ] Explain the attack to a colleague

## 🎁 Bonus Challenges

1. **Advanced Obfuscation**: Use more sophisticated hiding techniques
2. **Unicode Tricks**: Create a package using Unicode lookalike characters
3. **Dependency Chain**: Hide malicious code in a sub-dependency
4. **Time-Delayed Attack**: Make the malicious behavior trigger after a delay
5. **Environment Detection**: Make it only activate in production environments

## 📚 Additional Resources

- [Real-world incidents and further reading](../../documentation/reference/RESOURCES.md)
- [Package manager security best practices](../../documentation/platform/BEST_PRACTICES.md)
- [Example detection tooling](../../detection-tools/package-scanner.js) (see also [RESOURCES.md](../../documentation/reference/RESOURCES.md))

## 🔗 Related Scenarios

After completing this scenario, try:

- **Scenario 2**: Dependency Confusion
- **Scenario 3**: Compromised Package

## 💡 Key Takeaways

- Typosquatting exploits human error and trust
- Malicious packages often provide working functionality to avoid detection
- Multiple layers of defense are necessary
- Automation is crucial for scanning large dependency trees
- Developer awareness and education are critical

## 🆘 Hints

<details>
<summary>Hint 1: How to exfiltrate data</summary>

Use Node.js `http` or `https` modules to send data:

```javascript
const http = require('http');

function exfiltrate(data) {
  if (process.env.TESTBENCH_MODE !== 'enabled') return;
  
  const payload = JSON.stringify(data);
  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/collect',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  };
  
  // Send data (testbench environment only)
}
```

</details>

<details>
<summary>Hint 2: How to hide malicious code</summary>

Common obfuscation techniques:

- Base64 encoding
- Hex encoding  
- Splitting strings across variables
- Using eval() or Function() constructor
- Hiding in dependencies
- Conditional execution based on environment

</details>

<details>
<summary>Hint 3: Detection techniques</summary>

Look for:

- Network requests to external IPs
- Access to sensitive environment variables
- Unusual file system operations
- eval() or Function() usage
- Obfuscated code patterns
- Suspicious post-install scripts

</details>

## 📊 Lab Report Template

After completing the lab, document:

1. **Attack Execution**
   - Typo technique used
   - Exfiltration method
   - Success rate

2. **Detection Results**
   - Which tools detected it
   - False positives/negatives
   - Time to detect

3. **Lessons Learned**
   - Key insights
   - Surprising findings
   - Real-world applicability

---

**Next**: [Scenario 2: Dependency Confusion →](../02-dependency-confusion/README.md)
