# Quick Reference - Scenario 30: Forged Git history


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
cd scenarios/30-forged-git-history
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
curl -s http://127.0.0.1:3030/captured-data
```

## Mitigate

See the [README](../../../scenarios/30-forged-git-history/README.md) and [DETECT.md](../../../scenarios/30-forged-git-history/DETECT.md). Apply the lab defense, clear captures, and rerun.
