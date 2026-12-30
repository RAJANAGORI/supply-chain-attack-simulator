# Scenario Walkthroughs

This file provides a concise reference for each scenario included in the testbench. For full step-by-step labs, open the README in each scenario folder (scenarios/NN-*/README.md).

## Scenario index

1. Scenario 01 - Typosquatting Attack (Beginner)  
   Path: `scenarios/01-typosquatting/`  
   Skills: package creation, name-squatting, basic exfiltration

2. Scenario 02 - Dependency Confusion (Beginner)  
   Path: `scenarios/02-dependency-confusion/`  
   Skills: registry resolution, private vs public package handling

3. Scenario 03 - Compromised Package (Beginner)  
   Path: `scenarios/03-compromised-package/`  
   Skills: account takeover simulation, malicious update delivery

4. Scenario 04 - Malicious Update (Intermediate)  
   Path: `scenarios/04-malicious-update/`  
   Skills: trojan update delivery, persistence techniques

5. Scenario 05 - Build System Compromise (Advanced)  
   Path: `scenarios/05-build-compromise/`  
   Skills: CI/CD compromise, artifact poisoning

6. Scenario 06 - Shai-Hulud Self-Replicating Attack (Advanced)  
   Path: `scenarios/06-sha-hulud/`  
   Skills: credential harvesting, self-replication, incident response

7. Scenario 07 - Transitive Dependency Attack (Intermediate)  
   Path: `scenarios/07-transitive-dependency/`  
   Skills: dependency tree analysis, transitive auditing

8. Scenario 08 - Package Lock File Manipulation (Intermediate)  
   Path: `scenarios/08-package-lock-file-manipulation/`  
   Skills: lockfile validation, CI/CD integrity checks

9. Scenario 09 - Package Signing Bypass (Advanced)  
   Path: `scenarios/09-package-signing-bypass/`  
   Skills: signature verification, key management

10. Scenario 10 - Git Submodule Attack (Intermediate)  
    Path: `scenarios/10-git-submodule-attack/`  
    Skills: submodule validation, repository hygiene

11. Scenario 11 - Registry Mirror Poisoning (Advanced)  
    Path: `scenarios/11-registry-mirror-poisoning/`  
    Skills: mirror validation, upstream verification (enterprise focus)

12. Scenario 12 - Workspace / Monorepo Attack (Intermediate)  
    Path: `scenarios/12-workspace-monorepo-attack/`  
    Skills: npm workspace security, monorepo auditing

13. Scenario 13 - Package Metadata Manipulation (Intermediate)  
    Path: `scenarios/13-package-metadata-manipulation/`  
    Skills: metadata validation, SBOM checks, registry provenance

14. Scenario 14 - Container Image Supply Chain Attack (Advanced)  
    Path: `scenarios/14-container-image-supply-chain-attack/`  
    Skills: image layer inspection, image signing, runtime monitoring

15. Scenario 15 - Developer Tool Compromise (Advanced)  
    Path: `scenarios/15-developer-tool-compromise/`  
    Skills: build-time/code-execution analysis, tool pinning, detection of suspicious `postinstall`

16. Scenario 16 - Package Cache Poisoning (Intermediate)  
    Path: `scenarios/16-package-cache-poisoning/`  
    Skills: cache integrity validation, persistence across reinstalls, mitigation recommendations

17. Scenario 17 - Multi-Stage Attack Chain (Advanced)  
    Path: `scenarios/17-multi-stage-attack-chain/`  
    Skills: correlating evidence across stages, kill-chain thinking, multi-step detection

18. Scenario 18 - Package Manager Plugin Attack (Advanced)  
    Path: `scenarios/18-package-manager-plugin-attack/`  
    Skills: plugin hook auditing, isolating build tooling, detecting injection markers

19. Scenario 19 - SBOM Manipulation Attack (Advanced)  
    Path: `scenarios/19-sbom-manipulation-attack/`  
    Skills: SBOM authenticity checks, cross-verification, mismatch detection

20. Scenario 20 - Package Version Confusion (Advanced)  
    Path: `scenarios/20-package-version-confusion/`  
    Skills: version-selection heuristics, registry trust validation, pinning/lockfile guidance

21. Scenario 21 - Axios-style compromised npm release (Advanced)  
    Path: `scenarios/21-axios-compromised-release-attack/`  
    Skills: transitive `postinstall`, lockfile IOCs, `INIT_CWD`, localhost beacon review (see [issue #3](https://github.com/RAJANAGORI/supply-chain-attack-simulator/issues/3))

22. Scenario 22 - LiteLLM-style PyPI compromise (Advanced)  
    Path: `scenarios/22-litellm-pypi-compromise/`  
    Skills: import-time vs `.pth` startup hooks, `site-packages` triage, venv rebuild (see [issue #4](https://github.com/RAJANAGORI/supply-chain-attack-simulator/issues/4))

23. Scenario 23 - Trivy Supply Chain Attack (Advanced)  
    Path: `scenarios/23-trivy-supply-chain-attack/`  
    Skills: force-push tag attacks, CI/CD secret harvesting, SHA pinning, GitHub Actions security hardening (CVE-2026-33634 / TeamPCP)

24. Scenario 24 - Slopsquatting (Intermediate)  
    Path: `scenarios/24-slopsquatting/`  
    Skills: LLM-hallucinated package names, copy-paste install review, package existence checks

25. Scenario 25 - Compromised reusable GitHub Action (Advanced)  
    Path: `scenarios/25-compromised-github-action/`  
    Skills: mutable action tags, force-push compromise, SHA pinning for `uses:`

26. Scenario 26 - Malicious MCP tool server (Advanced)  
    Path: `scenarios/26-malicious-mcp-server/`  
    Skills: MCP `tools/list` drift, tool allowlists, keeping secrets out of tool arguments

27. Scenario 27 - npm provenance bypass (Advanced)  
    Path: `scenarios/27-npm-provenance-bypass/`  
    Skills: `provenance.present` vs publisher identity, issuer/workflow/repository checks

28. Scenario 28 - Go module confusion (Advanced)  
    Path: `scenarios/28-go-module-confusion/`  
    Skills: `replace` directives, `GOSUMDB=off`, module path trust

29. Scenario 29 - Unsafe ML model artifact (Advanced)  
    Path: `scenarios/29-unsafe-ml-artifact/`  
    Skills: `pickle.loads` as code execution, hash pin, safer artifact formats

30. Scenario 30 - Forged Git history (Advanced)  
    Path: `scenarios/30-forged-git-history/`  
    Skills: author/committer dates as metadata, server push audit, clock skew

---

Tip: Use the **[scenario catalog](../scenario-guides/CATALOG.md)** for direct links to every lab's README, DETECT runbook, zero-to-hero guide, quick reference, and teaching module. For a short walkthrough see `documentation/scenario-guides/zero-to-hero/ZERO_TO_HERO_SCENARIO_NN.md`; for command cheat sheets see `documentation/scenario-guides/quick-reference/QUICK_REFERENCE_SCENARIO_NN.md` (replace `NN` with the scenario number).

## Port Cleanup (free ports between scenarios)

After finishing a scenario, free the port(s) used by that scenario's mock attacker server(s) to avoid `EADDRINUSE` / "port already in use" errors on the next run.

Run:

```bash
./scripts/setup/kill-port.sh <PORT>
```
