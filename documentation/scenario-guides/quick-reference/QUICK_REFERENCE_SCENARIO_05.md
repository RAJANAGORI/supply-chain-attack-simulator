# Quick Reference Card - Scenario 5: Untrusted PR on a privileged workflow

Use this as your runbook for Scenario 5 when you are teaching live or practicing quickly.




## Table of Contents

<div class="doc-toc">

- [Initial Setup](#initial-setup)
- [Attack Execution](#attack-execution)
- [Detection Commands](#detection-commands)
- [Prevention Commands](#prevention-commands)
- [Important File Locations](#important-file-locations)
- [Useful Commands](#useful-commands)
- [Quick Troubleshooting](#quick-troubleshooting)
- [Documentation Links](#documentation-links)
- [Key Concepts](#key-concepts)

</div>

---
## Initial Setup

```bash
cd scenarios/05-build-compromise
export TESTBENCH_MODE=enabled
./setup.sh
```

## Attack Execution

```bash
node infrastructure/mock-server.js &

export TESTBENCH_MODE=enabled
./run-ci.sh

curl -s http://127.0.0.1:3000/captured-data
curl -s http://127.0.0.1:3000/api/audit-log
```

## Detection Commands

```bash
cat victim-app/.github/workflows/pr-checks.yml
node detection-tools/workflow-injection-scanner.js victim-app
```

## Prevention Commands

```bash
# Untrusted checks belong on pull_request with contents: read
# Require reviewers on environment: production
# After dropping pull-requests: write, the mock review returns 403
```

## Important File Locations

```text
scenarios/05-build-compromise/
├── victim-app/.github/workflows/pr-checks.yml
├── victim-app/.github/workflows/comment-bot.yml
├── attacker-pr/
├── infrastructure/mock-server.js
├── infrastructure/github-environments.json
└── detection-tools/workflow-injection-scanner.js
```

## Useful Commands

```bash
cat attacker-pr/package.json
cat attacker-pr/tools/preflight.js
./reset.sh
```

## Quick Troubleshooting

| Problem | Solution |
|---------|----------|
| No data captured | Check TESTBENCH_MODE, mock server on 127.0.0.1:3000, lookalike secrets |
| Job paused | production has required reviewers; that is the control holding |
| Review returns 403 | write permissions were dropped; that is the other control holding |
| Port 3000 busy | stop the other listener, or bind only this lab's mock to 127.0.0.1 |

## Documentation Links

- Full Guide: `documentation/scenario-guides/zero-to-hero/ZERO_TO_HERO_SCENARIO_05.md`
- Scenario README: `scenarios/05-build-compromise/README.md`
- DETECT: `scenarios/05-build-compromise/DETECT.md`

## Key Concepts

- **pwn request**: pull_request_target plus head checkout
- **Token reuse**: stolen GITHUB_TOKEN approves the same PR
- **Environment gate**: required reviewers pause the fork job
- **Lab 25**: mutable action tags, a different CI failure
