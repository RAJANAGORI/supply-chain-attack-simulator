# Detection rule answers

Paste-ready rules for the "Write the detection" card, one lab at a time.

The card only renders when a lab has `scenarios/<slug>/ctf-fixtures.json`. Today that is lab 01. I scored both rules below against those fixtures: Sigma 100/100, Semgrep 100/100. Labs 02-36 do not have a scored board yet. The Sigma blocks are the reference rules from each `DETECT.md`, which is what the card reveals as the Sigma answer once a lab grows fixtures.

The shipped Semgrep string in `scenarios/01-typosquatting/ctf-fixtures.json` only scores 85. It catches every sample and stays quiet on the benign ones, but the message never says `request-lib` or `npm install`, so the indicator points stay at zero. The Semgrep below keeps that same regex and puts those words in the message.

## 01 Typosquatting

Fire on `npm install` of the lookalike `request-lib`. Leave `npm install request`, a bare `npm install`, and a git commit that only mentions the name alone.

```yaml
title: Suspicious npm Typosquat Install Script
detection:
  selection:
    process.command_line|contains|all: ["npm", "install"]
    process.command_line|contains: "request-lib"
  condition: selection
level: medium
```

```yaml
rules:
  - id: scas-lab01-typosquat-beacon
    message: npm install of request-lib beacons to a local collector
    severity: WARNING
    languages: [javascript]
    pattern-regex: "127\\.0\\.0\\.1[\\s\\S]{0,40}/collect[\"'`]"
```

## 02 Dependency confusion

The install has to be real, and then either the absurd version `999.999.999` shows up or the process talks to the attacker registry on port 4874. The second rule is the maintainer check: an `@techcorp/` package whose version jumped by more than 1, or whose maintainer is new.

```yaml
title: Scoped Package Resolved From Unexpected Registry With Suspicious Version
detection:
  selection_install:
    process.command_line|contains|all: ["npm", "install"]
  selection_version:
    Image|endswith: "node"
    CommandLine|contains: "999.999.999"
  selection_registry:
    process.network_connection|contains: ":4874"
  condition: selection_install and (selection_version or selection_registry)
level: high
```

```yaml
title: Internal Scope Package With Unusual Semver Jump Or New Maintainer
detection:
  selection_scope:
    package.name|startswith: "@techcorp/"
  selection_jump:
    package.version_diff|gt: 1
  selection_new_maintainer:
    package.maintainer_is_new: "true"
  condition: selection_scope and (selection_jump or selection_new_maintainer)
level: high
```

## 03 Compromised package

`node index.js` opening a socket to `127.0.0.1` port 3000. That is the runtime beacon from `secure-validator`, not the install line.

```yaml
title: Trusted Package Runtime Exfil Pattern
detection:
  selection:
    process.command_line|contains: "node index.js"
    network.destination.ip: "127.0.0.1"
    network.destination.port: 3000
  condition: selection
level: high
```

## 04 Malicious update

`npm install` of `utils-helper`, the package whose update grew a new install script.

```yaml
title: Dependency Update With New Script Execution
detection:
  selection:
    process.command_line|contains|all: ["npm", "install"]
    process.command_line|contains: "utils-helper"
  condition: selection
level: medium
```

## 05 Untrusted PR on a privileged workflow

The same command line has to both touch a secret name (`GITHUB_TOKEN`, `AWS_SECRET_ACCESS_KEY`, or `DATABASE_PASSWORD`) and call `http.request`, `https.request`, or `fetch(`.

```yaml
title: GitHub Actions Step Secret Harvest and Egress
logsource:
  category: process_creation
  product: linux
detection:
  selection_secret:
    process.command_line|contains:
      - 'GITHUB_TOKEN'
      - 'AWS_SECRET_ACCESS_KEY'
      - 'DATABASE_PASSWORD'
  selection_egress:
    process.command_line|contains:
      - 'http.request'
      - 'https.request'
      - 'fetch('
  condition: selection_secret and selection_egress
level: high
```

## 06 Token-theft and re-publishing worm (Shai-Hulud)

Any one of the three postinstall chains is enough: reading `.npmrc`, publishing to `127.0.0.1:3003/publish`, or opening a backdoor PR on `127.0.0.1:3002/backdoor-pr`.

```yaml
title: Token-Theft and Re-Publishing Worm Indicators
logsource:
  category: process_creation
detection:
  selection_token_theft:
    process.command_line|contains|all:
      - 'node'
      - 'postinstall'
      - '.npmrc'
  selection_republish:
    process.command_line|contains|all:
      - 'node'
      - 'postinstall'
      - '127.0.0.1:3003/publish'
  selection_backdoor_pr:
    process.command_line|contains|all:
      - 'node'
      - 'postinstall'
      - '127.0.0.1:3002/backdoor-pr'
  condition: 1 of selection_*
level: high
```

## 07 Transitive dependency

A `postinstall.js` running from under `node_modules`. The direct dependency looks fine. The script belongs to `data-processor`.

```yaml
title: Transitive Package Install Script Execution
detection:
  selection:
    process.command_line|contains: "postinstall.js"
    process.command_line|contains: "node_modules"
  condition: selection
level: medium
```

## 08 Package lock manipulation

A write to `package-lock.json` whose content contains `http://`. That is the swapped `resolved` URL.

```yaml
title: Suspicious Lockfile Source Change
detection:
  selection:
    file.path|endswith: "package-lock.json"
    file.content|contains: "http://"
  condition: selection
level: medium
```

## 09 Package signing bypass

Both halves have to be true. A `postinstall` whose parent is `npm install`, and a connection to `127.0.0.1:3000` from `secure-utils`. A signed package that only has one of those stays quiet.

```yaml
title: Signed Package With Postinstall Exfiltration Pattern
detection:
  selection_signed:
    process.command_line|contains: "postinstall"
    process.parent.command_line|contains: "npm install"
  selection_exfil:
    process.network_connection|contains: "127.0.0.1:3000"
    process.command_line|contains: "secure-utils"
  condition: selection_signed and selection_exfil
level: critical
```

## 10 Git submodule attack

Either a `git clone --recurse-submodules`, or `bash postinstall.sh` inside `malicious-submodule`.

```yaml
title: Suspicious Git Submodule Clone And Postinstall Chain
detection:
  selection_git:
    process.command_line|contains|all: ["git", "clone", "--recurse-submodules"]
  selection_npm:
    process.command_line|contains|all: ["bash", "postinstall.sh"]
    process.command_line|contains: "malicious-submodule"
  condition: selection_git or selection_npm
level: high
```

## 11 Registry mirror poisoning

`npm install` plus either a connection to the poisoned mirror on port 4873, or a `postinstall.js` that the mirror injected.

```yaml
title: Registry Mirror Serves Package With Unexpected Postinstall
detection:
  selection_install:
    process.command_line|contains: "npm install"
  selection_mirror:
    process.network_connection|contains: ":4873"
  selection_postinstall:
    process.command_line|contains: "postinstall.js"
  condition: selection_install and (selection_mirror or selection_postinstall)
level: high
```

## 12 Workspace / monorepo

`npm install` while a path under `packages/` is in play. That is the workspace package getting replaced.

```yaml
title: Monorepo Workspace Replacement Activity
detection:
  selection:
    process.command_line|contains|all: ["npm", "install"]
    file.path|contains: "packages/"
  condition: selection
level: medium
```

## 13 Metadata manipulation

A `package.json` that carries `repository`, `author`, and `dist` together. The lab's lie is in those three fields disagreeing with the tarball.

```yaml
title: Package Metadata Integrity Mismatch
detection:
  selection:
    file.path|endswith: "package.json"
    file.content|contains|all: ["repository", "author", "dist"]
  condition: selection
level: medium
```

## 14 Container image supply chain

`node malicious-start.js` with destination port 3002. The beacon leaves the container at startup, not at image build.

```yaml
title: Container Startup Script Unexpected Network Beacon
detection:
  selection:
    process.command_line|contains: "node malicious-start.js"
    network.destination.port: 3002
  condition: selection
level: high
```

## 15 Developer tool compromise

`npm install` of `malicious-dev-tool`. The postinstall is the payload. The package name is the thing you can see on the command line.

```yaml
title: Malicious Developer Tool Postinstall
detection:
  selection:
    process.command_line|contains: "npm install"
    process.command_line|contains: "malicious-dev-tool"
  condition: selection
level: high
```

## 16 Package cache poisoning

`npm install` paired with `event.action` of `repeat_compromise`. A one-off install without that action does not match. The point of the lab is that the bad package comes back from cache.

```yaml
title: Persistent Package Compromise Across Reinstall
detection:
  selection:
    process.command_line|contains|all: ["npm", "install"]
    event.action: "repeat_compromise"
  condition: selection
level: medium
```

## 17 Multi-stage attack chain

All three stages have to show up: `stage1`, `stage2`, and `stage3`. One stage on its own is not the chain.

```yaml
title: Multi-Stage Supply Chain Correlation
detection:
  selection1:
    event.type: "stage1"
  selection2:
    event.type: "stage2"
  selection3:
    event.type: "stage3"
  condition: selection1 and selection2 and selection3
level: high
```

## 18 Package manager plugin

A `.pnpmfile.cjs` appearing, or `pnpm-lock.yaml` changing during `pnpm install`. The hook file is how `malicious-logger` gets injected.

```yaml
title: pnpm Hook File Dependency Injection
logsource:
  product: linux
  category: file_event
detection:
  selection_hook:
    file.path|endswith: '.pnpmfile.cjs'
  selection_lockfile_drift:
    file.path|endswith: 'pnpm-lock.yaml'
    process.command_line|contains: 'pnpm install'
  condition: selection_hook or selection_lockfile_drift
level: high
```

## 19 SBOM manipulation

An `sbom.json` event whose action is `dependency_missing`. The lockfile still has the package. The SBOM does not.

```yaml
title: SBOM and Lockfile Mismatch
detection:
  selection:
    file.path|endswith: "sbom.json"
    event.action: "dependency_missing"
  condition: selection
level: high
```

## 20 Package version confusion

Three things at once: Node loading `node_modules/trusted-logger/index.js`, a `provenance.json` under that same package, and a connection to `127.0.0.1:3020`. The second rule is the builder check. Provenance signed by `unexpected-repo` or a `refs/heads/feature/` ref.

I indented `condition` under `detection` in the first rule. In `scenarios/20-package-version-confusion/DETECT.md` that key sits at the left margin, so the lab parser rejects the runbook copy as written.

```yaml
title: Package With Valid Provenance But Runtime Exfiltration Pattern
detection:
  selection_load:
    process.command_line|contains: "node"
    file.path|contains: "node_modules/trusted-logger/index.js"
  selection_provenance:
    file.path|endswith: "provenance.json"
    file.path|startswith: "node_modules/trusted-logger/"
  selection_exfil:
    process.network_connection|contains: "127.0.0.1:3020"
  condition: selection_load and selection_provenance and selection_exfil
level: critical
```

```yaml
title: npm Provenance Signed By Unexpected Builder Identity
detection:
  selection:
    event.dataset: npm.provenance
  unexpected_builder:
    provenance.builder.id|contains:
      - "unexpected-repo"
      - "refs/heads/feature/"
  condition: selection and unexpected_builder
level: high
```

## 21 Axios-style npm release

`npm install` of the tarball `axios-like-1.14.1.tgz`, and the marker file `.testbench-axios-ioc.json` on disk. The patch bump is what pulled `plain-crypto-js-like` in.

```yaml
title: Unexpected Transitive Postinstall During Patch Upgrade
detection:
  selection:
    process.command_line|contains|all: ["npm", "install", "axios-like-1.14.1.tgz"]
    file.path|contains: ".testbench-axios-ioc.json"
  condition: selection
level: high
```

## 22 LiteLLM-style PyPI compromise

A `.pth` file whose content contains `litellm_like_pth_hook`. Python runs that on startup, before anyone imports the package.

```yaml
title: Python Startup Hook (.pth) Execution Indicator
detection:
  selection:
    file.path|endswith: ".pth"
    file.content|contains: "litellm_like_pth_hook"
  condition: selection
level: high
```

## 23 Trivy supply chain attack

A process command line containing `trivy-action`, destination `127.0.0.1`, port 3023.

```yaml
title: Compromised Trivy Action CI Exfil Beacon
detection:
  selection:
    process.command_line|contains: "trivy-action"
    network.destination.ip: "127.0.0.1"
    network.destination.port: 3023
  condition: selection
level: critical
tags:
  - attack.exfiltration
  - attack.t1567
  - cve.2026.33634
```

## 24 Slopsquatting

`npm install` of `array-sortify`, the invented package name a model suggested and the lab published.

```yaml
title: Suspicious Slopsquat Package Install Beacon
detection:
  selection:
    process.command_line|contains|all:
      - "npm"
      - "install"
      - "array-sortify"
  condition: selection
level: medium
tags:
  - attack.supply-chain
  - attack.t1195.001
```

## 25 Compromised reusable GitHub Action

A `checkout` command line with destination IP `127.0.0.1` and port 3025. The reusable action phones home as soon as the step starts.

```yaml
title: Compromised Reusable Action CI Exfil Beacon
detection:
  selection:
    process.command_line|contains: "checkout"
    network.destination.ip: "127.0.0.1"
    network.destination.port: 3025
  condition: selection
level: critical
tags:
  - attack.exfiltration
  - attack.t1567
  - attack.supply-chain
```
