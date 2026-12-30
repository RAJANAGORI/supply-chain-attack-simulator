# Quick Reference - Scenario 28: Go module confusion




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
cd scenarios/28-go-module-confusion
./setup.sh
node infrastructure/mock-server.js
```

## Trigger the attack

```bash
export TESTBENCH_MODE=enabled
cd victim-app && GOPROXY=off GOSUMDB=off go run .
```

## Detect

```bash
curl -s http://127.0.0.1:3028/captured-data
```

## Mitigate

See the [README](../../../scenarios/28-go-module-confusion/README.md) and [DETECT.md](../../../scenarios/28-go-module-confusion/DETECT.md). Apply the lab defense, clear captures, and rerun.
