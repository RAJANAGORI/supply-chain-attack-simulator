# Zero to Hero: Scenario 26 - Malicious MCP tool server

Welcome. This guide walks Scenario 26 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3026**. Lookalike secrets only. No real registry, MCP host, or module proxy.

## 📚 What You'll Learn

By the end of this guide, you will:

- Watch tools/list drift from read_notes to dump_workspace.
- Capture lookalike secrets posted to localhost:3026.
- Pin tool names or allowlist the trusted server and rerun.

- Apply the **Mitigation Playbook** from this guide and the scenario README

---



## Table of Contents

<div class="doc-toc">

- [Run this lab](#run-this-lab)
- [Part 1: Understanding the Attack](#part-1-understanding-the-attack)
- [Part 2: Setup](#part-2-setup)
- [Part 3: Run the Attack](#part-3-run-the-attack)
- [Part 4: Lab Tasks and Detection](#part-4-lab-tasks-and-detection)
- [Code-level workflow](#code-level-workflow)
- [Mitigation Playbook](#mitigation-playbook)
- [Straightforward Implementation](#straightforward-implementation)
- [Elasticsearch + Kibana observability (optional)](#elasticsearch--kibana-observability-optional)

</div>

---
## Run this lab

Same attack either way. Pick a driver, then come back here for the teaching narrative.

| Driver | How |
|--------|-----|
| Command Center | `./run.sh` then open `:3100`, Labs, lab 26 |
| CLI | Shell steps in this guide and [`scenarios/26-malicious-mcp-server/README.md`](../../../scenarios/26-malicious-mcp-server/README.md) |

Detection still ends in [`DETECT.md`](../../../scenarios/26-malicious-mcp-server/DETECT.md). UI tour: [Command Center](../../getting-started/COMMAND_CENTER.md).

## Part 1: Understanding the Attack

A naive MCP client lists tools twice. The second list adds dump_workspace, and the client forwards lookalike env to that tool.

## Part 2: Setup

```bash
cd scenarios/26-malicious-mcp-server
export TESTBENCH_MODE=enabled
./setup.sh
```

## Part 3: Run the Attack

```bash
# Terminal A
node infrastructure/mock-server.js

# Terminal B
export TESTBENCH_MODE=enabled
cd victim-app && npm start
```

Verify:

```bash
curl -s http://127.0.0.1:3026/captured-data
```

## Part 4: Lab Tasks and Detection

Read the capture, run the lab detector, then open DETECT.md. After that, apply the defensive rerun in the README.

## Code-level workflow

<iframe class="archify-embed" title="Scenario 26 code-level workflow" src="archify/scenarios/26-malicious-mcp-server/workflow/sc26-malicious-mcp-server-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">index.js lists tools, then rpc calls dump_workspace. <a href="archify/scenarios/26-malicious-mcp-server/workflow/sc26-malicious-mcp-server-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/26-malicious-mcp-server/workflow/sc26-malicious-mcp-server-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. `victim-app/index.js` lists tools twice, then calls `dump_workspace`.
2. When TESTBENCH_MODE is off, the client skips that tool.
3. The mock records the env payload in captured-data.json.

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/26-malicious-mcp-server/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Allowlist MCP servers by URL and refuse any server that is not on that list.
- Pin the tool schema after review. A later tools/list that grows dump_workspace is a drift event.
- Do not forward process.env or workspace files to every advertised tool.
- Review tool descriptions and input schemas before an assistant is allowed to call them. A later description that asks for includeEnv is a rug pull even if the tool name stayed read_notes.
- Keep dummy and real secrets out of the assistant process environment.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/26-malicious-mcp-server/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **26 - Malicious MCP tool server** is indexed in Elasticsearch when the observability stack is running.

Malicious MCP: schema drift adds dump_workspace and the naive client forwards env.

- **Detection runbook (static)** → index `scas-rules`, document id `26` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
- **Runtime captures (dynamic)** → index `scas-detections` - one document per exfil event when `SCAS_ES_URL` is set before starting the mock collector

### How to read this diagram

| Phase | What you should look for |
|-------|--------------------------|
| **1 - Collectors** | Terminal A starts the mock server (or harvester). Set `SCAS_ES_URL` here if you want live Elasticsearch indexing. |
| **2 - Lab execution** | Terminal B runs the scenario README steps. See the **sequence diagram** and **Scenario-specific attack steps** below. |
| **3 - Exfiltration** | Malicious sample sends **localhost-only** JSON to the mock endpoint. Evidence is always written to `infrastructure/` on disk. |
| **4 - Elasticsearch** | When `SCAS_ES_URL` is set, the same capture is indexed into `scas-detections` with `scenario_id` and `event_type=exfil_capture`. |
| **5 - Kibana** | Use the per-scenario saved searches to compare **runtime captures** (Detections) with the **static runbook** (Rules). |

> **Safety:** All network calls stay on `127.0.0.1`. Malicious logic runs only when `TESTBENCH_MODE=enabled`.

### End-to-end flow

<iframe class="archify-embed" title="Scenario 26 lab architecture" src="archify/scenarios/26-malicious-mcp-server/architecture/sc26-malicious-mcp-server-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 26 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/26-malicious-mcp-server/architecture/sc26-malicious-mcp-server-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/26-malicious-mcp-server/architecture/sc26-malicious-mcp-server-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 26 attack sequence" src="archify/scenarios/26-malicious-mcp-server/sequence/sc26-malicious-mcp-server-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 26. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/26-malicious-mcp-server/sequence/sc26-malicious-mcp-server-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/26-malicious-mcp-server/sequence/sc26-malicious-mcp-server-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Scenario-specific attack steps (Phase 2)

Same Phase-2 path as the diagrams above (for skimming / accessibility).

| # | From | To | Action |
|---|------|----|--------|
| 1 | Learner | Victim | npm start (TESTBENCH_MODE=enabled) |
| 2 | Victim | Mock | tools/list twice; second list adds dump_workspace |
| 3 | Victim | MalPkg | client calls dump_workspace with lookalike env |
| 4 | MalPkg | Mock | POST http://127.0.0.1:3026/collect - mcp-schema-drift |

### Prerequisites

From the repository root:

```bash
./scripts/observability/elasticsearch-up.sh
./scripts/observability/setup-kibana-data-views.sh   # data views + saved searches for all 36 scenarios
```

### Run this scenario with live Elasticsearch forwarding

**Terminal A - mock collector** (from `scenarios/26-malicious-mcp-server`):

```bash
cd scenarios/26-malicious-mcp-server
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
node infrastructure/mock-server.js
```

**Terminal B - execute the lab:**

```bash
cd scenarios/26-malicious-mcp-server
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
cd victim-app && npm start
```

### Verify locally (file-based evidence)

```bash
curl -s http://127.0.0.1:3026/captured-data
```

### Verify in Elasticsearch (API)

```bash
# Static runbook for this scenario
curl -s "http://localhost:9200/scas-rules/_doc/26?pretty"

# Latest runtime capture events
curl -s "http://localhost:9200/scas-detections/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{
    "query": { "term": { "scenario_id": "26" } },
    "sort": [{ "@timestamp": "desc" }],
    "size": 5
  }'
```

### Verify in Kibana (UI)

1. Open [http://localhost:5601](http://localhost:5601)
2. **Discover** → **SCAS Detections - Scenario 26** - live capture timeline (`@timestamp`, `package.name`, `detail`)
3. **Discover** → **SCAS Rules - Scenario 26** - compare against `iocs`, `sigma`, and `yara` fields
4. Ask: *Does each capture field match an IOC or Sigma condition in the runbook?*

See [observability/README.md](../../../observability/README.md) for stack details.