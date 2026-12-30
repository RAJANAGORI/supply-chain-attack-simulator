# Quick Reference - Scenario 33: Terraform module takeover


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
cd scenarios/33-terraform-module-takeover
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
curl -s http://127.0.0.1:3033/captured-data
node detection-tools/lab-check.js
```

## Mitigate

Write `module-pin.json` or run `npm run clean`, then rerun.
