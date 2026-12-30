# Zero to Hero: Scenario 27 - npm provenance bypass

Welcome. This guide walks Scenario 27 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3027**. Lookalike secrets only. No real registry, MCP host, or module proxy.

## 📚 What You'll Learn

By the end of this guide, you will:

- Read a packument whose provenance publisher is random-user.
- Install the forged logger and capture the localhost beacon.
- Write a provenance policy and refuse the same packument on rerun.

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
| Command Center | `./run.sh` then open `:3100`, Labs, lab 27 |
| CLI | Shell steps in this guide and [`scenarios/27-npm-provenance-bypass/README.md`](../../../scenarios/27-npm-provenance-bypass/README.md) |

Detection still ends in [`DETECT.md`](../../../scenarios/27-npm-provenance-bypass/DETECT.md). UI tour: [Command Center](../../getting-started/COMMAND_CENTER.md).

## Part 1: Understanding the Attack

The victim treats provenance.present as proof. The forged packument names publisher random-user, and the logger beacons on load.

## Part 2: Setup

```bash
cd scenarios/27-npm-provenance-bypass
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
curl -s http://127.0.0.1:3027/captured-data
```

## Part 4: Lab Tasks and Detection

Read the capture, run the lab detector, then open DETECT.md. After that, apply the defensive rerun in the README.

## Code-level workflow

<iframe class="archify-embed" title="Scenario 27 code-level workflow" src="archify/scenarios/27-npm-provenance-bypass/workflow/sc27-npm-provenance-bypass-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">index.js installs the forged logger, which calls beacon. <a href="archify/scenarios/27-npm-provenance-bypass/workflow/sc27-npm-provenance-bypass-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/27-npm-provenance-bypass/workflow/sc27-npm-provenance-bypass-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. The victim trusts provenance.present and writes the forged logger into node_modules.
2. `beacon` returns when TESTBENCH_MODE is off.
3. The logger still prints after the beacon.

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/27-npm-provenance-bypass/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Treat a provenance blob as unverified until publisher, issuer, workflow, and repository match policy.
- Pin the expected trusted-publishing identity in CI instead of checking that a field exists.
- Refuse installs when the publisher is not the release identity you already trust.
- Keep npm audit signatures on, and fail the job when the attestation subject does not match the package.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/27-npm-provenance-bypass/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **27 - npm provenance bypass** is indexed in Elasticsearch when the observability stack is running.

npm provenance bypass: a present attestation with the wrong publisher.

- **Detection runbook (static)** → index `scas-rules`, document id `27` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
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

<iframe class="archify-embed" title="Scenario 27 lab architecture" src="archify/scenarios/27-npm-provenance-bypass/architecture/sc27-npm-provenance-bypass-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 27 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/27-npm-provenance-bypass/architecture/sc27-npm-provenance-bypass-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/27-npm-provenance-bypass/architecture/sc27-npm-provenance-bypass-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 27 attack sequence" src="archify/scenarios/27-npm-provenance-bypass/sequence/sc27-npm-provenance-bypass-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 27. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/27-npm-provenance-bypass/sequence/sc27-npm-provenance-bypass-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/27-npm-provenance-bypass/sequence/sc27-npm-provenance-bypass-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Scenario-specific attack steps (Phase 2)

Same Phase-2 path as the diagrams above (for skimming / accessibility).

| # | From | To | Action |
|---|------|----|--------|
| 1 | Learner | Victim | npm start (TESTBENCH_MODE=enabled) |
| 2 | Victim | Mock | GET /packages/@acme/logger forged packument |
| 3 | Victim | MalPkg | install forged logger because provenance.present |
| 4 | MalPkg | Mock | POST http://127.0.0.1:3027/collect - npm-provenance-bypass |

### Prerequisites

From the repository root:

```bash
./scripts/observability/elasticsearch-up.sh
./scripts/observability/setup-kibana-data-views.sh   # data views + saved searches for all 36 scenarios
```

### Run this scenario with live Elasticsearch forwarding

**Terminal A - mock collector** (from `scenarios/27-npm-provenance-bypass`):

```bash
cd scenarios/27-npm-provenance-bypass
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
node infrastructure/mock-server.js
```

**Terminal B - execute the lab:**

```bash
cd scenarios/27-npm-provenance-bypass
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
cd victim-app && npm start
```

### Verify locally (file-based evidence)

```bash
curl -s http://127.0.0.1:3027/captured-data
```

### Verify in Elasticsearch (API)

```bash
# Static runbook for this scenario
curl -s "http://localhost:9200/scas-rules/_doc/27?pretty"

# Latest runtime capture events
curl -s "http://localhost:9200/scas-detections/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{
    "query": { "term": { "scenario_id": "27" } },
    "sort": [{ "@timestamp": "desc" }],
    "size": 5
  }'
```

### Verify in Kibana (UI)

1. Open [http://localhost:5601](http://localhost:5601)
2. **Discover** → **SCAS Detections - Scenario 27** - live capture timeline (`@timestamp`, `package.name`, `detail`)
3. **Discover** → **SCAS Rules - Scenario 27** - compare against `iocs`, `sigma`, and `yara` fields
4. Ask: *Does each capture field match an IOC or Sigma condition in the runbook?*

See [observability/README.md](../../../observability/README.md) for stack details.