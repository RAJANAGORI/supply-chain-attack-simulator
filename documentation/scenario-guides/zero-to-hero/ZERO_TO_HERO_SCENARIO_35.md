# Zero to Hero: Scenario 35 - Maven and Gradle repository confusion

Welcome. This guide walks Scenario 35 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3035**. Lookalike secrets only.

## 📚 What You'll Learn

By the end of this guide, you will:

- Resolve the artifact from the extra Maven repository and capture the beacon
- Resolve the same artifact from the extra Gradle repository
- Pin the local repository and confirm both reruns stay quiet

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
| Command Center | `./run.sh` then open `:3100`, Labs, lab 35 |
| CLI | `scenarios/35-maven-repo-confusion/README.md` |

## Part 1: Understanding the Attack

pom.xml adds http://127.0.0.1:3035/maven and build.gradle adds http://127.0.0.1:3035/gradle. Both serve com.acme:logger.

## Part 2: Setup

```bash
cd scenarios/35-maven-repo-confusion
./setup.sh
node infrastructure/mock-server.js
```

## Part 3: Run the Attack

```bash
export TESTBENCH_MODE=enabled
cd victim-app && npm start
npm run gradle
curl -s http://127.0.0.1:3035/captured-data
```

## Part 4: Lab Tasks and Detection

Run `node detection-tools/lab-check.js`. Then apply the pin and rerun.



## Code-level workflow

<iframe class="archify-embed" title="Scenario 35 code-level workflow" src="archify/scenarios/35-maven-repo-confusion/workflow/sc35-maven-repo-confusion-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">index.js resolves com.acme:logger from the pom repository URL. <a href="archify/scenarios/35-maven-repo-confusion/workflow/sc35-maven-repo-confusion-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/35-maven-repo-confusion/workflow/sc35-maven-repo-confusion-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. index.js reads the repository URL from pom.xml or build.gradle.
2. The naive path GETs logger.json from localhost:3035.
3. repo-policy.json refuses an unpinned repository.

---

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/35-maven-repo-confusion/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Allow only the internal Maven repository.
- Do not add public or unknown repository URLs in a pom.
- Fail CI when pom.xml grows a repository that is not pinned.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/35-maven-repo-confusion/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **35 - Maven repository confusion** is indexed in Elasticsearch when the observability stack is running.

Maven repository confusion: naive victim trusts a hostile input and beacons to localhost.

- **Detection runbook (static)** → index `scas-rules`, document id `35` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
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

<iframe class="archify-embed" title="Scenario 35 lab architecture" src="archify/scenarios/35-maven-repo-confusion/architecture/sc35-maven-repo-confusion-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 35 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/35-maven-repo-confusion/architecture/sc35-maven-repo-confusion-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/35-maven-repo-confusion/architecture/sc35-maven-repo-confusion-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 35 attack sequence" src="archify/scenarios/35-maven-repo-confusion/sequence/sc35-maven-repo-confusion-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 35. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/35-maven-repo-confusion/sequence/sc35-maven-repo-confusion-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/35-maven-repo-confusion/sequence/sc35-maven-repo-confusion-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Scenario-specific attack steps (Phase 2)

Same Phase-2 path as the diagrams above (for skimming / accessibility).

| # | From | To | Action |
|---|------|----|--------|
| 1 | Learner | Victim | npm start (TESTBENCH_MODE=enabled) |
| 2 | Victim | MalPkg | load hostile maven-repo-confusion input |
| 3 | MalPkg | Mock | POST http://127.0.0.1:3035/collect - maven-repo-confusion |

### Prerequisites

From the repository root:

```bash
./scripts/observability/elasticsearch-up.sh
./scripts/observability/setup-kibana-data-views.sh   # data views + saved searches for all 36 scenarios
```

### Run this scenario with live Elasticsearch forwarding

**Terminal A - mock collector** (from `scenarios/35-maven-repo-confusion`):

```bash
cd scenarios/35-maven-repo-confusion
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
node infrastructure/mock-server.js
```

**Terminal B - execute the lab:**

```bash
cd scenarios/35-maven-repo-confusion
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
cd victim-app && npm start
```

### Verify locally (file-based evidence)

```bash
curl -s http://127.0.0.1:3035/captured-data
```

### Verify in Elasticsearch (API)

```bash
# Static runbook for this scenario
curl -s "http://localhost:9200/scas-rules/_doc/35?pretty"

# Latest runtime capture events
curl -s "http://localhost:9200/scas-detections/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{
    "query": { "term": { "scenario_id": "35" } },
    "sort": [{ "@timestamp": "desc" }],
    "size": 5
  }'
```

### Verify in Kibana (UI)

1. Open [http://localhost:5601](http://localhost:5601)
2. **Discover** → **SCAS Detections - Scenario 35** - live capture timeline (`@timestamp`, `package.name`, `detail`)
3. **Discover** → **SCAS Rules - Scenario 35** - compare against `iocs`, `sigma`, and `yara` fields
4. Ask: *Does each capture field match an IOC or Sigma condition in the runbook?*

See [observability/README.md](../../../observability/README.md) for stack details.