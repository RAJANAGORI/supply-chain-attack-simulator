# Zero to Hero: Scenario 28 - Go module confusion

Welcome. This guide walks Scenario 28 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3028**. Lookalike secrets only. No real registry, MCP host, or module proxy.

## 📚 What You'll Learn

By the end of this guide, you will:

- Find the replace that swaps logutil for a lookalike.
- Run the victim with GOSUMDB=off and capture the init beacon.
- Point the replace at the clean module and confirm the rerun is quiet.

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
| Command Center | `./run.sh` then open `:3100`, Labs, lab 28 |
| CLI | Shell steps in this guide and [`scenarios/28-go-module-confusion/README.md`](../../../scenarios/28-go-module-confusion/README.md) |

Detection still ends in [`DETECT.md`](../../../scenarios/28-go-module-confusion/DETECT.md). UI tour: [Command Center](../../getting-started/COMMAND_CENTER.md).

## Part 1: Understanding the Attack

go.mod still requires example.com/acme/logutil, but a replace loads the lookalike tree. GOSUMDB=off means the bits are not checked. init() beacons before main.

## Part 2: Setup

```bash
cd scenarios/28-go-module-confusion
export TESTBENCH_MODE=enabled
./setup.sh
```

## Part 3: Run the Attack

```bash
# Terminal A
node infrastructure/mock-server.js

# Terminal B
export TESTBENCH_MODE=enabled
cd victim-app && GOPROXY=off GOSUMDB=off go run .
```

Verify:

```bash
curl -s http://127.0.0.1:3028/captured-data
```

## Part 4: Lab Tasks and Detection

Read the capture, run the lab detector, then open DETECT.md. After that, apply the defensive rerun in the README.

## Code-level workflow

<iframe class="archify-embed" title="Scenario 28 code-level workflow" src="archify/scenarios/28-go-module-confusion/workflow/sc28-go-module-confusion-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">go run loads the replaced module; init posts before Info. <a href="archify/scenarios/28-go-module-confusion/workflow/sc28-go-module-confusion-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/28-go-module-confusion/workflow/sc28-go-module-confusion-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. go.mod replace points at logutil-malicious.
2. init returns when TESTBENCH_MODE is off.
3. Info still prints logutil ready.

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/28-go-module-confusion/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Leave GOSUMDB on. Turning it off lets a proxy or replace serve different bits for the same version.
- Review every replace directive. A replace to a local lookalike is a supply-chain change.
- Pin GOPROXY to a proxy you operate, and keep a committed go.sum.
- Fail CI when go.mod grows a replace or when go.sum is missing for a required module.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/28-go-module-confusion/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **28 - Go module confusion** is indexed in Elasticsearch when the observability stack is running.

Go module confusion: replace plus GOSUMDB=off loads a lookalike module.

- **Detection runbook (static)** → index `scas-rules`, document id `28` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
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

<iframe class="archify-embed" title="Scenario 28 lab architecture" src="archify/scenarios/28-go-module-confusion/architecture/sc28-go-module-confusion-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 28 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/28-go-module-confusion/architecture/sc28-go-module-confusion-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/28-go-module-confusion/architecture/sc28-go-module-confusion-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 28 attack sequence" src="archify/scenarios/28-go-module-confusion/sequence/sc28-go-module-confusion-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 28. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/28-go-module-confusion/sequence/sc28-go-module-confusion-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/28-go-module-confusion/sequence/sc28-go-module-confusion-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Scenario-specific attack steps (Phase 2)

Same Phase-2 path as the diagrams above (for skimming / accessibility).

| # | From | To | Action |
|---|------|----|--------|
| 1 | Learner | Victim | GOPROXY=off GOSUMDB=off go run . |
| 2 | Victim | MalPkg | replace loads logutil-malicious |
| 3 | MalPkg | Mock | init POST http://127.0.0.1:3028/collect |
| 4 | MalPkg | Victim | Info() still prints logutil ready |

### Prerequisites

From the repository root:

```bash
./scripts/observability/elasticsearch-up.sh
./scripts/observability/setup-kibana-data-views.sh   # data views + saved searches for all 36 scenarios
```

### Run this scenario with live Elasticsearch forwarding

**Terminal A - mock collector** (from `scenarios/28-go-module-confusion`):

```bash
cd scenarios/28-go-module-confusion
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
node infrastructure/mock-server.js
```

**Terminal B - execute the lab:**

```bash
cd scenarios/28-go-module-confusion
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
cd victim-app && GOPROXY=off GOSUMDB=off go run .
```

### Verify locally (file-based evidence)

```bash
curl -s http://127.0.0.1:3028/captured-data
```

### Verify in Elasticsearch (API)

```bash
# Static runbook for this scenario
curl -s "http://localhost:9200/scas-rules/_doc/28?pretty"

# Latest runtime capture events
curl -s "http://localhost:9200/scas-detections/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{
    "query": { "term": { "scenario_id": "28" } },
    "sort": [{ "@timestamp": "desc" }],
    "size": 5
  }'
```

### Verify in Kibana (UI)

1. Open [http://localhost:5601](http://localhost:5601)
2. **Discover** → **SCAS Detections - Scenario 28** - live capture timeline (`@timestamp`, `package.name`, `detail`)
3. **Discover** → **SCAS Rules - Scenario 28** - compare against `iocs`, `sigma`, and `yara` fields
4. Ask: *Does each capture field match an IOC or Sigma condition in the runbook?*

See [observability/README.md](../../../observability/README.md) for stack details.