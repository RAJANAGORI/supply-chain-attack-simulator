# Quick Reference - Scenario 27: npm provenance bypass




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
cd scenarios/27-npm-provenance-bypass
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
curl -s http://127.0.0.1:3027/captured-data
```

## Mitigate

See the [README](../../../scenarios/27-npm-provenance-bypass/README.md) and [DETECT.md](../../../scenarios/27-npm-provenance-bypass/DETECT.md). Apply the lab defense, clear captures, and rerun.
