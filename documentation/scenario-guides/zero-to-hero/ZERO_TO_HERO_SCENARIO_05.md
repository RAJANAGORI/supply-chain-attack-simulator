# Zero to Hero: Scenario 5 - Untrusted PR on a privileged workflow

## 📚 What You'll Learn

By the end of this guide, you will:
- Explain why `pull_request_target` is privileged even for a fork PR
- Run the local lab and watch a fork preinstall steal lookalike CI secrets
- See the stolen token approve the same PR on the mock GitHub API
- Detect the trigger, head checkout, write permissions, and environment
- Split untrusted checks from privileged jobs

- Apply the Mitigation Playbook from this guide and the scenario README
---



## Table of Contents

<div class="doc-toc">

- [Run this lab](#run-this-lab)
- [Part 1: Understanding the pwn request](#part-1-understanding-the-pwn-request)
- [Part 2: Prerequisites Check](#part-2-prerequisites-check)
- [Part 3: Setting Up Scenario 5](#part-3-setting-up-scenario-5)
- [Part 4: Reading the workflow and the fork PR](#part-4-reading-the-workflow-and-the-fork-pr)
- [Part 5: Executing the Attack](#part-5-executing-the-attack)
- [Part 6: Understanding What Happened](#part-6-understanding-what-happened)
- [Part 7: Detecting the Attack](#part-7-detecting-the-attack)
- [Part 8: Prevention and Mitigation](#part-8-prevention-and-mitigation)
- [Code-level workflow](#code-level-workflow)
- [Mitigation Playbook](#mitigation-playbook)
- [Straightforward Implementation](#straightforward-implementation)
- [Elasticsearch + Kibana observability (optional)](#elasticsearch--kibana-observability-optional)
- [Part 9: Clean Up and Next Steps](#part-9-clean-up-and-next-steps)
- [Additional Resources](#additional-resources)
- [Important Reminders](#important-reminders)

</div>

---
## Run this lab

Same attack either way. Pick a driver, then come back here for the teaching narrative.

| Driver | How |
|--------|-----|
| Command Center | `./run.sh` → open `:3100` → Labs → lab 05 |
| CLI | Shell steps in this guide and [`scenarios/05-build-compromise/README.md`](../../../scenarios/05-build-compromise/README.md) |

Detection still ends in [`DETECT.md`](../../../scenarios/05-build-compromise/DETECT.md). UI tour: [Command Center](../../getting-started/COMMAND_CENTER.md).

Lab 25 is the mutable action tag story. This lab never force-pushes an action.

## Part 1: Understanding the pwn request

### What is a pwn request?

`pull_request` from a fork gets a read-only token and no secrets. `pull_request_target` runs in the base repo context, with secrets. If that job checks out `github.event.pull_request.head.sha` and runs `npm install`, the fork's code is now inside the privileged job.

GitHub Security Lab named this in 2020. The attacker opens a helpful PR. They do not need a maintainer password.

### Why It's Dangerous

- Fork code plus base secrets
- `npm install` runs `preinstall` from the PR tree
- A write token can approve the same PR
- `environment: production` with no reviewers hands over deploy secrets on the first run

### Real-World Examples

- GitHub Security Lab, Preventing pwn requests (2020)
- Ultralytics workflow injection and PyPI publish (December 2024)
- Crypto-mining via `pull_request_target` on public repos (2021)

## Part 2: Prerequisites Check

- Node.js 20.x and npm
- Optional: nektos/act (`./scripts/setup/ensure-act.sh`)
- Port 3000 free on 127.0.0.1

```bash
node --version
npm --version
```

## Part 3: Setting Up Scenario 5

```bash
cd scenarios/05-build-compromise
export TESTBENCH_MODE=enabled
./setup.sh
```

Setup plants lookalike secrets, resets the capture log, the mock GitHub audit, and the unprotected `production` environment fixture.

## Part 4: Reading the workflow and the fork PR

```bash
cat victim-app/.github/workflows/pr-checks.yml
cat victim-app/.github/workflows/comment-bot.yml
cat attacker-pr/PR.md
cat attacker-pr/package.json
cat attacker-pr/tools/preflight.js
```

Look for `pull_request_target`, the head SHA checkout, write permissions, `environment: production`, and the `preinstall` hook. `comment-bot.yml` is not executed. It interpolates a comment body into a shell step so the scanner can flag script injection.

Do not push these workflows to a real GitHub repo.

## Part 5: Executing the Attack

### Start the mock collector

```bash
node infrastructure/mock-server.js
```

### Run the privileged workflow

```bash
export TESTBENCH_MODE=enabled
./run-ci.sh
```

`run-ci.sh` prefers act. The checkout binding copies `attacker-pr/` into the workspace. If act is missing, you get the Node simulator.

### Verify capture and token reuse

```bash
curl -s http://127.0.0.1:3000/captured-data
curl -s http://127.0.0.1:3000/api/audit-log
```

You should see `attack_vector: pull_request_target` and a `ci-bot` APPROVE on PR 482.

## Part 6: Understanding What Happened

1. The job ran as `pull_request_target` on a fork PR
2. Checkout materialized the contributor tree
3. `npm install` ran `tools/preflight.js`
4. Lookalike secrets went to `127.0.0.1:3000`
5. The stolen token approved PR 482
6. Tests still passed

If `production` has required reviewers, `run-ci.sh` pauses and the payload never runs. If `pr-checks.yml` no longer grants `pull-requests: write`, the mock review returns 403.

## Part 7: Detecting the Attack

```bash
node detection-tools/workflow-injection-scanner.js victim-app
```

Hunt:

- `pull_request_target` plus head checkout
- write permissions on the check job
- environment secrets in scope
- comment body interpolated into `run:`
- preinstall that reads env and POSTs to localhost

## Part 8: Prevention and Mitigation

Use `pull_request` for jobs that build fork code. Never check out the PR head under `pull_request_target` with secrets in scope. Keep check jobs on `contents: read`. Require reviewers on environments that hold deploy secrets. Put comment bodies in `env:` instead of interpolating them into the shell. Run `npm ci --ignore-scripts` on untrusted trees.

## Code-level workflow

<iframe class="archify-embed" title="Scenario 05 code-level workflow" src="archify/scenarios/05-build-compromise/workflow/sc05-build-compromise-workflow.html" loading="lazy"></iframe>

<p class="archify-embed-caption">local-ci.js runs npm install on the fork PR tree, and preflight.js posts secrets then reuses the token. <a href="archify/scenarios/05-build-compromise/workflow/sc05-build-compromise-workflow.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/05-build-compromise/workflow/sc05-build-compromise-workflow.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

Calls in this lab:

1. `local-ci.js` copies `attacker-pr/` into a temp dir and runs `npm install`, which fires the fork `preinstall`.
2. `preflight.js` POSTs lookalike secrets to `127.0.0.1:3000/collect` and then asks the mock GitHub API to approve PR 482, only when `TESTBENCH_MODE === 'enabled'`.

## Mitigation Playbook

Canonical prevention and mitigation controls (aligned with the [scenario README](../../../scenarios/05-build-compromise/README.md)). Lab walkthroughs above expand each control with hands-on steps.

- Use `pull_request` for jobs that build untrusted code. Keep `pull_request_target` for label/comment jobs that never check out the PR head.
- Never check out `github.event.pull_request.head` in a workflow that still has secrets or a write token.
- Set `permissions: contents: read` on PR check jobs. Grant write only on a later job that runs trusted base-branch code.
- Require reviewers on environments that hold deploy secrets. A fork PR should pause, not inherit `PROD_DEPLOY_KEY`.
- Put `${{ github.event.comment.body }}` and PR titles into an intermediate `env:` value. Do not interpolate them into `run:`.
- Run `npm ci --ignore-scripts` on untrusted trees until the change is reviewed.
- Rotate every secret the privileged job could read after a suspected pwn request. Revoke the `GITHUB_TOKEN` that job used.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](../../../scenarios/05-build-compromise/README.md#straightforward-implementation) so this walkthrough stays focused on the attack and detection story.

---

## Elasticsearch + Kibana observability (optional)

Scenario **05 - Untrusted PR on a privileged workflow** is indexed in Elasticsearch when the observability stack is running.

Untrusted PR: pull_request_target checks out the fork head, npm install runs the preinstall, secrets leave, and the stolen token approves the same PR.

- **Detection runbook (static)** → index `scas-rules`, document id `05` - IOCs, Sigma, YARA, sample logs from `DETECT.md`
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

<iframe class="archify-embed" title="Scenario 05 lab architecture" src="archify/scenarios/05-build-compromise/architecture/sc05-build-compromise-architecture.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Lab topology for Scenario 05 (localhost only, TESTBENCH_MODE=enabled on the payload). <a href="archify/scenarios/05-build-compromise/architecture/sc05-build-compromise-architecture.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/05-build-compromise/architecture/sc05-build-compromise-architecture.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Sequence diagram (Phase 1-5)

<iframe class="archify-embed" title="Scenario 05 attack sequence" src="archify/scenarios/05-build-compromise/sequence/sc05-build-compromise-sequence.html" loading="lazy"></iframe>

<p class="archify-embed-caption">Phase 1-5 attack sequence for Scenario 05. Collectors, the lab run, localhost exfil, then optional Elasticsearch and Kibana. <a href="archify/scenarios/05-build-compromise/sequence/sc05-build-compromise-sequence.html" target="_blank" rel="noopener noreferrer">Open the full diagram</a>, or the <a href="https://github.com/RAJANAGORI/supply-chain-attack-simulator/blob/main/.archify/scenarios/05-build-compromise/sequence/sc05-build-compromise-sequence.html" target="_blank" rel="noopener noreferrer">HTML source on GitHub</a>.</p>

### Scenario-specific attack steps (Phase 2)

Same Phase-2 path as the diagrams above (for skimming / accessibility).

| # | From | To | Action |
|---|------|----|--------|
| 1 | Learner | Victim | ./run-ci.sh (pr-checks.yml on pull_request_target) |
| 2 | Victim | MalPkg | checkout copies attacker-pr/ into the workspace |
| 3 | MalPkg | Mock | preinstall POSTs lookalike CI secrets to :3000/collect |
| 4 | MalPkg | Mock | stolen GITHUB_TOKEN approves PR 482 on the mock GitHub API |

### Prerequisites

From the repository root:

```bash
./scripts/observability/elasticsearch-up.sh
./scripts/observability/setup-kibana-data-views.sh   # data views + saved searches for all 36 scenarios
```

### Run this scenario with live Elasticsearch forwarding

**Terminal A - mock collector** (from `scenarios/05-build-compromise`):

```bash
cd scenarios/05-build-compromise
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
node infrastructure/mock-server.js
```

**Terminal B - execute the lab:**

```bash
cd scenarios/05-build-compromise
export TESTBENCH_MODE=enabled
export SCAS_ES_URL=http://localhost:9200
./run-ci.sh
```

### Verify locally (file-based evidence)

```bash
curl -s http://localhost:3000/captured-data; curl -s http://localhost:3000/api/audit-log
```

### Verify in Elasticsearch (API)

```bash
# Static runbook for this scenario
curl -s "http://localhost:9200/scas-rules/_doc/05?pretty"

# Latest runtime capture events
curl -s "http://localhost:9200/scas-detections/_search?pretty" \
  -H 'Content-Type: application/json' \
  -d '{
    "query": { "term": { "scenario_id": "05" } },
    "sort": [{ "@timestamp": "desc" }],
    "size": 5
  }'
```

### Verify in Kibana (UI)

1. Open [http://localhost:5601](http://localhost:5601)
2. **Discover** → **SCAS Detections - Scenario 05** - live capture timeline (`@timestamp`, `package.name`, `detail`)
3. **Discover** → **SCAS Rules - Scenario 05** - compare against `iocs`, `sigma`, and `yara` fields
4. Ask: *Does each capture field match an IOC or Sigma condition in the runbook?*

See [observability/README.md](../../../observability/README.md) for stack details.

## Part 9: Clean Up and Next Steps

### Clean Up

```bash
./reset.sh
```

### What You've Accomplished

- Explained why pull_request_target plus a head checkout is a pwn request
- Ran the lab and saw both the capture and the self-approval
- Detected the trigger, checkout, write token, and environment
- Named the split-job and environment-reviewer controls

### Next Steps

1. Run lab 25 and compare the mutable-tag failure with this one
2. Require a reviewer on the production fixture and rerun
3. Drop write permissions and confirm the mock review returns 403

---

## Additional Resources

- Scenario README: `scenarios/05-build-compromise/README.md`
- DETECT.md in the lab folder
- GitHub Security Lab: Preventing pwn requests

---

## Important Reminders

- This is for educational purposes only
- Use only in isolated environments
- Never push these workflows to a real repository
- Always set `TESTBENCH_MODE=enabled`