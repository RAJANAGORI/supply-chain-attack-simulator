# Quick Reference - Scenario 29: Unsafe ML model artifact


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
cd scenarios/29-unsafe-ml-artifact
./setup.sh
node infrastructure/mock-server.js
```

## Trigger the attack

```bash
export TESTBENCH_MODE=enabled
cd victim-app && python3 load_model.py
```

## Detect

```bash
curl -s http://127.0.0.1:3029/captured-data
```

## Mitigate

See the [README](../../../scenarios/29-unsafe-ml-artifact/README.md) and [DETECT.md](../../../scenarios/29-unsafe-ml-artifact/DETECT.md). Apply the lab defense, clear captures, and rerun.
