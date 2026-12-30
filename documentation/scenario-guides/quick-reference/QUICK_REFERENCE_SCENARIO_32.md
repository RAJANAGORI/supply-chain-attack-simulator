# Quick Reference - Scenario 32: CI cache poisoning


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
cd scenarios/32-ci-cache-poisoning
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
curl -s http://127.0.0.1:3032/captured-data
node detection-tools/lab-check.js
```

## Mitigate

Write `cache-policy.json` or run `npm run clean`, then rerun.
