# Quick Reference - Scenario 36: GitLab remote include


## Table of Contents

<div class="doc-toc">

- [Setup](#setup)
- [Trigger the attack](#trigger-the-attack)
- [Detect](#detect)
- [Mitigate](#mitigate)

</div>

---
## Setup

```bash
cd scenarios/36-gitlab-remote-include
./setup.sh
node infrastructure/mock-server.js
```

## Trigger the attack

```bash
export TESTBENCH_MODE=enabled
cd victim-app && npm start
```

## Detect

```bash
curl -s http://127.0.0.1:3036/captured-data
node detection-tools/lab-check.js
```

## Mitigate

Write `include-policy.json` or run `npm run clean`, then rerun.
