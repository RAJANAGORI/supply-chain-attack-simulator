# Scenario Learning Path (Beginner -> Intermediate -> Advanced)

Use this page to decide what to teach next based on team maturity.  
Each track is ordered so people build confidence first, then move into harder detection and response work.

## Beginner Track

Start here when the audience is new to supply chain security labs.

### Scenario 01: Typosquatting

- **Path**: `scenarios/01-typosquatting/`
- **Outcome**: identify typo-driven package risk and capture first compromise evidence.

### Scenario 02: Dependency Confusion

- **Path**: `scenarios/02-dependency-confusion/`
- **Outcome**: explain private/public resolution abuse and apply scope registry controls.

### Scenario 03: Compromised Package

- **Path**: `scenarios/03-compromised-package/`
- **Outcome**: recognize trusted-package compromise patterns and initial containment actions.

## Intermediate Track

Move here once learners can run a lab independently and explain basic attack mechanics.

### Scenario 04: Malicious Update

- **Path**: `scenarios/04-malicious-update/`
- **Outcome**: detect risky update behavior and enforce safer update strategy.

### Scenario 07: Transitive Dependency Attack

- **Path**: `scenarios/07-transitive-dependency/`
- **Outcome**: audit deep dependency trees and surface transitive risk signals.

### Scenario 08: Package Lock File Manipulation

- **Path**: `scenarios/08-package-lock-file-manipulation/`
- **Outcome**: validate lockfile tampering signals and enforce deterministic installs.

### Scenario 10: Git Submodule Attack

- **Path**: `scenarios/10-git-submodule-attack/`
- **Outcome**: detect untrusted submodules and harden repository trust boundaries.

### Scenario 12: Workspace/Monorepo Attack

- **Path**: `scenarios/12-workspace-monorepo-attack/`
- **Outcome**: identify workspace trust abuse and add monorepo-specific controls.

### Scenario 13: Package Metadata Manipulation

- **Path**: `scenarios/13-package-metadata-manipulation/`
- **Outcome**: validate package metadata integrity against expected provenance.

### Scenario 16: Package Cache Poisoning

- **Path**: `scenarios/16-package-cache-poisoning/`
- **Outcome**: detect persistence through caches and implement safe cache hygiene.

### Scenario 24: Slopsquatting

- **Path**: `scenarios/24-slopsquatting/`
- **Outcome**: treat LLM-suggested package names as untrusted until the package exists and the install command is reviewed.

## Advanced Track

Use these modules for deeper engineering teams who need production-grade detection and policy outcomes.

### Scenario 05: Build Compromise

- **Path**: `scenarios/05-build-compromise/`
- **Outcome**: trace build-stage tampering and define CI/CD trust controls.

### Scenario 06: SHA-Hulud

- **Path**: `scenarios/06-sha-hulud/`
- **Outcome**: trace one install that steals npm and GitHub tokens, then republishes every `@victim-org/*` package in the lockfile and opens a backdoor PR per repo.

### Scenario 09: Package Signing Bypass

- **Path**: `scenarios/09-package-signing-bypass/`
- **Outcome**: understand signing limitations and enforce key/provenance safeguards.

### Scenario 11: Registry Mirror Poisoning

- **Path**: `scenarios/11-registry-mirror-poisoning/`
- **Outcome**: detect poisoned mirrors and enforce upstream verification policy.

### Scenario 14: Container Image Supply Chain Attack

- **Path**: `scenarios/14-container-image-supply-chain-attack/`
- **Outcome**: detect malicious image layers and improve runtime/image controls.

### Scenario 15: Developer Tool Compromise

- **Path**: `scenarios/15-developer-tool-compromise/`
- **Outcome**: control trust in IDE/CLI tooling and reduce build-time execution risk.

### Scenario 17: Multi-Stage Attack Chain

- **Path**: `scenarios/17-multi-stage-attack-chain/`
- **Outcome**: correlate evidence across stages and prioritize coordinated response.

### Scenario 18: Package Manager Plugin Attack

- **Path**: `scenarios/18-package-manager-plugin-attack/`
- **Outcome**: audit plugin hooks and isolate plugin execution trust.

### Scenario 19: SBOM Manipulation Attack

- **Path**: `scenarios/19-sbom-manipulation-attack/`
- **Outcome**: verify SBOM authenticity and detect omissions/mismatches.

### Scenario 20: Package Version Confusion

- **Path**: `scenarios/20-package-version-confusion/`
- **Outcome**: detect resolver drift and enforce strict version-selection policy.

### Scenario 21: Axios-style compromised npm release

- **Path**: `scenarios/21-axios-compromised-release-attack/`
- **Outcome**: detect transitive `postinstall` chains, lockfile IOCs, and lifecycle script forensics (`INIT_CWD`).

### Scenario 22: LiteLLM-style PyPI compromise

- **Path**: `scenarios/22-litellm-pypi-compromise/`
- **Outcome**: contrast import-time vs `.pth` startup execution; triage `site-packages` and rebuild venvs safely.

### Scenario 23: Trivy Supply Chain Attack

- **Path**: `scenarios/23-trivy-supply-chain-attack/`
- **Outcome**: understand force-push tag attacks against CI security tools; implement SHA pinning and runtime network controls (CVE-2026-33634).

### Scenario 25: Compromised reusable GitHub Action

- **Path**: `scenarios/25-compromised-github-action/`
- **Outcome**: spot a moved action tag and pin `uses:` to a commit SHA.

### Scenario 26: Malicious MCP tool server

- **Path**: `scenarios/26-malicious-mcp-server/`
- **Outcome**: catch `tools/list` drift and pin the tools an assistant is allowed to call.

### Scenario 27: npm provenance bypass

- **Path**: `scenarios/27-npm-provenance-bypass/`
- **Outcome**: refuse a release whose provenance exists but whose publisher is not the expected identity.

### Scenario 28: Go module confusion

- **Path**: `scenarios/28-go-module-confusion/`
- **Outcome**: find a `replace` that swaps a module path and restore the clean module.

### Scenario 29: Unsafe ML model artifact

- **Path**: `scenarios/29-unsafe-ml-artifact/`
- **Outcome**: treat `pickle.loads` on a downloaded model as code execution and pin a hash plus a safer format.

### Scenario 30: Forged Git history

- **Path**: `scenarios/30-forged-git-history/`
- **Outcome**: compare Git author dates with the server push audit instead of trusting `git log` alone.

## Suggested Progression

1. Beginner: 01 -> 02 -> 03  
2. Intermediate: 04 -> 07 -> 08 -> 10 -> 12 -> 13 -> 16 -> 24  
3. Advanced: 05 -> 06 -> 09 -> 11 -> 14 -> 15 -> 17 -> 18 -> 19 -> 20 -> 21 -> 22 -> 23 -> 25 -> 26 -> 27 -> 28 -> 29 -> 30  

## Exit Criteria By Level

- **Beginner exit**: can run a scenario safely and explain one concrete detection signal.
- **Intermediate exit**: can correlate static + behavioral evidence and apply policy-level mitigations.
- **Advanced exit**: can design layered CI/runtime controls and justify incident-response decisions.

## Facilitator Tip

If your audience is mixed, run one beginner module first (usually Scenario 01), then jump to one advanced module (usually Scenario 20) to show how the same trust-edge model scales.
