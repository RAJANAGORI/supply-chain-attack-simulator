# Quick Reference - Scenario 26: Malicious MCP tool server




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
cd scenarios/26-malicious-mcp-server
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
curl -s http://127.0.0.1:3026/captured-data
```

## Mitigate

See the [README](../../../scenarios/26-malicious-mcp-server/README.md) and [DETECT.md](../../../scenarios/26-malicious-mcp-server/DETECT.md). Apply the lab defense, clear captures, and rerun.
