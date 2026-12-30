# Zero to Hero: Scenario 29 - Unsafe ML model artifact

Welcome. This guide walks Scenario 29 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3029**. Lookalike secrets only. No real model hub.

## 📚 What You'll Learn

By the end of this guide, you will:

- Load a pickle model and watch the lab beacon fire.
- Compare that path with hashed json-weights.
- Write a hash policy and confirm the pickle path is skipped.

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
| Command Center | `./run.sh` then open `:3100`, Labs, lab 29 |
| CLI | Shell steps in this guide and [`scenarios/29-unsafe-ml-artifact/README.md`](../../../scenarios/29-unsafe-ml-artifact/README.md) |

Detection still ends in [`DETECT.md`](../../../scenarios/29-unsafe-ml-artifact/DETECT.md). UI tour: [Command Center](../../getting-started/COMMAND_CENTER.md).

## Part 1: Understanding the Attack

`pickle.loads` on a downloaded model can run code before any tensor math. Dummy weights still return, so the loader looks fine.

## Part 2: Setup

```bash
cd scenarios/29-unsafe-ml-artifact
export TESTBENCH_MODE=enabled
./setup.sh
```

## Part 3: Run the Attack

```bash
# Terminal A
node infrastructure/mock-server.js

# Terminal B
export TESTBENCH_MODE=enabled
cd victim-app && python3 load_model.py
```

Verify:

```bash
curl -s http://127.0.0.1:3029/captured-data
```

## Part 4: Lab Tasks and Detection

Read the capture, run the lab detector, then open DETECT.md. After that, apply the defensive rerun in the README.

## Code-level workflow

<iframe class="archify-embed" title="Scenario 29 code-level workflow" src="archify/scenarios/29-unsafe-ml-artifact/workflow/sc29-unsafe-ml-artifact-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">load_model.py calls pickle.loads, which runs the lab beacon. <a href="archify/scenarios/29-unsafe-ml-artifact/workflow/sc29-unsafe-ml-artifact-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/29-unsafe-ml-artifact/workflow/sc29-unsafe-ml-artifact-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. load_model.py calls pickle.loads on model-unsafe.pkl.
2. LabModel.__reduce__ calls beacon().
3. beacon returns when TESTBENCH_MODE is off.

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/29-unsafe-ml-artifact/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Do not call pickle.loads or joblib.load on artifacts from a model hub.
- Prefer json-weights or another non-executable format for lab and serving paths.
- Pin sha256 of the artifact you reviewed, and fail the load on mismatch.
- Keep dummy and real tokens out of the process that loads models.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/29-unsafe-ml-artifact/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **29 - Unsafe ML model artifact** is indexed in Elasticsearch when the observability stack is running.

Unsafe ML artifact: pickle.loads runs a lab beacon before dummy weights return.

- **Detection runbook (static)** goes to index `scas-rules`, document id `29` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
- **Runtime captures (dynamic)** go to index `scas-detections` - one document per exfil event when `SCAS_ES_URL` is set before starting the mock collector

### End-to-end flow

<iframe class="archify-embed" title="Scenario 29 lab architecture" src="archify/scenarios/29-unsafe-ml-artifact/architecture/sc29-unsafe-ml-artifact-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 29 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/29-unsafe-ml-artifact/architecture/sc29-unsafe-ml-artifact-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/29-unsafe-ml-artifact/architecture/sc29-unsafe-ml-artifact-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 29 attack sequence" src="archify/scenarios/29-unsafe-ml-artifact/sequence/sc29-unsafe-ml-artifact-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 29. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/29-unsafe-ml-artifact/sequence/sc29-unsafe-ml-artifact-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/29-unsafe-ml-artifact/sequence/sc29-unsafe-ml-artifact-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>