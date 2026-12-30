# Quick Reference - Scenario 35: Maven repository confusion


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
cd scenarios/35-maven-repo-confusion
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
curl -s http://127.0.0.1:3035/captured-data
node detection-tools/lab-check.js
```

## Mitigate

Write `repo-policy.json` or run `npm run clean`, then rerun.
