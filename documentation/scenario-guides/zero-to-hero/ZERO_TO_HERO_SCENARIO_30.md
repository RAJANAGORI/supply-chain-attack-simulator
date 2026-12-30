# Zero to Hero: Scenario 30 - Forged Git history

Welcome. This guide walks Scenario 30 from the attack story through setup, capture, detection, and hardening.

This lab stays on **127.0.0.1:3030**. Lookalike secrets only. No real GitHub API.

## 📚 What You'll Learn

By the end of this guide, you will:

- Read a commit whose author date is 2020.
- Compare that date with the mock git.push received_at.
- Require the audit event and refuse the mismatch on rerun.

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
| Command Center | `./run.sh` then open `:3100`, Labs, lab 30 |
| CLI | Shell steps in this guide and [`scenarios/30-forged-git-history/README.md`](../../../scenarios/30-forged-git-history/README.md) |

Detection still ends in [`DETECT.md`](../../../scenarios/30-forged-git-history/DETECT.md). UI tour: [Command Center](../../getting-started/COMMAND_CENTER.md).

## Part 1: Understanding the Attack

Git author dates are metadata. A commit can claim 2020 and still have landed today. The mock git.push audit event is the independent clock.

## Part 2: Setup

```bash
cd scenarios/30-forged-git-history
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
curl -s http://127.0.0.1:3030/captured-data
```

## Part 4: Lab Tasks and Detection

Read the capture, run the lab detector, then open DETECT.md. After that, apply the defensive rerun in the README.

## Code-level workflow

<iframe class="archify-embed" title="Scenario 30 code-level workflow" src="archify/scenarios/30-forged-git-history/workflow/sc30-forged-git-history-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">index.js trusts git author dates and posts the mismatch. <a href="archify/scenarios/30-forged-git-history/workflow/sc30-forged-git-history-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/30-forged-git-history/workflow/sc30-forged-git-history-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. index.js reads git author date from work/repo.
2. The naive check treats 2020 as proof the history is old.
3. TESTBENCH_MODE off skips the beacon.

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/30-forged-git-history/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Do not treat Git author or committer dates as server-side creation timestamps.
- Compare git log with mocked or real git.push audit events and CI run creation times.
- Require verified signatures and identity checks on protected branches.
- Fail review when author dates and server receive times disagree.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/30-forged-git-history/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **30 - Forged Git history** is indexed in Elasticsearch when the observability stack is running.

Forged Git history: author dates say 2020 while the server push is today.

- **Detection runbook (static)** goes to index `scas-rules`, document id `30` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
- **Runtime captures (dynamic)** go to index `scas-detections` - one document per exfil event when `SCAS_ES_URL` is set before starting the mock collector

### End-to-end flow

<iframe class="archify-embed" title="Scenario 30 lab architecture" src="archify/scenarios/30-forged-git-history/architecture/sc30-forged-git-history-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 30 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/30-forged-git-history/architecture/sc30-forged-git-history-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/30-forged-git-history/architecture/sc30-forged-git-history-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 30 attack sequence" src="archify/scenarios/30-forged-git-history/sequence/sc30-forged-git-history-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 30. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/30-forged-git-history/sequence/sc30-forged-git-history-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/30-forged-git-history/sequence/sc30-forged-git-history-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>