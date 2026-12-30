# Zero to Hero: Scenario 34 - Rust build.rs and source replacement

Welcome. This guide walks Scenario 34 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3034**. Lookalike secrets only.

## 📚 What You'll Learn

By the end of this guide, you will:

- Run cargo-sim and capture the build.rs beacon from the replaced crate
- Read Cargo.toml and .cargo/config.toml
- Deny the build script and source replacement, then confirm the rerun stays quiet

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
| Command Center | `./run.sh` then open `:3100`, Labs, lab 34 |
| CLI | `scenarios/34-rust-build-script/README.md` |

## Part 1: Understanding the Attack

Cargo.toml still asks for logkit 1.0.0. .cargo/config.toml replaces crates-io with ../crates/logkit-malicious, and cargo-sim runs that crate's build.rs first.

## Part 2: Setup

```bash
cd scenarios/34-rust-build-script
./setup.sh
node infrastructure/mock-server.js
```

## Part 3: Run the Attack

```bash
export TESTBENCH_MODE=enabled
cd victim-app && npm start
curl -s http://127.0.0.1:3034/captured-data
```

## Part 4: Lab Tasks and Detection

Run `node detection-tools/lab-check.js`. Then apply the pin and rerun.



## Code-level workflow

<iframe class="archify-embed" title="Scenario 34 code-level workflow" src="archify/scenarios/34-rust-build-script/workflow/sc34-rust-build-script-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">cargo-sim runs build.rs before the crate prints ready. <a href="archify/scenarios/34-rust-build-script/workflow/sc34-rust-build-script-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/34-rust-build-script/workflow/sc34-rust-build-script-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. index.js reads the crates-io replacement from .cargo/config.toml.
2. The naive path runs logkit-malicious/build.rs.
3. TESTBENCH_MODE off skips the beacon.

---

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/34-rust-build-script/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Review build.rs as executable supply-chain code.
- Vendor or pin crate sources.
- Fail CI when an unexpected build script appears.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/34-rust-build-script/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **34 - Rust build.rs takeover** is indexed in Elasticsearch when the observability stack is running.

Rust build.rs takeover: naive victim trusts a hostile input and beacons to localhost.

- **Detection runbook (static)** → index `scas-rules`, document id `34` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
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

<iframe class="archify-embed" title="Scenario 34 lab architecture" src="archify/scenarios/34-rust-build-script/architecture/sc34-rust-build-script-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 34 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/34-rust-build-script/architecture/sc34-rust-build-script-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/34-rust-build-script/architecture/sc34-rust-build-script-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 34 attack sequence" src="archify/scenarios/34-rust-build-script/sequence/sc34-rust-build-script-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 34. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/34-rust-build-script/sequence/sc34-rust-build-script-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/34-rust-build-script/sequence/sc34-rust-build-script-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Scenario-specific attack steps (Phase 2)

Same Phase-2 path as the diagrams above (for skimming / accessibility).

| # | From | To | Action |
|---|------|----|--------|
| 1 | Learner | Victim | npm start (TESTBENCH_MODE=enabled) |
| 2 | Victim | MalPkg | load hostile rust-build-script input |
| 3 | MalPkg | Mock | POST http://127.0.0.1:3034/collect - rust-build-script |

### Prerequisites

From the repository root:

```bash
./scripts/observability/elasticsearch-up.sh
./scripts/observability/setup-kibana-data-views.sh   # data views + saved searches for all 36 scenarios
```

### Run this scenario with live Elasticsearch forwarding

**Terminal A - mock collector** (from `scenarios/34-rust-build-script`):

```bash
cd scenarios/34-rust-build-script
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
node infrastructure/mock-server.js
```

**Terminal B - execute the lab:**

```bash
cd scenarios/34-rust-build-script
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
cd victim-app && npm start
```

### Verify locally (file-based evidence)

```bash
curl -s http://127.0.0.1:3034/captured-data
```

### Verify in Elasticsearch (API)

```bash
# Static runbook for this scenario
curl -s "http://localhost:9200/scas-rules/_doc/34?pretty"

# Latest runtime capture events
curl -s "http://localhost:9200/scas-detections/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{
    "query": { "term": { "scenario_id": "34" } },
    "sort": [{ "@timestamp": "desc" }],
    "size": 5
  }'
```

### Verify in Kibana (UI)

1. Open [http://localhost:5601](http://localhost:5601)
2. **Discover** → **SCAS Detections - Scenario 34** - live capture timeline (`@timestamp`, `package.name`, `detail`)
3. **Discover** → **SCAS Rules - Scenario 34** - compare against `iocs`, `sigma`, and `yara` fields
4. Ask: *Does each capture field match an IOC or Sigma condition in the runbook?*

See [observability/README.md](../../../observability/README.md) for stack details.