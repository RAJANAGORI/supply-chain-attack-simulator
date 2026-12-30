# Quick Reference - Scenario 34: Rust build.rs takeover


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
cd scenarios/34-rust-build-script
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
curl -s http://127.0.0.1:3034/captured-data
node detection-tools/lab-check.js
```

## Mitigate

Write `build-script-policy.json` or run `npm run clean`, then rerun.
