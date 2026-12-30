# Zero to Hero: Scenario 36 - GitLab remote include

Welcome. This guide walks Scenario 36 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3036**. Lookalike secrets only.

## 📚 What You'll Learn

By the end of this guide, you will:

- Run the pipeline sim and capture the include beacon
- Read the include:remote URL
- Refuse remote includes and confirm the rerun stays quiet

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
| Command Center | `./run.sh` then open `:3100`, Labs, lab 36 |
| CLI | `scenarios/36-gitlab-remote-include/README.md` |

## Part 1: Understanding the Attack

.gitlab-ci.yml includes http://127.0.0.1:3036/ci/payload.yml. The job still looks like the project pipeline.

## Part 2: Setup

```bash
cd scenarios/36-gitlab-remote-include
./setup.sh
node infrastructure/mock-server.js
```

## Part 3: Run the Attack

```bash
export TESTBENCH_MODE=enabled
cd victim-app && npm start
curl -s http://127.0.0.1:3036/captured-data
```

## Part 4: Lab Tasks and Detection

Run `node detection-tools/lab-check.js`. Then apply the pin and rerun.



## Code-level workflow

<iframe class="archify-embed" title="Scenario 36 code-level workflow" src="archify/scenarios/36-gitlab-remote-include/workflow/sc36-gitlab-remote-include-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">index.js fetches include:remote and treats it as this project. <a href="archify/scenarios/36-gitlab-remote-include/workflow/sc36-gitlab-remote-include-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/36-gitlab-remote-include/workflow/sc36-gitlab-remote-include-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. index.js reads include:remote from .gitlab-ci.yml.
2. The naive path GETs payload.yml from localhost:3036.
3. include-policy.json refuses a remote include.

---

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/36-gitlab-remote-include/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Prefer local or project includes over include:remote.
- Pin remote includes to a checksum if they must exist.
- Fail CI when .gitlab-ci.yml grows include:remote.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/36-gitlab-remote-include/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **36 - GitLab remote include** is indexed in Elasticsearch when the observability stack is running.

GitLab remote include: naive victim trusts a hostile input and beacons to localhost.

- **Detection runbook (static)** → index `scas-rules`, document id `36` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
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

<iframe class="archify-embed" title="Scenario 36 lab architecture" src="archify/scenarios/36-gitlab-remote-include/architecture/sc36-gitlab-remote-include-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 36 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/36-gitlab-remote-include/architecture/sc36-gitlab-remote-include-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/36-gitlab-remote-include/architecture/sc36-gitlab-remote-include-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 36 attack sequence" src="archify/scenarios/36-gitlab-remote-include/sequence/sc36-gitlab-remote-include-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 36. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/36-gitlab-remote-include/sequence/sc36-gitlab-remote-include-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/36-gitlab-remote-include/sequence/sc36-gitlab-remote-include-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Scenario-specific attack steps (Phase 2)

Same Phase-2 path as the diagrams above (for skimming / accessibility).

| # | From | To | Action |
|---|------|----|--------|
| 1 | Learner | Victim | npm start (TESTBENCH_MODE=enabled) |
| 2 | Victim | MalPkg | load hostile gitlab-remote-include input |
| 3 | MalPkg | Mock | POST http://127.0.0.1:3036/collect - gitlab-remote-include |

### Prerequisites

From the repository root:

```bash
./scripts/observability/elasticsearch-up.sh
./scripts/observability/setup-kibana-data-views.sh   # data views + saved searches for all 36 scenarios
```

### Run this scenario with live Elasticsearch forwarding

**Terminal A - mock collector** (from `scenarios/36-gitlab-remote-include`):

```bash
cd scenarios/36-gitlab-remote-include
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
node infrastructure/mock-server.js
```

**Terminal B - execute the lab:**

```bash
cd scenarios/36-gitlab-remote-include
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
cd victim-app && npm start
```

### Verify locally (file-based evidence)

```bash
curl -s http://127.0.0.1:3036/captured-data
```

### Verify in Elasticsearch (API)

```bash
# Static runbook for this scenario
curl -s "http://localhost:9200/scas-rules/_doc/36?pretty"

# Latest runtime capture events
curl -s "http://localhost:9200/scas-detections/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{
    "query": { "term": { "scenario_id": "36" } },
    "sort": [{ "@timestamp": "desc" }],
    "size": 5
  }'
```

### Verify in Kibana (UI)

1. Open [http://localhost:5601](http://localhost:5601)
2. **Discover** → **SCAS Detections - Scenario 36** - live capture timeline (`@timestamp`, `package.name`, `detail`)
3. **Discover** → **SCAS Rules - Scenario 36** - compare against `iocs`, `sigma`, and `yara` fields
4. Ask: *Does each capture field match an IOC or Sigma condition in the runbook?*

See [observability/README.md](../../../observability/README.md) for stack details.